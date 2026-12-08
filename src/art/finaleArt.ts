import { Pix } from './characters';
import type { Sprite } from './pixelGrid';

/**
 * The finale's pictures (slice 51f), pure: no Phaser. The eye that opens on the sea (S5 "In Waves") and the Pale Scale. The eye is a function of three numbers (how open, where it
 * looks) and comes back as runs of pixels (`x, y, w, color, alpha`), so the view only fills rectangles; the shapes are meant to be GENTLE: a big, round, patient eye in sea colours,
 * pale like the Pale One, with a warm ring round the pupil and soft highlights, set in a lid the colour of the water. No lashes, no veins, no slit.
 */

/** The eye: its middle on the sea (far out, past the pier posts) and half its width and height when fully open. */
export const EYE = { cx: 182, cy: 242, rx: 84, ry: 30 } as const;

/** The palette of the eye and the scale (own colours, like the sea's). */
export const FC = {
  /** The lid: the water's own teal, a pale rim along the top, a dark crease, a soft lower rim. */
  lid: 0x3a7a99,
  lidHi: 0x6fc0c4,
  lidLow: 0x2a5f80,
  crease: 0x173f58,
  rimLow: 0x93cfd2,
  /** The white of the eye: pale as the Pale One, a touch of green, warm in the corners. */
  sclera: 0xe9f4ee,
  scleraShade: 0xcfe3de,
  scleraCorner: 0xeacfc4,
  /** The iris, outside in: a dark limbal ring, deep teal, aqua, pale aqua, and a ring of warm gold round the pupil. */
  limbal: 0x1d5a6e,
  irisDeep: 0x2f87a0,
  irisMid: 0x4aa8b8,
  irisLight: 0x7fd0c8,
  irisPale: 0xb4ebdc,
  gold: 0xe9d58c,
  goldDeep: 0xc9a94e,
  pupil: 0x0f2a3c,
  glint: 0xffffff,
  /** The glow round it and on the water. */
  halo: 0xcdf0e0,
  haloWarm: 0xf6e4a8,
  /** The Pale Scale: pale blue with a lighter face and a darker rim. */
  scaleRim: 0x3d7399,
  scaleDark: 0x6aa3c8,
  scaleMid: 0xa4d2ea,
  scaleLight: 0xe6f6ff,
  cord: 0x6b4a34,
} as const;

/** One run of the eye: `w` pixels from `(x, y)` (relative to the eye's middle) of one colour. */
export type EyeRun = readonly [x: number, y: number, w: number, color: number, alpha: number];

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const mixc = (a: number, b: number, t: number): number => {
  const k = clamp01(t);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** The lid's outline: how far up the lid (negative) and down it goes at column `dx` for an eye `o` open (0 shut .. 1 wide). Null outside the eye's width. */
export function lidAt(dx: number, o: number): { top: number; bot: number } | null {
  const u = dx / EYE.rx;
  if (Math.abs(u) > 1) return null;
  const k = Math.pow(1 - u * u, 0.8);
  return { top: -EYE.ry * o * k, bot: EYE.ry * 0.62 * o * k };
}

/** The most the iris can move from the middle (px) for a gaze of 1. */
export const GAZE_RANGE = { x: 30, y: 7 } as const;
const IRIS = { rx: 25, ry: 20 } as const;

/** What colour (and alpha) the pixel at `(dx, dy)` from the eye's middle is for this look; null for nothing (water). */
export function eyePixel(dx: number, dy: number, o: number, gazeX: number, gazeY: number): { color: number; alpha: number } | null {
  const full = lidAt(dx, 1);
  if (!full) return null;
  const top0 = Math.round(full.top);
  const bot0 = Math.round(full.bot);
  // The upper lid's edge and the soft lower rim, outside the almond.
  if (dy >= top0 - 2 && dy < top0) return { color: dy === top0 - 1 || dy === top0 - 2 ? FC.crease : FC.lidLow, alpha: 0.55 };
  if (dy > bot0 && dy <= bot0 + 1) return { color: FC.rimLow, alpha: 0.5 };
  if (dy < top0 || dy > bot0) return null;
  // Inside the almond: the visible eye, or the lid over it.
  const open = lidAt(dx, o)!;
  const top = Math.round(open.top);
  const bot = Math.round(open.bot);
  if (dy >= top && dy <= bot && o > 0.02) {
    // The lid's own edge: a dark line along the top, a pale one along the bottom.
    if (dy === top) return { color: FC.crease, alpha: 0.95 };
    if (dy === bot) return { color: FC.rimLow, alpha: 0.9 };
    const span = Math.max(1, bot - top);
    const edge = Math.min(dy - top, bot - dy) / span;
    const u = Math.abs(dx) / EYE.rx;
    // The iris, in an ellipse that moves with the gaze.
    const ix = Math.round(gazeX * GAZE_RANGE.x);
    const iy = Math.round(gazeY * GAZE_RANGE.y);
    const ex = (dx - ix) / IRIS.rx;
    const ey = (dy - iy) / IRIS.ry;
    const d = Math.sqrt(ex * ex + ey * ey);
    if (d <= 1) {
      // Highlights first: a soft pair, like a window and a lamp, so the eye is alive and kind.
      const hx = dx - ix;
      const hy = dy - iy;
      if (hx >= -9 && hx <= -6 && hy >= -9 && hy <= -6) return { color: FC.glint, alpha: 1 };
      if (hx >= 6 && hx <= 7 && hy >= 5 && hy <= 6) return { color: FC.glint, alpha: 0.85 };
      if (d < 0.36) return { color: FC.pupil, alpha: 1 };
      let c: number;
      if (d > 0.9) c = FC.limbal;
      else if (d > 0.72) c = FC.irisDeep;
      else if (d > 0.5) {
        // Fine rays between the mid and light aqua.
        const a = Math.atan2(ey, ex);
        c = Math.floor((a + Math.PI) * 6.5) % 2 === 0 ? FC.irisMid : FC.irisLight;
      } else if (d > 0.43) c = FC.gold;
      else c = d > 0.395 ? FC.goldDeep : FC.irisPale;
      // The upper lid throws a soft shadow on the iris.
      if (dy - top < 4) c = mixc(c, FC.crease, 0.38 - (dy - top) * 0.08);
      return { color: c, alpha: 1 };
    }
    // The white: shaded towards the lids, warm in the corners.
    let c: number = edge < 0.16 ? FC.scleraShade : FC.sclera;
    if (u > 0.86) c = mixc(c, FC.scleraCorner, (u - 0.86) * 5);
    if (dy - top < 3) c = mixc(c, FC.scleraShade, 0.6);
    return { color: c, alpha: 1 };
  }
  // The lid, over the eye: the upper lid is deeper in the middle and has a pale rim at its top and a crease where it folds.
  const upper = dy < Math.round((top0 + bot0) / 2) + 0;
  const t = (dy - top0) / Math.max(1, bot0 - top0);
  let c: number = mixc(FC.lidLow, FC.lid, 0.4 + t * 0.6);
  if (dy === top0) c = FC.lidHi;
  if (!upper && dy >= bot0 - 1) c = mixc(c, FC.rimLow, 0.5);
  // The shut eye: one soft crease along the middle.
  if (o <= 0.02 && dy === Math.round((top0 + bot0) / 2)) return { color: FC.crease, alpha: 0.9 };
  if (dy >= top && dy <= bot && o > 0.02) return null;
  return { color: c, alpha: 0.88 };
}

const cache = new Map<string, EyeRun[]>();
/** The eye as runs, for `open` (quantised to 1/32), and the gaze (quantised to 1/30). Cached: the finale asks for a few hundred looks at most. */
export function eyeRuns(open: number, gazeX: number, gazeY: number): EyeRun[] {
  const o = Math.round(clamp01(open) * 32) / 32;
  const gx = Math.round(Math.max(-1, Math.min(1, gazeX)) * 30) / 30;
  const gy = Math.round(Math.max(-1, Math.min(1, gazeY)) * 30) / 30;
  const key = `${o}|${gx}|${gy}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const runs: EyeRun[] = [];
  const top = Math.round(-EYE.ry) - 3;
  const bot = Math.round(EYE.ry * 0.62) + 2;
  for (let y = top; y <= bot; y++) {
    let x0 = -EYE.rx;
    let cur: { color: number; alpha: number } | null = null;
    for (let x = -EYE.rx; x <= EYE.rx + 1; x++) {
      const px = x <= EYE.rx ? eyePixel(x, y, o, gx, gy) : null;
      const same = (a: typeof cur, b: typeof cur) => (a === null && b === null) || (a !== null && b !== null && a.color === b.color && a.alpha === b.alpha);
      if (!same(cur, px)) {
        if (cur) runs.push([x0, y, x - x0, cur.color, cur.alpha]);
        x0 = x;
        cur = px;
      }
    }
  }
  if (cache.size > 600) cache.clear();
  cache.set(key, runs);
  return runs;
}

// ---- The Pale Scale ----------------------------------------------------------------------------------------

/** The scale on its own, 9 x 11: a pale-blue fish scale with growth rings, a light face and a dark rim, and a tiny hole at the top for the cord. */
export const SCALE_SIZE = { w: 9, h: 11 } as const;
export function scaleSprite(): Sprite {
  const p = new Pix(SCALE_SIZE.w, SCALE_SIZE.h);
  const cx = 4;
  p.ell(cx, 5.6, 3.9, 4.9, (x, y) => {
    const r = Math.hypot((x - cx) / 3.9, (y - 6.2) / 4.9);
    // Light from the upper left, growth rings (darker arcs) towards the rim.
    let c: number = x - cx + (y - 5) < -1 ? FC.scaleLight : FC.scaleMid;
    if (r > 0.45 && r < 0.62) c = mixc(c, FC.scaleDark, 0.5);
    if (r > 0.8) c = FC.scaleDark;
    return c;
  });
  p.set(cx, 1, FC.scaleRim); // the hole for the cord
  p.set(cx - 1, 3, FC.scaleLight);
  p.set(cx - 2, 4, FC.glint);
  return p.outline(FC.scaleRim).done();
}

/** The icon (a 14 x 14 box, like the wardrobe's): the scale hanging on a short cord. */
export function pendantIcon(size: number): Sprite {
  const p = new Pix(size, size);
  const mid = Math.floor(size / 2);
  p.line(1, 1, mid, 4, FC.cord);
  p.line(size - 2, 1, mid, 4, FC.cord);
  p.blit(scaleSprite(), mid - 4, 3);
  return p.done();
}

/**
 * The pendant on Alex (an overlay in her frame's own pixels, drawn by `xmasArt`): `front` is the show-off pose (seen from the front, the scale hangs at the middle of her chest);
 * in the others she is seen from behind and a little aside, so the cord shows over her shoulders and the scale peeks out at the side she is turned to (`side` 1 = left,
 * -1 = right). `glint` adds the 1-pixel twinkle (white, with four pale arms).
 */
export function pendantOverlay(p: Pix, x0: number, y0: number, front: boolean, side: 1 | -1, glint: boolean): void {
  const set = (x: number, y: number, c: number) => p.set(x0 + x, y0 + y, c);
  if (front) {
    // The cord leaves her neck and meets at the chest; the scale is a small drop of pale blue.
    set(13, 19, FC.cord);
    set(13, 20, FC.cord);
    set(14, 21, FC.cord);
    set(15, 22, FC.cord);
    set(18, 19, FC.cord);
    set(18, 20, FC.cord);
    set(17, 21, FC.cord);
    set(16, 22, FC.cord);
    for (const [dx, dy, c] of [[15, 23, FC.scaleRim], [16, 23, FC.scaleRim], [14, 24, FC.scaleRim], [15, 24, FC.scaleLight], [16, 24, FC.scaleMid], [17, 24, FC.scaleRim], [14, 25, FC.scaleRim], [15, 25, FC.scaleMid], [16, 25, FC.scaleMid], [17, 25, FC.scaleRim], [15, 26, FC.scaleRim], [16, 26, FC.scaleRim]] as const) set(dx, dy, c);
    if (glint) {
      set(15, 24, FC.glint);
      set(15, 23, FC.scaleLight);
      set(14, 24, FC.scaleLight);
    }
    return;
  }
  // From behind: the cord over the shoulder on the side she is turned to, and the scale's pale edge peeking out below it.
  const X = side === 1 ? (x: number) => x : (x: number) => 31 - x;
  set(X(11), 21, FC.cord);
  set(X(10), 22, FC.cord);
  set(X(10), 23, FC.cord);
  for (const [dx, dy, c] of [[10, 24, FC.scaleRim], [10, 25, FC.scaleMid], [11, 25, FC.scaleRim], [10, 26, FC.scaleRim]] as const) set(X(dx), dy, c);
  if (glint) {
    set(X(10), 25, FC.glint);
    set(X(10), 24, FC.scaleLight);
  }
}
