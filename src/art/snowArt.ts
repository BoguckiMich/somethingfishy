/** The noise that snow and the calm patches of the ground are laid out with. Pure and deterministic. */
export const hash = (x: number, y: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise at a point (cell size 1), 0..1. */
export function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Drifts: big soft patches with a finer grain on top (squashed vertically, like snow lying on a perspective lawn). */
export const drift = (x: number, y: number): number => 0.62 * valueNoise(x / 9, y / 5) + 0.28 * valueNoise(x / 4, y / 2.5) + 0.1 * hash(x, y);
