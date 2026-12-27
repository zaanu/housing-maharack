# Maharack Heights — Interactive Slice View

A Housing.com-style residential building explorer, live at **https://housing.maharack.com**.

Project View → Building Slice → Floor Selection → Home Selection → Home Details

## Stack

- Next.js (App Router, TypeScript, standalone output)
- PlayCanvas (main page: WebGPU with WebGL2 fallback, `src/scene-pc/`)
- Three.js + React Three Fiber + Drei (`/vastu-heights`, `src/components/scene/`)
- Framer Motion (UI panels and overlays)
- Tailwind CSS v4
- Deployed on the Maharack server: PM2 + nginx + Let's Encrypt

## Running locally

```bash
npm install
cp .env.example .env   # set ADMIN_PASSWORD
npm run dev            # http://localhost:3000
```

Production build: `npm run build && npm start` (Node ≥ 20.9).

## How it works

- The building is currently **procedurally generated** from the floor/home data —
  no GLB download is needed, so it loads instantly and works as the mock until
  the real architectural models are integrated (see *GLB assets* below).
- Clicking a floor (or using the vertical selector) fades out the floors above,
  keeps the lower floors as context, and tilts the camera to a top-down view of
  the selected floor. Each home renders as a furnished dollhouse cutaway
  (procedural rooms and furniture in `src/components/scene/Interior.tsx`);
  selecting a home dives the camera into that unit.
- Floors 13–14 are two duplex **penthouses** presented as a frontal two-level
  section view — double-height living void, connecting staircase, furnished
  upper level — selectable via the "PH" entry in the floor selector.
- The tower sits in a full **gated campus** (`src/components/scene/Site.tsx`):
  compound wall, main gate with signage and guard cabin, tree-lined driveway,
  visitor parking, flowering landscaping, a swimming pool with animated water
  and loungers, a glass residents' gym and a children's playground. The intro
  camera sweeps from the main gate up to the aerial view.
- Available homes show a **Reserve** button: ₹30,000 + 18% GST, fully
  refundable. The visitor leaves a name, phone and optional email, and
  `POST /api/reserve` records the request in `reservations.jsonl`. **No payment
  is taken on the site**: no payment gateway is wired, so the sales desk
  collects the fee.
- **Request Details** collects the same contact details via `POST /api/enquiry`
  into `enquiries.jsonl`.
- Both kinds of request are listed at the top of the admin console. There is no
  email or SMS alert, so check the console for new ones.
- Hovering any **room** inside an opened home shows its name and
  floor-plan-style dimensions (e.g. *Kitchen · 17'5" × 9'0"*); campus
  amenities (gate, playground, parking, garden) have hover labels too. Room
  zones live in `src/components/scene/Interior.tsx` (`ZoneDef` lists; scale is
  6 ft per scene unit via `FT_PER_UNIT`).
- Devices without WebGL automatically get a 2D floor-plan explorer with the
  same data and selection flow.

## Data & privacy model

Internal records live **server-side only** (`src/server/data.ts`, persisted to
`store.json` in the data folder at runtime). The data folder is `DATA_DIR`, or
`./data` when that is unset. The public frontend only ever receives the
payload produced by `src/server/public.ts`, which:

- **never** copies `internalResidentReference`,
- strips the display name, configuration, areas, orientation and assets for
  homes marked `private`,
- resolves display labels according to the resident display mode:

| Mode | Behaviour |
| --- | --- |
| `fictional-demo` (default) | shows sample residence names where "Show public display name" is ticked |
| `approved-display-name` | shows a name only when an admin has approved it (`showPublicName`) |
| `hidden` | generic labels — Home A, Home B, Home C |

Verify yourself: `curl -s localhost:3000/api/project | grep -c INTERNAL-REF`
prints 0.

## Updating floors, names and home details

Everything is editable from the password-protected admin console at
**`/admin/homes`** (not linked from public navigation; requires
`ADMIN_PASSWORD` env):

- add floors and homes,
- rename homes / set public display names and toggle their visibility,
- set availability (`available` / `reserved` / `sold` / `private` — private
  hides all details publicly),
- edit GLB mesh ID associations,
- upload and remove floor plans and interior images (stored in `uploads/` in the
  data folder, public only after Publish),
- switch the resident display mode,
- **Preview draft** (opens `/?preview=1`) before **Publish**.

Edits go to a draft; the public site only changes when you press Publish.
To change the *seed* data (fresh installs), edit `src/server/data.ts` and
delete `data/store.json`.

## GLB assets

When the real architectural models are ready, place them under:

```
public/models/project/
  tower-a.glb              # full building
  tower-a-exterior.glb
  floors/floor-06.glb
  homes/floor-06-home-a.glb
public/images/floor-plans/   # static floor plans (optional; admin uploads also work)
public/images/interiors/
```

Mesh naming contract (already wired into the data and used as `mesh.name` by
the procedural units): `tower-a__floor-06__home-a`. Each home's `meshIds`
array (editable in the admin) maps GLB meshes to that home, so a GLB-based
`Tower` variant can resolve click targets by `mesh.name` without touching the
data layer. The procedural tower in `src/components/scene/Tower.tsx` is the
reference implementation of the selection/slicing behaviour to replicate when
swapping in `useGLTF`.

## Monitoring & analytics

- Client errors are reported to `POST /api/monitor` → `errors.jsonl`.
- Floor/home interactions are tracked via `POST /api/analytics` →
  `analytics.jsonl` (events: floor-selected, home-selected,
  floor-plan-viewed, interiors-viewed, details-requested).
- Both are viewable in the admin console under *Monitoring*, and are rotated at
  5 MB.

## Deployment (current production)

The app runs on the Maharack server (68.183.84.5) as a PM2 app behind nginx:

```bash
# on the server
export PATH=/opt/node22/bin:$PATH
cd /var/www/housing-maharack
git pull
npm ci && npm run build      # also copies public/ and .next/static into the standalone output
pm2 restart housing-maharack
```

- PM2 app `housing-maharack` runs the standalone server (`node .next/standalone/server.js`, port 3015) with Node 22 from `/opt/node22`.
- `/var/www/housing-maharack-data/ecosystem.config.js` sets `ADMIN_PASSWORD` and
  `DATA_DIR=/var/www/housing-maharack-data/data`. **Keep `DATA_DIR` outside the
  app folder**: every build recreates `.next/standalone`, and anything stored in
  it is lost.
- nginx vhost `/etc/nginx/sites-available/housing.maharack.com` proxies to it, limits request sizes and rates; TLS via Let's Encrypt (auto-renew).
- DNS: `housing.maharack.com` → A record `68.183.84.5` (Cloudflare).
