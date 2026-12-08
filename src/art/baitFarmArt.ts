import { Pix } from './characters';
import { bedFrame, WORM_LEVELS, type WormSoil } from './glasshouseArt';
import { BOX_SIZE, TANK_SIZE } from './glasshouseLayout';
import { PAL } from './palette';
import { type Sprite } from './pixelGrid';
import { mulberry32 } from './raster';

/**
 * Pure art for the bait farm (slice 49): the maggot fly box (a wooden box with a mesh lid, scraps and maggots inside), the live-bait tank (a
 * glass tank on a wooden stand with gravel, weed and an air stone) and the tiny fish that swim in it. The flies and the bubbles are animated
 * by the scene as little squares; the pictures here are still.
 */

const MAGGOT_COUNT = [0, 8, 18, 32];

/** The fly box's soil: bare (no scraps), rich (scraps in) or wet (misted), with `level` (0..3) maggots, under a mesh lid. */
export function flyBoxSprite(soil: WormSoil, level: number): Sprite {
  const p = new Pix(BOX_SIZE.w, BOX_SIZE.h);
  const b = bedFrame(p, BOX_SIZE.w, BOX_SIZE.h);
  const rnd = mulberry32(31 + soil.length);
  p.rect(b.x, b.y, b.w, b.h, soil === 'bare' ? PAL.woodDark : PAL.woodDeep);
  for (let i = 0; i < b.w * b.h * 0.05; i++) p.set(b.x + rnd() * b.w, b.y + rnd() * b.h, soil === 'wet' ? PAL.outlineSoft : PAL.wood);
  if (soil !== 'bare') {
    // Fish scraps: pale bones, pink bits and a few leaves.
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(b.x + 6 + rnd() * (b.w - 16));
      const y = Math.floor(b.y + 4 + rnd() * (b.h - 12));
      if (k % 3 === 0) {
        p.rect(x, y, 4, 1, PAL.whiteShade);
        p.set(x, y - 1, PAL.whiteShade);
        p.set(x + 3, y + 1, PAL.whiteShade);
      } else if (k % 3 === 1) p.rect(x, y, 3, 2, PAL.pink);
      else p.rect(x, y, 2, 2, PAL.leafDark);
    }
  }
  // Maggots: short pale grubs, a darker head.
  const m = mulberry32(77);
  const n = MAGGOT_COUNT[Math.max(0, Math.min(WORM_LEVELS - 1, Math.floor(level)))];
  for (let i = 0; i < n; i++) {
    const x = Math.floor(b.x + 5 + m() * (b.w - 16));
    const y = Math.floor(b.y + 3 + m() * (b.h - 10));
    p.rect(x, y, 3, 1, PAL.cream);
    p.set(x + 3, y, PAL.sandDark);
    if (i % 4 === 0) p.set(x + 1, y + 1, PAL.sandLight);
  }
  // The mesh lid: a crossing grid of grey wire over the soil, a wooden frame round it and a little knob.
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if ((x + y) % 6 === 0 || (x - y + 600) % 6 === 0) p.set(x, y, (x + y) % 12 === 0 ? PAL.stoneLight : PAL.stone);
  p.rect(b.x - 1, b.y - 1, b.w + 2, 2, PAL.stoneLight);
  p.rect(b.x - 1, b.y + b.h - 1, b.w + 2, 1, PAL.stoneDark);
  p.rect(b.x - 1, b.y - 1, 2, b.h + 2, PAL.stone);
  p.rect(b.x + b.w - 1, b.y - 1, 2, b.h + 2, PAL.stoneDark);
  p.rect(Math.round(BOX_SIZE.w / 2) - 5, b.y + 1, 10, 4, PAL.woodLight);
  p.rect(Math.round(BOX_SIZE.w / 2) - 5, b.y + 1, 10, 1, PAL.woodHi);
  return p.outline().done();
}

/** The tank: `low` water (needs topping up) or `full`. 324 x 140; the water is x 10..313, y `TANK_WATER_TOP` on, down to the gravel. */
export type TankWater = 'low' | 'full';
export const TANK_GLASS = { x: 8, y: 4, w: 308, h: 116 };
export const TANK_WATER_FULL = 14;
export const TANK_WATER_LOW = 32;
/** Where the air stone sits (px from the tank's top-left), for the bubbles. */
export const TANK_STONE = { x: 286, y: 104 };

export function tankSprite(water: TankWater): Sprite {
  const p = new Pix(TANK_SIZE.w, TANK_SIZE.h);
  const g = TANK_GLASS;
  const rnd = mulberry32(49 + (water === 'low' ? 1 : 0));
  const top = g.y + (water === 'low' ? TANK_WATER_LOW : TANK_WATER_FULL);
  const floor = g.y + g.h;
  // The water: lighter at the top, deeper below, in bands with a few dithered pixels between.
  const bands = [PAL.shallow3, PAL.shallow2, PAL.shallow1, PAL.shallow0, PAL.deep2];
  const h = floor - top;
  for (let y = top; y < floor; y++) {
    const t = ((y - top) / h) * (bands.length - 0.001);
    const i = Math.floor(t);
    for (let x = g.x + 2; x < g.x + g.w - 2; x++) p.set(x, y, t - i > 0.7 && rnd() < (t - i - 0.7) * 2.5 ? bands[Math.min(bands.length - 1, i + 1)] : bands[i]);
  }
  // The surface: a foam line, and a light streak running down the glass.
  p.rect(g.x + 2, top, g.w - 4, 1, PAL.foam);
  for (let x = g.x + 6; x < g.x + g.w - 8; x += 7) p.set(x, top + 1, PAL.foam);
  for (let y = top + 3; y < floor - 14; y++) p.set(g.x + 8 + Math.floor((y - top) * 0.15), y, PAL.foam);
  // Gravel along the bottom, a rock and a few weeds.
  p.rect(g.x + 2, floor - 11, g.w - 4, 11, PAL.sandDark);
  for (let i = 0; i < g.w * 11 * 0.35; i++) p.set(g.x + 2 + rnd() * (g.w - 4), floor - 11 + rnd() * 11, [PAL.sand, PAL.sandLight, PAL.stone, PAL.woodLight][Math.floor(rnd() * 4)]);
  p.ell(g.x + 60, floor - 12, 11, 6, PAL.stoneDark);
  p.ell(g.x + 58, floor - 14, 8, 4, PAL.stone);
  p.set(g.x + 54, floor - 16, PAL.stoneLight);
  for (const [wx, len] of [[g.x + 112, 40], [g.x + 118, 52], [g.x + 214, 46], [g.x + 221, 36], [g.x + 38, 30]] as const) {
    for (let i = 0; i < len; i++) {
      const sway = Math.round(Math.sin(i * 0.22 + wx) * 2);
      p.set(wx + sway, floor - 12 - i, i % 5 === 4 ? PAL.leafLight : PAL.leaf);
      p.set(wx + sway + 1, floor - 12 - i, PAL.leafDark);
    }
  }
  // The air stone and its tube coming down the right side.
  p.rect(g.x + g.w - 22, floor - 13, 8, 4, PAL.stoneLight);
  p.rect(g.x + g.w - 22, floor - 10, 8, 1, PAL.stone);
  for (let y = g.y - 2; y < floor - 12; y++) p.set(g.x + g.w - 10, y, PAL.stoneDark);
  // The glass: a pale rim with a lit left edge, a top frame and corner posts.
  p.rect(g.x - 2, g.y - 2, g.w + 4, 3, PAL.whiteShade);
  p.rect(g.x - 2, g.y - 2, g.w + 4, 1, PAL.white);
  p.rect(g.x - 2, floor, g.w + 4, 3, PAL.whiteShade);
  p.rect(g.x - 2, g.y - 2, 3, g.h + 5, PAL.whiteShade);
  p.rect(g.x - 2, g.y - 2, 1, g.h + 5, PAL.white);
  p.rect(g.x + g.w - 1, g.y - 2, 3, g.h + 5, PAL.stone);
  p.rect(g.x + g.w + 1, g.y - 2, 1, g.h + 5, PAL.stoneDark);
  p.rect(g.x - 2, floor + 2, g.w + 4, 1, PAL.stoneDark);
  // The wooden stand under it.
  p.rect(g.x - 4, floor + 3, g.w + 8, 6, PAL.woodLight);
  p.rect(g.x - 4, floor + 3, g.w + 8, 1, PAL.woodHi);
  p.rect(g.x - 4, floor + 9, g.w + 8, 8, PAL.woodDark);
  p.rect(g.x - 4, floor + 16, g.w + 8, 1, PAL.woodDeep);
  for (let x = 24; x < TANK_SIZE.w - 20; x += 62) p.rect(x, floor + 10, 1, 6, PAL.woodDeep);
  return p.outline().done();
}

// ---- The tiny fish that swim in it -------------------------------------------------------------------

/** The colours of a tank fish: body, belly, fins. */
const TANK_COLOURS: Record<string, { body: number; belly: number; fin: number }> = {
  roach: { body: PAL.stoneLight, belly: PAL.white, fin: PAL.red },
  rudd: { body: PAL.strawDark, belly: PAL.strawLight, fin: PAL.redLight },
  bleak: { body: PAL.shallow3, belly: PAL.white, fin: PAL.whiteShade },
};

/** A fish of the tank, 11 x 6, swimming to the right (the scene flips it). Any other species is drawn like a roach. */
export function tankFishSprite(speciesId: string): Sprite {
  const c = TANK_COLOURS[speciesId] ?? TANK_COLOURS.roach;
  const p = new Pix(11, 6);
  p.rect(2, 1, 6, 3, c.body);
  p.rect(1, 2, 8, 1, c.body);
  p.rect(2, 3, 6, 1, c.belly);
  p.rect(3, 4, 4, 1, c.belly);
  p.rect(0, 1, 2, 4, c.fin);
  p.set(2, 2, c.fin);
  p.rect(4, 0, 2, 1, c.fin);
  p.rect(4, 4, 2, 1, c.fin);
  p.set(8, 2, PAL.outline);
  p.set(9, 3, c.belly);
  return p.done();
}

/** A fry, 4 x 2: a grain with an eye. */
export function frySprite(): Sprite {
  const p = new Pix(4, 2);
  p.rect(0, 0, 3, 2, PAL.stoneLight);
  p.set(0, 0, PAL.whiteShade);
  p.set(3, 0, PAL.outline);
  p.set(3, 1, PAL.whiteShade);
  return p.done();
}

/** A bubble, 3 x 3: a pale ring. */
export function bubbleSprite(): Sprite {
  const p = new Pix(3, 3);
  p.set(1, 0, PAL.foam);
  p.set(0, 1, PAL.foam);
  p.set(2, 1, PAL.white);
  p.set(1, 2, PAL.shallow3);
  return p.done();
}
