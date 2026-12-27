// Camera framing shared by both 3D pages.

type V3 = [number, number, number];

/** Canvas edges covered by page controls, in CSS pixels. */
export type Insets = { left: number; right: number; top: number; bottom: number };

/** Corners of an axis-aligned box standing on the ground plane. */
export function corners(x: number, z: number, w: number, d: number, y0: number, y1: number): V3[] {
  return [y0, y1].flatMap((y) =>
    [-1, 1].flatMap((i) => [-1, 1].map((k): V3 => [x + (i * w) / 2, y, z + (k * d) / 2]))
  );
}

/**
 * Closest view at this angle (degrees) that keeps every point inside the part
 * of the canvas the page controls leave free. Works in camera axes: each side
 * of the free rectangle bounds the camera position linearly, so the fit is exact.
 */
export function fitView(
  points: V3[],
  { yaw, pitch, fov, width, height, inset }: { yaw: number; pitch: number; fov: number; width: number; height: number; inset: Insets }
): { eye: V3; target: V3; dist: number } {
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = (tanV * width) / height;
  // always keep 30% of each side free, or a tiny screen would push the camera out to infinity
  const kx = Math.min(1, (0.7 * width) / (inset.left + inset.right));
  const ky = Math.min(1, (0.7 * height) / (inset.top + inset.bottom));
  const left = ((2 * kx * inset.left) / width - 1) * tanH;
  const right = (1 - (2 * kx * inset.right) / width) * tanH;
  const bottom = ((2 * ky * inset.bottom) / height - 1) * tanV;
  const top = (1 - (2 * ky * inset.top) / height) * tanV;

  const [sy, cy] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
  const [sp, cp] = [Math.sin((pitch * Math.PI) / 180), Math.cos((pitch * Math.PI) / 180)];
  const fwd: V3 = [-cp * sy, -sp, -cp * cy];
  const side: V3 = [cy, 0, -sy];
  const up: V3 = [-sp * sy, cp, -sp * cy];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const local = points.map((p) => ({ x: dot(p, side), y: dot(p, up), z: dot(p, fwd) }));

  const minX = Math.max(...local.map((p) => p.x - right * p.z));
  const maxX = Math.min(...local.map((p) => p.x - left * p.z));
  const minY = Math.max(...local.map((p) => p.y - top * p.z));
  const maxY = Math.min(...local.map((p) => p.y - bottom * p.z));
  const z = Math.min((maxX - minX) / (right - left), (maxY - minY) / (top - bottom));
  const x = (minX + maxX + (left + right) * z) / 2;
  const y = (minY + maxY + (bottom + top) * z) / 2;

  const depth = local.reduce((sum, p) => sum + p.z, 0) / local.length;
  const at = (along: number) => [0, 1, 2].map((i) => side[i] * x + up[i] * y + fwd[i] * along) as V3;
  return { eye: at(z), target: at(depth), dist: depth - z };
}
