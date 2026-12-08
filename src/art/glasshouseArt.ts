import { Pix } from './characters';
import { BOX_SIZE, FLOOR_TOP, GH_H, GH_W, PLOT_SIZE } from './glasshouseLayout';
import { PAL } from './palette';
import { TRANSPARENT, sprite, type Sprite } from './pixelGrid';
import { Raster, mulberry32 } from './raster';
import type { Box } from './campLayout';

/**
 * Pure art for the glasshouse (slice 47), drawn with the same pixel pipeline as the camp: the HUD button's icon (18 x 18), the interior
 * backdrop (a white-framed glass wall with a bench of pots, a flagstone floor), the soil of a corn plot and of the worm box, the corn in
 * four stages, the worms, and the little icons for the tools and for what a bed needs. The glass panes are transparent: the scene puts the
 * sky (from `dayLook`) behind them. Contact sheet: /dev/glasshouse-sheet.html.
 */

const PINK_DARK = 0xc4607e;
const PINK_LIGHT = 0xffc2d2;
const FRAME_DARK = 0x8d8a92;

// ---- The HUD button icon (18 x 18) ----------------------------------------------------------------

export const HUD_ICON_SIZE = { w: 18, h: 18 };

/** A tiny glasshouse for the lake's top right corner: a glass gable on a wooden sill, a green plant and a pink flower inside. */
export function glasshouseHudSprite(): Sprite {
  const grid = sprite(
    `
    ................
    .......WW.......
    ......WggW......
    .....WgggGW.....
    ....WgggggGW....
    ...WgggggggGW...
    ..WWWWWWWWWWWW..
    ..WgggWggWgggW..
    ..WgLgWggWgpgW..
    ..WLLLWggWLLgW..
    ..WLLLWggWLLLW..
    ..WWWWWWWWWWWW..
    ..DDDDDDDDDDDD..
    ..dddddddddddd..
    ................
    ................
    `,
    { W: PAL.white, g: PAL.foam, G: PAL.shallow3, L: PAL.leaf, p: PAL.pink, D: PAL.woodLight, d: PAL.wood },
  );
  const p = new Pix(HUD_ICON_SIZE.w, HUD_ICON_SIZE.h);
  p.blit(grid, 1, 1);
  return p.outline().done();
}

// ---- Small outlined icons (16 x 16): tools and what a bed needs -----------------------------------------

/** A 14 x 14 painter finished with a 1 px outline, like the shop icons (16 x 16 in all). */
function icon14(draw: (p: Pix) => void): Sprite {
  const p = new Pix(16, 16);
  const inner = new Pix(14, 14);
  draw(inner);
  p.blit(inner.done(), 1, 1);
  return p.outline().done();
}

/** The hoe: a long wooden handle rising to the right and a flat grey blade at the top. */
export function hoeIconSprite(): Sprite {
  return icon14((p) => {
    for (let i = 0; i < 10; i++) {
      p.set(1 + i, 12 - i, PAL.wood);
      p.set(2 + i, 12 - i, PAL.woodLight);
    }
    p.rect(7, 1, 6, 2, PAL.stoneLight);
    p.rect(7, 3, 6, 1, PAL.stone);
    p.rect(11, 4, 2, 2, PAL.stoneDark);
    p.set(7, 1, PAL.white);
  });
}

/** The watering can: a blue can with a lit left edge, a handle, a long spout and a rose with drops. */
export function canIconSprite(): Sprite {
  return icon14((p) => {
    p.rect(2, 5, 7, 7, PAL.shallow1);
    p.rect(2, 5, 1, 7, PAL.shallow3);
    p.rect(8, 5, 1, 7, PAL.deep2);
    p.rect(2, 4, 7, 1, PAL.deep2);
    p.rect(2, 11, 7, 1, PAL.deep1);
    p.line(9, 9, 12, 4, PAL.stoneLight);
    p.line(10, 9, 13, 4, PAL.stone);
    p.rect(11, 2, 3, 2, PAL.foam);
    p.set(13, 0, PAL.shallow3);
    p.set(11, 0, PAL.shallow3);
    // The handle on the left.
    p.line(1, 6, 0, 8, PAL.stone);
    p.set(0, 9, PAL.stone);
    p.set(1, 10, PAL.stone);
  });
}

/** The harvest basket: a woven basket with golden ears of corn and green husks standing out of it. */
export function harvestIconSprite(): Sprite {
  return icon14((p) => {
    for (const [x, top] of [[3, 2], [6, 0], [9, 3]] as const) {
      p.rect(x, top + 2, 3, 6, PAL.gold);
      p.rect(x, top + 2, 1, 6, PAL.strawLight);
      p.rect(x + 2, top + 3, 1, 5, PAL.strawDark);
      p.rect(x, top, 3, 2, PAL.leafLight);
    }
    p.rect(1, 8, 12, 5, PAL.woodLight);
    for (let y = 8; y < 13; y++) for (let x = 1; x < 13; x++) if ((x + y) % 2 === 0) p.set(x, y, PAL.wood);
    p.rect(1, 8, 12, 1, PAL.woodHi);
  });
}

/** A water drop (10 x 12 with its outline), for a bed that needs water. */
export function dropSprite(): Sprite {
  const grid = sprite(
    `
    ...BB...
    ...BB...
    ..BLBB..
    ..BLBB..
    .BBLBBB.
    .BFLBBB.
    .BFBBBD.
    .BBBBBD.
    ..BBBD..
    ...DD...
    `,
    { B: PAL.shallow1, L: PAL.shallow3, F: PAL.foam, D: PAL.deep2 },
  );
  const p = new Pix(10, 12);
  p.blit(grid, 1, 1);
  return p.outline().done();
}

/** A four-point gold sparkle (13 x 13), for a ripe bed. */
export function sparkleSprite(): Sprite {
  const p = new Pix(13, 13);
  for (let i = 0; i <= 5; i++) {
    p.set(6, 1 + i, i > 3 ? PAL.gold : PAL.strawLight);
    p.set(6, 11 - i, i > 3 ? PAL.gold : PAL.strawLight);
    p.set(1 + i, 6, i > 3 ? PAL.gold : PAL.strawLight);
    p.set(11 - i, 6, i > 3 ? PAL.gold : PAL.strawLight);
  }
  p.rect(5, 5, 3, 3, PAL.gold);
  p.set(6, 6, PAL.white);
  p.set(5, 5, PAL.strawLight);
  p.set(8, 8, PAL.strawDark);
  p.set(3, 3, PAL.strawLight);
  p.set(9, 3, PAL.strawLight);
  p.set(3, 9, PAL.gold);
  p.set(9, 9, PAL.gold);
  return p.outline().done();
}

// ---- Corn (24 x 40, feet at the bottom middle) ----------------------------------------------------------

export const CORN_SIZE = { w: 24, h: 40 };
export const CORN_STAGES = 4;

/** A drooping blade of leaf from (x0, y0) bending through (x1, y1) to (x2, y2), two pixels thick. */
function blade(p: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, col: number, hi: number): void {
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2;
    p.set(x, y, col);
    p.set(x, y + 1, i % 3 === 0 ? hi : col);
  }
}

/** The tall corn plant of stages 2 and 3 (`ripe`: a golden-brown tassel and two fat cobs in husks). `feet` is the bottom row of the stalk. */
function tallCorn(p: Pix, cx: number, feet: number, ripe: boolean): void {
  const top = feet - 26;
  // The stalk: a thick two-tone pole with a joint every few rows.
  p.rect(cx - 1, top, 3, feet - top, PAL.leaf);
  p.rect(cx - 1, top, 1, feet - top, PAL.leafLight);
  p.rect(cx + 1, top, 1, feet - top, PAL.leafDark);
  for (let y = top + 5; y < feet - 2; y += 6) p.rect(cx - 1, y, 3, 1, PAL.leafDark);
  // Long leaves in alternating pairs, the lower ones longest, arching up and out and drooping at the tips.
  for (let k = 0; k < 4; k++) {
    const y = feet - 4 - k * 6;
    const len = k === 0 ? 10 : k === 3 ? 7 : 8;
    blade(p, cx - 1, y, cx - 1 - len, y - 8, cx - 2 - len, y - 1, k % 2 ? PAL.leaf : PAL.leafLight, PAL.leafHi);
    blade(p, cx + 2, y - 3, cx + 2 + len, y - 11, cx + 3 + len, y - 4, k % 2 ? PAL.leafLight : PAL.leaf, PAL.leafHi);
  }
  // The tassel: a little fan of spikes on top of the stalk.
  const [spike, spikeHi] = ripe ? [PAL.strawDark, PAL.woodLight] : [PAL.leafLight, PAL.leafHi];
  p.rect(cx, top - 5, 1, 5, spike);
  p.line(cx, top - 1, cx - 4, top - 6, spike);
  p.line(cx + 1, top - 1, cx + 5, top - 6, spike);
  p.line(cx, top - 2, cx - 2, top - 8, spike);
  p.line(cx + 1, top - 2, cx + 3, top - 8, spike);
  p.set(cx, top - 6, spikeHi);
  p.set(cx - 4, top - 6, spikeHi);
  p.set(cx + 5, top - 6, spikeHi);
  if (!ripe) return;
  // Two big cobs with husks that stick out: one low on the left, one higher on the right.
  for (const [ex, ey, dir] of [[cx - 8, feet - 12, -1], [cx + 4, feet - 20, 1]] as const) {
    // The husk behind the cob, wide at the base and open at the tip.
    p.rect(ex - 1, ey + 8, 7, 5, PAL.leaf);
    p.rect(ex - 1, ey + 8, 7, 1, PAL.leafLight);
    p.rect(ex, ey + 12, 5, 1, PAL.leafDark);
    // The cob: fat, golden, a lit left edge, a shaded right one and a grid of kernels.
    p.rect(ex, ey, 5, 10, PAL.gold);
    p.rect(ex, ey + 1, 1, 8, PAL.strawLight);
    p.rect(ex + 4, ey + 1, 1, 9, PAL.strawDark);
    p.rect(ex + 1, ey - 1, 3, 1, PAL.gold);
    for (let y = ey + 1; y < ey + 9; y += 2) for (let x = ex + 1; x < ex + 4; x += 2) p.set(x, y, PAL.strawDark);
    // Husk leaves peeling away from the cob and a silk tuft at the tip.
    p.line(ex + (dir < 0 ? 0 : 4), ey + 9, ex + (dir < 0 ? -3 : 7), ey + 4, PAL.leafLight);
    p.line(ex + (dir < 0 ? 1 : 3), ey + 10, ex + (dir < 0 ? -2 : 6), ey + 5, PAL.leaf);
    p.set(ex + 2, ey - 2, PAL.straw);
    p.set(ex + 3, ey - 3, PAL.strawLight);
  }
}

/** One corn plant in stage 0 (a tiny sprout), 1 (knee-high), 2 (tall, a pale green tassel) or 3 (ripe: golden tassel, two fat cobs). Outlined, 24 x 40. */
export function cornSprite(stage: number): Sprite {
  const s = Math.max(0, Math.min(CORN_STAGES - 1, Math.floor(stage)));
  const p = new Pix(CORN_SIZE.w, CORN_SIZE.h);
  const cx = 12;
  const feet = CORN_SIZE.h - 2;
  // A little mound of earth at the foot.
  p.rect(cx - 4, feet, 8, 1, PAL.woodDark);
  p.rect(cx - 3, feet - 1, 6, 1, PAL.wood);
  p.rect(cx - 2, feet - 2, 4, 1, PAL.woodLight);
  if (s === 0) {
    // Two small, round seed leaves on a short stem.
    p.rect(cx, feet - 5, 1, 4, PAL.leafLight);
    p.rect(cx - 4, feet - 7, 4, 2, PAL.leaf);
    p.rect(cx - 3, feet - 8, 3, 1, PAL.leafLight);
    p.rect(cx + 1, feet - 8, 4, 2, PAL.leaf);
    p.rect(cx + 1, feet - 9, 3, 1, PAL.leafLight);
    p.set(cx - 4, feet - 5, PAL.leafDark);
    p.set(cx + 4, feet - 6, PAL.leafDark);
  } else if (s === 1) {
    // A knee-high plant: a short stalk with four arching leaves and a little spear of new growth.
    const top = feet - 12;
    p.rect(cx - 1, top, 2, 12, PAL.leaf);
    p.rect(cx - 1, top, 1, 12, PAL.leafLight);
    p.rect(cx, top - 3, 1, 3, PAL.leafHi);
    blade(p, cx - 1, feet - 3, cx - 7, feet - 9, cx - 9, feet - 5, PAL.leaf, PAL.leafHi);
    blade(p, cx + 1, feet - 4, cx + 8, feet - 10, cx + 10, feet - 6, PAL.leafLight, PAL.leafHi);
    blade(p, cx - 1, feet - 8, cx - 6, feet - 15, cx - 8, feet - 11, PAL.leafLight, PAL.leafHi);
    blade(p, cx + 1, feet - 9, cx + 6, feet - 16, cx + 8, feet - 12, PAL.leaf, PAL.leafHi);
  } else tallCorn(p, cx, feet - 2, s === 3);
  return p.outline().done();
}

// ---- Soil: the corn plot (152 x 84) and the worm box (324 x 72) ----------------------------------------

export type SoilState = 'hard' | 'dug' | 'wet';

/** The wooden frame of a raised bed with soil room inside: returns the soil's box (x, y, w, h). */
export function bedFrame(p: Pix, w: number, h: number): Box {
  const side = 6;
  const top = 6;
  const front = 12;
  p.rect(0, 0, w, h, PAL.wood);
  // The top rim lit, the side rims plain, the front face darker with plank lines.
  p.rect(0, 0, w, top, PAL.woodLight);
  p.rect(0, 0, w, 1, PAL.woodHi);
  p.rect(0, h - front, w, front, PAL.woodDark);
  p.rect(0, h - front, w, 1, PAL.wood);
  for (let x = 20; x < w; x += 38) p.rect(x, h - front + 1, 1, front - 1, PAL.woodDeep);
  p.rect(0, h - 2, w, 2, PAL.woodDeep);
  p.rect(0, top, side, h - top - front, PAL.wood);
  p.rect(w - side, top, side, h - top - front, PAL.woodDark);
  const soil = { x: side, y: top, w: w - side * 2, h: h - top - front };
  return soil;
}

function fillSoil(p: Pix, b: Box, state: SoilState, seed: number): void {
  const rnd = mulberry32(seed);
  if (state === 'hard') {
    p.rect(b.x, b.y, b.w, b.h, PAL.sandDark);
    for (let i = 0; i < b.w * b.h * 0.1; i++) p.set(b.x + rnd() * b.w, b.y + rnd() * b.h, rnd() < 0.75 ? PAL.sand : PAL.sandLight);
    for (let i = 0; i < b.w * b.h * 0.025; i++) p.set(b.x + rnd() * b.w, b.y + rnd() * b.h, PAL.woodLight);
    // Cracks and a few pebbles.
    for (let k = 0; k < 5; k++) {
      let x = b.x + 8 + rnd() * (b.w - 24);
      let y = b.y + 6 + rnd() * (b.h - 18);
      for (let i = 0; i < 9; i++) {
        p.set(x, y, PAL.woodLight);
        x += rnd() < 0.7 ? 1 : 0;
        y += rnd() < 0.55 ? 1 : 0;
      }
    }
    for (let k = 0; k < 4; k++) {
      const x = Math.floor(b.x + 6 + rnd() * (b.w - 14));
      const y = Math.floor(b.y + 4 + rnd() * (b.h - 10));
      p.rect(x, y, 3, 2, PAL.stone);
      p.set(x, y, PAL.stoneLight);
      p.rect(x + 1, y + 2, 2, 1, PAL.stoneDark);
    }
    return;
  }
  const wet = state === 'wet';
  const ridge = wet ? PAL.woodDark : PAL.wood;
  const ridgeLit = wet ? PAL.wood : PAL.woodLight;
  const furrow = wet ? PAL.woodDeep : PAL.woodDark;
  p.rect(b.x, b.y, b.w, b.h, furrow);
  // Furrows: a lit ridge, then a dark trough, every 11 px.
  for (let y = b.y + 2; y < b.y + b.h - 2; y += 11) {
    p.rect(b.x, y, b.w, 4, ridge);
    p.rect(b.x, y, b.w, 1, ridgeLit);
    p.rect(b.x, y + 4, b.w, 1, wet ? PAL.outlineSoft : PAL.woodDeep);
  }
  for (let i = 0; i < b.w * b.h * 0.035; i++) p.set(b.x + rnd() * b.w, b.y + rnd() * b.h, rnd() < 0.5 ? ridgeLit : furrow);
  if (wet) for (let i = 0; i < 14; i++) p.set(b.x + rnd() * b.w, b.y + 2 + Math.floor(rnd() * ((b.h - 4) / 11)) * 11, rnd() < 0.5 ? PAL.shallow3 : PAL.shallow2);
}

/** A raised corn plot with its soil: hard (not hoed), dug (hoed, dry) or wet (watered). */
export function soilPlotSprite(state: SoilState): Sprite {
  const p = new Pix(PLOT_SIZE.w, PLOT_SIZE.h);
  const soil = bedFrame(p, PLOT_SIZE.w, PLOT_SIZE.h);
  fillSoil(p, soil, state, 11 + state.length);
  // A shadow of the frame on the soil's top and left edge.
  p.rect(soil.x, soil.y, soil.w, 1, PAL.woodDeep);
  p.rect(soil.x, soil.y, 1, soil.h, PAL.woodDeep);
  return p.outline().done();
}

/** The worm box's soil: bare (no compost yet), rich (compost dug in) or wet (watered). */
export type WormSoil = 'bare' | 'rich' | 'wet';
export const WORM_LEVELS = 4;
const WORM_COUNT = [0, 4, 9, 16];

function wiggle(p: Pix, x: number, y: number, len: number, phase: number): void {
  for (let i = 0; i < len; i++) {
    const yy = y + Math.round(Math.sin(i * 0.95 + phase) * 1.3);
    p.set(x + i, yy, i > len - 3 ? PINK_DARK : PAL.pink);
    p.set(x + i, yy + 1, i % 3 === 1 ? PINK_LIGHT : PINK_DARK);
  }
}

/** The worm box: a wide wooden box of dark soil with `level` (0..3) worms coming up: none, a few, many, a squirming crowd. */
export function wormBedSprite(soil: WormSoil, level: number): Sprite {
  const p = new Pix(BOX_SIZE.w, BOX_SIZE.h);
  const b = bedFrame(p, BOX_SIZE.w, BOX_SIZE.h);
  const rnd = mulberry32(5 + soil.length);
  const base = soil === 'bare' ? PAL.sandDark : soil === 'rich' ? PAL.woodDark : PAL.woodDeep;
  p.rect(b.x, b.y, b.w, b.h, base);
  const speck = soil === 'bare' ? [PAL.sand, PAL.sandLight, PAL.woodLight] : soil === 'rich' ? [PAL.wood, PAL.woodDeep, PAL.woodLight] : [PAL.outlineSoft, PAL.wood, PAL.woodDark];
  for (let i = 0; i < b.w * b.h * 0.07; i++) p.set(b.x + rnd() * b.w, b.y + rnd() * b.h, speck[Math.floor(rnd() * speck.length)]);
  if (soil !== 'bare') {
    // Compost: bits of leaf and little fish bones in the soil.
    for (let k = 0; k < 16; k++) {
      const x = Math.floor(b.x + 4 + rnd() * (b.w - 10));
      const y = Math.floor(b.y + 3 + rnd() * (b.h - 8));
      if (k % 3 === 0) {
        p.rect(x, y, 3, 1, PAL.whiteShade);
        p.set(x, y - 1, PAL.whiteShade);
        p.set(x + 2, y + 1, PAL.whiteShade);
      } else p.rect(x, y, 2, 2, k % 2 ? PAL.leafDark : PAL.leaf);
    }
  } else {
    for (let k = 0; k < 4; k++) {
      const x = Math.floor(b.x + 6 + rnd() * (b.w - 14));
      const y = Math.floor(b.y + 4 + rnd() * (b.h - 10));
      p.rect(x, y, 3, 2, PAL.stone);
      p.set(x, y, PAL.stoneLight);
    }
  }
  p.rect(b.x, b.y, b.w, 1, PAL.woodDeep);
  p.rect(b.x, b.y, 1, b.h, PAL.woodDeep);
  const n = WORM_COUNT[Math.max(0, Math.min(WORM_LEVELS - 1, Math.floor(level)))];
  const w = mulberry32(99);
  for (let i = 0; i < n; i++) wiggle(p, Math.floor(b.x + 6 + w() * (b.w - 24)), Math.floor(b.y + 6 + w() * (b.h - 14)), 7 + Math.floor(w() * 4), w() * 6);
  return p.outline().done();
}

// ---- The interior ---------------------------------------------------------------------------------------

const BENCH_Y = 236;
const WALL = { x0: 14, x1: 346, y0: 16, y1: 232 };
const COLS = 4;
const ROWS = 3;

/** A terracotta pot with a plant: `kind` 0 leafy bush, 1 pink flowers, 2 spiky leaves, 3 golden flowers, 4 blue flowers. */
function pottedPlant(r: Raster, cx: number, baseY: number, kind: number): void {
  const px = Pix;
  const p = new px(26, 40);
  const x = 13;
  // The pot at the bottom (14 wide, 11 tall), a rim on top.
  p.rect(x - 6, 30, 13, 9, PAL.shirtLight);
  p.rect(x - 6, 30, 13, 2, PAL.redLight);
  p.rect(x - 5, 32, 11, 1, PAL.shirt);
  p.rect(x + 3, 33, 4, 6, PAL.shirt);
  p.rect(x - 5, 38, 11, 1, PAL.shirtDark);
  p.rect(x - 7, 29, 15, 2, PAL.redLight);
  p.rect(x - 7, 30, 15, 1, PAL.shirt);
  switch (kind % 5) {
    case 0:
      p.ell(x, 20, 9, 8, PAL.leaf);
      p.ell(x - 2, 18, 6, 5, PAL.leafLight);
      p.set(x - 4, 15, PAL.leafHi);
      p.set(x - 3, 16, PAL.leafHi);
      p.set(x + 3, 21, PAL.leafDark);
      break;
    case 1:
      p.rect(x - 1, 14, 2, 15, PAL.leafDark);
      p.ell(x - 5, 22, 4, 3, PAL.leaf);
      p.ell(x + 5, 21, 4, 3, PAL.leafLight);
      for (const [fx, fy] of [[x - 4, 10], [x + 2, 8], [x, 14], [x + 5, 14]]) {
        p.rect(fx - 1, fy - 1, 3, 3, PAL.pink);
        p.set(fx, fy, PAL.gold);
      }
      break;
    case 2:
      for (const [bx, top] of [[x - 5, 14], [x - 2, 4], [x + 1, 8], [x + 4, 12]]) {
        p.rect(bx, top, 2, 29 - top, PAL.leafDark);
        p.rect(bx, top, 1, 29 - top, PAL.leaf);
        p.set(bx, top - 1, PAL.leafLight);
      }
      break;
    case 3:
      p.rect(x - 1, 12, 2, 17, PAL.leaf);
      p.ell(x - 5, 23, 4, 2, PAL.leafLight);
      for (const [fx, fy] of [[x - 4, 9], [x + 3, 6], [x + 1, 15]]) {
        p.rect(fx - 2, fy - 2, 5, 5, PAL.gold);
        p.rect(fx - 1, fy - 1, 3, 3, PAL.strawDark);
        p.set(fx, fy, PAL.red);
      }
      break;
    default:
      p.rect(x - 1, 13, 2, 16, PAL.leafDark);
      p.ell(x + 4, 22, 4, 3, PAL.leaf);
      for (const [fx, fy] of [[x - 3, 8], [x + 3, 10], [x - 1, 14]]) {
        p.rect(fx - 1, fy - 2, 3, 5, PAL.blueFlower);
        p.rect(fx - 2, fy - 1, 5, 3, PAL.blueFlower);
        p.set(fx, fy, PAL.white);
      }
  }
  r.blit(p.outline().done(), cx - 13, baseY - 40);
}

/** A hanging basket on two ropes from the roof beam with trailing leaves and a few flowers (the bowl hangs `BASKET_Y` px down). */
const BASKET_Y = 74;
function hangingBasket(r: Raster, cx: number, flower: number): void {
  const rope = PAL.sandDark;
  for (let y = 16; y < BASKET_Y; y++) {
    const t = (y - 16) / (BASKET_Y - 16);
    r.set(cx - 1 - Math.round(t * 11), y, rope);
    r.set(cx + 1 + Math.round(t * 11), y, rope);
  }
  // The bowl.
  const half = (y: number) => 12 - Math.floor((y * y) / 9);
  for (let y = 0; y < 8; y++) {
    r.rect(cx - half(y), BASKET_Y + y, half(y) * 2 + 1, 1, y < 2 ? PAL.woodHi : y < 5 ? PAL.woodLight : PAL.wood);
    r.set(cx - half(y) - 1, BASKET_Y + y, PAL.outline);
    r.set(cx + half(y) + 1, BASKET_Y + y, PAL.outline);
  }
  r.rect(cx - 13, BASKET_Y - 1, 27, 1, PAL.outline);
  r.rect(cx - 6, BASKET_Y + 8, 13, 1, PAL.outline);
  // Leaves heaped on top and trailing down in vines.
  const rnd = mulberry32(cx);
  for (let i = 0; i < 26; i++) {
    const x = cx - 12 + Math.floor(rnd() * 25);
    const y = BASKET_Y - 7 + Math.floor(rnd() * 8);
    r.rect(x, y, 3, 2, rnd() < 0.5 ? PAL.leaf : PAL.leafLight);
  }
  for (const [vx, len] of [[-10, 22], [-4, 30], [3, 26], [9, 18]]) {
    for (let i = 0; i < len; i++) {
      const x = cx + vx + Math.round(Math.sin(i * 0.4 + vx) * 1.5);
      r.set(x, BASKET_Y + 6 + i, i % 4 === 3 ? PAL.leafLight : PAL.leaf);
      if (i % 6 === 5) r.rect(x + 1, BASKET_Y + 6 + i, 2, 2, PAL.leafLight);
    }
  }
  for (const [fx, fy] of [[-8, -5], [0, -8], [8, -4], [-3, 10], [6, 16]]) {
    r.rect(cx + fx, BASKET_Y + fy, 3, 3, flower === 0 ? PAL.pink : PAL.gold);
    r.set(cx + fx + 1, BASKET_Y + fy + 1, PAL.white);
  }
}

/** A vertical or horizontal white frame bar, 4 px thick with a lit and a shaded edge. */
function bar(r: Raster, x: number, y: number, w: number, h: number): void {
  r.rect(x, y, w, h, PAL.whiteShade);
  if (w <= h) {
    r.rect(x, y, 1, h, PAL.white);
    r.rect(x + w - 1, y, 1, h, FRAME_DARK);
  } else {
    r.rect(x, y, w, 1, PAL.white);
    r.rect(x, y + h - 1, w, 1, FRAME_DARK);
  }
}

/**
 * The whole interior as one 360 x 640 picture: roof beam, glass wall (transparent panes: the sky shows through), side posts, the bench of
 * pots, the hanging baskets, the flagstone floor and the shadow of each bed (`beds`), and the dark strip under the tool bar.
 */
export function glasshouseBackdrop(beds: readonly Box[]): Raster {
  const r = new Raster(GH_W, GH_H);
  // The floor first (the bench and walls sit over its top edge).
  const rnd = mulberry32(2047);
  r.rect(0, FLOOR_TOP, GH_W, GH_H - FLOOR_TOP, PAL.stone);
  let y = FLOOR_TOP;
  let row = 0;
  const stones = [PAL.stoneLight, PAL.stone, PAL.whiteShade, PAL.stone];
  while (y < GH_H) {
    const h = Math.round(13 + row * 1.7);
    const w = 36 + row * 5;
    const offset = row % 2 ? Math.floor(w / 2) : 0;
    for (let x = -offset; x < GH_W; x += w) {
      const col = stones[Math.floor(rnd() * stones.length)];
      r.rect(x, y, w - 1, h - 1, col);
      r.rect(x, y, w - 1, 1, PAL.white, 90);
      r.rect(x, y + h - 2, w - 1, 1, PAL.stoneDark, 110);
      for (let k = 0; k < 3; k++) r.set(x + 2 + rnd() * (w - 5), y + 2 + rnd() * (h - 5), PAL.stoneDark, 120);
      r.rect(x + w - 1, y, 1, h, PAL.stoneDark);
    }
    r.rect(0, y + h - 1, GH_W, 1, PAL.stoneDark);
    y += h;
    row++;
  }
  // The shadow of the bench on the floor, and of each bed.
  r.rect(0, FLOOR_TOP, GH_W, 8, PAL.outline, 70);
  r.rect(0, FLOOR_TOP + 8, GH_W, 4, PAL.outline, 35);
  for (const b of beds) {
    r.rect(b.x + 5, b.y + b.h - 4, b.w, 9, PAL.outline, 90);
    r.rect(b.x - 3, b.y + 4, 3, b.h - 4, PAL.outline, 40);
  }

  // The low wall under the glass and the bench (a wooden base and a bench top).
  r.rect(0, WALL.y1, GH_W, BENCH_Y - WALL.y1, PAL.woodDark);
  r.rect(0, WALL.y1, GH_W, 2, PAL.wood);
  for (let x = 10; x < GH_W; x += 22) r.rect(x, WALL.y1 + 2, 1, BENCH_Y - WALL.y1 - 2, PAL.woodDeep);
  // The bench top and its front.
  r.rect(8, BENCH_Y, GH_W - 16, 6, PAL.woodLight);
  r.rect(8, BENCH_Y, GH_W - 16, 1, PAL.woodHi);
  r.rect(8, BENCH_Y + 5, GH_W - 16, 1, PAL.wood);
  r.rect(8, BENCH_Y + 6, GH_W - 16, 14, PAL.woodDark);
  r.rect(8, BENCH_Y + 6, GH_W - 16, 1, PAL.woodDeep);
  for (let x = 40; x < GH_W - 8; x += 56) r.rect(x, BENCH_Y + 7, 1, 13, PAL.woodDeep);
  for (const lx of [12, 336]) r.rect(lx, BENCH_Y + 20, 8, FLOOR_TOP - BENCH_Y - 8, PAL.woodDark);
  r.rect(8, BENCH_Y + 20, GH_W - 16, 2, PAL.woodDeep);

  // The glass wall: transparent panes with a faint highlight streak, in white frames.
  const pw = (WALL.x1 - WALL.x0) / COLS;
  const ph = (WALL.y1 - WALL.y0) / ROWS;
  for (let c = 0; c < COLS; c++) {
    for (let k = 0; k < ROWS; k++) {
      const x0 = Math.round(WALL.x0 + c * pw) + 4;
      const y0 = Math.round(WALL.y0 + k * ph) + 4;
      const w = Math.round(pw) - 4;
      const h = Math.round(ph) - 4;
      for (let yy = 0; yy < h; yy++) {
        // A diagonal streak of light from lower left to upper right, and a brighter corner.
        const sx = Math.round(w * 0.78 - yy * 0.55);
        r.rect(x0 + sx, y0 + yy, 6, 1, PAL.white, 46);
        r.rect(x0 + sx + 9, y0 + yy, 2, 1, PAL.white, 34);
      }
      r.rect(x0, y0, w, 1, PAL.white, 70);
      r.rect(x0, y0, 1, h, PAL.white, 50);
    }
  }
  for (let c = 0; c <= COLS; c++) bar(r, Math.round(WALL.x0 + c * pw) - (c === COLS ? 4 : 0), WALL.y0, 4, WALL.y1 - WALL.y0 + 2);
  for (let k = 0; k <= ROWS; k++) bar(r, WALL.x0, Math.round(WALL.y0 + k * ph) - (k === ROWS ? 2 : 0), WALL.x1 - WALL.x0 + 4, 4);

  // The side posts and the roof beam over everything.
  for (const px of [0, GH_W - 14]) {
    r.rect(px, 0, 14, FLOOR_TOP + 30, PAL.woodDark);
    r.rect(px, 0, 14, FLOOR_TOP + 30, PAL.woodDark);
    r.rect(px + (px === 0 ? 0 : 13), 0, 1, FLOOR_TOP + 30, PAL.woodDeep);
    r.rect(px + (px === 0 ? 1 : 12), 0, 2, FLOOR_TOP + 30, PAL.wood);
    for (let yy = 24; yy < FLOOR_TOP + 30; yy += 30) r.rect(px + 2, yy, 9, 1, PAL.woodDeep);
  }
  r.rect(0, 0, GH_W, 18, PAL.woodDark);
  r.rect(0, 0, GH_W, 3, PAL.woodLight);
  r.rect(0, 0, GH_W, 1, PAL.woodHi);
  r.rect(0, 15, GH_W, 3, PAL.woodDeep);
  for (let x = 30; x < GH_W; x += 60) {
    r.rect(x, 3, 2, 12, PAL.woodDeep);
    r.rect(x - 3, 13, 8, 2, PAL.wood);
  }

  // The pots on the bench and the hanging baskets.
  [30, 68, 108, 150, 212, 252, 292, 330].forEach((x, i) => pottedPlant(r, x, BENCH_Y + 2, i));
  hangingBasket(r, 66, 0);
  hangingBasket(r, 182, 1);
  hangingBasket(r, 298, 0);

  // The dark strip behind the tool bar and the info line (wood boards).
  r.rect(0, 592, GH_W, GH_H - 592, PAL.woodDeep);
  r.rect(0, 592, GH_W, 2, PAL.woodDark);
  r.rect(0, 594, GH_W, 1, PAL.wood);
  return r;
}

/** How much sky shows through the panes: the glass wall's top and bottom, for the scene's sky gradient. */
export const GLASS_BOX: Box = { x: WALL.x0, y: WALL.y0, w: WALL.x1 - WALL.x0, h: WALL.y1 - WALL.y0 + 4 };

/** Does this sprite have anything drawn? (A test helper kept here so the sheets and tests agree.) */
export const isBlank = (s: Sprite): boolean => s.pixels.every((c) => c === TRANSPARENT);
