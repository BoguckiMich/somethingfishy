import { lerpColor } from './dayCycle';
import { distanceToY, DOCK, FAR_SHORE_TOP, FAR_SHORE_Y, NEAR_SHORE_TOP, SHORE_Y, W, WATER_BOTTOM } from './layout';
import { PAL } from './palette';
import { TRANSPARENT, type Sprite } from './pixelGrid';
import { bayer, mulberry32, Raster, rampDither } from './raster';
import { lie } from './groundArt';
import { BOULDER_SIZES, type BoulderSize } from './riverSprites';

/**
 * The Sea pier's pictures (slice 51a, docs/SEA_PIER.md section 2), pure: a real horizon, a rocky headland with a white-and-red lighthouse on the right and faint
 * cliffs on the left, deep blue-green water, the long weathered pier where the dock stands (with a tide board), a sand beach with rocks and rock pools, and
 * the promenade where the car parks. Same sizes and positions as the lake's pictures, so the scene lays them out with the lake's numbers and `distanceToY` stays
 * the shared mapping: the surf (0-12 m), the pier posts (12-26 m) and the open sea (26-40 m) line up with the colours. Also the small pure rules of the sea's
 * moving parts (swell bands, whitecaps, gulls, the lighthouse beam, the tide line) that `scenes/SeaView.ts` draws.
 */

/** The sea's own colours (water ramp, sand, weathered timber, lighthouse): kept out of the shared palette, which is near its size limit. */
export const S = {
  // Water, from the deep blue-green of the open sea up to the pale green of the shallows.
  w0: 0x0a2a40,
  w1: 0x0e3c55,
  w2: 0x14506a,
  w3: 0x1b657b,
  w4: 0x23798a,
  w5: 0x2f8e98,
  w6: 0x46a5a6,
  w7: 0x6bbdb7,
  w8: 0x97d3c6,
  w9: 0xc5e6d2,
  haze: 0x8fb8c8,
  foam: 0xeaf6f2,
  // Sand, dry to wet.
  sand0: 0xb39a66,
  sand1: 0xcdb27a,
  sand2: 0xe0c98f,
  sand3: 0xeed9a4,
  wet0: 0x6f624a,
  wet1: 0x8a7a5a,
  wet2: 0xa6916a,
  // Rock and weed.
  rock0: 0x3f434d,
  rock1: 0x5a5f69,
  rock2: 0x7a808a,
  rock3: 0xa0a6ae,
  weed0: 0x2f5a3a,
  weed1: 0x3f7a4a,
  weed2: 0x5ea160,
  weedBrown: 0x6b5a2e,
  barnacle: 0xcfc7b4,
  // Weathered timber.
  ply0: 0x4a3c34,
  ply1: 0x6a574a,
  ply2: 0x8a7458,
  ply3: 0xa89070,
  ply4: 0xc2ad8a,
  // Lighthouse and headland.
  lhWhite: 0xf6f1e6,
  lhShade: 0xc9c6c0,
  lhRed: 0xc8382c,
  lhRedDark: 0x8e2620,
  lhGlass: 0xb8d8e0,
  lhLamp: 0xffe9a0,
  grassTop: 0x5d8a4a,
  grassDark: 0x46703c,
  cliff0: 0x56525c,
  cliff1: 0x6e6a66,
  cliff2: 0x8a857c,
  farCliff0: 0x8da3b6,
  farCliff1: 0x9fb4c4,
  farCliff2: 0xb8c8d4,
  // The promenade.
  pave0: 0x6f7078,
  pave1: 0x8a8b92,
  pave2: 0xa3a4a8,
  kerb: 0xc4c2ba,
  kerbDark: 0x8c8a86,
  // Small things on the pier.
  buoyRed: 0xd9433a,
  bucket: 0x4f7ea0,
  bucketDark: 0x35597a,
  rope: 0xc9b27a,
} as const;

const WATER_RAMP = [S.w0, S.w1, S.w2, S.w3, S.w4, S.w5, S.w6, S.w7, S.w8, S.w9];

const hash = (x: number, y: number, s = 0): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smoothstep = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

// ---- Geometry the scene and the tests share ------------------------------------------------------

/** The horizon: the first row of sea (the lake's far-shore row). */
export const SEA_HORIZON_Y = FAR_SHORE_Y;

/** The waterline of the beach at LOW water, at column x (world y of the first sand): a gently wobbling shore. */
export function seaWaterline(x: number): number {
  return SHORE_Y + 3 + Math.round(2 * Math.sin(x / 31) + 1.5 * Math.sin(x / 9 + 1));
}

/** How far down the beach the sea comes at HIGH water at column x (pixels; the beach is a little steeper in places). */
export function tideReach(x: number): number {
  return 10 + Math.round(5 * (0.5 + 0.5 * Math.sin(x / 47 + 0.8)));
}

/** The water's edge on the beach at column x for a tide level 0..1 (world y). */
export function tideEdgeY(x: number, level: number): number {
  return seaWaterline(x) + Math.round(Math.min(1, Math.max(0, level)) * tideReach(x));
}

/** The deepest the sea ever reaches on the beach (world y): everything of hers on the sand stays below it, never in the water. */
export const HIGH_WATER_MAX_Y = SHORE_Y + 3 + 4 + 15;

/** Open sea at (x, y) for effects that must stay on the water: below the horizon, above the low-water line (and `pad` clear of it). */
export function onSeaWater(x: number, y: number, pad = 2): boolean {
  return x >= 0 && x < W && y >= SEA_HORIZON_Y + 1 + pad && y < seaWaterline(x) - pad;
}

/** The pier's box (the dock's footprint): where the planks lie. */
export const PIER = { x: DOCK.x, y: DOCK.y, w: DOCK.w, h: DOCK.h };

/** The lighthouse: its x, the row of its lamp, and the top and base of the tower (world y). */
export const LIGHTHOUSE = { x: 322, lampY: 95, topY: 84, baseY: 143 };

/** The lighthouse beam only turns at night (20:00-06:00 on the game clock). */
export const beamNight = (minute: number): boolean => minute >= 20 * 60 || minute < 6 * 60;

/** The tide board on the pier: the painted gauge's face (world), whose water level the scene fills by the tide. */
export const TIDE_BOARD = { x: PIER.x + 8, y: PIER.y + 38, w: 7, h: 48 };

/** Where the tide's water stands inside the board's face for a level 0..1 (world y of the top of the water). */
export const boardWaterY = (level: number): number => TIDE_BOARD.y + TIDE_BOARD.h - Math.round(Math.min(1, Math.max(0, level)) * (TIDE_BOARD.h - 2)) - 1;

/** The lugworm dig spot (slice 51e): the middle of a patch of wet sand just below the pier, and the radius of the tap box around it. */
/** Where the Other Angler's lantern bobs far out (slice 51d): the centre of its slow drift, in the open sea below the horizon. */
export const LANTERN_SPOT = { x: 128, y: 236 };
export const DIG_SPOT = { x: 168, y: 498, r: 18 };

/** The rock pools in the intertidal band (world boxes): water at LOW tide shows them, the high sea covers them. */
export const ROCK_POOLS: readonly { x: number; y: number; w: number; h: number }[] = [
  { x: 14, y: 458, w: 13, h: 4 },
  { x: 40, y: 463, w: 9, h: 3 },
  { x: 262, y: 459, w: 12, h: 3 },
  { x: 303, y: 462, w: 15, h: 4 },
  { x: 334, y: 458, w: 9, h: 3 },
];

/** Rocks on the beach and at the foot of the left bank: x, the feet y, size. Some stand in the swash, so the high tide laps round them. */
export interface SeaRock {
  x: number;
  y: number;
  size: BoulderSize;
  flip: boolean;
}

export const SEA_ROCKS: readonly SeaRock[] = [
  { x: 30, y: 449, size: 'l', flip: false },
  { x: 62, y: 452, size: 'm', flip: true },
  { x: 8, y: 462, size: 's', flip: false },
  { x: 346, y: 458, size: 'l', flip: true },
  { x: 322, y: 466, size: 's', flip: false },
  { x: 44, y: 596, size: 'm', flip: false },
  { x: 14, y: 608, size: 's', flip: true },
];

export const seaRockSeed = (size: BoulderSize): number => (size === 'l' ? 41 : size === 'm' ? 37 : 13);

// ---- The far picture: sky's edge, headland, lighthouse, faint cliffs -----------------------------

/** The far picture is the lake's far-shore picture (360 x 104) laid at `FAR_SHORE_TOP`; its horizon row is the first row of sea. */
export const FAR_H = FAR_SHORE_Y + 4 - FAR_SHORE_TOP;
const FAR_BASE = FAR_SHORE_Y - FAR_SHORE_TOP;

/** The headland's height (px above the horizon) at column x: nothing left of x 226, a steep rise, a plateau for the lighthouse, a slow lift to the right edge. */
export function headlandHeight(x: number): number {
  if (x < 226) return 0;
  const rise = smoothstep((x - 226) / 64);
  return Math.round(29 * rise + (x > 296 ? (x - 296) * 0.1 : 0) + 1.2 * Math.sin(x / 5.3) * rise);
}

/** The far cliffs on the left (faint, hazy): their height at column x. */
export function farCliffHeight(x: number): number {
  if (x > 150) return 0;
  const fall = 1 - smoothstep((x - 90) / 60);
  return Math.round((13 + 5 * Math.sin(x / 17) + 3 * Math.sin(x / 6.1 + 1)) * fall);
}

function drawLighthouse(r: Raster): void {
  const put = (x: number, y: number, c: number) => r.set(x, y - FAR_SHORE_TOP, c);
  const cx = LIGHTHOUSE.x;
  const top = LIGHTHOUSE.topY;
  const base = LIGHTHOUSE.baseY;
  // The keeper's cottage at the tower's foot, left: white walls, a red roof, one small dark window.
  const hx = cx - 25;
  const hb = base + 2;
  for (let y = hb - 8; y <= hb; y++) for (let x = hx; x < hx + 16; x++) put(x, y, x >= hx + 12 ? S.lhShade : S.lhWhite);
  for (let i = 0; i < 6; i++) for (let x = hx - 1 + i; x <= hx + 16 - i; x++) put(x, hb - 9 - i, i === 5 ? S.lhRedDark : x > hx + 8 ? S.lhRedDark : S.lhRed);
  put(hx + 4, hb - 5, PAL.outlineSoft);
  put(hx + 5, hb - 5, PAL.outlineSoft);
  put(hx + 4, hb - 4, PAL.outlineSoft);
  put(hx + 5, hb - 4, PAL.outlineSoft);
  // The tower: tapers from 14 px at the foot to 9 px at the gallery, in white and red bands, lit on the left and shaded on the right.
  const galleryY = top + 14;
  for (let y = galleryY; y <= base; y++) {
    const u = (y - galleryY) / (base - galleryY);
    const half = 4.5 + 2.5 * u;
    const band = Math.floor((y - galleryY) / 9) % 2 === 1; // 0 white, 1 red
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const shaded = x >= cx + half - 3;
      const edge = x === Math.round(cx - half);
      let c: number = band ? (shaded ? S.lhRedDark : S.lhRed) : shaded ? S.lhShade : S.lhWhite;
      if (edge) c = band ? S.lhRedDark : S.lhShade;
      put(x, y, c);
    }
  }
  // The door and a window slit.
  put(cx, base - 1, PAL.outlineSoft);
  put(cx, base - 2, PAL.outlineSoft);
  put(cx, base - 22, PAL.outlineSoft);
  put(cx, base - 21, PAL.outlineSoft);
  // The gallery: a platform with a rail of dots.
  for (let x = cx - 7; x <= cx + 7; x++) {
    put(x, galleryY, PAL.outlineSoft);
    put(x, galleryY - 1, x % 2 === 0 ? S.lhShade : S.lhWhite);
  }
  // The lantern room: glass with a dark frame, the lamp in the middle.
  for (let y = top + 6; y < galleryY - 1; y++) {
    for (let x = cx - 4; x <= cx + 4; x++) {
      const frame = x === cx - 4 || x === cx + 4 || x === cx;
      put(x, y, frame ? PAL.outlineSoft : S.lhGlass);
    }
  }
  put(cx - 2, LIGHTHOUSE.lampY - 1, S.lhLamp);
  put(cx - 1, LIGHTHOUSE.lampY - 1, S.lhLamp);
  put(cx - 2, LIGHTHOUSE.lampY, S.lhLamp);
  put(cx - 1, LIGHTHOUSE.lampY, S.lhLamp);
  put(cx + 1, LIGHTHOUSE.lampY - 1, S.lhLamp);
  put(cx + 2, LIGHTHOUSE.lampY - 1, S.lhLamp);
  put(cx + 1, LIGHTHOUSE.lampY, S.lhLamp);
  put(cx + 2, LIGHTHOUSE.lampY, S.lhLamp);
  // The red roof and its finial.
  for (let i = 0; i < 6; i++) for (let x = cx - 5 + i; x <= cx + 5 - i; x++) put(x, top + 5 - i, x > cx + 1 ? S.lhRedDark : S.lhRed);
  put(cx, top - 1, PAL.outlineSoft);
  put(cx, top, PAL.outlineSoft);
}

/**
 * Everything on the horizon, rows `FAR_SHORE_TOP`..`FAR_SHORE_Y + 3`: faint far cliffs on the left, a thin pale line of haze right at the horizon, the headland
 * (grass cap, strata, a surf of foam at its foot) and the white-and-red lighthouse with its cottage. No pixel below the horizon except the foam at the foot of the rocks,
 * so the scene may lay it over the water. Transparent elsewhere: the sky shows through.
 */
export function seaFarRaster(): Raster {
  const r = new Raster(W, FAR_H);
  const rnd = mulberry32(5150);
  // The far cliffs: chalky blue-grey, so faint they nearly melt into the haze; two layers, the farther one paler.
  for (let x = 0; x < 160; x++) {
    const h = farCliffHeight(x);
    const h2 = Math.round(h * 0.7 + 4 * Math.sin(x / 11 + 2) * (1 - smoothstep((x - 80) / 80)) + 3);
    for (let i = 0; i < Math.max(h, h2); i++) {
      const y = FAR_BASE - 1 - i;
      const far = i >= h && i < h2;
      let c: number = far ? S.farCliff2 : i > h - 3 ? S.farCliff2 : bayer(x, i) < 0.3 ? S.farCliff0 : S.farCliff1;
      if (!far && x % 23 < 2 && i < h - 3) c = S.farCliff0; // a cleft
      if (i >= h2 && !far) c = i > h - 3 ? S.farCliff2 : c;
      r.set(x, y, c);
    }
  }
  // The headland: a grass cap over banded rock (dark foot, lit top), seen from a distance so with a touch of haze.
  for (let x = 226; x < W; x++) {
    const h = headlandHeight(x);
    for (let i = 0; i < h; i++) {
      const y = FAR_BASE - 1 - i;
      const depth = h - 1 - i; // rows below the top
      let c: number;
      if (depth < 2) c = depth === 0 ? S.grassTop : S.grassDark;
      else {
        const strata = Math.floor((i + Math.sin(x / 9) * 1.5) / 4) % 3;
        c = strata === 0 ? S.cliff2 : strata === 1 ? S.cliff1 : S.cliff0;
        if (x > 296 && i > h - 9 && bayer(x, i) < 0.35) c = S.grassDark; // grass hangs over the lip
        if (x < 246 && bayer(x, i) < 0.3) c = S.cliff1;
        if (hash(x, i, 3) < 0.04) c = S.cliff0;
      }
      r.set(x, y, lerpColor(c, S.haze, 0.1));
    }
    // The headland's foot: dark rocks at the waterline with a ragged fringe of foam that spills a few rows into the sea.
    const foot = h > 0 ? 2 + Math.round(hash(x >> 1, 9) * 2) : 0;
    for (let i = 0; i < foot; i++) r.set(x, FAR_BASE + i, i === 0 ? S.cliff0 : lerpColor(S.cliff0, S.w3, 0.3));
    if (h > 3 && rnd() < 0.5) r.set(x, FAR_BASE + foot, S.foam);
    if (h > 3 && rnd() < 0.35) r.set(x, FAR_BASE + foot + 1, lerpColor(S.foam, S.w5, 0.4));
  }
  // The lighthouse and the keeper's cottage.
  drawLighthouse(r);
  // A few tufts of grass on the cap.
  for (let i = 0; i < 14; i++) {
    const x = 240 + Math.floor(rnd() * 118);
    const y = FAR_BASE - headlandHeight(x) - 1;
    if (x > LIGHTHOUSE.x - 28 && x < LIGHTHOUSE.x + 9) continue;
    r.set(x, y, S.grassTop);
    r.set(x, y - 1, S.grassDark);
  }
  return r;
}

/** The mirror of the horizon's things in the water: wavy, faded, mostly the lighthouse and the headland. */
export function seaReflectionRaster(far: Raster, frame: number): Raster {
  const height = 46;
  const r = new Raster(W, height);
  const phase = frame * 2.3;
  for (let ry = 0; ry < height; ry++) {
    const sy = FAR_BASE + 2 - ry;
    if (sy < 0) continue;
    const dx = Math.round(Math.sin(ry * 0.55 + phase) * (0.7 + ry / 22));
    const fade = 1 - ry / height;
    for (let x = 0; x < W; x++) {
      const c = far.get(x - dx, sy);
      if (c < 0) continue;
      if (bayer(x, ry) > fade * 1.15) continue;
      if ((ry + Math.round(phase)) % 4 === 0 && bayer(x + ry, ry) > 0.45) continue;
      r.set(x, ry, lerpColor(c, S.w2, 0.55));
    }
  }
  return r;
}

// ---- The water -----------------------------------------------------------------------------------

/**
 * The sea in world rows `FAR_SHORE_Y`..`WATER_BOTTOM`: a pale haze at the horizon that darkens quickly into deep blue-green, deepest in the open sea (26-40 m), greener
 * through the pier posts, then the pale turquoise of the surf that turns to sand-green at the shore. Long soft bands (the swell) are in it already; the scene's moving
 * bands, whitecaps and foam go on top.
 */
export function seaWaterRaster(): Raster {
  const h = WATER_BOTTOM - FAR_SHORE_Y;
  const r = new Raster(W, h);
  const rnd = mulberry32(2051);
  const y40 = distanceToY(40);
  const y26 = distanceToY(26);
  const y12 = distanceToY(12);
  const y0 = distanceToY(0);
  for (let ly = 0; ly < h; ly++) {
    const y = FAR_SHORE_Y + ly;
    // The depth profile, as a position in the ramp (0 = deepest).
    let pos: number;
    if (y < y40) pos = 6.2 - 3.6 * smoothstep((y - FAR_SHORE_Y) / 16); // the haze at the horizon falls away fast
    else if (y < y26) pos = 2.6 + 0.7 * ((y - y40) / (y26 - y40)); // open sea: deep
    else if (y < y12) pos = 3.3 + 0.9 * ((y - y26) / (y12 - y26)); // the posts
    else if (y < y0) pos = 4.2 + 1.0 * ((y - y12) / (y0 - y12)); // the surf
    else pos = 5.2 + 3.0 * smoothstep((y - y0) / (SHORE_Y - y0 + 4)); // in under the pier and the beach: the shallows
    for (let x = 0; x < W; x++) {
      // Long swell bands: broad, slightly slanted stripes of lighter and darker water, tighter toward the horizon.
      const scale = 5 + (y - FAR_SHORE_Y) * 0.045;
      const band = Math.sin(y / scale + Math.sin(x / 90) * 0.8) * 0.28 + Math.sin(y / (scale * 2.3) + x / 140) * 0.18;
      r.set(x, ly, rampDither(WATER_RAMP, pos + band, x, ly));
    }
  }
  // Sunlit flecks and darker patches of weed over the shallows near the pier and the beach.
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(rnd() * W);
    const y = y12 + Math.floor(rnd() * (SHORE_Y - y12));
    const here = r.get(x, y - FAR_SHORE_Y);
    if (here < 0) continue;
    const len = 2 + Math.floor(rnd() * 5);
    for (let k = 0; k < len; k++) r.set(x + k, y - FAR_SHORE_Y + (k % 3 === 2 ? 1 : 0), lerpColor(here, S.w9, 0.32));
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd() * W);
    const y = y0 + 10 + Math.floor(rnd() * (SHORE_Y - y0 - 22));
    const rad = 3 + Math.floor(rnd() * 5);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const e = (dx / rad) ** 2 + (dy / 2.2) ** 2;
        const here = r.get(x + dx, y + dy - FAR_SHORE_Y);
        if (here < 0 || e > 1 || bayer(x + dx, y + dy) > 0.7) continue;
        r.set(x + dx, y + dy - FAR_SHORE_Y, lerpColor(here, S.weed0, 0.45));
      }
    }
  }
  return r;
}

// ---- The beach -----------------------------------------------------------------------------------

const NS_H = 640 - NEAR_SHORE_TOP;
const shoreRow = (x: number) => seaWaterline(x) - NEAR_SHORE_TOP;

/** The promenade slab where the car parks (world box), and the strip along the bottom of the screen. */
export const PROMENADE = { x: 0, y: 488, w: 94, h: 86 };
export const BOTTOM_STRIP_Y = 604;

/**
 * The beach as it lies at LOW water, in world rows `NEAR_SHORE_TOP`..639: a band of wet sand that the high sea covers (with rock pools and a strip of weed), damp
 * then dry sand with ripples, shells and dune grass, the promenade slab with its kerb where the car parks, and a paved strip along the bottom. Transparent above the
 * waterline, so the water shows. The moving tide is a layer over this picture (`SeaView`).
 */
export function seaNearShoreRaster(): Raster {
  const r = new Raster(W, NS_H);
  const rnd = mulberry32(1951);
  for (let x = 0; x < W; x++) {
    const ys = shoreRow(x);
    for (let y = ys; y < NS_H; y++) {
      const depth = y - ys;
      const reach = tideReach(x);
      const ripple = Math.sin(x / 7 + y / 2.4) + 0.6 * Math.sin(x / 3.1 - y);
      let c: number;
      if (depth < reach + 3) {
        // The intertidal band: dark wet sand, a little lighter as it climbs.
        const t = depth / (reach + 3);
        c = t < 0.35 ? S.wet0 : t < 0.8 ? S.wet1 : S.wet2;
        if (ripple > 1.1 && bayer(x, y) < 0.5) c = lerpColor(c, S.wet2, 0.5);
        if (ripple < -1.2 && bayer(x + 1, y) < 0.5) c = lerpColor(c, S.wet0, 0.5);
      } else {
        // Large calm patches (groundArt.ts), wind ripples only in the hollows.
        const v = lie(x, y + NEAR_SHORE_TOP);
        c = v < 0.38 ? lerpColor(S.sand1, S.sand2, 0.45) : v < 0.6 ? S.sand2 : lerpColor(S.sand2, S.sand3, 0.65);
        if (v >= 0.6 && lie(x, y + NEAR_SHORE_TOP - 1.5) < 0.6) c = S.sand3;
        if (depth < reach + 8) c = lerpColor(c, S.wet2, 0.35 * (1 - (depth - reach - 3) / 5)); // damp
        if (v < 0.36 && (y + Math.round(1.5 * Math.sin(x / 8))) % 5 === 0) c = S.sand1;
      }
      r.set(x, y, c);
    }
    // The line of dark wet sand at the very edge, and a wrack line (dried weed) at the high-tide mark.
    r.set(x, ys, S.wet0);
    const mark = ys + tideReach(x) + 4;
    if (hash(x, 5) < 0.55) r.set(x, mark, S.weedBrown);
    if (hash(x, 6) < 0.22) r.set(x, mark + 1, S.weed0);
  }
  // Weed on the wet sand: dark green strings lying across it.
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * (W - 8));
    const y = shoreRow(x) + 2 + Math.floor(rnd() * Math.max(2, tideReach(x)));
    const len = 2 + Math.floor(rnd() * 5);
    for (let k = 0; k < len; k++) r.set(x + k, y + (k % 3 === 0 ? 1 : 0), k % 2 === 0 ? S.weed0 : S.weed1);
  }
  // Rock pools: dark wet hollows holding a bit of the sky and a rim of weed.
  for (const p of ROCK_POOLS) {
    const lx = p.x;
    const ly = p.y - NEAR_SHORE_TOP;
    for (let dy = -1; dy <= p.h; dy++) {
      for (let dx = -1; dx <= p.w; dx++) {
        const e = ((dx - p.w / 2 + 0.5) / (p.w / 2 + 1)) ** 2 + ((dy - p.h / 2 + 0.5) / (p.h / 2 + 1)) ** 2;
        if (e > 1) continue;
        const inner = e < 0.55;
        r.set(lx + dx, ly + dy, inner ? (dy === 0 ? S.w6 : S.w4) : S.rock1);
      }
    }
    r.set(lx + 2, ly, S.w8);
    r.set(lx + 3, ly, S.w8);
    r.set(lx + p.w - 3, ly + 1, S.w7);
    if (p.w > 10) r.set(lx + 5, ly - 1, S.weed2);
  }
  // Shells, pebbles and tufts of dune grass on the dry sand.
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(rnd() * (W - 4));
    const y = shoreRow(x) + tideReach(x) + 10 + Math.floor(rnd() * (NS_H - shoreRow(x) - tideReach(x) - 14));
    if (r.get(x, y) < 0) continue;
    if (rnd() < 0.5) {
      r.rect(x, y, 2, 1, S.sand3);
      r.set(x, y + 1, S.sand0);
    } else {
      r.rect(x, y, 3, 2, S.rock2);
      r.set(x, y, S.rock3);
      r.set(x + 1, y + 2, S.sand0);
    }
  }
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(rnd() * (W - 6));
    const y = shoreRow(x) + tideReach(x) + 18 + Math.floor(rnd() * (NS_H - shoreRow(x) - tideReach(x) - 24));
    if (r.get(x, y) < 0) continue;
    for (let k = 0; k < 4; k++) {
      r.set(x + k - 1 + (k > 1 ? 1 : 0), y - (k === 1 || k === 2 ? 3 : 2) + (k === 0 || k === 3 ? 1 : 0), k % 2 ? PAL.grass3 : PAL.grass1);
      r.set(x + k - 1 + (k > 1 ? 1 : 0), y, S.sand0);
    }
  }
  // The promenade slab: grey paving with joints, a pale kerb along its top and right edge, a shadow on the sand, and a faint parking bay line.
  const px0 = PROMENADE.x;
  const py0 = PROMENADE.y - NEAR_SHORE_TOP;
  for (let y = 0; y < PROMENADE.h; y++) {
    for (let x = 0; x < PROMENADE.w; x++) {
      const joint = (x + 1) % 16 === 0 || (y + 1) % 14 === 0;
      let c: number = joint ? S.pave0 : (Math.floor(x / 16) + Math.floor(y / 14)) % 2 === 0 ? S.pave1 : S.pave2;
      if (!joint && hash(x, y, 8) < 0.08) c = S.pave0;
      r.set(px0 + x, py0 + y, c);
    }
  }
  for (let x = 0; x < PROMENADE.w + 4; x++) {
    r.set(px0 + x, py0 - 2, S.kerb);
    r.set(px0 + x, py0 - 1, S.kerb);
    r.set(px0 + x, py0, S.kerbDark);
  }
  for (let y = 0; y < PROMENADE.h + 2; y++) {
    r.set(px0 + PROMENADE.w, py0 + y, S.kerb);
    r.set(px0 + PROMENADE.w + 1, py0 + y, S.kerb);
    r.set(px0 + PROMENADE.w + 2, py0 + y, S.kerbDark);
  }
  for (let x = 0; x < PROMENADE.w + 6; x++) if (bayer(x, 1) < 0.5) r.set(px0 + x, py0 + PROMENADE.h + 1, S.wet0);
  for (let y = 16; y < PROMENADE.h - 8; y++) if (y % 4 < 3) r.set(px0 + PROMENADE.w - 10, py0 + y, S.kerb);
  // The strip of paving along the bottom of the screen with a low sea wall's pale cap.
  const by0 = BOTTOM_STRIP_Y - NEAR_SHORE_TOP;
  for (let y = by0; y < NS_H; y++) {
    for (let x = 0; x < W; x++) {
      const joint = (x + 5) % 24 === 0 || (y - by0 + 1) % 12 === 0;
      let c: number = joint ? S.pave0 : (Math.floor(x / 24) + Math.floor((y - by0) / 12)) % 2 === 0 ? S.pave1 : S.pave2;
      if (!joint && hash(x, y, 4) < 0.06) c = S.pave0;
      if (y === by0) c = S.kerb;
      else if (y === by0 + 1) c = S.kerbDark;
      r.set(x, y, c);
    }
  }
  for (let x = 0; x < W; x++) if (bayer(x, 2) < 0.5) r.set(x, by0 - 1, S.wet0);
  return r;
}

/** A beach rock: a rounded, lumpy grey body lit from the upper left, a dark wet foot with a fringe of green weed and a few pale barnacles. */
export function seaRockSprite(size: BoulderSize, seed: number): Sprite {
  const { w, h } = BOULDER_SIZES[size];
  const rnd = mulberry32(seed);
  const pixels = new Int32Array(w * h).fill(TRANSPARENT);
  const cx = (w - 1) / 2;
  const wobble: number[] = [];
  for (let x = 0; x < w; x++) wobble.push((rnd() - 0.5) * 1.3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - cx) / (w / 2);
      const top = h - 1 - (h - 2) * Math.sqrt(Math.max(0, 1 - nx * nx)) + wobble[x];
      if (y < top || (nx * nx > 0.82 && y > h - 2)) continue;
      const lit = 1 - (x / w) * 0.6 - (y / h) * 0.7;
      let c: number = lit > 0.6 ? S.rock3 : lit > 0.25 ? S.rock2 : S.rock1;
      if (lit > 0.6 && bayer(x, y) < 0.35) c = PAL.stoneLight;
      if (bayer(x + 2, y) < 0.12 && y > top + 1) c = S.rock0; // pits
      const rows = y - Math.ceil(top);
      if (rows <= 0) c = lit > 0.5 ? S.rock3 : S.rock2; // a lit crown
      if (y >= h - 4 && bayer(x, y) < 0.5 + (y - (h - 4)) * 0.15) c = y >= h - 2 ? S.weed0 : S.weed1; // weed on the wet foot
      if (y === h - 1) c = S.rock0;
      if (rnd() < 0.05 && y > h * 0.3 && y < h - 4) c = S.barnacle;
      pixels[y * w + x] = c;
    }
  }
  return { width: w, height: h, pixels };
}

// ---- The pier ------------------------------------------------------------------------------------

/**
 * The pier: weathered grey-brown planks across, with silvered, split and darker boards, nails, the painted tide board by the left rail, a rail along each side with
 * posts and a lifebuoy hung on the right one, and a bait bucket near the end. Same box as the dock's picture (128 x 112): Alex stands at its top end, Pajkel's chair and
 * Bestia's bed on the planks, the crate at the bottom right.
 */
export function seaPierRaster(): Raster {
  const r = new Raster(PIER.w, PIER.h);
  const rnd = mulberry32(881);
  const left = 4;
  const width = PIER.w - 8;
  // The soft shadow on the water either side.
  for (let y = 4; y < PIER.h; y++) {
    for (let x = 0; x < PIER.w; x++) {
      const inside = x >= left && x < left + width;
      if (!inside && bayer(x, y) < 0.7) r.set(x, y, PAL.outline, 60);
    }
  }
  const tones = [S.ply2, S.ply1, S.ply3, S.ply2, S.ply1, S.ply2];
  const plankH = 8;
  const top = 4;
  const count = Math.floor((PIER.h - top) / (plankH + 1));
  for (let p = 0; p < count; p++) {
    const y = top + p * (plankH + 1);
    const base = tones[(p * 5 + 2) % tones.length];
    const split = Math.floor(rnd() * (width - 30)) + 10; // a butt joint: two boards end to end
    for (let yy = 0; yy < plankH; yy++) {
      for (let xx = 0; xx < width; xx++) {
        let c: number = base;
        if (yy === 0) c = S.ply4;
        else if (yy === 1 && bayer(xx, yy) < 0.4) c = S.ply3;
        else if (yy >= plankH - 2) c = yy === plankH - 1 ? S.ply0 : S.ply1;
        // The second board of the row is a shade darker or silvered.
        if (xx >= split) c = lerpColor(c, rnd() < 0.5 ? S.ply0 : S.ply4, 0.18);
        r.set(left + xx, y + yy, c);
      }
    }
    // The butt joint, grain streaks, a knot now and then and the nails at both ends of a board.
    for (let yy = 0; yy < plankH; yy++) r.set(left + split, y + yy, S.ply0);
    for (let g = 0; g < 5; g++) {
      const gx = Math.floor(rnd() * (width - 24)) + 3;
      const gy = 2 + Math.floor(rnd() * 4);
      const len = 5 + Math.floor(rnd() * 10);
      for (let k = 0; k < len; k++) r.set(left + gx + k, y + gy, S.ply0);
    }
    if (rnd() < 0.25) {
      const kx = 8 + Math.floor(rnd() * (width - 16));
      r.set(left + kx, y + 3, S.ply0);
      r.set(left + kx + 1, y + 3, S.ply1);
    }
    for (const nx of [3, split - 4, split + 3, width - 4]) {
      if (nx < 2 || nx > width - 2) continue;
      r.set(left + nx, y + 3, S.ply0);
      r.set(left + nx, y + 2, S.ply4);
    }
    // Damp, dark boards near the landward end where the spray lands, and a greenish bloom now and then.
    if (p > count - 4 && rnd() < 0.6) for (let xx = 0; xx < width; xx += 3) if (rnd() < 0.4) r.set(left + xx, y + 3, S.weed0);
    for (let xx = 0; xx < width; xx++) r.set(left + xx, y + plankH, S.ply0);
  }
  // The stringers either side and the outline of the whole pier.
  for (let y = top; y < PIER.h; y++) {
    r.set(left, y, PAL.outline);
    r.set(left + width - 1, y, PAL.outline);
    r.set(left + 1, y, S.ply0);
    r.set(left + width - 2, y, S.ply0);
  }
  for (let x = left; x < left + width; x++) r.set(x, top, PAL.outline);
  // The rails: a thin rope-and-wood rail on each side with a post every 28 px, capped in a paler wood.
  const rail = (rx: number) => {
    for (let y = top + 2; y < PIER.h - 2; y++) {
      r.set(rx, y, S.ply1);
      r.set(rx + 1, y, y % 6 < 3 ? S.ply3 : S.ply2);
      r.set(rx + 2, y, S.ply0);
    }
    for (let y = top + 6; y < PIER.h - 6; y += 28) {
      r.rect(rx - 1, y, 5, 4, S.ply2);
      r.rect(rx - 1, y, 5, 1, S.ply4);
      r.rect(rx - 1, y + 3, 5, 1, S.ply0);
    }
  };
  rail(left + 2);
  rail(left + width - 5);
  // The tide board beside the left rail: a pale painted post, black and white bands, a small cap. The scene fills it with water by the tide.
  const bx = TIDE_BOARD.x - PIER.x;
  const by = TIDE_BOARD.y - PIER.y;
  for (let y = -3; y < TIDE_BOARD.h + 3; y++) {
    for (let x = -1; x <= TIDE_BOARD.w; x++) {
      const edge = x === -1 || x === TIDE_BOARD.w || y < 0 || y >= TIDE_BOARD.h;
      if (edge) {
        r.set(bx + x, by + y, PAL.outline);
        continue;
      }
      const band = Math.floor((TIDE_BOARD.h - 1 - y) / 4);
      let c: number = band % 2 === 0 ? PAL.white : PAL.outlineSoft;
      if (x === 0) c = band % 2 === 0 ? S.lhShade : PAL.outline;
      r.set(bx + x, by + y, c);
    }
  }
  for (let x = -2; x <= TIDE_BOARD.w + 1; x++) r.set(bx + x, by - 4, S.ply4); // the cap
  r.set(bx - 2, by - 3, S.ply1);
  r.set(bx + TIDE_BOARD.w + 1, by - 3, S.ply1);
  // The lifebuoy on the right rail: a red and white ring on a coil of rope.
  const lx = PIER.w - 17;
  const ly = 52;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const e = Math.sqrt(dx * dx + dy * dy);
      if (e > 6.2 || e < 2.4) continue;
      const quarter = (Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 2)) + 0) % 2 === 0;
      let c: number = quarter ? S.buoyRed : PAL.white;
      if (e > 5.3 || e < 3.2) c = quarter ? PAL.redDark : S.lhShade;
      r.set(lx + dx, ly + dy, c);
    }
  }
  r.set(lx - 7, ly - 5, S.rope);
  r.set(lx + 7, ly - 5, S.rope);
  r.set(lx - 6, ly - 6, S.rope);
  r.set(lx + 6, ly - 6, S.rope);
  // The bait bucket near the end by the right rail: a blue pail with a rope handle and a few worms hanging over its lip.
  const ux = PIER.w - 22;
  const uy = 16;
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 8 - (y > 5 ? 2 : 0); x++) r.set(ux + x + (y > 5 ? 1 : 0), uy + y, x === 0 ? S.bucketDark : y === 0 ? S.w8 : S.bucket);
  }
  for (let x = 0; x < 8; x++) r.set(ux + x, uy - 1, PAL.outline);
  r.set(ux + 1, uy - 3, S.rope);
  r.set(ux + 2, uy - 4, S.rope);
  r.set(ux + 3, uy - 4, S.rope);
  r.set(ux + 4, uy - 4, S.rope);
  r.set(ux + 5, uy - 4, S.rope);
  r.set(ux + 6, uy - 3, S.rope);
  r.set(ux + 3, uy + 1, PAL.pink);
  r.set(ux + 4, uy + 2, PAL.pink);
  return r;
}

/**
 * A pier post: tall, standing in the sea, split and silvered timber, green weed over its lower third and a band of white barnacles under the waterline. `base` of the
 * picture is where it stands (the water). The scene draws the tide's wet mark over it.
 */
export const SEA_POST = { w: 8, h: 24 };
export function seaPostRaster(): Raster {
  const r = new Raster(SEA_POST.w, SEA_POST.h);
  const rnd = mulberry32(300);
  for (let y = 0; y < SEA_POST.h; y++) {
    for (let x = 0; x < SEA_POST.w; x++) {
      if (y === 0 && (x === 0 || x === SEA_POST.w - 1)) continue;
      let c: number;
      if (x === 0 || x === SEA_POST.w - 1) c = PAL.outline;
      else if (y === 0) c = PAL.outline;
      else {
        c = x < 3 ? S.ply3 : x < 5 ? S.ply2 : S.ply1;
        if (x === SEA_POST.w - 2) c = S.ply0;
        if (hash(x, y >> 1, 12) < 0.12) c = S.ply0; // a crack
        if (y === 1) c = S.ply4; // the cap
        // Barnacles at about the mid height, weed lower down.
        if (y > 11 && y < 16 && hash(x, y, 2) < 0.28) c = S.barnacle;
        if (y >= 15) {
          const f = (y - 15) / (SEA_POST.h - 16);
          if (hash(x, y, 7) < 0.35 + 0.5 * f) c = hash(x, y, 9) < 0.5 ? S.weed1 : S.weed0;
          if (y > SEA_POST.h - 3) c = S.weed0;
        }
      }
      r.set(x, y, c);
    }
  }
  // A few long strings of weed hanging from the waterline.
  for (const x of [1, 6]) for (let y = SEA_POST.h - 6; y < SEA_POST.h; y++) if (rnd() < 0.85) r.set(x, y, S.weed2);
  return r;
}

// ---- The sea's moving parts (pure) -----------------------------------------------------------------

/** A swell band: a long, slow line of lighter water across the sea; its screen row, how it is cut into pieces, and its own beat. */
export interface SwellBand {
  y: number;
  pieces: readonly { x: number; w: number }[];
  phase: number;
  speed: number;
  /** 0 (far) .. 1 (near): the nearer ones are brighter and bob more. */
  near: number;
}

export const SWELL_ROWS: readonly number[] = [186, 198, 212, 228, 247, 269, 295, 324, 356, 390];

export function makeSwellBands(): SwellBand[] {
  const rnd = mulberry32(77);
  return SWELL_ROWS.map((y, i) => {
    const pieces: { x: number; w: number }[] = [];
    let x = -Math.floor(rnd() * 40);
    while (x < W) {
      const w = Math.round((26 + rnd() * 52) * (0.55 + i * 0.1));
      pieces.push({ x, w });
      x += w + 8 + Math.floor(rnd() * 30);
    }
    return { y, pieces, phase: rnd() * 6.28, speed: 0.5 + rnd() * 0.3, near: i / (SWELL_ROWS.length - 1) };
  });
}

/**
 * The vertical offset of a band at time `t` seconds: a gentle 2-3 px bob (`amp` 1 in a calm; the wind and rain raise it). Always within `[-3.5 * amp - 1, 3.5 * amp + 1]`.
 */
export function swellBob(b: SwellBand, t: number, amp = 1): number {
  const v = Math.sin(t * b.speed + b.phase) * 1.7 + Math.sin(t * b.speed * 1.9 + b.phase * 2.1) * 0.6;
  return Math.round(v * amp * (0.6 + 0.4 * b.near));
}

/** Whitecaps: short white dashes on the crests that flash on and off. */
export interface Whitecap {
  x: number;
  y: number;
  w: number;
  period: number;
  phase: number;
}

export function makeWhitecaps(n = 26): Whitecap[] {
  const rnd = mulberry32(404);
  const out: Whitecap[] = [];
  for (let i = 0; i < n; i++) {
    const y = 200 + Math.floor(Math.pow(rnd(), 0.8) * 170);
    out.push({ x: Math.floor(rnd() * (W - 12)), y, w: 3 + Math.floor((y - 200) / 40) + Math.floor(rnd() * 3), period: 2.6 + rnd() * 2.8, phase: rnd() * 6.28 });
  }
  return out;
}

/** How bright a whitecap is at time `t` (0..1; it is on for a little under half of its period). */
export function whitecapAlpha(w: Whitecap, t: number): number {
  const v = Math.sin((t * Math.PI * 2) / w.period + w.phase);
  return v > 0.35 ? (v - 0.35) / 0.65 : 0;
}

/** A gull: where it flies (a slow drift across the sky), its height, size and wing beat. */
export interface Gull {
  y: number;
  /** Seconds to cross the screen, and whether it flies left to right. */
  cross: number;
  ltr: boolean;
  offset: number;
  bob: number;
  flap: number;
  size: 1 | 2;
}

export function makeGulls(): Gull[] {
  const rnd = mulberry32(909);
  return [
    { y: 104, cross: 52, ltr: true, offset: 0.1, bob: 3, flap: 5.2, size: 2 },
    { y: 126, cross: 64, ltr: false, offset: 0.55, bob: 4, flap: 4.4, size: 1 },
    { y: 86, cross: 78, ltr: true, offset: 0.78, bob: 2, flap: 6.1, size: 1 },
    { y: 148, cross: 58, ltr: false, offset: 0.3, bob: 3, flap: 4.9, size: 2 },
    { y: 118, cross: 90, ltr: true, offset: 0.42 + rnd() * 0.01, bob: 5, flap: 3.8, size: 1 },
  ];
}

/** Where a gull is at `t` seconds: x runs a little off screen at either end (it wraps unseen), y bobs, `wing` is 0 (up), 1 (level) or 2 (down). */
export function gullAt(g: Gull, t: number): { x: number; y: number; wing: 0 | 1 | 2 } {
  const u = (t / g.cross + g.offset) % 1;
  const x = Math.round((g.ltr ? u : 1 - u) * (W + 40) - 20);
  const y = Math.round(g.y + Math.sin(t * 0.6 + g.offset * 9) * g.bob);
  const f = Math.sin(t * g.flap + g.offset * 13);
  return { x, y, wing: f > 0.45 ? 0 : f < -0.45 ? 2 : 1 };
}

/** The lighthouse beam turns once every `BEAM_PERIOD` seconds. */
export const BEAM_PERIOD = 7;

/**
 * The beam as seen from the front: a thin wedge that reaches out left or right of the lamp as the light turns (`side` -1 or 1), longest when it points across the
 * screen, and a bright glare at the lamp when it points at us (`glare` 0..1); `length` in px and `alpha` 0..1 of the wedge.
 */
export function beamAt(t: number): { side: -1 | 1; length: number; alpha: number; glare: number } {
  const a = (t / BEAM_PERIOD) * Math.PI * 2;
  const c = Math.cos(a);
  const s = Math.abs(Math.sin(a));
  return { side: c >= 0 ? 1 : -1, length: Math.round(Math.abs(c) * 330), alpha: Math.pow(Math.abs(c), 0.6) * 0.5, glare: Math.pow(s, 6) };
}

/** A buoy bobbing out in the bay, and its light's blink: where it floats. */
export const BUOY = { x: 56, y: 222 };

/** How strongly the lighthouse beam turns at a minute of the day: full 20:00-06:00, fading in over the 20 minutes before and out over the 20 after. */
export function beamStrength(minute: number): number {
  const m = ((minute % 1440) + 1440) % 1440;
  if (m >= 20 * 60 || m < 6 * 60) return 1;
  if (m >= 20 * 60 - 20) return (m - (20 * 60 - 20)) / 20;
  if (m < 6 * 60 + 20) return 1 - (m - 6 * 60) / 20;
  return 0;
}
