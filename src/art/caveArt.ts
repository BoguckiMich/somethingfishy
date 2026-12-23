import { PAL } from './palette';
import { FAR_SHORE_Y, H, NEAR_SHORE_TOP, SHORE_Y, W, WATER_BOTTOM } from './layout';
import { mulberry32, rampDither, Raster } from './raster';
import { sprite, type Sprite } from './pixelGrid';
import { hash } from './snowArt';

/**
 * The Underground lake (slice 61), pure: the far wall with its stalactites, the black water, the wet rock floor, the rope back up and the
 * glowing mushrooms. Dark and quiet, never scary: the only bright things are the mushrooms and her lantern.
 */

/** The wall picture covers the whole sky (there is none down here), down to just under the water's edge. */
export const WALL_H = FAR_SHORE_Y + 4;
export const FLOOR_H = H - NEAR_SHORE_TOP;

export interface Mushroom {
  /** Feet of the stem, screen px. */
  x: number;
  y: number;
  big: boolean;
  /** Violet ones among the teal. */
  violet?: boolean;
  /** Stands on the far wall (it mirrors in the water). */
  wall?: boolean;
}

/** The cluster she picks glow bait from (the last three), and where the tap lands. */
export const GLOW_CLUSTER = { x: 318, y: 532 };
export const MUSHROOMS: readonly Mushroom[] = [
  { x: 26, y: 156, big: true, wall: true },
  { x: 40, y: 164, big: false, wall: true },
  { x: 104, y: 169, big: false, violet: true, wall: true },
  { x: 232, y: 168, big: false, wall: true },
  { x: 312, y: 142, big: true, violet: true, wall: true },
  { x: 328, y: 154, big: false, violet: true, wall: true },
  { x: 342, y: 168, big: false, wall: true },
  { x: 74, y: 612, big: false, violet: true },
  { x: 258, y: 604, big: false },
  { x: GLOW_CLUSTER.x - 12, y: GLOW_CLUSTER.y + 4, big: true },
  { x: GLOW_CLUSTER.x + 8, y: GLOW_CLUSTER.y - 2, big: true },
  { x: GLOW_CLUSTER.x + 20, y: GLOW_CLUSTER.y + 10, big: false },
];

/** The rope back up to the quarry: its foot on the floor and how high it hangs. */
export const ROPE = { x: 270, top: 396, foot: 552 };

const ROCK = [0x05070d, 0x090d18, 0x0f1524, 0x172033, 0x222d45];

const CAP = (c: number, hi: number): Sprite =>
  sprite(
    `
    ....ooo....
    ..ohhhcco..
    .ohhccccco.
    ohcccccccco
    occcccccddo
    .oooosoooo.
    ....ss.....
    ....ss.....
    ...sss.....
  `,
    { o: PAL.outline, h: hi, c, d: 0x2a6070, s: 0xc8dcd8 },
  );
const SMALL_CAP = (c: number, hi: number): Sprite =>
  sprite(
    `
    ..ooo..
    .ohcco.
    ohcccco
    .oosoo.
    ...s...
    ...s...
  `,
    { o: PAL.outline, h: hi, c, s: 0xc8dcd8 },
  );

export const mushroomSprite = (big: boolean, violet: boolean): Sprite => (big ? CAP : SMALL_CAP)(violet ? 0xa98cf0 : 0x4fd8c0, violet ? 0xe2d4ff : 0xc4fff0);
export const glowColorOf = (violet?: boolean): number => (violet ? 0x9c7cf0 : 0x48e0c4);

function rock(x: number, y: number, t: number): number {
  const n = (hash(Math.floor(x / 9), Math.floor((y + x * 0.3) / 7)) - 0.5) * 1.1 + (hash(Math.floor((x - y * 0.5) / 4), Math.floor(y / 3)) - 0.5) * 0.6;
  return rampDither(ROCK, Math.max(0, Math.min(ROCK.length - 1.001, t + n)), x, y);
}

export function caveWallRaster(): Raster {
  const r = new Raster(W, WALL_H);
  const rnd = mulberry32(6161);
  for (let y = 0; y < WALL_H; y++) for (let x = 0; x < W; x++) r.set(x, y, rock(x, y, 0.4 + (y / WALL_H) * 2.2));
  // Ledges: a few pale bedding lines, broken.
  for (const base of [66, 104, 138]) {
    for (let x = 0; x < W; x++) {
      const y = base + Math.round(5 * Math.sin(x / 37 + base) + 2 * Math.sin(x / 11));
      if (hash(x, base) > 0.28) {
        r.set(x, y, 0x2b3854);
        r.set(x, y + 1, 0x070a12);
      }
    }
  }
  // Stalactites: long dark teeth with one lit edge, round-tipped and soft rather than sharp.
  for (let i = 0; i < 22; i++) {
    const cx = Math.floor((i + rnd() * 0.8) * (W / 22));
    const len = 16 + Math.floor(rnd() * rnd() * 62);
    const half = 3 + Math.floor(rnd() * 5);
    for (let y = 0; y < len; y++) {
      const w = Math.max(1, Math.round(half * (1 - y / len) + 0.6));
      for (let x = -w; x <= w; x++) r.set(cx + x, y, x === -w ? 0x2c3a58 : x === w ? 0x04060b : 0x0b101d);
    }
    r.set(cx, len, 0x2c3a58);
  }
  // The foot of the wall: boulders standing in the water.
  for (let i = 0; i < 26; i++) {
    const cx = Math.floor(rnd() * W);
    const rx = 6 + Math.floor(rnd() * 16);
    const ry = 3 + Math.floor(rnd() * 7);
    const cy = WALL_H - 4;
    for (let y = -ry; y <= 3; y++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (Math.min(0, y) / ry) ** 2)));
      for (let x = -half; x <= half; x++) r.set(cx + x, cy + y, y <= -ry + 1 ? 0x2e3c5c : rampDither([0x0c1220, 0x151d30], (x + half) / (2 * half + 1), cx + x, cy + y));
    }
  }
  return r;
}

export function caveReflectionRaster(wall: Raster, frame: number): Raster {
  const height = 46;
  const r = new Raster(W, height);
  const phase = frame * 2.1;
  for (let ry = 0; ry < height; ry++) {
    const sy = wall.height - 2 - ry;
    const dx = Math.round(Math.sin(ry * 0.6 + phase) * (1 + ry / 30));
    for (let x = 0; x < W; x++) {
      const c = wall.get(x - dx, sy);
      if (c < 0 || (ry % 4 === 3 && hash(x, ry) > 0.5)) continue;
      r.set(x, ry, c, Math.round(200 * (1 - ry / height)));
    }
  }
  return r;
}

export function caveWaterRaster(): Raster {
  const h = WATER_BOTTOM - FAR_SHORE_Y;
  const r = new Raster(W, h);
  const rnd = mulberry32(6162);
  const ramp = [0x0a1622, 0x0c1d2b, 0x0e2432, 0x102a38, 0x0c202e, 0x0a1824];
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) r.set(x, y, rampDither(ramp, (y / h) * (ramp.length - 1), x, y));
  // Still water: only a few faint lines of light.
  for (let i = 0; i < 70; i++) {
    const y = Math.floor(rnd() * h);
    const x = Math.floor(rnd() * W);
    const len = 4 + Math.floor(rnd() * (6 + (y / h) * 14));
    for (let k = 0; k < len; k++) r.set(x + k, y, 0x2a5566, 120);
  }
  return r;
}

/** Where the floor meets the water at column x (screen y). */
export const caveShore = (x: number): number => SHORE_Y - 1 + Math.round(3 * Math.sin(x / 31) + 1.5 * Math.sin(x / 9 + 1));

export function caveFloorRaster(): Raster {
  const r = new Raster(W, FLOOR_H);
  const rnd = mulberry32(6163);
  for (let x = 0; x < W; x++) {
    const ys = caveShore(x) - NEAR_SHORE_TOP;
    r.set(x, ys - 1, 0x4a7886, 150);
    r.set(x, ys, 0x1c2c3a);
    for (let y = ys + 1; y < FLOOR_H; y++) r.set(x, y, rock(x, y + 500, 3.1 - (y / FLOOR_H) * 1.7));
  }
  // Pebbles, lit from the upper left by the lantern.
  for (let i = 0; i < 130; i++) {
    const cx = Math.floor(rnd() * W);
    const cy = 24 + Math.floor(rnd() * (FLOOR_H - 30));
    const w = 2 + Math.floor(rnd() * 5);
    r.rect(cx, cy + 2, w, 1, 0x05070d);
    r.rect(cx, cy, w, 2, 0x222c42);
    r.rect(cx, cy, Math.max(1, w - 2), 1, 0x36435e);
  }
  return r;
}

export function ropeRaster(): Raster {
  const h = ROPE.foot - ROPE.top;
  const r = new Raster(18, h);
  for (let y = 0; y < h; y++) {
    const dx = Math.round(Math.sin(y / 26) * 1.5);
    for (const x of [3, 13]) {
      r.set(x + dx - 1, y, PAL.outline);
      r.set(x + dx, y, y % 4 < 2 ? 0xb99a66 : 0x8a6c42);
      r.set(x + dx + 1, y, PAL.outline);
    }
    if (y % 18 === 10) {
      r.rect(3 + dx, y - 1, 11, 1, PAL.woodHi);
      r.rect(3 + dx, y, 11, 2, PAL.wood);
      r.rect(3 + dx, y + 2, 11, 1, PAL.outline);
    }
  }
  return r;
}
