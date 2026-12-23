import { pendantIcon } from './finaleArt';
import { ALEX_HEADS, Pix, alexShowOffSprite, alexSprite, dogSprite, pajkelSittingSprite, pajkelWalkSprite, type Dress, type DogFrame, type DogShape, type PajPose, type PajWalkPose } from './characters';
import { CL, type Tones } from './garments';
import { PEOPLE_DENSITY } from './ink';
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
  /** Alex and Pajkel are drawn again in their clothes (`garments.ts`): the same frame, dressed. */
  dressed?: (dress: Dress) => Sprite;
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
        return { actor: 'alex', base: alexShowOffSprite(breath, g), dressed: (d) => alexShowOffSprite(breath, g, d) };
      }
      const g = parts[1] === 'g';
      const at = g ? 2 : 1;
      const head = parts[at] as (typeof ALEX_HEADS)[number];
      const last = parts[at + 1] ?? '';
      if (!ALEX_HEADS.includes(head)) return null;
      const crank = last.startsWith('crank') ? (Number(last.slice(5)) as 0 | 1) : undefined;
      const draw = (d?: Dress) => alexSprite(head, crank === undefined ? (Number(last) as 0 | 1) : 0, crank, g, d);
      return { actor: 'alex', base: draw(), dressed: draw };
    }
    if (parts[0] === 'paj') {
      const deck = parts[1] === 'deck';
      const pose = parts[deck ? 2 : 1] as PajPose;
      const breath = Number(parts[deck ? 3 : 2]) as 0 | 1;
      return { actor: 'paj', base: pajkelSittingSprite(pose, breath, deck), dressed: (d) => pajkelSittingSprite(pose, breath, deck, d) };
    }
    // The weather dance (slice 46) is his shaman outfit: no Christmas clothes over it.
    if (parts[0] === 'pajw') return parts[1]?.startsWith('dance') ? null : { actor: 'paj', base: pajkelWalkSprite(parts[1] as PajWalkPose), dressed: (d) => pajkelWalkSprite(parts[1] as PajWalkPose, d) };
    if (parts[0] === 'dog') {
      const shape = parts[1] as DogShape;
      const frame: DogFrame = { shape, tail: Number(parts[2]), perked: parts[3] === 'p', step: Number(parts[4]), carry: parts[5] === 'c' };
      return { actor: 'dog', base: dogSprite(frame), head: { ...dogHead(frame), shape } };
    }
    if (parts[0] === 'car') return { actor: 'car', base: carSprite(parts[1] as CarVariant) };
  } catch {
    return null;
  }
  return null;
}

/** The centre of Bestia's head in a frame (the numbers of `dogSprite`). */
export function dogHead(f: DogFrame): { x: number; y: number } {
  switch (f.shape) {
    case 'lie': return { x: 22, y: 14 };
    case 'sleep': return { x: 22, y: 17 };
    case 'sit': return { x: 19, y: 6 };
    case 'stand': return { x: 23, y: 7 };
    case 'curl': return { x: 21.5, y: 20.5 };
    case 'eat': return { x: 24, y: 17 + (f.step % 2) };
    case 'bow': return { x: 24, y: 16 };
    case 'run': return { x: 24, y: f.carry ? 7 : 8 };
  }
}

export const overlayKey = (kinds: readonly string[], baseKey: string): string => `xm:${[...kinds].sort().join('+')}:${baseKey}`;

// ---- Pixel helpers -----------------------------------------------------------------------------------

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

/** A party hat: a short striped cone with a pom-pom, set at `(cx, topY)`. */
function partyCone(p: Pix, cx: number, baseY: number, w: number, h: number, lean: number): void {
  cone(p, cx, baseY, w, h, lean, XM.blue, XM.pink, XM.blueDark, XM.gold);
  pom(p, cx + lean, baseY - h - 1, 1.7);
}

// ---- Cloth and flowers of the icons ---------------------------------------------------------------------

/** Checked cloth: crossing dark bars over the plain colour, a light thread through the middle of each square. */
const checks = (t: Tones, bar: number) => (x: number, row: number, lit: 0 | 1 | 2): number => {
  const a = x % 5 === 1;
  const b = row % 5 === 2;
  return a && b ? CL.navy[2] : a || b ? bar : x % 5 === 3 && row % 5 === 4 ? t[0] : t[lit];
};
const stripes = (_x: number, row: number, lit: 0 | 1 | 2): number => (row > 2 && row % 3 === 0 ? CL.navy[lit] : CL.cream[lit]);
/** An oilskin: plain, with a dark seam at the hem and poppers down the middle. */
const oiled = (mid: number, last: number) => (x: number, row: number, lit: 0 | 1 | 2): number => (row === last ? CL.yellow[2] : x === mid && row > 2 && row % 4 === 0 ? CL.cream[0] : CL.yellow[lit]);

/** A flower: four petals round a yellow middle. */
function flower(p: Pix, x: number, y: number, petal: number): void {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + dx, y + dy, petal);
  p.set(x, y, XM.gold);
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

/** A bandana with white dots, knotted round her neck: a triangle just behind and under the head. */
function bandana(p: Pix, hx: number, hy: number, t: Tones): void {
  const X = OVERLAY_PAD.x + Math.round(hx);
  const Y = OVERLAY_PAD.top + Math.round(hy);
  for (let r = 0; r < 5; r++) {
    const x0 = X - 5 + Math.floor(r / 2);
    const x1 = X - 1 - Math.floor(r / 2) + 1;
    for (let x = x0; x <= x1; x++) p.set(x, Y + 3 + r, x === x0 ? t[0] : x === x1 ? t[2] : t[1]);
  }
  p.set(X - 3, Y + 4, XM.white);
  p.set(X - 2, Y + 6, XM.white);
}

/** A bow tie under her chin. */
function bowTie(p: Pix, hx: number, hy: number): void {
  const X = OVERLAY_PAD.x + Math.round(hx) - 2;
  const Y = OVERLAY_PAD.top + Math.round(hy) + 5;
  for (const s of [-1, 1]) for (const [d, h] of [[1, 0], [2, 1], [3, 1]]) for (let y = -h; y <= h; y++) p.set(X + s * d, Y + y, y < 0 ? CL.berry[0] : CL.berry[1]);
  p.set(X, Y, CL.berry[2]);
}

/** Daisies round her neck. */
function daisyCollar(p: Pix, hx: number, hy: number): void {
  const X = OVERLAY_PAD.x + Math.round(hx);
  const Y = OVERLAY_PAD.top + Math.round(hy);
  flower(p, X - 4, Y + 3, XM.white);
  flower(p, X - 1, Y + 5, XM.white);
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

/** What a dressed figure changes against the plain one (`d` has the margin round it), or null when nothing does. */
function dressedOver(d: Sprite, base: Sprite): Sprite | null {
  const x0 = OVERLAY_PAD.x * PEOPLE_DENSITY;
  const y0 = OVERLAY_PAD.top * PEOPLE_DENSITY;
  let used = false;
  for (let y = 0; y < d.height; y++) for (let x = 0; x < d.width; x++) {
    const i = y * d.width + x;
    if (d.pixels[i] === TRANSPARENT) continue;
    const inside = x >= x0 && x < x0 + base.width && y >= y0;
    if (inside && base.pixels[(y - y0) * base.width + x - x0] === d.pixels[i]) d.pixels[i] = TRANSPARENT;
    else used = true;
  }
  return used ? d : null;
}

/**
 * The clothes of one frame: every kind in `kinds` that belongs on this frame's actor, painted into a picture of the frame's size plus the margin.
 * Order: body first, then the neck, then the hat on top. Null when nothing applies.
 */
export function outfitOverlay(frame: Frame, kinds: readonly string[]): Sprite | null {
  const { base } = frame;
  if (frame.dressed) return dressedOver(frame.dressed({ wear: kinds, pad: OVERLAY_PAD }), base);
  const p = new Pix(base.width + 2 * OVERLAY_PAD.x, base.height + OVERLAY_PAD.top);
  const has = (k: string) => kinds.includes(k);
  let used = false;
  const mark = () => (used = true);
  if (frame.actor === 'dog' && frame.head) {
    const { x, y, shape } = frame.head;
    if (has('bandana') && shape !== 'curl') { bandana(p, x, y, [XM.redLight, XM.red, XM.redDark]); mark(); }
    if (has('blueBandana') && shape !== 'curl') { bandana(p, x, y, CL.blue); mark(); }
    if (has('bowTie') && shape !== 'curl') { bowTie(p, x, y); mark(); }
    if (has('daisyCollar') && shape !== 'curl') { daisyCollar(p, x, y); mark(); }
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
export function iconSprite(id: string, size: number = ICON_SIZE): Sprite {
  if (size !== ICON_SIZE) {
    const wide = new Pix(size, size);
    wide.blit(iconSprite(id), (size - ICON_SIZE) >> 1, (size - ICON_SIZE) >> 1);
    return wide.done();
  }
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
    case 'flannel':
    case 'lumberShirt':
    case 'sailorTee':
    case 'raincoat':
    case 'oilskin': {
      const cloth = id === 'flannel' ? checks(CL.blue, CL.navy[1]) : id === 'lumberShirt' ? checks(CL.red, CL.navy[2]) : id === 'sailorTee' ? stripes : oiled(6, 11);
      const long = id === 'raincoat' || id === 'oilskin';
      for (let y = 1; y <= (long ? 12 : 11); y++) for (let x = 1; x <= 12; x++) {
        if (!(x >= 4 && x <= 9) && y > (id === 'sailorTee' ? 5 : 8)) continue;
        if (y === 1 && (x < 3 || x > 10 || x === 6 || x === 7)) continue;
        p.set(x, y, cloth(x, y - 1, x === 1 || x === 4 ? 0 : x === 12 || x === 9 ? 2 : 1));
      }
      break;
    }
    case 'strawHat':
      p.ell(6.5, 6, 3.6, 4, (x) => CL.straw[x < 6 ? 0 : 1]);
      p.rect(3, 6, 8, 2, CL.red[1]);
      p.rect(1, 8, 12, 2, CL.straw[1]);
      p.rect(1, 8, 9, 1, CL.straw[0]);
      p.rect(2, 10, 10, 1, CL.straw[2]);
      break;
    case 'beret':
      p.ell(6.5, 7, 5.6, 3.4, (x, y) => CL.berry[y < 6 && x < 7 ? 0 : 1]);
      p.rect(3, 10, 8, 1, CL.berry[2]);
      p.rect(7, 2, 1, 2, CL.berry[2]);
      break;
    case 'flowerCrown':
      p.ell(6.5, 7, 5, 3.6, XM.green);
      p.ell(6.5, 7, 3.4, 2, TRANSPARENT);
      for (const [x, y, c] of [[2, 7, XM.white], [5, 10, XM.pink], [9, 10, XM.white], [11, 7, CL.blue[0]], [4, 4, CL.blue[0]], [8, 3, XM.white]] as const) flower(p, x, y, c);
      break;
    case 'bucketHat':
      p.ell(6.5, 6, 4, 4, (x) => CL.khaki[x < 6 ? 0 : 1]);
      p.rect(3, 6, 8, 2, CL.red[1]);
      p.rect(2, 8, 10, 1, CL.khaki[0]);
      p.rect(1, 9, 12, 2, CL.khaki[2]);
      p.rect(8, 5, 2, 2, XM.gold);
      break;
    case 'navyCap':
      p.ell(5.5, 7, 4.4, 4, (x, y) => (y > 8 ? TRANSPARENT : CL.navy[x < 5 ? 0 : 1]));
      p.rect(1, 9, 9, 1, CL.navy[2]);
      p.rect(8, 8, 5, 1, CL.navy[1]);
      p.rect(8, 9, 5, 1, CL.navy[2]);
      break;
    case 'bowTie':
      for (const s of [-1, 1]) for (let d = 1; d <= 5; d++) p.rect(6.5 + s * d - 0.5, 7 - Math.ceil(d / 2), 1, 2 * Math.ceil(d / 2) + 1, CL.berry[d > 3 ? 0 : 1]);
      p.rect(6, 6, 2, 3, CL.berry[2]);
      break;
    case 'daisyCollar':
      p.ell(6.5, 5, 5.2, 5, XM.green);
      p.ell(6.5, 4.4, 4, 4.2, TRANSPARENT);
      for (const [x, y] of [[2, 6], [5, 9], [9, 9], [11, 6]]) flower(p, x, y, XM.white);
      break;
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
    case 'blueBandana':
      for (let r = 0; r < 9; r++) p.rect(1 + Math.floor(r / 2), 2 + r, 12 - Math.floor(r / 2) * 2, 1, id === 'bandana' ? (r % 4 === 2 ? XM.redDark : XM.red) : CL.blue[r % 4 === 2 ? 2 : 1]);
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
