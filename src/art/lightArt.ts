import { bayer, Raster } from './raster';

/** What the lamps' light looks like, on the water. */
export const LAMP_COLOR = 0xffa24a;
/** What it adds to the things it falls on: hardly any blue, as the night's own tint is blue already and snow would turn pink. */
const GLOW = 0xff8c1c;
const LEVELS = 10;

/**
 * A pool of light, `rx` x `ry`: its alpha is the strength. The steps between levels are dithered, so it fades without visible rings and still
 * looks drawn in pixels. `fall` is how quickly it fades from the middle. Pure.
 */
export function lightPoolRaster(rx: number, ry: number, fall: number, color = GLOW): Raster {
  const r = new Raster(rx * 2, ry * 2);
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      const d = Math.hypot((x + 0.5 - rx) / rx, (y + 0.5 - ry) / ry);
      if (d >= 1) continue;
      const v = Math.pow((1 + Math.cos(Math.PI * d)) / 2, fall) * LEVELS;
      const level = Math.floor(v) + (v % 1 > bayer(x, y) ? 1 : 0);
      if (level > 0) r.set(x, y, color, Math.round((255 * level) / LEVELS));
    }
  }
  return r;
}
