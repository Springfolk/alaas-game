// The game trail through the north forest (world x, z): from the north hitching post past the ribboned larch, the
// woodpecker's dead trees and the bear's signs, out to the meadow. The ground, the grass and the ground cover read it.
export const TRAIL = [
  [-69, -325], [-61, -332], [-52, -336.5], [-41, -338.6], [-28, -337.6], [-15, -336], [-3, -337.8], [9, -341.4], [22, -344.6],
  [33, -345], [43, -344], [54, -339.6], [64, -331], [71, -320], [76, -308],
];
export const TRAIL_W = 0.5;

export function trailDist(x, z) {
  let d = Infinity;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az] = TRAIL[i], [bx, bz] = TRAIL[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}
