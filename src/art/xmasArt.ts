import { pendantIcon, pendantOverlay } from './finaleArt';
import { ALEX_HEADS, Pix, alexShowOffSprite, alexSprite, dogSprite, pajkelSittingSprite, pajkelWalkSprite, type DogFrame, type DogShape, type PajPose, type PajWalkPose } from './characters';
import { carSprite, type CarVariant } from './carArt';
import { PAL } from './palette';
import { TRANSPARENT, type Sprite } from './pixelGrid';

/**
 * Christmas pictures (slice 48). Pure: no Phaser. Everything here is drawn over the existing character and car frames, so the base art is untouched
 * (and the dance outfit of another slice keeps working): an OVERLAY is a transparent picture of the same frame plus a margin (`OVERLAY_PAD`),
 * holding only the clothes. Hats and scarves find where to sit by looking at the frame itself (the cap's pixels, the top of the head); sweaters
 * recolour the frame's own jacket or tee pixels, so every pose, walk frame and breath is dressed without a second set of drawings.
 */
export const OVERLAY_PAD = { x: 8, top: 16 } as const;

/** The colours of the season (kept here: the shared palette has a fixed size). */
export const XM = {
  red: 0xc8302e,
  redLight: 0xe85a50,
  redDark: 0x8c1f2a,
  green: 0x2f7d4a,
  greenLight: 0x4aa05e,
  greenDark: 0x1d5233,
  white: 0xfaf6ea,
  whiteShade: 0xd5d8e4,
  gold: 0xffd35a,
  goldDark: 0xc9962a,
  blue: 0x4a7fd0,
  blueDark: 0x2f5aa0,
  purple: 0x8a5ac8,
  purpleDark: 0x5f3a98,
  pink: 0xf08aa8,
  brown: 0x6a4428,
  brownLight: 0x8c6038,
  snow: 0xf2f7fc,
  snowShade: 0xc6d6ea,
  snowDark: 0x9db4d4,
  trunk: 0x5c3a22,
  carrot: 0xe8802c,
  coal: 0x2a2a36,
} as const;

/** The colours of the string-light bulbs, in order (the scene cycles through them). */
export const BULBS = [0xff5a4a, 0xffd35a, 0x6adc6a, 0x6aa8ff, 0xf08aa8] as const;

// ---- Which frame is this? ----------------------------------------------------------------------------

export type Actor = 'alex' | 'paj' | 'dog' | 'car';

export interface Frame {
  actor: Actor;
  /** The frame's own picture. */
  base: Sprite;
  /** Alex seen from the front, holding a catch (the scarf has tails there). */
  front: boolean;
  /** Alex's head: forward (seen from behind), turned left or right (the Pale Scale peeks out on that side). */
  alexHead?: 'forward' | 'left' | 'right';
  /** Which way her hat's cone leans (away from the side she looks to). */
  side: 1 | -1;
  /** The dog's head centre in the frame and her shape, when she is the actor. */
  head?: { x: number; y: number; shape: DogShape };
}

const cache = new Map<string, Frame | null>();

/** The picture and kind of a character or car texture key, or null for one that is not a known frame (the overlay then stays off). */
export function frameOf(key: string): Frame | null {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const f = build(key);
  cache.set(key, f);
  return f;
}

function build(key: string): Frame | null {
  const parts = key.split(':');
  try {
    if (parts[0] === 'alex') {
      if (parts[1] === 'showoff') {
        const g = parts[2] === 'g';
        const breath = Number(parts[g ? 3 : 2]) as 0 | 1;
        return { actor: 'alex', base: alexShowOffSprite(breath, g), front: true, side: 1, alexHead: 'forward' };
      }
      const g = parts[1] === 'g';
      const at = g ? 2 : 1;
      const head = parts[at] as (typeof ALEX_HEADS)[number];
      const last = parts[at + 1] ?? '';
      if (!ALEX_HEADS.includes(head)) return null;
      const crank = last.startsWith('crank') ? (Number(last.slice(5)) as 0 | 1) : undefined;
      return { actor: 'alex', base: alexSprite(head, crank === undefined ? (Number(last) as 0 | 1) : 0, crank, g), front: false, side: head === 'left' ? 1 : -1, alexHead: head };
    }
    if (parts[0] === 'paj') {
      const deck = parts[1] === 'deck';
      const pose = parts[deck ? 2 : 1] as PajPose;
      const breath = Number(parts[deck ? 3 : 2]) as 0 | 1;
      return { actor: 'paj', base: pajkelSittingSprite(pose, breath, deck), front: false, side: 1 };
    }
    // The weather dance (slice 46) is his shaman outfit: no Christmas clothes over it.
    if (parts[0] === 'pajw') return parts[1]?.startsWith('dance') ? null : { actor: 'paj', base: pajkelWalkSprite(parts[1] as PajWalkPose), front: false, side: 1 };
    if (parts[0] === 'dog') {
      const shape = parts[1] as DogShape;
      const frame: DogFrame = { shape, tail: Number(parts[2]), perked: parts[3] === 'p', step: Number(parts[4]), carry: parts[5] === 'c' };
      return { actor: 'dog', base: dogSprite(frame), front: false, side: 1, head: { ...dogHead(frame), shape } };
    }
    if (parts[0] === 'car') return { actor: 'car', base: carSprite(parts[1] as CarVariant), front: false, side: 1 };
  } catch {
    return null;
  }
  return null;
}

/** The centre of Bestia's head in a frame (the numbers of `dogSprite`). */
export function dogHead(f: DogFrame): { x: number; y: number } {
  switch (f.shape) {
    case 'lie': return { x: 22, y: 15 };
    case 'sleep': return { x: 22, y: 17 };
    case 'sit': return { x: 19, y: 6 };
    case 'stand': return { x: 24, y: 7 };
    case 'curl': return { x: 21.5, y: 20.5 };
    case 'eat': return { x: 24, y: 17 + (f.step % 2) };
    case 'bow': return { x: 24, y: 17 };
    case 'run': return { x: 24, y: f.carry ? 7 : 8 };
  }
}

export const overlayKey = (kinds: readonly string[], baseKey: string): string => `xm:${[...kinds].sort().join('+')}:${baseKey}`;

// ---- Pixel helpers -----------------------------------------------------------------------------------

const opaque = (c: number): boolean => c !== TRANSPARENT;

interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Mean x of the topmost two rows. */
  topX: number;
}

/** The box of the pixels of the given colours, or null. */
function boxOf(s: Sprite, colors: ReadonlySet<number>): Box | null {
  let minX = 1e9;
  let maxX = -1;
  let minY = 1e9;
  let maxY = -1;
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (colors.has(s.pixels[y * s.width + x])) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  if (maxX < 0) return null;
  let sum = 0;
  let n = 0;
  for (let y = minY; y <= minY + 1; y++) for (let x = 0; x < s.width; x++) if (colors.has(s.pixels[y * s.width + x])) { sum += x; n++; }
  return { minX, maxX, minY, maxY, topX: n ? sum / n : (minX + maxX) / 2 };
}

const CAP_COLORS = new Set<number>([PAL.capWhite, PAL.capShade, PAL.capBrimUnder]);
const TEE_COLORS = new Set<number>([PAL.tee, PAL.teeLight, PAL.teeDark]);
const JACKET_COLORS = new Set<number>([PAL.jacket, PAL.jacketLight, PAL.jacketDark]);

/** The first row with any pixel, and its centre x. */
function headTop(s: Sprite): { y: number; x: number } {
  for (let y = 0; y < s.height; y++) {
    let sum = 0;
    let n = 0;
    for (let x = 0; x < s.width; x++) if (opaque(s.pixels[y * s.width + x])) { sum += x; n++; }
    if (n) return { y, x: sum / n };
  }
  return { y: 0, x: s.width / 2 };
}

/** A cone from `(cx, baseY)` going up `h` rows, `w` wide at the base, its tip leaning `lean` px to the right (negative: left). Light on the left, dark on the right. */
function cone(p: Pix, cx: number, baseY: number, w: number, h: number, lean: number, main: number, light: number, dark: number, stripe?: number): void {
  for (let i = 0; i < h; i++) {
    const t = i / h;
    const half = Math.max(0.6, (w / 2) * (1 - t) ** 0.85);
    const mid = cx + lean * t * t;
    const x0 = Math.round(mid - half);
    const x1 = Math.round(mid + half) - 1;
    const y = baseY - 1 - i;
    for (let x = x0; x <= x1; x++) {
      let c = x - x0 <= 0 ? light : x1 - x <= 0 ? dark : main;
      if (stripe !== undefined && (i + Math.floor(x * 0.5)) % 4 === 0) c = stripe;
      p.set(x, y, c);
    }
  }
}

/** A white pom-pom or fur ball. */
function pom(p: Pix, x: number, y: number, r: number): void {
  p.ell(x, y, r, r, XM.white);
  p.set(Math.round(x + r - 1), Math.round(y + r - 1), XM.whiteShade);
}

// ---- Hats ----------------------------------------------------------------------------------------------

/** Santa hat on Alex: red cone hanging to the side, a white fur band over the crown of her hair and a pom-pom. */
function santaHat(p: Pix, cx: number, topY: number, side: 1 | -1): void {
  const bandY = topY + 3;
  cone(p, cx, bandY, 13, 10, 5 * side, XM.red, XM.redLight, XM.redDark);
  for (let x = Math.round(cx - 8); x <= Math.round(cx + 7); x++) {
    const edge = x === Math.round(cx - 8) || x === Math.round(cx + 7);
    p.set(x, bandY, XM.white);
    p.set(x, bandY + 1, edge ? XM.whiteShade : XM.white);
    p.set(x, bandY + 2, XM.whiteShade);
  }
  p.set(Math.round(cx - 8), bandY, -1);
  p.set(Math.round(cx + 7), bandY, -1);
  pom(p, cx + 5 * side + 1, bandY - 11, 2.4);
}

/** A cap turned into a hat: its pixels recoloured, and a cone with a bell or pom-pom on top. */
function capHat(base: Sprite, p: Pix, kind: 'elf' | 'party'): void {
  const box = boxOf(base, CAP_COLORS);
  if (!box) return;
  const [main, shade, under] = kind === 'elf' ? [XM.green, XM.greenDark, XM.greenDark] : [XM.purple, XM.purpleDark, XM.purpleDark];
  for (let y = 0; y < base.height; y++) for (let x = 0; x < base.width; x++) {
    const c = base.pixels[y * base.width + x];
    if (!CAP_COLORS.has(c)) continue;
    const col = c === PAL.capWhite ? main : c === PAL.capShade ? shade : under;
    // A touch of trim: the lowest row of the crown in the contrast colour.
    p.set(x + OVERLAY_PAD.x, y + OVERLAY_PAD.top, col);
  }
  const cx = box.topX + OVERLAY_PAD.x;
  const by = box.minY + OVERLAY_PAD.top + 1;
  if (kind === 'elf') {
    cone(p, cx, by, 10, 11, 5, XM.green, XM.greenLight, XM.greenDark);
    // The bell on the drooping tip.
    p.ell(cx + 6, by - 9, 1.6, 1.6, XM.gold);
    p.set(Math.round(cx + 6), Math.round(by - 9), XM.goldDark);
    // A red-and-white trim round the crown's lower edge.
    for (let x = box.minX; x <= box.maxX; x++) {
      const y = box.maxY;
      if (CAP_COLORS.has(base.pixels[y * base.width + x])) p.set(x + OVERLAY_PAD.x, y + OVERLAY_PAD.top, x % 2 ? XM.red : XM.white);
    }
  } else {
    cone(p, cx, by, 8, 11, 0, XM.purple, XM.pink, XM.purpleDark, XM.gold);
    pom(p, cx, by - 12, 1.8);
  }
}

/** A party hat: a short striped cone with a pom-pom, set at `(cx, topY)`. */
function partyCone(p: Pix, cx: number, baseY: number, w: number, h: number, lean: number): void {
  cone(p, cx, baseY, w, h, lean, XM.blue, XM.pink, XM.blueDark, XM.gold);
  pom(p, cx + lean, baseY - h - 1, 1.7);
}

// ---- Alex ----------------------------------------------------------------------------------------------

/** The red Christmas sweater: her tee pixels (and the logo) recoloured, with a band of green and white knit. */
function alexSweater(base: Sprite, p: Pix): void {
  const box = boxOf(base, TEE_COLORS);
  if (!box) return;
  for (let y = box.minY; y <= box.maxY; y++) for (let x = 0; x < base.width; x++) {
    const c = base.pixels[y * base.width + x];
    const logo = c === PAL.white && x >= 9 && x <= 22 && y >= box.minY + 2 && y <= box.maxY - 2;
    if (!TEE_COLORS.has(c) && !logo) continue;
    const k = y - box.minY;
    let col: number = c === PAL.teeLight ? XM.redLight : c === PAL.teeDark ? XM.redDark : XM.red;
    if (k >= 5 && k <= 6) col = (x + k) % 3 === 0 ? XM.white : XM.green; // a band of knit across the chest
    else if (k === 8 && x % 2 === 0) col = XM.white; // a row of little stitches below it
    p.set(x + OVERLAY_PAD.x, y + OVERLAY_PAD.top, col);
  }
  // A white ribbed hem.
  for (let x = 0; x < base.width; x++) {
    const c = base.pixels[box.maxY * base.width + x];
    if (TEE_COLORS.has(c)) p.set(x + OVERLAY_PAD.x, box.maxY + OVERLAY_PAD.top, XM.whiteShade);
  }
}

/** A red scarf round her neck with a white stripe and a tail hanging down her back (down her front in the show-off pose). */
function alexScarf(p: Pix, front: boolean): void {
  const X = OVERLAY_PAD.x;
  const Y = OVERLAY_PAD.top;
  const band = (x0: number, x1: number, y: number) => {
    for (let x = x0; x <= x1; x++) p.set(X + x, Y + y, x === x0 ? XM.redLight : x === x1 ? XM.redDark : XM.red);
  };
  band(11, 20, 19);
  band(10, 21, 20);
  band(11, 20, 21);
  for (let x = 11; x <= 20; x += 2) p.set(X + x, Y + 20, XM.white); // a dashed stripe
  const tx = front ? 16 : 18;
  for (let y = 22; y <= 29; y++) {
    p.set(X + tx, Y + y, XM.redLight);
    p.set(X + tx + 1, Y + y, XM.red);
    p.set(X + tx + 2, Y + y, XM.redDark);
    if (y === 25 || y === 26) for (let dx = 0; dx <= 2; dx++) p.set(X + tx + dx, Y + y, dx === 1 ? XM.white : XM.whiteShade);
  }
  for (let dx = 0; dx <= 2; dx += 2) p.set(X + tx + dx, Y + 30, XM.red); // the fringe
}

// ---- Pajkel --------------------------------------------------------------------------------------------

/** The ugly Christmas sweater: his jacket recoloured green with red and gold bands and white snowflake dots. */
function pajSweater(base: Sprite, p: Pix): void {
  const box = boxOf(base, JACKET_COLORS);
  if (!box) return;
  for (let y = box.minY; y <= box.maxY; y++) for (let x = 0; x < base.width; x++) {
    const c = base.pixels[y * base.width + x];
    if (!JACKET_COLORS.has(c)) continue;
    const k = (y - box.minY) % 7;
    let col: number = c === PAL.jacketLight ? XM.greenLight : c === PAL.jacketDark ? XM.greenDark : XM.green;
    if (k === 2 || k === 3) col = c === PAL.jacketDark ? XM.redDark : XM.red;
    else if (k === 5) col = x % 3 === 0 ? XM.gold : XM.white;
    else if (k === 0 && x % 4 === 1) col = XM.white;
    p.set(x + OVERLAY_PAD.x, y + OVERLAY_PAD.top, col);
  }
}

// ---- Bestia --------------------------------------------------------------------------------------------

/** Reindeer antlers on the top of her head (between her ears, towards the snout). */
function antlers(p: Pix, hx: number, hy: number): void {
  const X = OVERLAY_PAD.x + hx;
  const Y = OVERLAY_PAD.top + hy - 4; // the crown of her head
  const c = XM.brownLight;
  const d = XM.brown;
  // Two branches, each with a tine out to the side.
  p.line(X - 0.5, Y, X - 1.5, Y - 6, d);
  p.line(X + 3, Y, X + 4, Y - 6, d);
  p.line(X - 1, Y - 3, X - 3, Y - 5, c);
  p.line(X + 3.5, Y - 3, X + 6, Y - 4, c);
  p.set(Math.round(X - 1.5), Math.round(Y - 7), c);
  p.set(Math.round(X + 4), Math.round(Y - 7), c);
  p.set(Math.round(X - 1), Math.round(Y - 4), d);
  p.set(Math.round(X + 3.5), Math.round(Y - 4), d);
}

/** A red bandana with white dots, knotted round her neck: a triangle just behind and under the head. */
function bandana(p: Pix, hx: number, hy: number): void {
  const X = OVERLAY_PAD.x + Math.round(hx);
  const Y = OVERLAY_PAD.top + Math.round(hy);
  for (let r = 0; r < 5; r++) {
    const x0 = X - 5 + Math.floor(r / 2);
    const x1 = X - 1 - Math.floor(r / 2) + 1;
    for (let x = x0; x <= x1; x++) p.set(x, Y + 3 + r, x === x0 ? XM.redLight : x === x1 ? XM.redDark : XM.red);
  }
  p.set(X - 3, Y + 4, XM.white);
  p.set(X - 2, Y + 6, XM.white);
}

// ---- The car -------------------------------------------------------------------------------------------

/** Where the car's string lights hang: sprite pixels of the car picture (the scene adds the glow at night). Along the bonnet, over the windscreen and round the roof. */
export const CAR_BULBS: readonly { x: number; y: number }[] = [
  { x: 10, y: 5 }, { x: 19, y: 4 }, { x: 28, y: 4 }, { x: 37, y: 5 },
  { x: 45, y: 9 }, { x: 52, y: 14 }, { x: 59, y: 19 }, { x: 66, y: 22 },
];

/** The wreath on the front: where its middle is (sprite pixels). */
export const WREATH = { x: 68, y: 29, r: 5 } as const;

function carWreath(p: Pix): void {
  const cx = OVERLAY_PAD.x + WREATH.x;
  const cy = OVERLAY_PAD.top + WREATH.y;
  p.ell(cx, cy, WREATH.r + 0.5, WREATH.r + 0.5, XM.green);
  p.ell(cx, cy, WREATH.r - 2, WREATH.r - 2, TRANSPARENT);
  for (const [dx, dy, col] of [[-4, -1, XM.greenLight], [3, -3, XM.greenLight], [-1, 4, XM.greenDark], [4, 2, XM.greenDark], [-3, 3, XM.greenLight]] as const) p.set(cx + dx, cy + dy, col);
  for (const [dx, dy] of [[-2, -4], [4, 0], [-4, 2], [1, 4]] as const) p.set(cx + dx, cy + dy, XM.red); // berries
  // The bow at the top.
  p.rect(cx - 2, cy - WREATH.r - 1, 2, 2, XM.red);
  p.rect(cx + 1, cy - WREATH.r - 1, 2, 2, XM.red);
  p.set(cx, cy - WREATH.r, XM.gold);
}

/** The string of bulbs: a thin dark wire through the points and a dim bulb on each (the night glow is the scene's). */
function carLights(p: Pix): void {
  const pts = CAR_BULBS.map((b) => ({ x: OVERLAY_PAD.x + b.x, y: OVERLAY_PAD.top + b.y }));
  for (let i = 0; i + 1 < pts.length; i++) p.line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, XM.green);
  pts.forEach((b, i) => {
    p.set(b.x, b.y + 1, XM.coal);
    p.rect(b.x, b.y + 1, 2, 2, BULBS[i % BULBS.length]);
  });
}

// ---- The overlay -----------------------------------------------------------------------------------------

/**
 * The clothes of one frame: every kind in `kinds` that belongs on this frame's actor, painted into a picture of the frame's size plus the margin.
 * Order: body first, then the neck, then the hat on top. Null when nothing applies.
 */
export function outfitOverlay(frame: Frame, kinds: readonly string[]): Sprite | null {
  const { base } = frame;
  const p = new Pix(base.width + 2 * OVERLAY_PAD.x, base.height + OVERLAY_PAD.top);
  const has = (k: string) => kinds.includes(k);
  let used = false;
  const mark = () => (used = true);
  if (frame.actor === 'alex') {
    if (has('sweater')) { alexSweater(base, p); mark(); }
    // The Pale Scale (slice 51f), under a scarf: a cord and the little scale; `paleScaleGlint` is the same with its 1-pixel twinkle.
    if (has('paleScale') || has('paleScaleGlint')) { pendantOverlay(p, OVERLAY_PAD.x, OVERLAY_PAD.top, frame.front, frame.alexHead === 'right' ? -1 : 1, has('paleScaleGlint')); mark(); }
    if (has('scarf')) { alexScarf(p, frame.front); mark(); }
    const top = headTop(base);
    if (has('partyAlex')) { partyCone(p, top.x + OVERLAY_PAD.x, top.y + OVERLAY_PAD.top + 4, 9, 11, 1); mark(); }
    else if (has('santaHat')) { santaHat(p, top.x + OVERLAY_PAD.x, top.y + OVERLAY_PAD.top, frame.side); mark(); }
  } else if (frame.actor === 'paj') {
    if (has('uglySweater')) { pajSweater(base, p); mark(); }
    if (has('partyPajkel')) { capHat(base, p, 'party'); mark(); }
    else if (has('elfHat')) { capHat(base, p, 'elf'); mark(); }
  } else if (frame.actor === 'dog' && frame.head) {
    const { x, y, shape } = frame.head;
    if (has('bandana') && shape !== 'curl') { bandana(p, x, y); mark(); }
    if (has('partyDog')) { partyCone(p, OVERLAY_PAD.x + x + 1, OVERLAY_PAD.top + y - 3, 6, 8, 0); mark(); }
    else if (has('antlers')) { antlers(p, x, y); mark(); }
  } else if (frame.actor === 'car') {
    if (has('wreath')) { carWreath(p); mark(); }
    if (has('carLights')) { carLights(p); mark(); }
  }
  return used ? p.done() : null;
}

// ---- Things in the world -----------------------------------------------------------------------------

/** The little tree at the camp: 22 x 34, a dark green fir with a gold star, red and blue baubles and a few snowy branches. Its bulbs are listed for the night glow. */
export const TREE_SIZE = { w: 24, h: 36 };
/** Bulb positions in the tree's picture, for the glow. */
export const TREE_BULBS: readonly { x: number; y: number }[] = [
  { x: 11, y: 10 }, { x: 15, y: 15 }, { x: 8, y: 17 }, { x: 12, y: 21 }, { x: 17, y: 24 }, { x: 6, y: 25 }, { x: 11, y: 29 }, { x: 18, y: 30 }, { x: 5, y: 31 },
];
export function treeSprite(): Sprite {
  const p = new Pix(TREE_SIZE.w, TREE_SIZE.h);
  const cx = 11.5;
  // Trunk.
  p.rect(10, 31, 3, 4, XM.trunk);
  // Three tiers of branches, widest at the bottom.
  const tiers: [number, number, number][] = [[4, 12, 9], [12, 22, 12], [21, 32, 15]];
  for (const [y0, y1, halfMax] of tiers) {
    for (let y = y0; y <= y1; y++) {
      const half = Math.max(1, Math.round(((y - y0 + 1) / (y1 - y0 + 1)) * halfMax));
      for (let x = Math.round(cx - half); x <= Math.round(cx + half) - 1; x++) {
        const edge = x === Math.round(cx - half) ? XM.greenLight : x >= Math.round(cx + half) - 2 ? XM.greenDark : XM.green;
        p.set(x, y, edge);
      }
    }
  }
  // Snow on the branch tips.
  for (const [x, y] of [[8, 13], [14, 13], [5, 23], [18, 23], [3, 33], [20, 33], [11, 4]] as const) { p.set(x, y, XM.snow); p.set(x + 1, y, XM.snow); }
  // The star.
  p.set(11, 2, XM.gold);
  p.set(12, 2, XM.gold);
  p.rect(11, 3, 2, 1, XM.gold);
  p.set(10, 3, XM.goldDark);
  p.set(13, 3, XM.goldDark);
  p.set(11, 1, XM.gold);
  // The baubles.
  TREE_BULBS.forEach((b, i) => {
    p.set(b.x, b.y, BULBS[i % BULBS.length]);
    p.set(b.x + 1, b.y, BULBS[i % BULBS.length]);
    p.set(b.x, b.y + 1, BULBS[i % BULBS.length]);
  });
  return p.outline().done();
}

/** The camp's snowman: 18 x 26, two snow balls and a head, coal eyes, a carrot nose, a red scarf and twig arms. */
export const SNOWMAN_SIZE = { w: 22, h: 28 };
export function snowmanSprite(): Sprite {
  const p = new Pix(SNOWMAN_SIZE.w, SNOWMAN_SIZE.h);
  const ball = (cx: number, cy: number, r: number) => p.ell(cx, cy, r, r, (x, y) => (x - cx + (y - cy) * 0.4 > r * 0.45 ? XM.snowShade : x - cx < -r * 0.4 && y - cy < 0 ? XM.white : XM.snow));
  ball(11, 21, 6.4);
  ball(11, 13.5, 4.8);
  ball(11, 7, 3.8);
  // Twig arms.
  p.line(6, 13, 1, 10, XM.brown);
  p.line(3, 11, 2, 8, XM.brown);
  p.line(16, 13, 21, 10, XM.brown);
  p.line(19, 11, 20, 8, XM.brown);
  // Face.
  p.set(9, 6, XM.coal);
  p.set(13, 6, XM.coal);
  p.set(11, 8, XM.carrot);
  p.set(12, 8, XM.carrot);
  p.set(13, 8, XM.carrot);
  for (const x of [8, 10, 12, 14]) p.set(x, 10, XM.coal);
  // Buttons.
  for (const y of [15, 18, 21]) p.set(11, y, XM.coal);
  // The scarf.
  for (let x = 8; x <= 14; x++) p.set(x, 11, x === 8 ? XM.redLight : x >= 13 ? XM.redDark : XM.red);
  p.rect(13, 12, 2, 4, XM.red);
  p.set(14, 15, XM.redDark);
  // A little hat.
  p.rect(8, 3, 7, 1, XM.coal);
  p.rect(9, 0, 5, 3, XM.coal);
  return p.outline().done();
}

/** The birthday cake: 30 x 22, a pink-frosted two-tier cake on a plate; three candle stubs on top (the flames are drawn by the scene). */
export const CAKE_SIZE = { w: 30, h: 24 };
/** Where the candle wicks are in the cake picture (the flames sit just above). */
export const CAKE_CANDLES: readonly { x: number; y: number }[] = [{ x: 9, y: 6 }, { x: 15, y: 5 }, { x: 21, y: 6 }];
export function cakeSprite(): Sprite {
  const p = new Pix(CAKE_SIZE.w, CAKE_SIZE.h);
  // The plate.
  p.rect(2, 20, 26, 2, XM.whiteShade);
  p.rect(3, 19, 24, 1, XM.white);
  // Bottom tier.
  p.rect(4, 12, 22, 7, 0xd9a066);
  p.rect(4, 12, 2, 7, 0xe6b680);
  p.rect(24, 12, 2, 7, 0xb9824c);
  // Top tier.
  p.rect(7, 7, 16, 5, 0xe6b680);
  p.rect(23 - 2, 7, 2, 5, 0xc79660);
  // Frosting: pink drips on both tiers.
  p.rect(4, 11, 22, 2, XM.pink);
  p.rect(7, 6, 16, 2, XM.white);
  for (const x of [5, 9, 13, 18, 22, 25]) p.rect(x, 13, 1, 2, XM.pink);
  for (const x of [8, 12, 16, 20]) p.rect(x, 8, 1, 1, XM.pink);
  // Berries along the bottom edge.
  for (const x of [6, 11, 16, 21]) p.set(x, 18, XM.red);
  // Candle stubs.
  CAKE_CANDLES.forEach((c, i) => p.rect(c.x, c.y - 3, 2, 4, [XM.blue, XM.gold, XM.green][i]));
  return p.outline().done();
}

/** A slice of that cake on a small plate for Bestia: 14 x 9. */
export const SLICE_SIZE = { w: 14, h: 9 };
export function sliceSprite(): Sprite {
  const p = new Pix(SLICE_SIZE.w, SLICE_SIZE.h);
  p.rect(1, 7, 12, 1, XM.whiteShade);
  p.rect(2, 3, 10, 4, 0xe6b680);
  p.rect(2, 2, 10, 2, XM.pink);
  p.rect(2, 6, 10, 1, 0xb9824c);
  p.set(5, 1, XM.red);
  return p.outline().done();
}

// ---- Little icons (the advent card and the wardrobe) -------------------------------------------------------

export const ICON_SIZE = 14;

/** A 14 x 14 icon for a cosmetic (hats, sweaters, scarf, antlers, bandana, wreath, lights, tree, snowman) or a treat kind (`coins`, `worms`, `treats`, `lucky`). */
export function iconSprite(id: string): Sprite {
  const p = new Pix(ICON_SIZE, ICON_SIZE);
  switch (id) {
    case 'santaHat':
      cone(p, 6, 11, 10, 8, 3, XM.red, XM.redLight, XM.redDark);
      p.rect(1, 10, 11, 2, XM.white);
      pom(p, 10, 3, 1.6);
      break;
    case 'elfHat':
      cone(p, 6, 11, 9, 9, 3, XM.green, XM.greenLight, XM.greenDark);
      p.rect(1, 10, 11, 2, XM.red);
      p.set(10, 3, XM.gold);
      p.set(11, 3, XM.gold);
      break;
    case 'partyAlex':
    case 'partyPajkel':
      cone(p, 7, 12, 8, 9, 0, XM.blue, XM.pink, XM.blueDark, XM.gold);
      pom(p, 7, 2, 1.5);
      break;
    case 'sweater':
    case 'uglySweater': {
      const [m, l, d, band] = id === 'sweater' ? [XM.red, XM.redLight, XM.redDark, XM.white] : [XM.green, XM.greenLight, XM.greenDark, XM.red];
      p.rect(3, 3, 8, 9, m);
      p.rect(0, 3, 3, 4, m);
      p.rect(11, 3, 3, 4, m);
      p.rect(3, 3, 2, 9, l);
      p.rect(10, 3, 1, 9, d);
      p.rect(3, 7, 8, 2, band);
      p.rect(5, 2, 4, 1, d);
      break;
    }
    case 'scarf':
      p.rect(1, 3, 12, 3, XM.red);
      p.rect(1, 3, 12, 1, XM.redLight);
      p.rect(9, 6, 3, 6, XM.red);
      p.rect(9, 8, 3, 1, XM.white);
      p.rect(9, 11, 1, 2, XM.redDark);
      p.rect(11, 11, 1, 2, XM.redDark);
      break;
    case 'antlers':
      p.line(4, 12, 3, 3, XM.brown);
      p.line(9, 12, 10, 3, XM.brown);
      p.line(3.5, 7, 1, 5, XM.brownLight);
      p.line(9.5, 7, 12, 5, XM.brownLight);
      p.line(3.2, 4, 5, 2, XM.brownLight);
      p.line(10, 4, 8, 2, XM.brownLight);
      break;
    case 'bandana':
      for (let r = 0; r < 9; r++) p.rect(1 + Math.floor(r / 2), 2 + r, 12 - Math.floor(r / 2) * 2, 1, r % 4 === 2 ? XM.redDark : XM.red);
      p.set(5, 4, XM.white);
      p.set(8, 6, XM.white);
      p.set(6, 8, XM.white);
      break;
    case 'wreath':
      p.ell(7, 7.5, 5.8, 5.8, XM.green);
      p.ell(7, 7.5, 3, 3, TRANSPARENT);
      p.set(3, 6, XM.greenLight);
      p.set(10, 4, XM.greenLight);
      p.set(5, 11, XM.greenDark);
      p.set(10, 10, XM.red);
      p.set(3, 9, XM.red);
      p.rect(5, 0, 2, 2, XM.red);
      p.rect(8, 0, 2, 2, XM.red);
      break;
    case 'carLights':
    case 'campLights':
      p.line(0, 4, 13, 4, XM.green);
      p.line(0, 9, 13, 9, XM.green);
      for (let i = 0; i < 4; i++) {
        p.rect(1 + i * 4, 5, 2, 2, BULBS[i % BULBS.length]);
        p.rect(1 + i * 4, 10, 2, 2, BULBS[(i + 2) % BULBS.length]);
      }
      break;
    case 'tree':
      p.rect(6, 11, 2, 3, XM.trunk);
      for (const [y0, half] of [[1, 3], [4, 5], [7, 6]] as const) {
        for (let y = 0; y < 4; y++) {
          const hw = Math.min(half, 1 + y + (half > 3 ? 1 : 0));
          p.rect(7 - hw, y0 + y, 2 * hw, 1, y === 0 ? XM.greenLight : XM.green);
        }
      }
      p.set(7, 0, XM.gold);
      p.set(5, 7, XM.red);
      p.set(9, 9, XM.gold);
      break;
    case 'snowman':
      p.ell(7, 10, 4, 3.6, XM.snow);
      p.ell(7, 4.5, 3, 3, XM.snow);
      p.set(6, 4, XM.coal);
      p.set(8, 4, XM.coal);
      p.set(7, 5, XM.carrot);
      p.set(8, 5, XM.carrot);
      p.rect(5, 7, 5, 1, XM.red);
      p.rect(5, 0, 5, 1, XM.coal);
      p.rect(6, 1, 3, 1, XM.coal);
      break;
    case 'paleScale':
      p.blit(pendantIcon(ICON_SIZE), 0, 0);
      break;
    case 'coins':
      p.ell(7, 7, 5, 5, XM.gold);
      p.ell(7, 7, 3, 3, XM.goldDark);
      p.rect(6, 5, 2, 4, XM.gold);
      break;
    case 'worms':
      p.line(2, 10, 6, 5, 0xd98a8a);
      p.line(6, 5, 11, 9, 0xd98a8a);
      p.line(3, 11, 7, 6, 0xb86a6a);
      break;
    case 'treats':
      p.rect(4, 5, 6, 4, 0xd9a066);
      p.rect(2, 4, 2, 2, 0xe6b680);
      p.rect(2, 8, 2, 2, 0xe6b680);
      p.rect(10, 4, 2, 2, 0xe6b680);
      p.rect(10, 8, 2, 2, 0xe6b680);
      break;
    case 'lucky':
      p.ell(7, 8, 4.5, 3.5, PAL.stone);
      p.ell(6, 7, 2, 1.5, PAL.stoneLight);
      p.set(11, 2, XM.gold);
      p.set(10, 3, XM.gold);
      p.set(12, 3, XM.gold);
      p.set(11, 4, XM.gold);
      break;
    default:
      p.rect(3, 3, 8, 8, XM.whiteShade);
  }
  return p.outline().done();
}
