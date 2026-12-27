import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Keep the standalone layout stable (server.js at its root) even when a
  // parent folder has a lockfile of its own.
  outputFileTracingRoot: __dirname,
  // The app never uses next/image, so do not expose the optimizer endpoint.
  images: { unoptimized: true },
  // PlayCanvas's `development` export condition resolves to its debug build,
  // whose per-draw WebGPU validation makes the dev scene unusably slow.
  // Always load the release build; engine errors still reach the console.
  turbopack: {
    root: __dirname,
    resolveAlias: {
      playcanvas: "playcanvas/build/playcanvas.mjs",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // live data and admin records; image responses set their own policy
        source: "/api/:path((?!files/).*)",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // scene assets are large and change rarely
        source: "/:dir(textures|hdri)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
      },
    ];
  },
};

export default nextConfig;
