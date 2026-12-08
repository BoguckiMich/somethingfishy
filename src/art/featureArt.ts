import type { WaterFeature } from '../core/features';
import { lerpColor } from './dayCycle';
import { distanceToY } from './layout';
import { PAL } from './palette';
import { sprite, TRANSPARENT, type Sprite } from './pixelGrid';
import { bayer, mulberry32 } from './raster';

/**
 * The art of the water features (slice 54, pure). Lily pads and reeds are the lake's old sprites placed in more numbers, the rest is new: a sunken log you
 * see through the water, a willow limb hanging over the left bank, the swirl of slack water behind a boulder, a gravel run with pale pebbles and a few
 * glints. All of it lies on the water as scenery (never a marker), inside the same boxes `core/features.ts` checks, so what you see is where the fish are.
 */

/** Texture keys of the new sprites (the lake's lilyA / lilyB / reed and the river's boulders already have theirs). */
export const FEATURE_TEX = { log: 'feat:log', willow: 'feat:willow', swirl: 'feat:swirl', flower: 'feat:flower', glint: 'feat:glint', gravel: (w: number, h: number) => `feat:gravel:${w}x${h}` } as const;

const tint = (c: number, toward: number, t: number): number => lerpColor(c, toward, t);

// ---- Sprites -------------------------------------------------------------------------------------

/** A log lying on the bottom, seen through the water (46 x 14): tinted toward the water, a lit upper edge, a pale cut end with rings, a broken branch stub and moss. */
export function sunkenLogSprite(): Sprite {
  const w = 46;
  const h = 14;
  const rnd = mulberry32(54);
  const pixels = new Int32Array(w * h).fill(TRANSPARENT);
  const water = PAL.deep2;
  const put = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < w && y < h) pixels[y * w + x] = c;
  };
  const cy = (x: number) => 8 - (x - 22) * 0.07;
  const r = 3.6;
  for (let x = 2; x <= 43; x++) {
    const c = cy(x);
    for (let y = Math.floor(c - r); y <= Math.ceil(c + r); y++) {
      const d = (y - c) / r;
      if (Math.abs(d) > 1) continue;
      let col: number = d < -0.45 ? PAL.woodLight : d < 0.3 ? PAL.wood : PAL.woodDark;
      if (bayer(x, y) < 0.18 && Math.abs(d) < 0.8) col = PAL.woodDark; // bark furrows
      if (d > 0.82) col = PAL.woodDeep; // the shadow under it
      put(x, y, tint(col, water, 0.42));
    }
  }
  // The cut end (right): a pale ellipse with a ring.
  for (let y = 3; y <= 12; y++) for (let x = 38; x <= 44; x++) {
    const nx = (x - 41.2) / 3.4;
    const ny = (y - cy(41)) / 4.2;
    const e = nx * nx + ny * ny;
    if (e <= 1) put(x, y, tint(e > 0.6 ? PAL.woodHi : e > 0.2 ? PAL.sandDark : PAL.woodHi, water, 0.35));
  }
  // A broken branch stub standing up, and moss in patches.
  for (let y = 1; y <= 5; y++) put(14 + (y > 3 ? 0 : 1), y, tint(y < 3 ? PAL.woodLight : PAL.wood, water, 0.42));
  for (let i = 0; i < 9; i++) put(6 + Math.floor(rnd() * 30), Math.round(cy(20) - 1 + rnd() * 3), tint(PAL.leaf, water, 0.35));
  // Where the water's surface slides over the log: a few bright flecks above it.
  for (let x = 4; x < 40; x += 3) if (rnd() < 0.55) put(x, Math.floor(cy(x) - r) - 1, tint(PAL.shallow3, water, 0.15));
  return { width: w, height: h, pixels };
}

/** A willow limb hanging over the left bank (70 x 44): a limb coming in from the edge of the picture, leaf tufts on it, and fronds drooping to the water. */
export function willowLimbSprite(): Sprite {
  const w = 70;
  const h = 44;
  const rnd = mulberry32(7);
  const pixels = new Int32Array(w * h).fill(TRANSPARENT);
  const put = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < w && y < h) pixels[y * w + x] = c;
  };
  const limbY = (x: number) => 3 + 8 * Math.pow(x / 56, 1.6);
  for (let x = 0; x <= 56; x++) {
    const y = Math.round(limbY(x));
    const t = x < 40 ? 3 : 2;
    for (let k = 0; k < t; k++) put(x, y + k, k === 0 ? PAL.woodLight : k === t - 1 ? PAL.woodDeep : PAL.woodDark);
  }
  // Leaf tufts along the limb.
  for (let x = 6; x <= 60; x += 4) {
    const y = Math.round(limbY(Math.min(x, 56)));
    for (let k = 0; k < 7; k++) put(x + Math.round((rnd() - 0.5) * 5), y - 1 + Math.round((rnd() - 0.2) * 4), rnd() < 0.3 ? PAL.leafLight : rnd() < 0.6 ? PAL.leaf : PAL.leafDark);
  }
  // Fronds.
  for (let x = 3; x < 66; x += 2) {
    const start = Math.round(limbY(Math.min(x, 56))) + 2;
    const len = (14 + 26 * Math.sin(Math.PI * Math.min(1, x / 66)) * (0.6 + 0.4 * rnd())) | 0;
    let sx = x;
    for (let k = 0; k < len && start + k < h; k++) {
      const t = k / len;
      if (k % 7 === 6 && rnd() < 0.45) continue;
      put(sx, start + k, t < 0.3 ? PAL.leafLight : t < 0.7 ? PAL.leaf : PAL.leafDark);
      if (k % 8 === 7) sx += rnd() < 0.5 ? -1 : 1;
    }
  }
  return { width: w, height: h, pixels };
}

/** The swirl of slack water behind a boulder (44 x 14): two broken rings of foam, the inner one brighter. */
export function eddySwirlSprite(): Sprite {
  const w = 44;
  const h = 14;
  const pixels = new Int32Array(w * h).fill(TRANSPARENT);
  const rings: { rx: number; ry: number; c: number; gap: number }[] = [
    { rx: 8, ry: 2.6, c: PAL.foam, gap: 0.2 },
    { rx: 16, ry: 4.6, c: PAL.shallow3, gap: 0.55 },
    { rx: 21, ry: 6, c: PAL.foam, gap: 0.9 },
  ];
  for (const ring of rings) {
    for (let a = 0; a < 360; a += 3) {
      const t = (a / 360 + ring.gap) % 1;
      if (t > 0.62 && t < 0.78) continue; // the break in the ring
      const x = Math.round(22 + Math.cos((a * Math.PI) / 180) * ring.rx);
      const y = Math.round(7 + Math.sin((a * Math.PI) / 180) * ring.ry);
      if (x >= 0 && y >= 0 && x < w && y < h) pixels[y * w + x] = ring.c;
    }
  }
  return { width: w, height: h, pixels };
}

/** A water-lily bloom (5 x 4): white petals round a gold heart. */
export const LILY_FLOWER: Sprite = sprite(
  `
  .wpw.
  wpgpw
  .www.
  ..l..
`,
  { w: PAL.white, p: PAL.pink, g: PAL.gold, l: PAL.lilyDark },
);

/** A two-pixel glint of light on the gravel. */
export const GRAVEL_GLINT: Sprite = sprite(`
  ww
  .w
`, { w: PAL.white });

/** A run of pale pebbles seen under the water (w x h): thick in the middle and thinning to ragged edges, each pebble with a dark pixel below it. */
export function gravelRunSprite(w: number, h: number): Sprite {
  const rnd = mulberry32(w * 31 + h);
  const pixels = new Int32Array(w * h).fill(TRANSPARENT);
  const water = PAL.shallow1;
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const nx = (x - (w - 1) / 2) / (w / 2);
      const ny = (y - (h - 1) / 2) / (h / 2);
      const e = Math.sqrt(nx * nx + ny * ny);
      if (e > 1) continue;
      if (rnd() > 0.5 * (1 - e * e) + 0.04 || bayer(x, y) > 0.7) continue;
      const light = rnd();
      pixels[y * w + x] = tint(light < 0.4 ? PAL.sandLight : light < 0.75 ? PAL.stoneLight : PAL.sand, water, 0.28);
      if (rnd() < 0.5) pixels[y * w + x + 1] = tint(PAL.stone, water, 0.3);
      if (pixels[(y + 1) * w + x] === TRANSPARENT) pixels[(y + 1) * w + x] = tint(PAL.stoneDark, water, 0.45);
    }
  }
  return { width: w, height: h, pixels };
}

// ---- Placement -----------------------------------------------------------------------------------

/** One picture of a feature: a texture key at a screen position (`origin` 0 = the top left, 1 = bottom left, 0.5 = bottom middle for the boulder). */
export interface FeaturePlacement {
  key: string;
  x: number;
  y: number;
  origin: 'topLeft' | 'bottomLeft' | 'bottomMiddle';
  alpha?: number;
  flipX?: boolean;
  /** Added to the base depth (the pictures of a feature draw back to front by y). */
  z?: number;
  /** A slow pulse (a tween) of the picture's alpha between `alpha` and `pulse`, a period in ms. */
  pulse?: { to: number; periodMs: number; delayMs: number };
  /** A sprite drawn once at this size (the gravel): the scene bakes `gravelRunSprite(w, h)`. */
  gravel?: { w: number; h: number };
}

/** The screen y of a distance at column x; `bend` is the river's offset of the band at that column (0 at the lake). */
export const featureY = (m: number, x: number, bend: (x: number) => number): number => Math.round(distanceToY(m) + bend(x));

/** The pictures of one feature, deterministic. `bend` is `riverArt.bandBendY` at the river and nothing at the lake. */
export function featurePlacements(f: WaterFeature, bend: (x: number) => number = () => 0): FeaturePlacement[] {
  const cx = (f.x0 + f.x1) / 2;
  const cm = (f.fromM + f.toM) / 2;
  const rnd = mulberry32(f.x0 * 7 + f.fromM);
  const out: FeaturePlacement[] = [];
  switch (f.kind) {
    case 'lilyPads': {
      // Pads scattered over the oval, a bloom on two of them.
      const spots: { x: number; y: number }[] = [];
      for (let tries = 0; tries < 200 && spots.length < 12; tries++) {
        const a = rnd() * Math.PI * 2;
        const rad = Math.sqrt(rnd()) * 0.9;
        const x = Math.round(cx + Math.cos(a) * rad * ((f.x1 - f.x0) / 2));
        const y = featureY(cm + Math.sin(a) * rad * ((f.toM - f.fromM) / 2), x, bend);
        if (spots.every((s) => Math.abs(s.x - x) > 14 || Math.abs(s.y - y) > 6)) spots.push({ x, y });
      }
      spots.sort((a, b) => a.y - b.y).forEach((s, i) => {
        out.push({ key: i % 2 === 0 ? 'lilyA' : 'lilyB', x: s.x - 4, y: s.y, origin: 'topLeft', z: s.y / 10000 });
        if (i === 2 || i === 6) out.push({ key: FEATURE_TEX.flower, x: s.x - 1, y: s.y - 3, origin: 'topLeft', z: s.y / 10000 + 0.00005 });
      });
      return out;
    }
    case 'reedBed': {
      const spots: { x: number; y: number }[] = [];
      for (let tries = 0; tries < 200 && spots.length < 6; tries++) {
        const a = rnd() * Math.PI * 2;
        const rad = Math.sqrt(rnd()) * 0.85;
        const x = Math.round(cx + Math.cos(a) * rad * ((f.x1 - f.x0) / 2));
        const y = featureY(cm + Math.sin(a) * rad * ((f.toM - f.fromM) / 2), x, bend);
        if (spots.every((s) => Math.abs(s.x - x) > 9 || Math.abs(s.y - y) > 5)) spots.push({ x: x - 5, y: y + 5 });
      }
      spots.sort((a, b) => a.y - b.y).forEach((s) => out.push({ key: 'reed', x: s.x, y: s.y, origin: 'bottomLeft', z: s.y / 10000 }));
      return out;
    }
    case 'sunkenLog':
      return [{ key: FEATURE_TEX.log, x: Math.round(cx - 23), y: featureY(cm, cx, bend) - 7, origin: 'topLeft', alpha: 0.9 }];
    case 'willow':
      return [{ key: FEATURE_TEX.willow, x: 0, y: featureY(cm, cx, bend) - 30, origin: 'topLeft', z: 0.0002 }];
    case 'boulderEddy': {
      const bx = Math.round(f.x1 - 8);
      const by = featureY(cm, bx, bend) + 4;
      return [
        { key: FEATURE_TEX.swirl, x: Math.round(bx - 52), y: by - 12, origin: 'topLeft', alpha: 0.5, pulse: { to: 0.18, periodMs: 3200, delayMs: 0 } },
        { key: 'boulder:l', x: bx, y: by, origin: 'bottomMiddle', flipX: true, z: 0.0002 },
      ];
    }
    case 'gravelRun': {
      const x0 = f.x0;
      const near = featureY(f.fromM, cx, bend);
      const far = featureY(f.toM, cx, bend);
      const w = Math.round(f.x1 - f.x0);
      const h = Math.max(8, near - far); // the far end of the run is higher up the screen
      const top = far;
      out.push({ key: FEATURE_TEX.gravel(w, h), x: x0, y: top, origin: 'topLeft', alpha: 0.85, gravel: { w, h } });
      for (let i = 0; i < 5; i++) {
        const gx = Math.round(x0 + 10 + rnd() * (w - 22));
        const gy = Math.round(top + 3 + rnd() * (h - 8));
        out.push({ key: FEATURE_TEX.glint, x: gx, y: gy, origin: 'topLeft', alpha: 0.8, z: 0.0003, pulse: { to: 0.05, periodMs: 1500 + Math.round(rnd() * 1200), delayMs: Math.round(rnd() * 1500) } });
      }
      return out;
    }
  }
}
