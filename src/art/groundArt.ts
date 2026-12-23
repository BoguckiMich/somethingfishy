import { lerpColor } from './dayCycle';
import { NEAR_SHORE_TOP, W } from './layout';
import { PAL } from './palette';
import { bayer, mulberry32, Raster } from './raster';
import { shoreLine } from './scenery';
import { hash, valueNoise } from './snowArt';
import type { Sprite } from './pixelGrid';
import { BUSH, BUSH_BIG, FLOWER_BLUE, FLOWER_PINK, FLOWER_WHITE, FLOWER_YELLOW, TUFT_A, TUFT_B } from './sprites';
import { shoreIce, winterTops } from './snowBrush';

/**
 * The near shores: the lake's own (the pond and the river build on it), and any summer shore under snow. The ground is a few large, calm patches with clean edges, so the camp standing on it reads first;
 * the detail is where somebody has been: the path from the dock to the fire and the car, footprints in the snow, the car's tracks. Pure.
 */

const NS_H = 640 - NEAR_SHORE_TOP;
type Pt = readonly [number, number];

/** Where they walk, in screen coordinates: from the dock past the fire to the car, and across to the notice board. */
const PATHS: readonly (readonly Pt[])[] = [
  [[172, 470], [160, 492], [128, 508], [96, 520], [78, 530]],
  [[186, 470], [204, 506], [238, 513], [276, 502]],
];
/** The car's tracks: how it came in. */
const TRACK: readonly Pt[] = [[58, 547], [88, 552], [116, 566], [136, 590], [146, 616], [150, 645]];

function distanceTo(line: readonly Pt[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [bx, by] = line[i];
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), (y - ay - t * (by - ay)) * 1.5));
  }
  return best;
}

/** Points every `step` px along a line, with the direction there. */
function along(line: readonly Pt[], step: number): { x: number; y: number; dx: number; dy: number }[] {
  const out = [];
  let left = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [bx, by] = line[i];
    const len = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / len;
    const dy = (by - ay) / len;
    let d = left;
    for (; d < len; d += step) out.push({ x: ax + dx * d, y: ay + dy * d, dx, dy });
    left = d - len;
  }
  return out;
}

/** The lie of the land, 0..1: wide and flat, as seen from above the grass. */
export const lie = (x: number, y: number): number => 0.7 * valueNoise(x / 52 + 3, y / 17 + 9) + 0.3 * valueNoise(x / 21, y / 8);

const SUMMER = {
  low: lerpColor(PAL.grass1, PAL.grass0, 0.45),
  mid: PAL.grass1,
  high: lerpColor(PAL.grass1, PAL.grass2, 0.5),
  crest: PAL.grass2,
  worn: lerpColor(PAL.sandDark, PAL.grass1, 0.55),
  bare: lerpColor(PAL.sandDark, PAL.grass1, 0.22),
};
const WINTER = { low: 0xcfdded, mid: 0xdfe9f4, high: 0xecf3fa, crest: 0xffffff, worn: 0xc6d5e7, bare: 0xb7c9df, deep: 0x9fb5d0 };

function copyOnto(from: Raster, to: Raster): void {
  for (let y = 0; y < from.height; y++) for (let x = 0; x < from.width; x++) if (from.alphaAt(x, y) > 0) to.set(x, y, from.get(x, y), from.alphaAt(x, y));
}

/** Bushes in the corners, a few tufts in groups and (in summer) flowers near them. */
function plants(winter: boolean): Raster {
  const r = new Raster(W, NS_H);
  const rnd = mulberry32(4711);
  r.blit(BUSH_BIG, -6, NS_H - 44);
  r.blit(BUSH_BIG, W - 26, NS_H - 52, { flip: true });
  r.blit(BUSH, 276, NS_H - 30);
  r.blit(BUSH_BIG, W - 36, NS_H - 108, { flip: true });
  r.blit(BUSH, 84, NS_H - 70);
  r.blit(BUSH, 262, NS_H - 76, { flip: true });
  const flowers: readonly Sprite[] = [FLOWER_WHITE, FLOWER_PINK, FLOWER_YELLOW, FLOWER_BLUE];
  for (let i = 0; i < 15; i++) {
    const cx = rnd() * W;
    const cy = 480 + rnd() * 140;
    const flower = flowers[i % flowers.length];
    for (let k = 0; k < 4; k++) {
      const x = Math.round(cx + (rnd() - 0.5) * 34);
      const y = Math.round(cy + (rnd() - 0.5) * 12);
      const tuft = rnd() < 0.55;
      if ([...PATHS, TRACK].some((p) => distanceTo(p, x + 2, y + 3) < 15)) continue;
      if (tuft && (!winter || k === 0)) r.blit(rnd() < 0.5 ? TUFT_A : TUFT_B, x, y - NEAR_SHORE_TOP);
      else if (!winter) r.blit(flower, x, y - NEAR_SHORE_TOP);
    }
  }
  return winter ? winterTops(r) : r;
}

/** What the river changes on the lake's shore. */
export interface ShoreLook {
  /** The car's own tracks across the ground (the river has a dirt track instead). */
  tracks: boolean;
  /** The beach: dark, middle, light. */
  beach: readonly [number, number, number];
}
const SAND: ShoreLook = { tracks: true, beach: [PAL.sandDark, PAL.sand, PAL.sandLight] };

function footprints(r: Raster): void {
  PATHS.forEach((path) =>
    along(path, 7).forEach((p, i) => {
      const side = i % 2 === 0 ? 2.5 : -2.5;
      const x = Math.round(p.x - p.dy * side);
      const y = Math.round(p.y + p.dx * side) - NEAR_SHORE_TOP;
      if (y < shoreLine(x) + 12) return;
      r.rect(x, y, 3, 2, WINTER.deep);
      r.rect(x, y + 2, 3, 1, WINTER.crest);
    }),
  );
}

/** How a summer shore lies under the snow. */
export interface SnowOn {
  /** Share of the lie of the land (0..1) that stays bare. */
  bare: number;
  /** Rows of beach below the water's edge that stay clear. */
  beach: number;
  /** Colours that keep their shape (tracks, paving, pools), and how much frost is on them (0..1). */
  frost?: (c: number, x: number, y: number) => number | undefined;
}

/** A place's summer shore in winter: calm snow in the same large patches, with clean edges where the ground shows, and their footprints. */
export function snowyShore(src: Raster, on: SnowOn): Raster {
  const r = new Raster(src.width, src.height);
  const trees = winterTops(src);
  for (let x = 0; x < src.width; x++) {
    let edge = 0;
    while (edge < src.height && src.alphaAt(x, edge) < 200) edge++;
    for (let y = 0; y < src.height; y++) {
      const a = src.alphaAt(x, y);
      if (a === 0) continue;
      const c = src.get(x, y);
      if (a < 200) {
        r.set(x, y, c, a);
        continue;
      }
      if (isLeaf(c)) {
        r.set(x, y, trees.get(x, y));
        continue;
      }
      const sy = y + NEAR_SHORE_TOP;
      const v = lie(x, sy);
      const above = lie(x, sy - 1.5);
      const deep = y - edge - on.beach - 5 * valueNoise(x / 16, 8);
      const frost = on.frost?.(c, x, y);
      if (frost !== undefined) r.set(x, y, lerpColor(c, WINTER.high, frost));
      else if (deep < 0) r.set(x, y, lerpColor(c, WINTER.high, 0.2));
      else if (v < on.bare) r.set(x, y, lerpColor(c, WINTER.high, 0.3));
      else r.set(x, y, deep < 1 || above < on.bare ? WINTER.crest : v < on.bare + 0.05 ? WINTER.low : v < 0.6 ? WINTER.mid : above < 0.6 ? WINTER.crest : WINTER.high);
    }
  }
  footprints(r);
  return r;
}
const isLeaf = (c: number): boolean => LEAF.has(c);
const LEAF: ReadonlySet<number> = new Set<number>([PAL.leafDeep, PAL.leafDark, PAL.leaf, PAL.leafLight, PAL.leafHi, PAL.pineDeep, PAL.pineDark, PAL.pine, PAL.pineLight]);

export function lakeShoreRaster(winter: boolean, look: ShoreLook = SAND): Raster {
  const [dark, middle, light] = look.beach;
  const r = new Raster(W, NS_H);
  const tones = winter ? WINTER : SUMMER;
  const level = (x: number, y: number): number => {
    const v = lie(x, y);
    return v < 0.38 ? 0 : v < 0.6 ? 1 : 2;
  };
  for (let x = 0; x < W; x++) {
    const ys = shoreLine(x);
    const turf = ys + 10 + Math.round(2 * valueNoise(x / 7, 4));
    r.set(x, ys - 2, PAL.foam, 150);
    r.set(x, ys - 1, PAL.foam);
    r.set(x, ys, dark);
    r.set(x, ys + 1, dark);
    for (let y = ys + 2; y < NS_H; y++) {
      const sy = y + NEAR_SHORE_TOP;
      if (y < turf) {
        const wet = y < ys + 4 && bayer(x, y) < 0.5;
        const sand = wet ? dark : valueNoise(x / 12, y / 3) > 0.62 ? light : middle;
        r.set(x, y, winter ? (y > ys + 4 + 5 * valueNoise(x / 16, 8) ? WINTER.high : lerpColor(sand, WINTER.high, 0.35)) : sand);
        continue;
      }
      // Grass edges are ragged with blades; snow lies smooth.
      const fy = winter ? sy : sy + 3 * hash(x, sy >> 2);
      const l = level(x, fy);
      let c = [tones.low, tones.mid, tones.high][l];
      if (l === 2 && level(x, fy - 1.5) < 2) c = tones.crest;
      const path = Math.min(...PATHS.map((p) => distanceTo(p, x, sy))) + 4 * valueNoise(x / 7, sy / 4);
      if (path < (winter ? 3.5 : 5.5)) c = tones.bare;
      else if (path < (winter ? 6.5 : 8.5)) c = tones.worn;
      if (y === turf) c = winter ? WINTER.crest : PAL.grass2;
      r.set(x, y, c);
    }
  }

  // The car's two tracks.
  for (const p of look.tracks ? along(TRACK, 0.5) : []) {
    for (const side of [-7, 7]) {
      const x = Math.round(p.x - p.dy * side);
      const y = Math.round(p.y + p.dx * side * 0.8);
      const tread = Math.floor((p.x + p.y) / 2) % 2 === 0;
      for (let k = 0; k < 3; k++) r.set(x + (Math.abs(p.dy) > 0.6 ? k : 0), y - NEAR_SHORE_TOP + (Math.abs(p.dy) > 0.6 ? 0 : k), k === 0 || tread ? (winter ? WINTER.bare : tones.low) : tones.worn);
    }
  }
  if (winter) {
    // Footprints: left, right, left; a dark hollow with a lit lower rim.
    footprints(r);
    // A glint here and there.
    const rnd = mulberry32(31);
    for (let i = 0; i < 70; i++) r.set(rnd() * W, 34 + rnd() * (NS_H - 34), WINTER.crest);
  } else {
    // Blades: short strokes in loose groups on the higher grass.
    const rnd = mulberry32(31);
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(rnd() * W);
      const sy = 478 + Math.floor(rnd() * 158);
      if (lie(x, sy) < 0.5 || PATHS.some((p) => distanceTo(p, x, sy) < 13)) continue;
      const c = rnd() < 0.6 ? PAL.grass2 : SUMMER.low;
      r.rect(x, sy - NEAR_SHORE_TOP, 1, 2, c);
    }
  }
  copyOnto(plants(winter), r);
  if (winter) shoreIce(r, r);
  return r;
}
