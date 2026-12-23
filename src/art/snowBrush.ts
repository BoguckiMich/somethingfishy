import { Raster } from './raster';
import { drift, hash } from './snowArt';

/** The brushes of winter that every place's pictures share: frosted foliage, snow on the tops of things, ice at the water's edge. Pure. */

export const SNOW = 0xeef4fa;
export const SNOW_DARK = 0xc3d2e4;
const ICE = 0xdceef8;

export const rgb = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b;
export const lum = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b;
export const mix = (a: number, b: number, t: number): number => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return rgb(ch(16), ch(8), ch(0));
};

/** Green-ish: foliage, grass, hills (and their hazy or darkened mixes). Water, foam, sand and wood are not. */
export const isVegetation = (r: number, g: number, b: number): boolean => g > r + 6 && g >= b - 10 && lum(r, g, b) < 215;

/** Foliage on far things: dark cool boughs with pale, snowy lit sides (the sprites' own light tones become the snow). */
export function foliageColor(l: number): number {
  if (l < 50) return 0x2a3d52;
  if (l < 75) return 0x3d5568;
  if (l < 100) return 0x5c788c;
  if (l < 125) return 0x8ba4b8;
  if (l < 150) return 0xb9cbdb;
  return SNOW;
}

/** A copy of `src` with every opaque pixel passed through `paint` (its colour, or the same). Translucent pixels are left alone. */
export function repaint(src: Raster, paint: (c: number, x: number, y: number) => number): Raster {
  const out = new Raster(src.width, src.height);
  out.data.set(src.data);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (src.alphaAt(x, y) < 200) continue;
      const c = src.get(x, y);
      const to = paint(c, x, y);
      if (to !== c) out.set(x, y, to, 255);
    }
  }
  return out;
}

export const channels = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const solid = (r: Raster, x: number, y: number): boolean => r.alphaAt(x, y) >= 200;

/** Snow lying on the tops of things: every solid pixel with nothing above it, `depth` rows down, broken here and there. */
export function caps(src: Raster, onto: Raster, depth = 2, share = 0.9): Raster {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (!solid(src, x, y) || solid(src, x, y - 1)) continue;
      if (hash(x, y) > share) continue;
      for (let k = 0; k < depth; k++) {
        if (!solid(src, x, y + k)) break;
        if (k > 0 && hash(x + 5, y + k) > 0.6) break;
        onto.set(x, y + k, k === 0 ? 0xffffff : SNOW_DARK);
      }
    }
  }
  return onto;
}

/** Thin, broken ice along the water's edge of a ground picture: a few pale pixels above the first solid row of every column. */
export function shoreIce(ground: Raster, out: Raster): void {
  for (let x = 0; x < ground.width; x++) {
    let edge = -1;
    for (let y = 0; y < ground.height; y++) {
      if (solid(ground, x, y)) {
        edge = y;
        break;
      }
    }
    if (edge < 1) continue;
    const reach = Math.round(1 + 5 * drift(x * 1.7, 3));
    for (let k = 1; k <= reach && edge - k >= 0; k++) {
      // Ragged and see-through, thinning outward, with gaps of open water.
      if (drift(x * 2.3, k * 1.9 + 11) > 0.66) continue;
      out.set(x, edge - k, k === reach ? 0xffffff : ICE, k === reach ? 130 : 185 - k * 14);
    }
  }
}

/** Posts, boulders, the hut, the gate, the ferry: the same things with snow on top. */
export function winterTops(src: Raster): Raster {
  const out = repaint(src, (c) => {
    const [r, g, b] = channels(c);
    return isVegetation(r, g, b) ? foliageColor(lum(r, g, b)) : c;
  });
  return caps(src, out, 3);
}
