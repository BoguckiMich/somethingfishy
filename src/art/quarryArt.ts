import { lerpColor } from './dayCycle';
import { distanceToY, DOCK, FAR_SHORE_Y, NEAR_SHORE_TOP, SHORE_Y, W, WATER_BOTTOM } from './layout';
import { PAL } from './palette';
import { sprite, TRANSPARENT, type Sprite } from './pixelGrid';
import { bayer, mulberry32, Raster, rampDither } from './raster';
import { BOULDER_SIZES, scaleSprite, type BoulderSize } from './riverSprites';
import { BUSH, BUSH_BIG, FLOWER_WHITE, FLOWER_YELLOW, TUFT_A, TUFT_B } from './sprites';

/**
 * The Old quarry's pictures (slice 35a, docs/OLD_QUARRY.md section 2), pure: a terraced grey and ochre far wall with birches and a dark crack,
 * clear turquoise water with a pale shelf, a hard drop-off line and a blue-black pit, a flat stone shelf where Alex stands instead of the dock,
 * a gravel flat with the rusted gate, and the boulders. Same sizes and positions as the lake's pictures, so the scene lays them out with the
 * lake's numbers and `distanceToY` stays the shared mapping: the ledge (0-12 m), the drop-off (12-26 m) and the pit (26-40 m) line up with the colours.
 */

/** The quarry's own colours (water ramp, rock, rust): kept out of the shared palette, which is near its size limit. */
export const Q = {
  // Water, from the blue-black pit up to the pale ledge by the shore.
  w0: 0x0a2038,
  w1: 0x0f3552,
  w2: 0x13597a,
  w3: 0x1a6a86,
  w4: 0x1d7a98,
  w5: 0x2a97b0,
  w6: 0x3fb1bd,
  w7: 0x57c8c6,
  w8: 0x78d9cf,
  w9: 0x9be6d6,
  w10: 0xb4efe0,
  // Rock: ochre sandstone and blue-grey slate.
  ochre: 0xb98d55,
  ochreDark: 0x8a6842,
  ochreLight: 0xd6b57a,
  slate: 0x7c8394,
  slateDark: 0x555d70,
  slateLight: 0xa6adba,
  crack: 0x0e1220,
  // Rust.
  rust: 0x9c5a38,
  rustDark: 0x6b3a2a,
  rustLight: 0xc07a48,
  // Gravel.
  gravel0: 0x6f6c76,
  gravel1: 0x8f8b8c,
  gravel2: 0xb0a794,
  gravel3: 0xc4b189,
} as const;

const WATER_RAMP = [Q.w0, Q.w1, Q.w2, Q.w3, Q.w4, Q.w5, Q.w6, Q.w7, Q.w8, Q.w9, Q.w10];

const hash = (x: number, y: number, s = 0): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ---- Geometry the scene and the tests share ------------------------------------------------------

/** The far wall's picture starts here (world y) and is this tall; its base row is the lake's far shore row (`FAR_SHORE_Y`). */
export const WALL_TOP = 36;
export const WALL_H = FAR_SHORE_Y + 4 - WALL_TOP;
const WALL_BASE = FAR_SHORE_Y - WALL_TOP;

/** The waterline of the near bank (world y of the first gravel) at column x: the lake's gently wobbling shore. */
export function quarryWaterline(x: number): number {
  return SHORE_Y + Math.round(2.4 * Math.sin(x / 23) + 1.6 * Math.sin(x / 8.5 + 1));
}

/** The 12 m line: world y where the pale ledge ends and the drop-off begins, at column x (a wavy edge, not a ruler line). */
export function dropEdgeY(x: number): number {
  return Math.round(distanceToY(12) + 4 * Math.sin(x / 31 + 0.7) + 2.5 * Math.sin(x / 11));
}

/** The 26 m line: where the wall has gone down into the black pit. */
export function pitEdgeY(x: number): number {
  return Math.round(distanceToY(26) + 3 * Math.sin(x / 37) + 2 * Math.sin(x / 13 + 1));
}

/** The shelf's box (the dock's footprint): where the flat rock lies instead of planks. */
export const SHELF = { x: DOCK.x, y: DOCK.y, w: DOCK.w, h: DOCK.h };

/** Is this point open water of the pit and ledge (not the far wall, the near bank or the shelf, nor a boulder in the water)? `pad` keeps a margin. */
export function onQuarryWater(x: number, y: number, pad = 2): boolean {
  if (y < FAR_SHORE_Y + pad || y > quarryWaterline(x) - pad) return false;
  if (x >= SHELF.x - pad && x <= SHELF.x + SHELF.w + pad && y >= SHELF.y - pad) return false;
  return !QUARRY_ROCKS.some((r) => r.inWater && x >= rockBox(r).x - pad && x <= rockBox(r).x + rockBox(r).w + pad && y >= rockBox(r).y - pad && y <= rockBox(r).y + rockBox(r).h + pad);
}

// ---- Birches and boulders ------------------------------------------------------------------------

const LEAF = { H: PAL.leafHi, l: PAL.leafLight, m: PAL.leaf, d: PAL.leafDark, w: PAL.white, s: PAL.whiteShade, k: PAL.outlineSoft };

/** A birch: a pale trunk with dark ticks and a thin, light crown that clings to the rock. */
export const BIRCH = sprite(
  `
  ...mHl....
  ..lHlHlm..
  .lHllmHll.
  .mlHlmllHm
  ..mlmHlmd.
  ...mlmdm..
  ....mdm...
  ....sw....
  ....wk....
  ....sw....
  ...kws....
  ....wk....
  ....sw....
  ....ws.k..
  ...kwk....
  ....sw....
  `,
  LEAF,
);

export const BIRCH_BIG = scaleSprite(BIRCH, 1.3);
export const BIRCH_SMALL = BIRCH;

/** A quarry boulder: a rounded grey body lit from the upper left with an ochre cast, pale lichen specks on the crown and a dark wet foot. */
export function quarryBoulderSprite(size: BoulderSize, seed: number): Sprite {
  const { w, h } = BOULDER_SIZES[size];
  const rnd = mulberry32(seed);
  const pixels = new Int32Array(w * h).fill(TRANSPARENT);
  const cx = (w - 1) / 2;
  const wet = size === 's' ? 1 : 2;
  const wobble: number[] = [];
  for (let x = 0; x < w; x++) wobble.push((rnd() - 0.5) * 1.1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - cx) / (w / 2);
      const top = h - 1 - (h - 2) * Math.sqrt(Math.max(0, 1 - nx * nx)) + wobble[x];
      if (y < top || (nx * nx > 0.8 && y > h - 2)) continue;
      const lit = 1 - (x / w) * 0.6 - (y / h) * 0.7;
      let c: number = lit > 0.62 ? Q.ochreLight : lit > 0.28 ? PAL.stone : PAL.stoneDark;
      if (lit > 0.62 && bayer(x, y) < 0.4) c = PAL.stoneLight;
      const depth = y - Math.ceil(top);
      if (depth <= 1 && bayer(x + 1, y) < 0.3) c = PAL.leafHi; // lichen
      if (size === 'l' && x === Math.round(cx + 3) && y > 5 && y < 11) c = PAL.stoneDark;
      if (y >= h - wet) c = y === h - 1 ? PAL.outline : Q.slateDark;
      pixels[y * w + x] = c;
    }
  }
  return { width: w, height: h, pixels };
}

/** Boulders on the bank and a couple lying in the clear shallows (you see them through the water). All keep clear of the shelf, car, camp, sign, crate and the lawn. */
export interface QuarryRock {
  x: number;
  y: number;
  size: BoulderSize;
  inWater: boolean;
  flip: boolean;
}

export const QUARRY_ROCKS: readonly QuarryRock[] = [
  { x: 26, y: 441, size: 'l', inWater: true, flip: false },
  { x: 66, y: 454, size: 'm', inWater: false, flip: true },
  { x: 46, y: 454, size: 's', inWater: false, flip: false },
  { x: 356, y: 451, size: 'l', inWater: false, flip: false },
  { x: 318, y: 392, size: 'm', inWater: true, flip: true },
];

export const rockBox = (r: QuarryRock) => ({ x: r.x - BOULDER_SIZES[r.size].w / 2, y: r.y - BOULDER_SIZES[r.size].h, w: BOULDER_SIZES[r.size].w, h: BOULDER_SIZES[r.size].h });
export const quarryBoulderSeed = (size: BoulderSize): number => (size === 'l' ? 21 : size === 'm' ? 17 : 5);

// ---- The far wall --------------------------------------------------------------------------------

/** Terrace plateaus of the wall, back to front: x range, the top row (local) and the rock family. Higher = farther = hazier. */
export interface Terrace {
  x0: number;
  x1: number;
  top: number;
  kind: 'slate' | 'ochre';
  haze: number;
}

export const TERRACES: readonly Terrace[] = [
  { x0: -4, x1: 364, top: 44, kind: 'slate', haze: 0.55 },
  { x0: -4, x1: 168, top: 58, kind: 'slate', haze: 0.3 },
  { x0: 248, x1: 364, top: 52, kind: 'slate', haze: 0.3 },
  { x0: 150, x1: 262, top: 84, kind: 'ochre', haze: 0.25 },
  { x0: -4, x1: 118, top: 92, kind: 'ochre', haze: 0.05 },
  { x0: 126, x1: 214, top: 104, kind: 'ochre', haze: 0 },
  { x0: 226, x1: 364, top: 96, kind: 'ochre', haze: 0 },
];

/** Where a birch stands: x and the terrace whose top it clings to (index into TERRACES); the picture's bottom is that terrace's top row. */
const BIRCH_SPOTS: readonly [number, number, boolean][] = [
  [18, 4, false],
  [64, 4, true],
  [96, 1, false],
  [142, 1, true],
  [176, 3, false],
  [214, 5, true],
  [262, 2, false],
  [312, 6, false],
  [338, 2, true],
  [344, 6, true],
];

/** The dark crack in the front right terrace: x of its top, and its row span (local). */
export const CRACK = { x: 288, from: 70, to: 120 };

/** How many rows (0..3) of rock hang below the first water row at column x: a ragged foot instead of a ruled line. */
function footWobble(x: number): number {
  return Math.max(0, Math.min(3, Math.round(1.3 + 1.3 * Math.sin(x / 5.3) + 0.9 * Math.sin(x / 2.1 + 1))));
}

/** The wall as a column profile: for every x, the top row of the frontmost terrace that covers it. */
export function wallTopAt(x: number, t: Terrace): number {
  // A ragged plateau edge.
  return t.top + Math.round(1.6 * Math.sin(x / 9 + t.top) + 1.2 * Math.sin(x / 3.7 + t.x0));
}

function paintTerrace(r: Raster, t: Terrace, index: number): void {
  const faceBottom = WALL_BASE;
  for (let x = Math.max(0, t.x0); x < Math.min(W, t.x1); x++) {
    // A rounded-off left and right edge: the plateau drops away at its ends.
    const edge = Math.min(x - t.x0, t.x1 - x);
    const end = edge < 6 ? Math.round((6 - edge) * 1.3) : 0;
    const top = wallTopAt(x, t) + end;
    const strata = 5 + (index % 3);
    for (let y = top; y < faceBottom; y++) {
      const d = y - top;
      const n = hash(x >> 1, y, index);
      let base: number;
      let dark: number;
      let light: number;
      if (t.kind === 'slate') {
        base = Q.slate;
        dark = Q.slateDark;
        light = Q.slateLight;
        // Blue-grey, with ochre seams bleeding in lower down.
        if (d > 12 && hash(x >> 2, y >> 1, index + 9) < 0.22 + (d - 12) / 160) base = lerpColor(Q.slate, Q.ochre, 0.5);
      } else {
        base = Q.ochre;
        dark = Q.ochreDark;
        light = Q.ochreLight;
        if (hash(x >> 3, y >> 2, index + 4) < 0.18) base = lerpColor(Q.ochre, Q.slate, 0.45);
      }
      let c: number = base;
      if (d === 0) c = light; // sun-lit lip of the plateau
      else if (d === 1) c = bayer(x, y) < 0.6 ? light : base;
      else if (d === 2 && bayer(x + 1, y) < 0.35) c = PAL.leafDark; // scrub along the lip
      else {
        // Strata: faint horizontal beds; vertical striation from the column hash; drill marks every 14 px.
        const bed = (y + (x >> 4)) % strata === 0;
        if (bed) c = bayer(x, y) < 0.7 ? dark : base;
        else if (n < 0.14) c = dark;
        else if (n > 0.9) c = light;
        if (x % 14 === (index * 3) % 14 && d > 4 && d < 18 && (d % 5) < 3) c = dark; // drill-hole line
        // Shade toward the foot (the wall falls into shadow at the water).
        if (y > faceBottom - 8 && bayer(x, y) < (y - (faceBottom - 8)) / 10) c = dark;
      }
      // Light from the upper left: the top of a face is bright, a shadow sits under the lip, the foot falls dark.
      if (d >= 3 && d <= 5) c = lerpColor(c, Q.crack, 0.28);
      else if (d > 5) c = lerpColor(c, Q.crack, Math.min(0.3, (d - 5) / 90));
      if (t.haze > 0) c = lerpColor(c, PAL.hillFar, t.haze);
      r.set(x, y, c);
    }
  }
}

/** The far wall: a hazy blue ridge, three or four terraces of slate and ochre stepping down to the water, birches on the ledges, a rusty rail stub and the dark crack. */
export function quarryWallRaster(): Raster {
  const r = new Raster(W, WALL_H);
  // A distant, misty ridge behind everything.
  for (let x = 0; x < W; x++) {
    const crest = Math.round(40 + 7 * Math.sin(x / 47) + 3 * Math.sin(x / 15 + 1));
    for (let y = crest; y < WALL_BASE; y++) {
      const d = y - crest;
      let c: number = d === 0 ? lerpColor(PAL.hillFar, PAL.white, 0.3) : PAL.hillFar;
      if (d > 8 && bayer(x, y) < (d - 8) / 16) c = PAL.hillFarDark;
      r.set(x, y, c);
    }
  }
  TERRACES.forEach((t, i) => paintTerrace(r, t, i));
  // Birches on the ledges, the farther ones smaller and hazier.
  for (const [x, ti, small] of BIRCH_SPOTS) {
    const t = TERRACES[ti];
    const s = small ? BIRCH_SMALL : BIRCH_BIG;
    r.blit(s, x - Math.floor(s.width / 2), wallTopAt(x, t) + 3 - s.height, { mix: t.haze > 0 ? { color: PAL.hillFar, t: t.haze } : undefined, flip: hash(x, ti) < 0.5 });
  }
  // A rusty rail stub poking out of the left face: two rails and ties.
  const rx = 100;
  const ry = 90;
  for (let i = 0; i < 20; i++) {
    r.set(rx + i, ry + Math.floor(i / 7), Q.rust);
    r.set(rx + i, ry + 2 + Math.floor(i / 7), Q.rustDark);
    if (i % 5 === 1) r.rect(rx + i, ry - 1 + Math.floor(i / 7), 1, 5, PAL.woodDark);
  }
  r.set(rx + 20, ry + 3, Q.rustLight);
  // The dark crack: a jagged fissure from a ledge down the face, the bats' door.
  let cx = CRACK.x;
  for (let y = CRACK.from; y < CRACK.to; y++) {
    const half = y < CRACK.from + 8 ? 1 : y < CRACK.to - 12 ? 2 : 1;
    for (let x = cx - half; x <= cx + half; x++) r.set(x, y, Math.abs(x - cx) === half && hash(x, y) < 0.5 ? Q.slateDark : Q.crack);
    r.set(cx - half - 1, y, Q.ochreDark);
    if (hash(y, 3) < 0.34) cx += hash(y, 5) < 0.5 ? -1 : 1;
    if (y === CRACK.from + 18) r.rect(cx + 2, y, 2, 1, Q.crack); // a side split
  }
  // The foot of the wall: a dark wet line and a few fallen blocks where the rock meets the water.
  const rnd = mulberry32(31);
  for (let x = 0; x < W; x++) {
    const wob = footWobble(x);
    r.set(x, WALL_BASE - 2, Q.slateDark);
    r.set(x, WALL_BASE - 1, x % 3 === 0 ? Q.slate : Q.slateDark);
    // The wall's foot dips a few pixels into the water here and there (the water picture leaves those rows open).
    for (let k = 0; k <= wob; k++) r.set(x, WALL_BASE + k, k === wob ? Q.w2 : k === 0 ? Q.slateDark : x % 2 === 0 ? Q.slate : Q.slateDark);
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd() * W);
    const w = 3 + Math.floor(rnd() * 5);
    r.rect(x, WALL_BASE - 4, w, 3, Q.slate);
    r.rect(x, WALL_BASE - 4, w, 1, Q.slateLight);
    r.rect(x, WALL_BASE - 2, w, 1, Q.slateDark);
  }
  return r;
}

/** Wavy, faded mirror of the wall under it: kept bright enough to read in clear water. */
export function quarryReflectionRaster(wall: Raster, frame: number): Raster {
  const height = 46;
  const r = new Raster(W, height);
  const phase = frame * 2.1;
  for (let ry = 0; ry < height; ry++) {
    const sy = WALL_BASE + 2 - ry;
    if (sy < 0) continue;
    const dx = Math.round(Math.sin(ry * 0.6 + phase) * (0.8 + ry / 30));
    const fade = 1 - ry / height;
    for (let x = 0; x < W; x++) {
      const c = wall.get(x - dx, sy);
      if (c < 0) continue;
      if (bayer(x, ry) > fade * 1.2) continue;
      if ((ry + Math.round(phase)) % 5 === 0 && bayer(x + ry, ry) > 0.5) continue;
      r.set(x, ry, lerpColor(c, Q.w2, 0.5));
    }
  }
  return r;
}

// ---- The water -----------------------------------------------------------------------------------

/**
 * Clear quarry water in world rows `FAR_SHORE_Y`..`WATER_BOTTOM`: a pale turquoise ledge you can see the bottom of (stones, sand, a few
 * boulders), a lit lip and a hard dark step at the drop-off, a teal wall going down, and the blue-black pit. The ledge edge and the pit
 * edge follow `dropEdgeY` / `pitEdgeY`, which sit on the 12 m and 26 m lines of the shared distance mapping.
 */
export function quarryWaterRaster(): Raster {
  const h = WATER_BOTTOM - FAR_SHORE_Y;
  const r = new Raster(W, h);
  const rnd = mulberry32(2026);
  for (let ly = 0; ly < h; ly++) {
    const y = FAR_SHORE_Y + ly;
    for (let x = 0; x < W; x++) {
      const edge = dropEdgeY(x);
      const pit = pitEdgeY(x);
      let pos: number;
      if (y > edge) {
        // The ledge: deeper aqua at the lip, paler toward the shore.
        const d = Math.min(1, (y - edge) / (SHORE_Y - edge));
        pos = 6.4 + 3.2 * Math.sqrt(d);
        if (y <= edge + 1) pos = 10; // the sunlit lip
      } else if (y > edge - 4) {
        pos = 2.6; // the step: the wall falls away, dark right under the lip
      } else if (y > pit) {
        // The wall going down: teal, darkening toward the pit.
        const u = (edge - 4 - y) / (edge - 4 - pit);
        pos = 3.8 - 1.8 * u;
      } else {
        // The pit: deep and blue-black, a touch lighter just under the far wall.
        const u = (pit - y) / Math.max(1, pit - FAR_SHORE_Y);
        pos = 1.3 - 1.2 * u;
      }
      r.set(x, ly, rampDither(WATER_RAMP, pos, x, ly));
    }
  }
  // The bottom of the ledge: patches of sand and darker rock, and scattered stones you can see through the water.
  for (let ly = 0; ly < h; ly++) {
    const y = FAR_SHORE_Y + ly;
    for (let x = 0; x < W; x++) {
      if (y <= dropEdgeY(x) + 3 || y > SHORE_Y + 8) continue;
      const f = Math.sin(x / 9 + 1) + Math.sin(y / 6 + x / 17) + 0.8 * Math.sin((x + y) / 13);
      const here = r.get(x, ly);
      if (f > 1.5 && bayer(x, y) < 0.7) r.set(x, ly, lerpColor(here, Q.w10, 0.4)); // pale sand
      else if (f < -1.7 && bayer(x + 2, y) < 0.5) r.set(x, ly, lerpColor(here, Q.w5, 0.3)); // darker bed
    }
  }
  for (let i = 0; i < 170; i++) {
    const x = Math.floor(rnd() * W);
    const y = dropEdgeY(x) + 6 + Math.floor(rnd() * (SHORE_Y - dropEdgeY(x) - 12));
    const ly = y - FAR_SHORE_Y;
    const rad = 1 + Math.floor(rnd() * 3);
    const here = r.get(x, ly);
    if (here < 0) continue;
    const dark = lerpColor(here, Q.w4, 0.4);
    const light = lerpColor(here, Q.w10, 0.55);
    r.rect(x, ly, rad + 1, Math.max(1, rad), dark);
    r.rect(x, ly, rad + 1, 1, light);
  }
  // A handful of big boulders lying on the ledge floor, seen through the water: darker teal bodies with a lit upper left and a shadow under them.
  let placed = 0;
  for (let tries = 0; tries < 200 && placed < 8; tries++) {
    const x = 14 + Math.floor(rnd() * (W - 40));
    if (x > 218 && x < 292) continue; // keep the bobber column clean
    const edge = dropEdgeY(x);
    const y = edge + 18 + Math.floor(rnd() * (SHORE_Y - edge - 56));
    const rw = 6 + Math.floor(rnd() * 5);
    const rh = Math.round(rw * 0.55);
    placed++;
    // A rounded, lumpy dome: lit on the upper left, darker toward the lower right, never a flat oval.
    for (let dy = -rh - 1; dy <= rh + 1; dy++) {
      for (let dx = -rw - 1; dx <= rw + 1; dx++) {
        const e = (dx / rw) ** 2 + (dy / rh) ** 2;
        const here = r.get(x + dx, y + dy - FAR_SHORE_Y);
        if (here < 0 || e > 1 + (hash(dx, dy, x) - 0.5) * 0.35) continue;
        const tone = 0.35 + 0.22 * (dx / rw + dy / rh) * 0.5 + (e > 0.75 ? 0.12 : 0);
        r.set(x + dx, y + dy - FAR_SHORE_Y, dx + dy < -rw * 0.4 && e < 0.8 ? lerpColor(here, Q.w9, 0.25) : lerpColor(here, Q.w3, Math.min(0.75, tone + 0.15)));
      }
    }
  }
  // Ripples of light on the ledge floor: short bright wiggles.
  for (let i = 0; i < 110; i++) {
    const x = Math.floor(rnd() * W);
    const y = dropEdgeY(x) + 4 + Math.floor(rnd() * (SHORE_Y - dropEdgeY(x) - 10));
    const len = 3 + Math.floor(rnd() * 5);
    const here = r.get(x, y - FAR_SHORE_Y);
    if (here < 0) continue;
    for (let k = 0; k < len; k++) r.set(x + k, y - FAR_SHORE_Y + (k % 4 === 3 ? 1 : 0), lerpColor(here, Q.w10, 0.5));
  }
  // The ledge under the far cliffs: a pale rim along the wall's foot (rock continues under the water there).
  for (let x = 0; x < W; x++) {
    const wob = footWobble(x);
    const rim = 4 + Math.floor(hash(x >> 1, 7) * 4);
    for (let i = 0; i < rim; i++) r.set(x, i, i < 2 ? Q.w4 : rampDither([Q.w3, Q.w4], 0.5, x, i));
    // Rock of the wall's foot shows through where it dips below the first water row.
    for (let i = 0; i < wob; i++) r.data[(i * W + x) * 4 + 3] = 0;
  }
  // A few deeper, darker slabs on the drop-off face: rock strata you can see going down.
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(rnd() * W);
    const y = pitEdgeY(x) + 2 + Math.floor(rnd() * Math.max(2, dropEdgeY(x) - 5 - pitEdgeY(x)));
    const here = r.get(x, y - FAR_SHORE_Y);
    if (here < 0) continue;
    const len = 4 + Math.floor(rnd() * 8);
    for (let k = 0; k < len; k++) r.set(x + k, y - FAR_SHORE_Y, lerpColor(here, k % 2 ? Q.w1 : Q.w5, 0.4));
  }
  return r;
}

// ---- Gentle shimmer ------------------------------------------------------------------------------

export interface QuarryShimmer {
  x: number;
  y: number;
  w: number;
  speed: number;
  phase: number;
  rate: number;
}

export const SHIMMER_COUNT = 30;

/** A fixed scatter of slow shimmer bands over the open water (no current: they hardly drift, they brighten and fade). */
export function makeShimmers(): QuarryShimmer[] {
  const rnd = mulberry32(88);
  const out: QuarryShimmer[] = [];
  while (out.length < SHIMMER_COUNT) {
    const x = Math.floor(rnd() * W);
    const y = FAR_SHORE_Y + 8 + Math.floor(Math.pow(rnd(), 0.85) * (SHORE_Y - FAR_SHORE_Y - 28));
    const w = 5 + Math.floor(rnd() * 11);
    if (!onQuarryWater(x, y, 3) || !onQuarryWater(x + w, y, 3)) continue;
    out.push({ x, y, w, speed: 0.6 + rnd() * 1.2, phase: rnd() * 6.28, rate: 0.5 + rnd() * 0.9 });
  }
  return out;
}

/** The band's placement and brightness (0..1) at time `t` seconds: it creeps a few pixels sideways and breathes. */
export function shimmerAt(s: QuarryShimmer, t: number): { x: number; y: number; w: number; alpha: number } {
  const v = Math.sin(t * s.rate + s.phase);
  const alpha = v > 0 ? v * v : 0;
  return { x: Math.round(s.x + Math.sin(t * 0.15 * s.speed + s.phase) * 5), y: s.y, w: s.w, alpha };
}

// ---- The stone shelf -----------------------------------------------------------------------------

/** The iron ring's place on the shelf (local to the picture, its middle). */
export const SHELF_RING = { x: 112, y: 12 };

/** The shelf's left and right edge (local x, exclusive right) on row y: rounded far corners, each bedding layer stepping out or in a little like real
 * strata, a slow wobble, and the full footprint where it meets the bank. */
function shelfEdges(y: number): [number, number] {
  const corner = y < 10 ? Math.round(10 - Math.sqrt(Math.max(0, 100 - (10 - y) * (10 - y)))) : 0;
  const near = Math.max(0, Math.min(1, (y - 80) / 14));
  let i = 0;
  for (let k = 0; k < SHELF_BEDS.length; k++) if (y >= SHELF_BEDS[k]) i = k;
  const stepL = Math.floor(hash(i, 7, 5) * 7);
  const stepR = Math.floor(hash(i, 8, 5) * 7);
  const wobL = (1 - near) * (stepL + 1 + Math.sin(y / 5 + 0.4) + 0.6 * Math.sin(y / 2.1));
  const wobR = (1 - near) * (stepR + 1 + Math.sin(y / 6 + 2.1) + 0.6 * Math.sin(y / 1.9 + 1));
  return [4 + Math.max(corner, Math.round(wobL)), DOCK.w - 4 - Math.max(corner, Math.round(wobR))];
}

/** The top of the bedding layer that row y belongs to, at column x (wavy lines across the shelf, like the far wall's strata). */
const SHELF_BEDS = [0, 17, 33, 51, 68, 88];
function shelfBed(x: number, y: number): { i: number; top: number } {
  let i = 0;
  let top = 0;
  for (let k = 0; k < SHELF_BEDS.length; k++) {
    const t = SHELF_BEDS[k] + Math.round(1.5 * Math.sin(x / 13 + k * 1.7) + 0.7 * Math.sin(x / 5 + k));
    if (y >= t) {
      i = k;
      top = t;
    }
  }
  return { i, top };
}

/**
 * A flat sandstone ledge in the dock's footprint (redrawn 2026-11-29: the old crazy-paving read as a patio): ochre and grey bedding layers like the far
 * wall, each with a lit lip and a dark joint, a few cut-block joints across them, a rounded, wobbling outline with a bevel (lit left, shaded right), a
 * dark wet rim and a foam line where it meets the water, moss in the joints near the bank, loose chips, and an iron ring with its bolt plate.
 */
export function quarryShelfRaster(): Raster {
  const r = new Raster(DOCK.w, DOCK.h);
  const rnd = mulberry32(1931);
  const top = (x: number) => 3 + Math.round(0.8 * Math.sin(x / 6) + 0.6 * Math.sin(x / 2.6 + 1));
  const waterRow = (x: number) => quarryWaterline(DOCK.x + x) - DOCK.y; // below this the shelf sits on the bank, not in the water
  const inside = (x: number, y: number) => {
    if (y < top(x) || y >= DOCK.h) return false;
    const [l, rr] = shelfEdges(y);
    return x >= l && x < rr;
  };
  const base = lerpColor(PAL.stoneLight, Q.ochre, 0.32);
  const tones = [lerpColor(base, Q.ochreLight, 0.3), lerpColor(base, PAL.stone, 0.35), lerpColor(base, Q.ochre, 0.2), lerpColor(base, Q.slateLight, 0.4), lerpColor(base, Q.ochreLight, 0.15), lerpColor(base, PAL.stone, 0.25)];
  // Cut-block joints: per layer one or two upright cracks at fixed places.
  const joints = SHELF_BEDS.map((_, k) => [14 + Math.floor(hash(k, 1, 4) * 40), 62 + Math.floor(hash(k, 2, 4) * 46)].filter((_, j) => j === 0 || hash(k, 3, 4) < 0.7));

  for (let y = 0; y < DOCK.h; y++) {
    for (let x = 0; x < DOCK.w; x++) {
      if (!inside(x, y)) {
        // A soft shadow beside the shelf, and a broken foam line where water touches it.
        const touches = inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1);
        if (touches && y < waterRow(x) - 1 && hash(x, y, 11) < 0.55) r.set(x, y, Q.w10, 150);
        else if (y > 3 && (inside(x + 2, y) || inside(x - 2, y) || inside(x + 3, y) || inside(x - 3, y)) && bayer(x, y) < 0.5) r.set(x, y, PAL.outline, 50);
        continue;
      }
      const { i, top: bedTop } = shelfBed(x, y);
      let c: number = tones[i % tones.length];
      const d = y - bedTop;
      if (d === 0 && i > 0) c = lerpColor(c, PAL.stoneDark, 0.55); // the joint
      else if (d === 1 && i > 0) c = lerpColor(c, PAL.white, 0.22); // the lit lip of the layer below
      else if (d === 2 && i > 0 && bayer(x, y) < 0.5) c = lerpColor(c, PAL.white, 0.12);
      // Upright joints between cut blocks.
      for (const jx of joints[i]) {
        const wx = jx + Math.round(Math.sin(y / 4 + jx) * 0.6);
        if (x === wx && d > 0) c = lerpColor(c, PAL.stoneDark, 0.5);
        else if (x === wx + 1 && d > 1) c = lerpColor(c, PAL.white, 0.15);
      }
      // Grain: a soft dither, no white specks.
      const g = hash(x, y, 2);
      if (g < 0.07) c = lerpColor(c, PAL.stoneDark, 0.22);
      else if (g > 0.95) c = lerpColor(c, PAL.white, 0.14);
      // The bevel: lit left edge, shaded right edge, a dark wet far lip.
      const [l, rr] = shelfEdges(y);
      if (x === l || y === top(x)) c = lerpColor(c, PAL.white, 0.3);
      if (x >= rr - 2) c = lerpColor(c, PAL.stoneDark, x === rr - 1 ? 0.55 : 0.3);
      if (y <= top(x) + 2 && y > top(x)) c = lerpColor(c, Q.slateDark, y === top(x) + 1 ? 0.45 : 0.25);
      r.set(x, y, c);
    }
  }
  // A dark outline around the whole ledge.
  for (let y = 0; y < DOCK.h; y++) {
    for (let x = 0; x < DOCK.w; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1)) r.set(x, y, lerpColor(PAL.outline, PAL.stoneDark, 0.35));
    }
  }
  // Moss in the joints, more of it toward the bank, and on the edges.
  for (let y = 4; y < DOCK.h; y++) {
    for (let x = 0; x < DOCK.w; x++) {
      if (!inside(x, y)) continue;
      const { i, top: bedTop } = shelfBed(x, y);
      const joint = (y - bedTop <= 1 && i > 0) || !inside(x - 2, y) || !inside(x + 2, y);
      const chance = joint ? 0.05 + (y / DOCK.h) * 0.18 : 0;
      if (hash(x, y, 8) < chance) {
        r.set(x, y, hash(x, y, 6) < 0.5 ? PAL.leafDark : PAL.leaf);
        if (hash(x, y, 9) < 0.5 && inside(x + 1, y)) r.set(x + 1, y, PAL.leafDark);
      }
    }
  }
  // Loose chips of rock with a dot of shadow.
  for (let n = 0; n < 9; n++) {
    const x = 10 + Math.floor(rnd() * (DOCK.w - 20));
    const y = 8 + Math.floor(rnd() * (DOCK.h - 16));
    if (!inside(x, y) || !inside(x + 2, y + 2)) continue;
    r.rect(x, y + 1, 2, 1, PAL.stoneDark);
    r.set(x, y, PAL.stoneLight);
    r.set(x + 1, y, lerpColor(PAL.stoneLight, PAL.white, 0.3));
  }
  // The iron ring with its bolt plate, and a rust stain running down from it.
  const { x: rx, y: ry } = SHELF_RING;
  for (let k = 0; k < 8; k++) if (hash(rx, k, 3) < 0.7) r.set(rx - 1 + (k % 3), ry + 6 + k, lerpColor(r.get(rx, ry + 6 + k) < 0 ? PAL.stone : r.get(rx, ry + 6 + k), Q.rust, 0.35));
  r.rect(rx - 4, ry + 3, 9, 3, PAL.outline, 90);
  r.rect(rx - 3, ry + 2, 7, 4, Q.rustDark);
  r.rect(rx - 3, ry + 2, 7, 1, Q.rustLight);
  r.set(rx - 2, ry + 3, Q.rustLight);
  r.set(rx + 2, ry + 3, Q.rustLight);
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    r.set(Math.round(rx + Math.cos(ang) * 3.5), Math.round(ry - 1 + Math.sin(ang) * 3), a % 4 === 0 ? Q.rustLight : Q.rust);
  }
  r.set(rx, ry - 4, Q.rustDark);
  return r;
}

// ---- The near bank -------------------------------------------------------------------------------

const NS_H = 640 - NEAR_SHORE_TOP;
const shoreRow = (x: number) => quarryWaterline(x) - NEAR_SHORE_TOP;

/**
 * The gravel flat: a wet stone edge, grey and ochre gravel that thins into dry grass toward the bottom, a faint rutted track from the car side,
 * pebbles, tufts and the odd flower. The lake's near shore is the pattern (same size and shoreline), the colours are the quarry's.
 */
export function quarryNearShoreRaster(): Raster {
  const r = new Raster(W, NS_H);
  const rnd = mulberry32(1930);
  for (let x = 0; x < W; x++) {
    const ys = shoreRow(x);
    // Wet stone edge with a thin ripple of foam.
    if (rnd() < 0.7) r.set(x, ys - 2, PAL.foam, 130);
    r.set(x, ys - 1, (x + ys) % 2 === 0 ? Q.w10 : Q.gravel2);
    r.set(x, ys, Q.gravel0);
    r.set(x, ys + 1, Q.gravel0);
    for (let y = ys + 2; y < NS_H; y++) {
      const depth = y - ys;
      const v = Math.sin(x / 9) + Math.sin(y / 7 + x / 23) + (rnd() - 0.5) * 0.9;
      // Gravel at the water, dry grass taking over with distance (patchy, never a line).
      const patch = Math.sin(x / 15) * Math.sin(y / 11 + 1) + 0.4 * Math.sin((x + y) / 7);
      const pGrass = Math.min(1, Math.max(0, (depth - 18) / 50)) * (patch > 0.2 ? 0.95 : 0.1);
      if (rnd() < pGrass) {
        let c: number = v > 1.15 ? PAL.grass2 : v < -0.75 ? PAL.grass0 : PAL.grass1;
        if (rnd() < 0.025) c = PAL.grass3;
        c = lerpColor(c, Q.gravel3, 0.25); // dry, dusty grass
        if (y > NS_H - 40 && bayer(x, y) < (y - (NS_H - 40)) / 40) c = PAL.grass0;
        r.set(x, y, c);
      } else {
        let c: number = v > 0.6 ? Q.gravel3 : v < -0.7 ? Q.gravel0 : Q.gravel1;
        if (rnd() < 0.14) c = Q.gravel2;
        else if (rnd() < 0.08) c = Q.gravel0;
        if (depth < 4 && bayer(x, y) < 0.5) c = Q.gravel0;
        if (y > NS_H - 40 && bayer(x, y) < (y - (NS_H - 40)) / 40) c = Q.gravel0;
        r.set(x, y, c);
      }
    }
  }
  // The track the car came in on: two pale ruts from the left edge, bending up toward the gate at the right.
  for (let x = 0; x < W; x++) {
    const t = x / W;
    const cy = 95 - Math.round(4 * Math.sin(x / 26)) - Math.round(Math.pow(t, 1.6) * 44);
    const half = x < 70 ? 14 : Math.max(2, Math.round(14 * (1 - (x - 70) / 190)));
    if (half <= 2 && x > 240 && x % 2 === 0) continue;
    for (let y = cy - half; y <= cy + half; y++) {
      if (y < shoreRow(x) + 8 || y >= NS_H) continue;
      const edge = y === cy - half || y === cy + half;
      const rut = (y === cy - Math.round(half * 0.5) || y === cy + Math.round(half * 0.5)) && x % 7 !== 0;
      let c: number = edge ? Q.gravel1 : Q.gravel3;
      if (rut) c = Q.gravel0;
      else if (!edge && bayer(x, y) < 0.14) c = Q.gravel2;
      if (edge && bayer(x, y) < 0.4) continue;
      r.set(x, y, c);
    }
  }
  // Pebbles on the gravel.
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(rnd() * (W - 4));
    const y = shoreRow(x) + 4 + Math.floor(rnd() * 40);
    r.rect(x, y, 3, 2, Q.gravel1);
    r.set(x, y, PAL.stoneLight);
    r.set(x + 1, y, PAL.stoneLight);
    r.rect(x + 1, y + 2, 2, 1, Q.gravel0);
  }
  // Foreground bushes in the bottom corners, tufts and a few flowers.
  r.blit(BUSH_BIG, -6, NS_H - 44);
  r.blit(BUSH_BIG, W - 26, NS_H - 52, { flip: true });
  r.blit(BUSH, 276, NS_H - 30);
  r.blit(BUSH, 84, NS_H - 70);
  r.blit(BUSH, 262, NS_H - 76, { flip: true });
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rnd() * (W - 6));
    const y = shoreRow(x) + 20 + Math.floor(rnd() * (NS_H - shoreRow(x) - 28));
    r.blit(rnd() < 0.5 ? TUFT_A : TUFT_B, x, y);
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(rnd() * (W - 4));
    const y = shoreRow(x) + 30 + Math.floor(rnd() * (NS_H - shoreRow(x) - 40));
    r.blit(rnd() < 0.5 ? FLOWER_YELLOW : FLOWER_WHITE, x, y);
  }
  return r;
}

// ---- The gate ------------------------------------------------------------------------------------

/** The rusted gate on the right of the bank, behind the notice board and the windsock: two stone pillars, rusty bars and the plate hanging in the middle. */
export const GATE_SIZE = { w: 64, h: 44 };
export const GATE_FEET = { x: 310, y: 450 };
export const GATE_BOX = { x: GATE_FEET.x - GATE_SIZE.w / 2, y: GATE_FEET.y - GATE_SIZE.h, w: GATE_SIZE.w, h: GATE_SIZE.h };

export function quarryGateRaster(): Raster {
  const r = new Raster(GATE_SIZE.w, GATE_SIZE.h);
  const base = GATE_SIZE.h - 1;
  const pillar = (px: number) => {
    for (let y = 4; y <= base; y++) {
      for (let x = px; x < px + 8; x++) {
        const course = Math.floor((y - 4) / 5);
        const inRow = (y - 4) % 5;
        let c: number = (course + (x >= px + 4 ? 1 : 0)) % 2 === 0 ? PAL.stone : PAL.stoneLight;
        if (inRow === 4 || x === px + 4) c = PAL.stoneDark;
        if (x === px) c = PAL.stoneLight;
        if (x === px + 7) c = PAL.stoneDark;
        if (hash(x, y, 1) < 0.08) c = Q.ochre;
        r.set(x, y, c);
      }
    }
    r.rect(px - 1, 2, 10, 3, PAL.stoneLight);
    r.rect(px - 1, 4, 10, 1, PAL.stoneDark);
    r.rect(px, 1, 8, 1, PAL.white);
    r.rect(px, base - 1, 8, 2, PAL.stoneDark);
  };
  pillar(2);
  pillar(GATE_SIZE.w - 10);
  // Rusty rails and bars between the pillars: two leaves, a gap between them, one leaf sagging.
  const rust = (x: number, y: number) => (hash(x, y, 3) < 0.2 ? Q.rustLight : hash(x, y, 4) < 0.3 ? Q.rustDark : Q.rust);
  const left = { a: 11, b: 30 };
  const right = { a: 33, b: 52 };
  for (const leaf of [left, right]) {
    for (let x = leaf.a; x <= leaf.b; x++) {
      for (const ry of [9, 10, 31, 32]) r.set(x, ry, rust(x, ry));
    }
    for (let x = leaf.a + 1; x <= leaf.b; x += 4) {
      for (let y = 11; y < 31; y++) {
        if (hash(x, y, 7) < 0.06) continue; // a rusted-through spot
        r.set(x, y, rust(x, y));
      }
    }
    // The diagonal brace.
    for (let i = 0; i < 20; i++) {
      const bx = leaf.a + Math.round((i / 19) * (leaf.b - leaf.a));
      r.set(bx, 11 + i, Q.rustDark);
    }
  }
  // The padlock chain hangs across the gap.
  for (let i = 0; i < 9; i++) r.set(30 + Math.round(i * 0.35), 18 + i, i % 2 ? PAL.stoneLight : PAL.stoneDark);
  r.rect(30, 27, 4, 3, PAL.stoneDark);
  r.set(31, 27, PAL.stoneLight);
  // The old sign plate on the top rail: pale enamel, a rust rim and three dark lines of lettering.
  r.rect(21, 11, 22, 11, Q.rustDark);
  r.rect(22, 12, 20, 9, PAL.cream);
  r.rect(22, 12, 20, 1, PAL.white);
  r.rect(22, 20, 20, 1, PAL.sandDark);
  r.rect(24, 14, 16, 1, PAL.woodDeep);
  r.rect(26, 16, 12, 1, PAL.woodDark);
  r.rect(28, 18, 8, 1, PAL.woodDark);
  r.set(22, 12, Q.rust);
  r.set(41, 20, Q.rust);
  r.set(23, 11, Q.rustLight);
  r.set(40, 11, Q.rustLight);
  // Weeds at the foot.
  for (let x = 12; x < 52; x += 3) {
    if (hash(x, 1, 9) < 0.7) {
      r.set(x, base, PAL.leafDark);
      r.set(x, base - 1, PAL.leaf);
      if (hash(x, 2, 9) < 0.4) r.set(x + 1, base - 2, PAL.leafLight);
    }
  }
  return r;
}
