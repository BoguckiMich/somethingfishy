import { W, FAR_SHORE_Y, WATER_BOTTOM, distanceToY } from './layout';
import { ICE_HOLES } from '../core/data/ice';
import { PAL } from './palette';
import { sprite, type Sprite } from './pixelGrid';
import { mulberry32, rampDither, Raster } from './raster';
import { dockRaster, farShoreRaster, reflectionRaster } from './scenery';
import { lakeShoreRaster } from './groundArt';
import { drift, hash, valueNoise } from './snowArt';
import { POST } from './sprites';
import { winterTops } from './snowBrush';
import { winterDeck, winterScenery } from './winterArt';

/**
 * The Frozen pond (slice 60), pure. It is the lake's own ground frozen: the far forest and the near shore are the winter repaints,
 * whatever the date (a dev sandbox may stand here in June), and the water is a sheet of ice with snow on it. One warm patch far out
 * never freezes: a very quiet hint of the Sleeper.
 */

/** Where the warm patch is (screen pixels, its middle). */
export const WARM_PATCH = { x: 316, y: 214, rx: 30, ry: 9 };
/** Snowman's feet, the thermos' feet. */
export const SNOWMAN_POS = { x: 320, y: 568 };
export const THERMOS_POS = { x: 232, y: 428 };

export const holePos = (hole: number): { x: number; y: number } => ({ x: ICE_HOLES[hole].x, y: Math.round(distanceToY(ICE_HOLES[hole].distanceM)) });

export const pondFarRaster = (): Raster => winterScenery(farShoreRaster());
export const pondReflectionRaster = (far: Raster, frame: number): Raster => reflectionRaster(far, frame);
export const pondNearRaster = (): Raster => lakeShoreRaster(true);
export const pondDockRaster = (): Raster => winterDeck(dockRaster());
export const pondPostRaster = (): Raster => winterTops(Raster.fromSprite(POST));

const ICE_RAMP = [0x8fabc8, 0x9fbbd4, 0xadc8de, 0xbcd4e6, 0xc9deec, 0xd5e6f1];

/** The frozen surface, the same size and place as the water texture it stands in for. */
export function pondIceRaster(): Raster {
  const h = WATER_BOTTOM - FAR_SHORE_Y;
  const r = new Raster(W, h);
  const rnd = mulberry32(6060);
  for (let y = 0; y < h; y++) {
    const t = (y / h) * (ICE_RAMP.length - 1);
    for (let x = 0; x < W; x++) r.set(x, y, rampDither(ICE_RAMP, t, x, y));
  }
  // Snow lying on the ice in flat drifts (wider far away looks smaller: the sampling is squeezed with distance).
  for (let y = 0; y < h; y++) {
    const squeeze = 1 + 2.2 * (1 - y / h);
    for (let x = 0; x < W; x++) {
      const lies = (yy: number) => 0.7 * valueNoise((x * squeeze) / 34, (yy * squeeze) / 6) + 0.3 * valueNoise((x * squeeze) / 12, (yy * squeeze) / 3);
      const d = lies(y);
      if (d > 0.64) r.set(x, y, lies(y - 1) <= 0.64 ? 0xffffff : 0xeaf2f9);
      else if (d > 0.6) r.set(x, y, 0xdce8f3);
    }
  }
  // Glossy streaks where the wind swept it bare, and a few thin cracks.
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd() * W);
    const y = Math.floor(rnd() * h);
    const len = 3 + Math.floor(rnd() * 10);
    for (let k = 0; k < len; k++) r.set(x + k, y, 0xe8f4fc);
  }
  for (let i = 0; i < 16; i++) {
    let x = rnd() * W;
    let y = 30 + rnd() * (h - 40);
    const dir = rnd() < 0.5 ? -1 : 1;
    const len = 12 + Math.floor(rnd() * 34);
    for (let k = 0; k < len; k++) {
      x += dir;
      if (rnd() < 0.35) y += rnd() < 0.5 ? -1 : 1;
      r.set(x, y, 0x7f9dbc);
      r.set(x, y + 1, 0xf2f9ff, 150);
    }
  }
  return r;
}

/** The warm patch: open dark water with a soft, wet rim. Its own picture, above the sky's glow on the ice, so it stays dark. */
export function warmPatchRaster(): Raster {
  const { rx, ry } = WARM_PATCH;
  const r = new Raster(rx * 2 + 14, ry * 2 + 10);
  const cx = r.width / 2;
  const cy = r.height / 2;
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + 0.22 * (drift(x * 3, y * 5) - 0.5);
      if (d < 0.85) r.set(x, y, hash(x, y) > 0.95 ? 0x6fa0a8 : d < 0.55 ? 0x1c344e : 0x2c5068);
      else if (d < 1.1) r.set(x, y, 0x78a0b8);
      else if (d < 1.3 && hash(x, y) > 0.4) r.set(x, y, 0xf4faff);
    }
  }
  return r;
}

/** A drilled hole: dark water in a rim of broken slush, with a little red-flagged peg stuck beside it so it reads from the dock. */
export const HOLE_SIZE = { w: 36, h: 26, cx: 15, cy: 18 };
export function holeRaster(): Raster {
  const { w, h, cx, cy } = HOLE_SIZE;
  const r = new Raster(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot((x - cx) / 13, (y - cy) / 6.5) + 0.14 * (hash(x, y) - 0.5);
      if (d < 0.62) r.set(x, y, y < cy - 1 ? 0x16263c : 0x23405e);
      else if (d < 0.74) r.set(x, y, y < cy ? 0x2c4a68 : 0x5a86a8);
      else if (d < 1) r.set(x, y, hash(x, y) > 0.4 ? 0xffffff : 0xdce8f4);
      else if (d < 1.2) r.set(x, y, 0x8ca8c6);
    }
  }
  r.set(cx - 4, cy + 1, 0x9fd0e8);
  r.set(cx - 3, cy + 1, 0x9fd0e8);
  // The peg and its flag.
  r.rect(cx + 14, cy - 14, 2, 17, 0x5c3a22);
  r.rect(cx + 16, cy - 14, 5, 3, 0xd8483c);
  r.rect(cx + 16, cy - 11, 3, 2, 0xa8322c);
  r.rect(cx + 13, cy + 3, 5, 1, 0x8ca8c6);
  return r;
}

/** Pajkel's snowman: three balls, a carrot, coal, twig arms and a red scarf. */
export const SNOWMAN: Sprite = sprite(
  `
  .......kkkk.......
  .......kkkk.......
  .....kkkkkkkk.....
  ......wwwwww......
  .....wwewwewww....
  .....wwwooowww....
  .....wwewwwwww....
  ......wweeeww.....
  .....rrrrrrrr.....
  t...wwwwrrwwww...t
  .t.wwwwwwwwwwww.t.
  ..twwwwwkwwwwwwt..
  ...wwwwwwwwwwww...
  ...wwwwwkwwwwwww..
  ....swwwwwwwwws...
  ...wwwwwwwwwwwww..
  ..wwwwwwwkwwwwwww.
  .wwwwwwwwwwwwwwwww
  .wwwwwwwwwwwwwwwws
  .swwwwwwwwwwwwwwss
  ..sswwwwwwwwwwsss.
  ....sssssssssss...
`,
  { w: 0xf4f8fd, s: 0xbccde0, k: PAL.outline, e: PAL.outline, o: 0xe8822c, r: 0xc8443c, t: 0x5c3a22 },
);

/** A steel thermos with its cup off. */
export const THERMOS: Sprite = sprite(
  `
  .kkkk.....
  .krrk.....
  kkkkkk....
  kgGggk....
  kgGggk....
  krrrrk....
  krrrrk.kk.
  kgGggkkrrk
  kgGggkkrrk
  kkkkkk.kk.
`,
  { k: PAL.outline, g: 0x9aa8b4, G: 0xdce6ee, r: 0xc8443c },
);
