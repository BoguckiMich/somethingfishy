import { Raster } from './raster';
import { XM } from './xmasArt';

/**
 * The Christmas snow (slice 48). Pure: it reads the pixels of a place's near-shore picture (grass, sand, stone) and paints a snow overlay of the same
 * size: patchy snow on the grass (the green still shows through in places), a pale frost on the sand of the shoreline, a thin dusting on stone. Water and
 * transparent pixels get nothing. Deterministic: the same ground always gives the same snow, at every place.
 */
export interface Ground {
  width: number;
  height: number;
  /** RGBA bytes, row-major. */
  data: Uint8ClampedArray | Uint8Array;
}

export const hash = (x: number, y: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise at a point (cell size 1), 0..1. */
function valueNoise(x: number, y: number): number {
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

type Kind = 'none' | 'grass' | 'sand' | 'stone';

function classify(r: number, g: number, b: number, a: number): Kind {
  if (a < 200) return 'none';
  if (g > r + 6 && g > b + 8) return 'grass';
  if (b > g && b > r) return 'none'; // water
  if (r > 150 && r >= g && g >= b && r - b > 30) return 'sand';
  if (Math.abs(r - g) < 22 && Math.abs(g - b) < 26 && r > 70) return 'stone';
  return 'none';
}

/** How much of each kind of ground the snow covers (the share of the noise range that is snow). */
const COVER = { grass: 0.4, sand: 0.5, stone: 0.62 } as const;

/** The snow overlay for a ground picture. */
export function snowCover(ground: Ground): Raster {
  const { width: w, height: h, data } = ground;
  const out = new Raster(w, h);
  const kindAt = (x: number, y: number): Kind => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 'none';
    const i = (y * w + x) * 4;
    return classify(data[i], data[i + 1], data[i + 2], data[i + 3]);
  };
  const snowAt = (x: number, y: number): boolean => {
    const k = kindAt(x, y);
    return k !== 'none' && drift(x, y) > COVER[k];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = kindAt(x, y);
      if (k === 'none') continue;
      const d = drift(x, y);
      if (d > COVER[k]) {
        const topEdge = !snowAt(x, y - 1);
        const bottomEdge = !snowAt(x, y + 1) && kindAt(x, y + 1) !== 'none';
        if (k === 'sand') out.set(x, y, XM.snow, 150); // frost: the sand shows through
        else if (topEdge) out.set(x, y, 0xffffff);
        else if (bottomEdge) out.set(x, y, XM.snowDark);
        else out.set(x, y, hash(x + 7, y + 3) > 0.9 ? XM.snowShade : XM.snow);
      } else if (k === 'grass' && d > COVER.grass - 0.06 && hash(x * 3, y * 5) > 0.55) {
        out.set(x, y, XM.snowShade, 200); // a dusting round the edge of each patch
      }
    }
  }
  return out;
}

/** How much of a picture's pixels the overlay covers (for tests and tuning). */
export function coverage(r: Raster): number {
  let n = 0;
  for (let i = 3; i < r.data.length; i += 4) if (r.data[i] > 0) n++;
  return n / (r.width * r.height);
}
