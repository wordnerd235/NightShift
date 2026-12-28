// Where the player may walk. Two overlapping rectangles during the shift: the reactor area and the pumps.
// When evacuation is ordered the road west to the muster gate opens as well. No DOM and no three.js, so tests can use it.
// Each rectangle is [x0, z0, x1, z1] in metres.
export const UNIT = [[-9.4, -7.2, 17.4, 14.1]];
export const ROAD = [[-10.5, 13.2, 17.4, 20.2], [-41, 15.2, -9.5, 23.4]];

// nearest allowed point to (x, z): returns [x, z, distance it was moved]
export function keepIn(x, z, open = false) {
  let best = null; for (const [a, b, c, d] of open ? [...UNIT, ...ROAD] : UNIT) { const px = Math.max(a, Math.min(c, x)), pz = Math.max(b, Math.min(d, z)), m = Math.hypot(px - x, pz - z); if (!best || m < best[2]) best = [px, pz, m]; if (m === 0) break; }
  return best;
}
