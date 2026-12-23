import { PAL } from './palette';
import { paintCarriedBody } from './dogArt';
import { Pix, noise } from './pix';
import { sprite, type Sprite } from './pixelGrid';

export { Pix } from './pix';
export * from './dogArt';

/**
 * Character sprites (Alex, Pajkel, the dog). Pure: no Phaser. The figures are composed from
 * palette-only shape painters so every pose and walk frame stays consistent; small details
 * (the band-tee logo, mug, stick, heart) are letter grids.
 */

// ---- Small details ---------------------------------------------------------------------

/** An original spiky "metal band" logo for the back of Alex's tee (not a real band's mark). */
const LOGO = sprite(
  `
  w..w.w..w
  ww.www.ww
  .wwwwwww.
  wwwwwwwww
  .ww.w.ww.
  ..w.w.w..
`,
  { w: PAL.white },
);

export const HEART = sprite(
  `
  .h.h.
  hhhhh
  hhhhh
  .hhh.
  ..h..
`,
  { h: PAL.heart },
);

/** The stick in Pajkel's fist in the throw frame (slice 17). */
export const STICK = sprite('sLsssss', { s: PAL.wood, L: PAL.woodLight });

/**
 * The stick as the dog carries it: gripped across the mouth, the front end up and ahead of the
 * snout, the back end trailing behind the head, a small twig on top. Centred on its middle
 * (the mouth); faces right, flipped with the dog. Wood colours, no outline (slice 22a).
 */
export const STICK_CARRY_SIZE = { w: 17, h: 8 };
export function stickCarrySprite(): Sprite {
  const p = new Pix(STICK_CARRY_SIZE.w, STICK_CARRY_SIZE.h);
  p.line(4, 6, 16, 3, PAL.wood);
  p.line(4, 5, 16, 2, PAL.woodLight);
  p.line(12, 3, 14, 0, PAL.woodLight); // a twig
  p.set(4, 6, PAL.woodDark);
  p.set(4, 5, PAL.woodDark);
  p.set(16, 3, PAL.woodDark);
  return p.done();
}

/** A stick lying on the grass (slice 22a): 13x4, three shapes, wood colours, no outline, a grass shadow row. */
export const STICK_GROUND_SIZE = { w: 13, h: 4 };
export const STICK_VARIANTS = 3;
export type StickVariant = 0 | 1 | 2;
export function stickGroundSprite(variant: StickVariant = 0): Sprite {
  const L = PAL.woodLight;
  const w = PAL.wood;
  const d = PAL.woodDark;
  const k = PAL.woodDeep;
  const g = PAL.grass0;
  const p = new Pix(STICK_GROUND_SIZE.w, STICK_GROUND_SIZE.h);
  if (variant === 0) {
    // straight
    p.rect(1, 0, 6, 1, L);
    p.rect(1, 1, 11, 1, w);
    p.set(0, 1, d);
    p.set(12, 1, d);
    p.set(6, 1, k);
    p.rect(1, 2, 11, 1, d);
    p.rect(2, 3, 11, 1, g);
  } else if (variant === 1) {
    // forked: a twig up at col 9
    p.rect(1, 0, 5, 1, L);
    p.rect(1, 1, 10, 1, w);
    p.set(0, 1, d);
    p.set(11, 1, d);
    p.set(9, 0, L);
    p.set(9, 1, k);
    p.rect(1, 2, 10, 1, d);
    p.rect(2, 3, 10, 1, g);
  } else {
    // bent: a kink at col 6, the right half one row lower
    p.rect(1, 0, 4, 1, L);
    p.rect(1, 1, 5, 1, w);
    p.set(0, 1, d);
    p.set(3, 1, k);
    p.set(6, 1, L);
    p.rect(1, 2, 6, 1, d);
    p.rect(7, 2, 5, 1, w);
    p.set(12, 2, d);
    p.rect(7, 3, 5, 1, d);
    p.rect(2, 3, 5, 1, g);
  }
  return p.done();
}

/** The thrown stick turns through these angles (baked as rotated copies), no shadow. */
export const STICK_SPIN_ANGLES = [0, 45, 90, 135] as const;
export const STICK_SPIN_SIZE = { w: 13, h: 13 };
export function stickSpinSprite(step: number): Sprite {
  const n = STICK_SPIN_SIZE.w;
  const c = (n - 1) / 2;
  const a = (STICK_SPIN_ANGLES[((step % 4) + 4) % 4] * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const p = new Pix(n, n);
  // The straight stick (light top, wood body, dark underside) rotated by inverse mapping.
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x - c;
      const dy = y - c;
      const u = dx * cos + dy * sin; // along the stick
      const v = -dx * sin + dy * cos; // across it
      if (Math.abs(u) > 6.2 || v < -1.55 || v > 1.55) continue;
      const col = Math.abs(u) > 5.4 ? PAL.woodDark : v < -0.5 ? PAL.woodLight : v > 0.5 ? PAL.woodDark : Math.abs(u - 0.5) < 0.6 ? PAL.woodDeep : PAL.wood;
      p.set(x, y, col);
    }
  }
  return p.done();
}

/** The little dust puff where a thrown stick lands: two frames of five or six pixels, spreading. */
export const STICK_PUFF_SIZE = { w: 11, h: 5 };
export function stickPuffSprite(frame: 0 | 1): Sprite {
  const p = new Pix(STICK_PUFF_SIZE.w, STICK_PUFF_SIZE.h);
  const c = PAL.sandLight; // pale dust: shows on every shade of the lawn
  const d = PAL.sand;
  if (frame === 0) {
    // a small cloud close to the ground
    for (const [x, y] of [[4, 3], [5, 3], [6, 3], [3, 2], [7, 2]]) p.set(x, y, c);
    p.set(5, 2, d);
  } else {
    // spread out and rising
    for (const [x, y] of [[0, 3], [2, 1], [5, 0], [8, 1], [10, 3]]) p.set(x, y, c);
    p.set(3, 3, d);
    p.set(7, 3, d);
  }
  return p.done();
}

// ---- Alex (player): standing at the dock edge, ¾ back view, rod in her right hand ----------

export const ALEX_SIZE = { w: 32, h: 56 };
/** Where the rod is held, in sprite pixels (her right hand). */
export const ALEX_HAND = { x: 27, y: 28 };
/** Row of the soles of her shoes, in sprite pixels. */
export const ALEX_FEET_Y = 55;

/** Her eyes, the blush on her cheeks and her mouth (kept here: the shared palette has a fixed size). */
const ALEX_EYE = 0x5f8799;
const ALEX_EYE_LIGHT = 0xa9cdd6;
const BLUSH = 0xe88f78;
const LIP = 0xa84a48;

/** Her face from the front, laid over the hair at x 8, head row 6. `.` = hair stays; s skin, S its shade under the fringe, o lashes and pupil, w light in the eye, e and E the iris (both eyes alike and centred: any lean to the nose reads as a squint), b blush, m mouth. */
const ALEX_FACE = `
  ........SSSS....
  ......SSssssS...
  ...SSSssssssss..
  ..sooosssooos...
  .ssowosssowos...
  .sseoessseoes...
  .ssEeEsssEeEs...
  ..ssssssssssss..
  ..bbsmssmsbbs...
  ...sssmmssss....
  ....ssssssss....
  .....SSSSSS.....
`;

export type AlexHead = 'forward' | 'left' | 'right';
export const ALEX_HEADS: readonly AlexHead[] = ['forward', 'left', 'right'];
export const alexKey = (head: AlexHead, breath: 0 | 1, glasses = false) => `alex:${glasses ? 'g:' : ''}${head}:${breath}`;
/** The two crank frames (slice 32): the same Alex with her right fist turning the spinning reel. */
export const alexCrankKey = (head: AlexHead, crank: 0 | 1, glasses = false) => `alex:${glasses ? 'g:' : ''}${head}:crank${crank}`;

/** Her strands, left to right over the head: H highlight, L light, B base, D dark. Whole columns, so the hair falls instead of crackling. */
const STRANDS = 'DBLBBDLLBBLBDBBD';
const HAIR_TONES = [PAL.alexHairDark, PAL.alexHair, PAL.alexHairLight, PAL.alexHairHi] as const;

/**
 * Hair colour for a pixel. Colours are sampled in head-local rows (y - dy), so the strand pattern travels with the head when she breathes.
 * The light from the upper left lies across the crown as a bent band; the ends are a tone darker.
 */
function alexHairColor(dy: number): (x: number, yy: number) => number {
  return (x, yy) => {
    const y = yy - dy;
    const strand = STRANDS[Math.min(15, Math.max(0, x - 8))];
    let tone = strand === 'D' ? 0 : strand === 'B' ? 1 : 2;
    const band = y - (3.6 + (x - 14) ** 2 / 14);
    if (band >= 0 && band < 2 && x > 9 && x < 21) tone = Math.min(3, tone + (band < 1 ? 2 : 1));
    // The ends darken strand by strand, not in a straight line.
    if (y >= 20 + ((x * 5) % 4) || x >= 22) tone = Math.max(0, tone - 1);
    return HAIR_TONES[tone];
  };
}

/** Black capris and bare calves, white shoes with dark soles (same in every pose). */
function paintAlexLegs(p: Pix): void {
  // Black capri pants: hips, then two slim legs ending mid-calf.
  for (let y = 37; y <= 41; y++) {
    const x0 = y <= 40 ? 10 : 11;
    const x1 = y <= 40 ? 21 : 20;
    for (let x = x0; x <= x1; x++) p.set(x, y, x <= 12 ? PAL.tee : PAL.teeDark);
  }
  for (let y = 42; y <= 47; y++) {
    for (let x = 11; x <= 14; x++) p.set(x, y, x === 11 ? PAL.teeLight : PAL.tee);
    for (let x = 17; x <= 20; x++) p.set(x, y, x === 20 ? PAL.teeDark : PAL.tee);
  }
  p.rect(11, 47, 4, 1, PAL.teeLight);
  p.rect(17, 47, 4, 1, PAL.tee);
  // Bare calves and ankles, then shoes (white with a dark sole).
  p.rect(12, 48, 3, 5, PAL.skin);
  p.rect(14, 48, 1, 5, PAL.skinShade);
  p.rect(18, 48, 3, 5, PAL.skin);
  p.rect(20, 48, 1, 5, PAL.skinShade);
  for (const x of [11, 17]) {
    p.rect(x, 53, 4, 2, PAL.shoe);
    p.rect(x, 55, 4, 1, PAL.shoeDark);
  }
}

/** `crank` (slice 32): one of the two reeling frames of the spinning rod; absent = the usual pose. `glasses` (slice 35f): the polarised glasses, a dark band over her eye in profile (seen from behind, forward, there is nothing to show). */
export function alexSprite(head: AlexHead, breath: 0 | 1, crank?: 0 | 1, glasses = false): Sprite {
  const p = new Pix(32, 56);
  const dy = breath;
  // Slim black band tee: narrow shoulders, a waist, a slight flare at the hem.
  for (let y = 21; y <= 36; y++) {
    let x0 = 10;
    let x1 = 21;
    if (y === 21) [x0, x1] = [11, 20];
    else if (y >= 31 && y <= 34) [x0, x1] = [11, 20];
    for (let x = x0; x <= x1; x++) p.set(x, y, x <= 11 ? PAL.teeLight : x >= 19 ? PAL.teeDark : PAL.tee);
  }
  p.blit(LOGO, 11, 28);
  // Left arm hanging (sleeve, then bare forearm and hand).
  p.rect(8, 22, 2, 4, PAL.tee);
  p.rect(8, 26, 2, 9, PAL.skin);
  p.rect(9, 26, 1, 9, PAL.skinShade);
  // Right arm bent out to the rod: sleeve, forearm, fist, smartwatch on the wrist. Cranking the spinning rod's reel (slice 32) the fist
  // turns: one frame a pixel up (wrist forward), the other a pixel down.
  const cy = crank === undefined ? 0 : crank === 0 ? -1 : 1;
  p.rect(22, 22, 3, 3, PAL.tee);
  p.rect(23, 25, 2, 3 + (cy === -1 ? -1 : 0), PAL.skin);
  p.set(24, 25, PAL.skinShade);
  p.set(24, 26, PAL.skinShade);
  p.rect(25, 27 + cy, 3, 3, PAL.skin);
  p.set(27, 29 + cy, PAL.skinShade);
  p.rect(25, 27 + cy, 1, 2, PAL.watch);
  if (cy === 1) p.rect(24, 27, 1, 1, PAL.skin); // the wrist bends down to meet the lowered fist
  paintAlexLegs(p);
  // Neck.
  p.rect(14, 17 + dy, 3, 5 - dy, PAL.skinShade);

  // Long dark-brown hair, past the shoulders. Strands run down the head; the ends are ragged.
  // Breathing moves the whole head and hair block rigidly by `dy`: colours are sampled in
  // head-local rows (y - dy), so the strand pattern travels with the silhouette.
  const hairColor = alexHairColor(dy);
  // Hair hanging to the shoulders, with uneven ends.
  for (let x = 9; x <= 22; x++) {
    const end = 23 + Math.floor(noise(x, 9.1) * 4) - (x === 9 || x === 22 ? 2 : 0);
    for (let y = 14 + dy; y <= end + dy; y++) p.set(x, y, hairColor(x, y));
  }
  // The head itself.
  p.ell(15.5, 8.5 + dy, 7.6, 8.3, hairColor);

  // The crown parting sits a little toward the side she is turned to.
  const part = head === 'left' ? 13 : head === 'right' ? 18 : 15;
  p.line(part + 1, 1 + dy, part, 7 + dy, PAL.alexHairDark);
  p.set(part, 8 + dy, PAL.alexHairDark);
  p.set(part + 2, 3 + dy, PAL.alexHairLight);
  if (head !== 'forward') {
    // Turned: her profile inside the same silhouette (mirrored for 'right'): a cheek, a small nose, a big eye under the lashes.
    const f = (x: number, y: number, c: number) => p.set(head === 'right' ? 31 - x : x, y + dy, c);
    for (let y = 9; y <= 15; y++) for (let x = 8; x <= (y === 9 ? 10 : y >= 14 ? 11 : 12); x++) f(x, y, PAL.skin);
    f(7, 12, PAL.skin); // the nose
    f(8, 15, -1);
    f(9, 15, PAL.skin);
    f(12, 12, PAL.skinShade); // the hair's shadow on the cheek
    f(12, 13, PAL.skinShade);
    f(11, 14, PAL.skinShade);
    f(8, 9, PAL.alexHair); // the fringe
    f(9, 9, PAL.alexHairLight);
    f(10, 9, PAL.alexHair);
    f(11, 9, PAL.alexHairDark);
    f(12, 10, PAL.alexHairDark);
    f(8, 10, PAL.outline); // lashes, the eye, a light in it
    f(9, 10, PAL.outline);
    f(10, 10, PAL.outline);
    f(8, 11, ALEX_EYE);
    f(9, 11, PAL.outline);
    f(8, 12, ALEX_EYE);
    f(9, 12, PAL.outline);
    f(9, 11, PAL.white);
    f(10, 13, BLUSH);
    f(8, 14, LIP);
    if (glasses) {
      // A dark lens over the eye and the arm running back over the temple.
      for (const y of [10, 11, 12]) for (const x of [8, 9, 10]) f(x, y, PAL.outline);
      f(9, 11, PAL.stone);
      f(11, 11, PAL.outline);
      f(12, 11, PAL.outline);
    }
  }
  return p.outline().done();
}

// ---- Alex showing off the catch: front-facing, holding the fish at her chest --------------------------------

/** Centre of the fish she holds, in sprite pixels. The fish itself is a separate sprite (see fishArt.ts). */
export const SHOW_OFF_FISH_ANCHOR = { x: 16, y: 29 };
export const ALEX_HANDS_KEY = 'alex:showoff:hands';

/** The two hands gripping the fish's ends, drawn over the fish (same size and origin as her sprite). */
export function alexShowOffHandsSprite(): Sprite {
  const p = new Pix(32, 56);
  for (const side of [-1, 1] as const) {
    const X = (x: number) => (side < 0 ? x : 31 - x);
    p.rect(Math.min(X(8), X(10)), 28, 3, 4, PAL.skin);
    p.rect(Math.min(X(8), X(10)), 31, 3, 1, PAL.skinShade);
    p.set(X(10), 28, PAL.skinShade); // thumb over the fish
  }
  return p.outline().done();
}
export const alexShowOffKey = (breath: 0 | 1, glasses = false) => `alex:showoff:${glasses ? 'g:' : ''}${breath}`;

export function alexShowOffSprite(breath: 0 | 1, glasses = false): Sprite {
  const p = new Pix(32, 56);
  const dy = breath;
  // Slim black band tee, seen from the front; the small jagged logo sits low on the chest.
  for (let y = 21; y <= 36; y++) {
    let x0 = 10;
    let x1 = 21;
    if (y === 21) [x0, x1] = [11, 20];
    else if (y >= 31 && y <= 34) [x0, x1] = [11, 20];
    for (let x = x0; x <= x1; x++) p.set(x, y, x <= 11 ? PAL.teeLight : x >= 19 ? PAL.teeDark : PAL.tee);
  }
  p.blit(LOGO, 11, 27);
  // Both arms bent in front of her: short sleeve, upper arm down to the elbow, forearm in to the
  // hands that carry the fish at chest height (the hands are a separate overlay, see above).
  // The smartwatch is on her left wrist (the right side of the picture).
  for (const side of [-1, 1] as const) {
    const X = (x: number) => (side < 0 ? x : 31 - x);
    p.rect(side < 0 ? 8 : 21, 22, 3, 4, PAL.tee);
    p.line(X(8), 26, X(7), 29, PAL.skin);
    p.line(X(9), 26, X(8), 29, PAL.skinShade);
    p.line(X(7), 30, X(9), 30, PAL.skin);
    p.line(X(8), 31, X(10), 31, PAL.skinShade);
  }
  p.rect(22, 30, 2, 1, PAL.watch);
  paintAlexLegs(p);
  // Neck.
  p.rect(14, 17 + dy, 3, 5 - dy, PAL.skinShade);

  // Head: long hair framing a small, quiet face, the fringe swept to one side.
  const hairColor = alexHairColor(dy);
  for (let x = 8; x <= 23; x++) {
    const end = 25 + Math.floor(noise(x, 9.1) * 3) - (x === 8 || x === 23 ? 2 : 0) - (x > 11 && x < 20 ? 4 : 0);
    for (let y = 12 + dy; y <= end + dy; y++) p.set(x, y, hairColor(x, y));
  }
  p.ell(15.5, 8.5 + dy, 7.6, 8.3, hairColor);
  const face = sprite(ALEX_FACE, { s: PAL.skin, S: PAL.skinShade, o: PAL.outline, w: PAL.white, e: ALEX_EYE, E: ALEX_EYE_LIGHT, b: BLUSH, m: LIP });
  p.blit(face, 8, 6 + dy);
  // Her neck and the tee's neckline show between the two falls of hair.
  for (let y = 18; y <= 21; y++) for (let x = 13; x <= 18; x++) p.set(x, y + (y < 21 ? dy : 0), y === 18 || x === 13 || x === 18 ? PAL.skinShade : PAL.skin);
  p.rect(13, 22, 6, 2, PAL.tee);
  p.rect(14, 22, 4, 1, PAL.skin);
  if (glasses) {
    // Polarised glasses (slice 35f): two dark lenses with a glint, a bridge and the arms to the hair.
    for (const x of [10, 16]) {
      p.rect(x, 9 + dy, 5, 4, PAL.outline);
      p.set(x + 1, 10 + dy, PAL.stoneLight);
      p.set(x + 2, 10 + dy, PAL.stone);
    }
    p.rect(9, 10 + dy, 14, 1, PAL.outline);
    p.set(11, 10 + dy, PAL.stoneLight);
    p.set(17, 10 + dy, PAL.stoneLight);
  }
  return p.outline().done();
}

// ---- Pajkel (companion): broad, messy brown hair, a big brown beard, a slate-blue jacket ------------

export const PAJ_SIZE = { w: 40, h: 48 };
/** The sprite row that sits on the anchor: the chair legs and the shadow hang below it (slice 22a). */
export const PAJ_ORIGIN_Y = 42;
/** The top row of his hair (the speech bubble points at it). */
export const PAJ_HEAD_TOP = 8;
export type PajPose = 'sit' | 'sipLift' | 'sipDrink' | 'pourReach' | 'pour' | 'cheer' | 'look';
/** Every seated frame, in the order the textures are baked. */
export const PAJ_POSES: readonly PajPose[] = ['sit', 'sipLift', 'sipDrink', 'pourReach', 'pour', 'cheer', 'look'];
/** Where the cup's top centre is, per pose (sprite pixels): the steam wisps start just above it. */
export const PAJ_CUP: Partial<Record<PajPose, { x: number; y: number }>> = {
  sit: { x: 27, y: 22 },
  sipLift: { x: 28, y: 18 },
  sipDrink: { x: 28, y: 13 },
};

const PAJ_STRANDS = [1, 2, 1, 0, 1, 2, 1, 0] as const;
/** His hair, combed back: strands bend round the skull from the forehead and fall straight behind it (`cx`, `cy` = the middle of the head), with the light along the crown. */
const pajHair = (cx: number, cy: number) => (x: number, y: number): number => {
  const far = y < cy ? Math.hypot(x - cx, (y - cy) * 1.2) : Math.abs(x - cx);
  let tone: number = PAJ_STRANDS[Math.round(far) % PAJ_STRANDS.length];
  if (y < cy && far > 3.5 && far < 5.5 && x > cx - 5 && x < cx + 2) tone = 2;
  return [PAL.pajHairDark, PAL.pajHair, PAL.pajHairLight][tone];
};
/** The hair down his neck, by strand from the back: light, base and dark columns, a tone darker at the ends. */
const pajLock = (strand: number, end: boolean) => {
  const tones = [PAL.pajHairDark, PAL.pajHair, PAL.pajHairLight];
  return tones[Math.max(0, [1, 2, 1, 0, 1, 2, 0][strand % 7] - (end ? 1 : 0))];
};
/** The long beard: vertical strands (light, base, dark columns) with breaks, darker and greyer towards the tip. */
const pajBeard = (x: number, y: number) => {
  const col = (x * 5 + 2) % 7;
  const broken = (y + (x % 2) * 2) % 6 === 0;
  if (y >= 24) return col < 3 ? PAL.beardGrey : PAL.beardDark;
  if (y >= 21) return broken || col < 2 ? PAL.beardDark : PAL.beard;
  if (col < 2) return PAL.beardDark;
  if (col > 4 && !broken) return PAL.beardLight;
  return PAL.beard;
};

/**
 * The camp chair seen from behind: light grey arms, posts and legs (they show against the planks), a
 * red canvas back. Seated, the canvas is low (his jacket shows above it); empty, it is taller and has a
 * top rail. The legs and shadow come after the outline. `deck` (the deck chair from the camp shop, slice 23e) swaps it for a wooden
 * frame with teal and cream striped canvas, same size and place.
 */
function paintChairBack(p: Pix, empty = false, deck = false): void {
  const top = empty ? 33 : 35;
  p.rect(6, 34, 3, 1, deck ? PAL.woodLight : PAL.stoneLight); // armrests
  p.rect(25, 34, 3, 1, deck ? PAL.woodLight : PAL.stoneLight);
  p.rect(7, 35, 1, 6, deck ? PAL.wood : PAL.stone); // posts
  p.rect(26, 35, 1, 6, deck ? PAL.wood : PAL.stone);
  if (empty) {
    p.rect(7, 32, 20, 1, deck ? PAL.woodLight : PAL.stoneLight); // the top rail
    p.rect(7, 33, 1, 2, deck ? PAL.wood : PAL.stone);
    p.rect(26, 33, 1, 2, deck ? PAL.wood : PAL.stone);
  }
  if (deck) {
    for (let y = top; y < 41; y++) {
      for (let x = 8; x < 26; x++) p.set(x, y, Math.floor((x - 8) / 2) % 2 === 0 ? PAL.mug : PAL.cream);
    }
    p.rect(8, top, 18, 1, PAL.mugDark); // the hem
    p.rect(8, 40, 18, 1, PAL.sandDark);
    return;
  }
  p.rect(8, top, 18, 1, PAL.shirt); // the hem
  p.rect(8, top + 1, 18, 40 - top, PAL.shirtDark);
  for (let x = 8; x < 26; x += 2) p.set(x, top + 1, PAL.shirt);
  p.rect(16, top + 2, 1, 40 - top - 2, PAL.shirt); // a fold down the middle
  p.set(16, 40, PAL.shirtDark);
}

function paintChairLegs(p: Pix, deck = false): void {
  for (const x0 of [7, 23]) {
    // an X of two legs, 4 wide and 4 tall, under each post
    p.line(x0, 42, x0 + 3, 45, deck ? PAL.woodLight : PAL.stoneLight);
    p.line(x0 + 3, 42, x0, 45, deck ? PAL.woodLight : PAL.stoneLight);
    p.set(x0 + 1, 43, deck ? PAL.wood : PAL.stone);
    p.set(x0 + 2, 44, deck ? PAL.wood : PAL.stone);
  }
  p.rect(5, 46, 28, 1, PAL.outline); // a 1 px shadow on the planks
}

/** The thermos standing on the planks right of the chair. */
function paintThermos(p: Pix): void {
  p.rect(34, 38, 3, 7, PAL.mug);
  p.rect(34, 38, 1, 7, PAL.mugDark);
  p.rect(34, 37, 3, 1, PAL.stoneLight);
}

/** The shadow under the thermos (after the outline), only where it stands. */
function paintThermosShadow(p: Pix): void {
  p.rect(33, 46, 5, 1, PAL.outline);
}

/** A camp chair with nobody in it and the thermos beside it: drawn where he sits while he is away (22a). */
export const EMPTY_CHAIR = { x: 4, y: 31, w: 35, h: 17 };
export function emptyChairSprite(deck = false): Sprite {
  const p = new Pix(40, 48);
  paintChairBack(p, true, deck);
  paintThermos(p);
  p.outline();
  paintChairLegs(p, deck);
  paintThermosShadow(p);
  const full = p.done();
  const out = new Pix(EMPTY_CHAIR.w, EMPTY_CHAIR.h);
  out.blit(full, -EMPTY_CHAIR.x, -EMPTY_CHAIR.y);
  return out.done();
}

/** A cup 3 wide and 4 tall: a white rim row, a grey body with a darker foot, a dark edge on its left (the jacket side). */
const cup = (p: Pix, x: number, y: number) => {
  p.rect(x, y + 1, 3, 3, PAL.stone);
  p.rect(x, y + 3, 3, 1, PAL.stoneDark);
  p.set(x + 1, y + 1, PAL.stoneLight);
  p.rect(x, y, 3, 1, PAL.white);
  p.rect(x - 1, y, 1, 4, PAL.outline);
};

/**
 * A cap seen from behind (the shape the bought and Christmas hats are cut from): a rounded crown over the top of the head (rows 7..12), shaded at the
 * rim and edges, the strap opening at the back with hair showing through under a strap, and, when his
 * head is turned, the brim tip poking out past the face side with its darker underside.
 */
function paintSeatedCap(p: Pix, look: boolean, dy: number): void {
  const s = (x: number, y: number, c: number) => p.set(x, y + dy, c);
  const maxX = (y: number) => (look ? 24 : y <= 9 ? 24 : y === 10 ? 23 : y === 11 ? 21 : 20);
  for (let y = 7; y <= 12; y++) {
    for (let x = 8; x <= maxX(y); x++) {
      if (((x - 16.5) / 7.8) ** 2 + ((y - 12) / 5.6) ** 2 > 1) continue;
      const rim = y === 12 || (y === 11 && (x <= 10 || x >= 23));
      s(x, y, rim || x <= 9 || (look && x >= 24) ? PAL.capShade : PAL.capWhite);
    }
  }
  // Seam: down the middle from behind, curving towards the brim when turned.
  if (look) for (let y = 8; y <= 10; y++) s(16, y, PAL.capShade), s(17, y, PAL.capShade);
  else for (const [x, y] of [[15, 8], [16, 9], [18, 9], [19, 10]]) s(x, y, PAL.capShade);
  // The adjustment strap: an opening in the rim, hair behind it, a strap across.
  for (let x = 15; x <= 18; x++) {
    s(x, 11, PAL.capShade);
    s(x, 12, PAL.pajHair);
  }
  s(14, 12, PAL.capShade);
  s(19, 12, PAL.capShade);
  if (!look) {
    for (let x = 22; x <= 26; x++) s(x, 10, PAL.capWhite); // the brim
    for (let x = 23; x <= 26; x++) s(x, 11, PAL.capBrimUnder);
    s(22, 10, PAL.capWhite);
  }
}

/**
 * Seen from behind, sitting in a red camp chair on the dock, the rod leaning against its left arm and
 * the thermos standing on the planks to his right. Slate jacket with a collar, two shoulders and a
 * back seam; the head is turned a little to the right so the sunglasses, cheek and the long beard
 * show ('look' faces the water squarely: only the back of the head). `breath` lifts the head 1 px
 * (the 'cheer' pose uses it as its second frame).
 */
export function pajkelSittingSprite(pose: PajPose, breath: 0 | 1, deck = false, cap = false): Sprite {
  const p = new Pix(40, 48);
  const up = new Pix(40, 48); // head and torso (leans in pourReach / pour)
  const front = new Pix(40, 48); // the arm, cup and thermos in hand: drawn over everything else
  const dy = pose === 'sipDrink' ? -1 : pose === 'cheer' ? 0 : breath;
  const lean = pose === 'pourReach' || pose === 'pour' ? 1 : 0;

  // The rod leans against the left chair arm.
  for (let y = 3; y <= 32; y++) {
    const x = Math.round(5 - ((32 - y) * 3) / 29);
    p.set(x, y, PAL.woodHi);
    if (y > 16) p.set(x + 1, y, PAL.woodDark);
  }

  // Jacket: sloping shoulders, a lighter left side, a darker right side, a back seam, two sleeves.
  for (let y = 22; y <= 34; y++) {
    // Slim: narrow shoulders, a taper to the waist.
    let [x0, x1] = [11, 22];
    if (y === 22) [x0, x1] = [13, 20];
    else if (y === 23) [x0, x1] = [11, 22];
    else if (y === 24) [x0, x1] = [10, 23];
    else if (y <= 28) [x0, x1] = [9, 24];
    else if (y <= 31) [x0, x1] = [10, 23];
    for (let x = x0; x <= x1; x++) up.set(x, y, x <= x0 + 2 ? PAL.jacketLight : x >= x1 - 2 ? PAL.jacketDark : PAL.jacket);
  }
  up.line(16, 27, 16, 34, PAL.jacketDark); // back seam
  up.line(12, 24, 10, 26, PAL.jacketDark); // where each shoulder meets the arm
  up.line(21, 24, 23, 26, PAL.jacketDark);
  up.line(12, 26, 12, 34, PAL.jacketDark); // sleeve edges
  up.line(21, 27, 21, 34, PAL.jacketDark);
  // Neck, then the collar over its foot.
  up.rect(14, 16, 6, 6, PAL.skinShade);
  up.rect(13, 21, 8, 2, PAL.jacketDark);
  up.rect(14, 21, 6, 1, PAL.jacket);

  // Head: a smaller crown of messy brown hair with a darker underside, strands over the collar.
  const strands = pajHair(16.5, 13);
  const hair = (x: number, y: number) => (y >= 16 + dy ? PAL.pajHairDark : strands(x, y - dy));
  /** A lock of hair falling to the collar: whole strands, narrowing to uneven ends. */
  const lobe = (x0: number, x1: number) => {
    for (let x = x0; x <= x1; x++) {
      const end = [18, 20, 19, 21, 19, 18][x - x0];
      for (let y = 14; y <= end; y++) up.set(x, y + (y < 18 ? dy : 0), pajLock(x - x0, y >= end - 1));
      if (dy < 0) up.set(x, 17, pajLock(x - x0, false)); // no gap where the raised head parts from the shoulders
    }
  };
  if (pose === 'look') {
    up.ell(16.5, 12.6 + dy, 7.5, 5.9, hair);
    lobe(9, 13);
    lobe(20, 24);
    for (let y = 14; y <= 21; y++) {
      up.set(8, y, pajBeard(8, y)); // beard edges peeking out past the jaw
      up.set(25, y, pajBeard(25, y));
    }
    for (let x = 14; x <= 19; x++) up.set(x, 18 + (x % 2), PAL.pajHairDark); // hair parted over the nape
    for (const ex of [8, 25]) {
      // An ear peeking out on each side, at ear height.
      up.set(ex, 11 + dy, PAL.skin);
      up.set(ex, 12 + dy, PAL.skinShade);
      up.set(ex, 13 + dy, PAL.skin);
      up.set(ex + (ex < 16 ? -1 : 1), 12 + dy, PAL.skin);
    }
  } else {
    // Turned right: the cheek and nose first, the hair over them (a fringe over the brow), then glasses and beard.
    const face = (y: number, x0: number, x1: number, c: number) => up.rect(x0, y + dy, x1 - x0 + 1, 1, c);
    face(10, 21, 24, PAL.skin); // forehead under the fringe
    face(11, 20, 25, PAL.skin); // brow ridge
    face(12, 20, 24, PAL.skin); // the dip at the bridge (the lens is flush with it)
    face(13, 20, 25, PAL.skin); // the nose going out
    face(14, 20, 26, PAL.skin); // nose tip, the cheek
    face(15, 21, 26, PAL.skin);
    for (let y = 7 + dy; y <= 18; y++) {
      for (let x = 8; x <= 25; x++) {
        const inside = ((x - 16.5) / 7.5) ** 2 + ((y - 12 - dy) / 5.5) ** 2 <= 1;
        if (inside && (x < 20 || y <= 9 + dy)) up.set(x, y, hair(x, y));
      }
    }
    lobe(8, 13);
    up.line(19, 8 + dy, 19, 11 + dy, PAL.pajHairDark); // hairline: the hair stops here
    face(11, 22, 24, PAL.pajHairDark); // eyebrow
    up.rect(22, 12 + dy, 3, 2, PAL.outline); // sunglasses: a lens...
    up.set(23, 12 + dy, PAL.stone); // ...with a glint
    face(12, 20, 21, PAL.outlineSoft); // the temple arm, ear to lens
    up.rect(19, 13 + dy, 2, 3, PAL.skin); // ear, hair over its top
    up.set(19, 12 + dy, PAL.pajHair);
    up.set(20, 14 + dy, PAL.skinShade); // inner ear
    up.set(19, 15 + dy, PAL.skinShade);
    face(15, 21, 22, PAL.skinShade); // under the cheekbone
    face(14, 22, 23, BLUSH);
    face(15, 25, 26, PAL.skinShade); // under the nose tip
    up.rect(20, 15 + dy, 1, 2, PAL.beardDark); // sideburn, from the ear into the beard
    for (let y = 16; y <= 26; y++) {
      let x0 = 22;
      let x1 = 26;
      if (y >= 17) [x0, x1] = [20, 27];
      if (y >= 24) [x0, x1] = [20, 26];
      if (y >= 25) [x0, x1] = [21, 25];
      if (y >= 26) [x0, x1] = [22, 24];
      const swing = pose === 'sipDrink' && y >= 22 ? 1 : 0;
      for (let x = x0; x <= x1; x++) {
        const c = y === 16 ? PAL.beardDark : x === x1 && y <= 24 ? PAL.beardLight : y >= 26 ? PAL.beardDark : pajBeard(x, y);
        const yy = y < 20 ? y + dy : y;
        up.set(x + swing, yy, c);
        if (dy < 0 && y === 19) up.set(x + swing, y, c);
      }
    }
  }

  if (cap) paintSeatedCap(up, pose === 'look', dy);
  else if (pose !== 'look') {
    // A loose strand over the forehead.
    up.set(23, 9 + dy, PAL.pajHair);
    up.set(23, 10 + dy, PAL.pajHairDark);
  }

  // The arm, the cup and the thermos in hand.
  const sleeve = (x: number, y: number, w: number, h: number) => {
    front.rect(x, y, w, h, PAL.jacket);
    front.rect(x, y, w, 1, PAL.jacketLight);
    front.rect(x, y + h - 1, w, 1, PAL.jacketDark);
    front.rect(x, y, 1, h, PAL.outlineSoft);
  };
  if (pose === 'sit' || pose === 'look') {
    sleeve(24, 29, 5, 3);
    cup(front, 28, 23);
    front.rect(29, 27, 2, 3, PAL.skin);
    front.set(28, 27, PAL.skin);
    front.set(30, 29, PAL.skinShade);
  } else if (pose === 'sipLift') {
    sleeve(24, 29, 4, 3);
    front.line(28, 29, 30, 26, PAL.skin);
    front.line(29, 29, 31, 26, PAL.skinShade);
    cup(front, 30, 19);
    front.rect(30, 23, 3, 3, PAL.skin);
  } else if (pose === 'sipDrink') {
    sleeve(22, 29, 6, 3);
    front.rect(28, 20, 2, 10, PAL.skin);
    front.rect(29, 20, 1, 10, PAL.skinShade);
    cup(front, 27, 14);
    front.rect(27, 18, 3, 2, PAL.skin);
    front.set(27, 15, PAL.skinShade); // the rim at his lip
  } else if (pose === 'pourReach') {
    // Reaching down to the thermos beside the chair; the other hand holds the cup low in his lap.
    sleeve(22, 29, 7, 3);
    front.line(27, 31, 33, 36, PAL.skin);
    front.line(27, 32, 33, 37, PAL.skinShade);
    front.rect(33, 35, 3, 2, PAL.skin);
    cup(front, 24, 29);
    front.rect(23, 31, 1, 2, PAL.skin);
  } else if (pose === 'pour') {
    // His right hand tips the thermos (3 wide, 6 tall on the slant) over the cup in his lap.
    sleeve(22, 29, 6, 3);
    front.line(27, 30, 29, 25, PAL.skin);
    front.line(28, 30, 30, 25, PAL.skinShade);
    for (let r = 21; r <= 26; r++) {
      const x0 = 26 + (26 - r);
      front.rect(x0, r, 3, 1, r === 26 ? PAL.stoneLight : PAL.mug);
      if (r < 26) front.set(x0, r, PAL.mugDark);
    }
    front.rect(29, 23, 2, 2, PAL.skin); // the hand on the thermos
    front.rect(25, 27, 1, 2, PAL.mugDark); // the stream
    cup(front, 24, 29);
    front.rect(23, 31, 1, 2, PAL.skin);
  } else {
    // cheer: the cup held high; the second frame lifts it a little
    const hi = breath;
    sleeve(24, 28, 5, 3);
    front.rect(28, 10 - hi, 2, 18 + hi, PAL.skin);
    front.rect(29, 10 - hi, 1, 18 + hi, PAL.skinShade);
    cup(front, 28 + hi, 4 - hi);
    front.rect(28, 8 - hi, 3, 2, PAL.skin);
  }

  p.blit(up.done(), lean, 0);
  const fx = pose === 'sit' || pose === 'look' || pose === 'sipLift' ? -2 : pose === 'cheer' ? -1 : 0; // the arm follows the slimmer body
  paintChairBack(p, false, deck);
  // His right knee and shoe stick out past the arm of the chair.
  p.rect(28, 35, 4, 1, PAL.jeans);
  p.rect(27, 36, 6, 3, PAL.jeans);
  p.rect(28, 39, 4, 1, PAL.jeans);
  p.rect(28, 35, 3, 1, PAL.denim);
  p.rect(28, 36, 2, 2, PAL.denimLight); // knee
  p.rect(29, 40, 3, 3, PAL.jeans);
  p.rect(31, 40, 1, 3, PAL.denimDark); // shin shade
  p.rect(28, 43, 5, 2, PAL.shoe);
  p.rect(28, 45, 5, 1, PAL.shoeDark);
  if (pose !== 'pour') paintThermos(p);
  p.blit(front.done(), lean + fx, 0);
  p.outline();
  paintChairLegs(p, deck);
  if (pose !== 'pour') paintThermosShadow(p);
  return p.done();
}

// Standing / walking side view, facing right (flip for left).
export const PAJ_WALK_SIZE = { w: 32, h: 52 };
/** The dance frames (slice 46) are 8 rows taller than the walk frames, so the feathers of his shaman hat fit above the head; his feet stay at `PAJ_DANCE_FEET_Y`. */
export const PAJ_DANCE_SIZE = { w: 32, h: 60 };
export const PAJ_DANCE_FEET_Y = 58;
export type PajWalkPose = 'stand' | 'walk0' | 'walk1' | 'walk2' | 'walk3' | 'throw' | 'carry0' | 'carry1' | 'carry2' | 'carry3' | 'stretch0' | 'stretch1' | 'bend' | 'flick0' | 'flick1' | 'crouch0' | 'crouch1' | 'dance0' | 'dance1' | 'dance2' | 'dance3';
/** Number of frames in the walk cycle (walk0..walkN-1; carry0..carryN-1 is the same cycle with Bestia in his arms). */
export const PAJ_WALK_FRAMES = 4;
/** Every standing / walking pose, in the order the textures are baked. */
export const PAJ_WALK_POSES: readonly PajWalkPose[] = ['stand', 'walk0', 'walk1', 'walk2', 'walk3', 'throw', 'carry0', 'carry1', 'carry2', 'carry3', 'stretch0', 'stretch1', 'bend', 'flick0', 'flick1', 'crouch0', 'crouch1', 'dance0', 'dance1', 'dance2', 'dance3'];

/**
 * Bestia held in Pajkel's arms (slice 16), painted into his walking sprite: her body lies across the
 * crook of his arm in front of his chest, head forward over his forearm, the harness showing, paws
 * and tail hanging. Drawn before his head so his beard falls over her back.
 */
function paintCarriedDog(p: Pix, bob: number): void {
  // Upper arm hanging from the shoulder to the elbow.
  for (let dx = 0; dx < 4; dx++) p.line(15 + dx, 21 + bob, 14 + dx, 29 + bob, dx === 3 ? PAL.jacketDark : dx === 0 ? PAL.jacketLight : PAL.jacket);
  paintCarriedBody(p, bob);
  // His forearm under her chest and belly, the hand cupped under the front legs.
  p.rect(14, 29 + bob, 12, 4, PAL.jacket);
  p.rect(14, 32 + bob, 12, 1, PAL.jacketDark);
  p.rect(25, 29 + bob, 4, 4, PAL.skin);
  p.rect(25, 32 + bob, 4, 1, PAL.skinShade);
  p.rect(27, 28 + bob, 2, 1, PAL.gingerLight); // her front paws over his hand
}

/** Both arms stretched up: `high` = straight overhead, else out and up like a yawn. */
function paintStretchArms(p: Pix, high: boolean, bare = false): void {
  const arm = (sx: number, ex: number, ey: number, c: number, edge: number) => {
    for (let dx = 0; dx < 4; dx++) p.line(sx + dx, 21, ex + dx, ey, dx === 3 ? edge : c);
  };
  // The far arm (darker, behind) and the near arm; the fists end in skin. Bare (the weather dance): the sleeves are his own skin.
  arm(8, high ? 2 : 4, high ? 4 : 10, bare ? PAL.skinShade : PAL.jacketDark, bare ? PAL.skinShade : PAL.jacketDark);
  arm(17, high ? 25 : 24, high ? 3 : 8, bare ? PAL.skin : PAL.jacket, bare ? PAL.skinShade : PAL.jacketDark);
  for (const [x, y] of high ? [[2, 0], [25, 0]] : [[4, 7], [24, 5]]) {
    p.rect(x, y, 4, 4, PAL.skin);
    p.rect(x + 3, y, 1, 4, PAL.skinShade);
  }
}

/** A limb stroke through `pts` (top to bottom), one run of `cols` colours per row. */
function limb(p: Pix, pts: [number, number][], cols: number[]): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    for (let y = ay; y <= by; y++) {
      const cx = Math.round(ax + ((bx - ax) * (y - ay)) / Math.max(1, by - ay));
      for (let k = 0; k < cols.length; k++) p.set(cx - 1 + k, y, cols[k]);
    }
  }
}

type LegPose = [[number, number], [number, number], [number, number], number];

/** One walking leg: hip, knee, ankle and a shoe (6x3, toe to the right) whose sole sits `lift` px above the ground row. */
function pajLeg(p: Pix, near: boolean, [hip, knee, ankle, lift]: LegPose, bare = false): void {
  const cols = bare ? (near ? [PAL.skinShade, PAL.skin, PAL.skin, PAL.skinShade] : [PAL.skinShade, PAL.skinShade, PAL.skinShade, PAL.skinShade]) : near ? [PAL.denim, PAL.jeans, PAL.jeans, PAL.denimDark] : [PAL.jeans, PAL.denimDark, PAL.denimDark, PAL.denimDark];
  limb(p, [hip, knee, ankle], cols);
  if (near && !bare) p.set(knee[0], knee[1], PAL.denimLight);
  const ax = ankle[0];
  const sole = 51 - lift;
  // Barefoot at the dance fire.
  p.rect(ax - 1, sole - 2, 5, 1, bare ? (near ? PAL.skin : PAL.skinShade) : near ? PAL.shoe : PAL.stone);
  p.rect(ax - 1, sole - 1, 6, 1, bare ? (near ? PAL.skin : PAL.skinShade) : near ? PAL.shoe : PAL.stone);
  p.rect(ax - 1, sole, 6, 1, bare ? PAL.skinShade : PAL.shoeDark);
  if (lift >= 2) p.set(ax + 4, sole + 1, bare ? PAL.skinShade : PAL.shoeDark); // toe still touching as the heel comes up
}

/** A sleeve from the shoulder `(sx, sy)` to a wrist at `(wx, wy)`, with a cuff and a hand. */
function pajArm(p: Pix, sx: number, sy: number, wx: number, wy: number, near: boolean): void {
  const cols = near ? [PAL.outline, PAL.jacketLight, PAL.jacketLight, PAL.jacketDark] : [PAL.jacketDark, PAL.jacket, PAL.jacketDark, PAL.jacketDark];
  const mx = Math.round((sx + wx) / 2 + (wx - sx) * 0.15);
  limb(p, [[sx, sy], [mx, Math.round((sy + wy) / 2)], [wx, wy]], cols);
  p.rect(wx - 1, wy, 4, 1, PAL.jacketDark); // cuff
  p.rect(wx - 1, wy + 1, 3, 3, near ? PAL.skin : PAL.skinShade); // hand
  p.rect(wx + 1, wy + 1, 1, 3, PAL.skinShade);
}

/** The slim slate jacket seen from the side: light back, dark front, a hem, a collar under the beard. */
function pajTorso(p: Pix, bob: number): void {
  for (let y = 20 + bob; y <= 36; y++) {
    let [x0, x1] = [10, 22];
    if (y === 20 + bob) [x0, x1] = [12, 21];
    else if (y === 21 + bob) [x0, x1] = [11, 22];
    else if (y >= 30) [x0, x1] = [11, 21];
    for (let x = x0; x <= x1; x++) p.set(x, y, x <= x0 + 1 ? PAL.jacketLight : x >= x1 - 1 ? PAL.jacketDark : PAL.jacket);
  }
  p.line(11, 36, 21, 36, PAL.jacketDark); // hem
  p.rect(13, 19 + bob, 8, 2, PAL.jacketDark); // collar
  p.rect(14, 19 + bob, 6, 1, PAL.jacket);
}

/** The weather dance (slice 46): no jacket, no jeans. A bare chest and belly in the same silhouette, and plain boxer shorts (red with a white waistband). */
function pajBareTorso(p: Pix, bob: number): void {
  for (let y = 20 + bob; y <= 31; y++) {
    let [x0, x1] = [10, 22];
    if (y === 20 + bob) [x0, x1] = [12, 21];
    else if (y === 21 + bob) [x0, x1] = [11, 22];
    else if (y >= 30) [x0, x1] = [11, 21];
    for (let x = x0; x <= x1; x++) p.set(x, y, x <= x0 + 1 ? PAL.skinShade : x >= x1 - 1 ? PAL.skinShade : PAL.skin);
  }
  p.rect(13, 19 + bob, 8, 2, PAL.skinShade); // neck under the beard
  p.set(17, 25 + bob, PAL.skinShade); // a navel's worth of detail
  p.set(15, 23 + bob, PAL.skinShade);
  // The shorts: waistband, red body, a darker back, ending above the knee.
  p.rect(11, 31, 11, 1, PAL.white);
  for (let y = 32; y <= 38; y++) for (let x = 11; x <= 21; x++) p.set(x, y, x >= 20 ? PAL.redDark : y >= 37 ? PAL.redDark : PAL.red);
  p.set(14, 34, PAL.redLight);
  p.set(17, 35, PAL.redLight);
  p.set(15, 36, PAL.redLight);
}

/**
 * Head, long messy hair, sunglasses, the beard; `bob` is the body's vertical offset (+ = down).
 * A real profile at ~13 px: a rounded skull with strands breaking it, a fringe over the forehead, brow
 * ridge, a dip at the nose bridge, a sloping nose with a shaded underside, a lens with a glint and a
 * temple arm to the ear, a cheekbone, sideburn, the beard along the jaw and a hint of lip.
 */
function pajHead(p: Pix, bob: number, wears: 'hair' | 'cap' | 'shaman'): void {
  const s = (x: number, y: number, c: number) => p.set(x, y + bob, c);
  const row = (x0: number, x1: number, y: number, c: number | ((x: number, y: number) => number)) => {
    for (let x = x0; x <= x1; x++) s(x, y, typeof c === 'number' ? c : c(x, y));
  };
  // Skull: a slightly flat crown, the back rounder and lower; a few strands break the silhouette.
  const strands = pajHair(14.5, 11);
  const hair = (x: number, y: number) => strands(x, y - bob);
  p.ell(14.5, 9.6 + bob, 7, 5.6, hair);
  p.ell(11.5, 11.5 + bob, 3.8, 4.2, hair);
  // Hair falling over the nape.
  for (let x = 7; x <= 13; x++) {
    const end = [16, 19, 18, 20, 19, 20, 17][x - 7];
    for (let y = 12; y <= end; y++) p.set(x, y + bob, pajLock(x - 7, y >= end - 1));
  }
  // Neck behind the beard, in shade.
  row(14, 16, 14, PAL.skinShade);
  row(14, 17, 15, PAL.skinShade);
  row(14, 17, 16, PAL.skinShade);
  // Face: bare skin from the hairline to the profile line (forehead, brow ridge, bridge dip, the nose).
  row(18, 20, 5, hair); // the hair swept over the forehead
  row(18, 21, 6, hair);
  row(20, 22, 7, PAL.skin);
  row(19, 23, 8, PAL.skin); // brow ridge sticks out
  row(17, 22, 9, PAL.skin); // the dip at the bridge
  row(17, 23, 10, PAL.skin); // the nose starts
  row(14, 24, 11, PAL.skin);
  row(17, 25, 12, PAL.skin); // nose tip
  s(18, 8, hair(18, 8)); // a strand at the temple
  s(19, 8, PAL.pajHair); // and one fallen over the forehead
  s(20, 7, PAL.pajHair);
  // Eyebrow, lens (with a glint), temple arm to the ear.
  row(20, 22, 8, PAL.pajHairDark);
  row(19, 21, 9, PAL.outline);
  row(19, 21, 10, PAL.outline);
  s(20, 9, PAL.stone); // glint
  row(16, 18, 9, PAL.outlineSoft);
  // Ear: hair over its top, a shaded inner pixel; the sideburn between ear and cheek.
  row(15, 16, 10, PAL.skin);
  s(14, 10, PAL.pajHair);
  row(14, 16, 11, PAL.skin);
  s(15, 11, PAL.skinShade);
  row(15, 16, 12, PAL.skin);
  s(15, 12, PAL.skinShade);
  s(17, 10, PAL.pajHairDark);
  row(17, 18, 11, PAL.beardDark);
  row(17, 18, 12, PAL.beard);
  row(17, 18, 13, PAL.beardDark);
  s(18, 10, PAL.skinShade); // temple
  // Cheekbone and its shade, the nose underside.
  s(19, 11, PAL.skin);
  row(19, 20, 12, PAL.skinShade);
  row(20, 21, 11, BLUSH);
  s(25, 12, PAL.skinShade); // nostril
  s(24, 12, PAL.skinShade);
  s(24, 13, PAL.skinShade); // underside of the tip
  // Moustache over the upper lip, a hint of lower lip at the front, then the beard along the jaw.
  row(18, 23, 13, (x, y) => (x >= 22 ? PAL.beardLight : pajBeard(x, y)));
  row(16, 20, 14, (x, y) => pajBeard(x, y));
  row(21, 22, 14, PAL.beardDark); // the mouth, in shadow
  s(23, 14, PAL.skinShade); // lower lip
  // Big and full: widest below the chin, the ends uneven.
  for (let y = 15; y <= 26; y++) {
    let [x0, x1] = [16, 23];
    if (y >= 17) [x0, x1] = [15, 24];
    if (y >= 22) [x0, x1] = [16, 24];
    if (y >= 24) [x0, x1] = [17, 23];
    if (y >= 25) [x0, x1] = [18, 22];
    for (let x = x0; x <= x1; x++) if (y < 26 || x % 2 === 0) s(x, y, x === x1 && y <= 23 ? PAL.beardLight : pajBeard(x, y));
  }
  row(16, 17, 15, PAL.beardDark); // the jaw line under the ear
  if (wears === 'shaman') pajShamanHat(p, bob);
  else if (wears === 'cap') pajCap(p, bob);
}

/** The weather dance's hat (slice 46): a fur-trimmed leather cap with three big feathers fanning up and back, and beads hanging behind the ear. */
function pajShamanHat(p: Pix, bob: number): void {
  const s = (x: number, y: number, c: number) => p.set(x, y + bob, c);
  // The cap: a leather dome over the skull with a thick fur band on the brow line.
  for (let y = 3; y <= 8; y++) {
    for (let x = 6; x <= 22; x++) {
      if (((x - 14.5) / 8.4) ** 2 + ((y - 8.2) / 5.2) ** 2 > 1) continue;
      s(x, y, y <= 4 ? PAL.woodLight : y <= 6 ? PAL.wood : PAL.woodDark);
    }
  }
  for (let x = 6; x <= 22; x++) {
    s(x, 7, x % 2 === 0 ? PAL.sandLight : PAL.cream); // the fur band
    s(x, 8, x % 2 === 0 ? PAL.sand : PAL.sandLight);
  }
  s(5, 8, PAL.sand);
  s(23, 8, PAL.sandLight);
  s(24, 8, PAL.sand);
  // Three feathers from the crown, fanning up and back (to the left), shafts cream, vanes red, gold and blue.
  const feather = (x0: number, y0: number, dx: number, len: number, vane: number, tip: number) => {
    for (let i = 0; i < len; i++) {
      const x = x0 + Math.round(dx * i);
      const y = y0 - i;
      s(x, y, PAL.cream);
      s(x - 1, y, i < len - 1 ? vane : tip);
      if (i > 0 && i < len - 1) s(x + 1, y, vane);
    }
  };
  feather(15, 4, -0.15, 8, PAL.red, PAL.redLight);
  feather(12, 4, -0.45, 10, PAL.gold, PAL.strawLight);
  feather(9, 5, -0.8, 8, PAL.denimLight, PAL.denim);
  // Beads on a thong behind the ear.
  s(8, 9, PAL.cream);
  s(8, 10, PAL.red);
  s(8, 11, PAL.gold);
  s(8, 12, PAL.denimLight);
}

/**
 * The white baseball cap on the side-view head: a low rounded crown from the brow back to above the ear,
 * shaded along its lower edge and back, a seam, and a short brim over the sunglasses with a darker
 * underside and a 1 px shadow on the forehead (slice: cap).
 */
function pajCap(p: Pix, bob: number): void {
  const s = (x: number, y: number, c: number) => p.set(x, y + bob, c);
  // Lowest cap row per column: the brow line in front, a step up behind the temple, above the ear at the side.
  const lowest = (x: number) => (x >= 17 ? 6 : x >= 15 ? 7 : x >= 12 ? 8 : 9);
  for (let y = 4; y <= 9; y++) {
    for (let x = 5; x <= 22; x++) {
      if (((x - 14.5) / 7.8) ** 2 + ((y - 8.7) / 4.9) ** 2 > 1 || y > lowest(x)) continue;
      const edge = y === lowest(x) || (x < 12 && y >= lowest(x) - 1) || x <= 8;
      s(x, y, edge && x < 17 ? PAL.capShade : PAL.capWhite);
    }
  }
  s(21, 6, PAL.capWhite);
  s(12, 4, PAL.capShade); // seam, from the button down to the brim
  s(13, 5, PAL.capShade);
  s(15, 6, PAL.capShade);
  s(16, 6, PAL.capShade);
  // Brim: sticks forward over the lens, white on top, a darker underside.
  for (let x = 20; x <= 25; x++) s(x, 7, PAL.capWhite);
  for (let x = 21; x <= 26; x++) s(x, 8, PAL.capBrimUnder);
  s(23, 9, PAL.skinShade); // shadow of the brim
}


/** `cap` puts a plain cap on him: the shape every hat in the wardrobe is cut from (`outfitOverlay`). */
export function pajkelWalkSprite(pose: PajWalkPose, cap = false): Sprite {
  const dance = pose.startsWith('dance');
  const p = dance ? new Pix(PAJ_DANCE_SIZE.w, PAJ_DANCE_SIZE.h) : new Pix(32, 52);
  if (dance) p.dy = PAJ_DANCE_SIZE.h - PAJ_WALK_SIZE.h;
  const carry = pose.startsWith('carry');
  const stretch = pose.startsWith('stretch');
  const walking = pose.startsWith('walk') || carry;
  // The weather dance (slice 46): four frames of a shaman's hop round the fire, arms up and out in turn, the body rising on the odd frames.
  const df = dance ? Number(pose.slice(-1)) : 0;
  const f = walking ? Number(pose.slice(-1)) : 0;
  const passing = walking && f % 2 === 1;
  const bob = passing || (dance && df % 2 === 1) ? -1 : 0; // the body rises as the legs pass, lowest at contact
  const hipY = 35 + bob;
  const swing = walking ? [-3, 0, 3, 0][f] : 0; // near hand: back at f0, forward at f2
  // The far arm sits behind the torso: only the part that swings clear shows.
  if (walking || pose === 'stand') pajArm(p, 17, 22 + bob, 17 - swing, 31 + bob, false);
  // Legs: contact frames (0, 2) apart with the back heel up, passing frames (1, 3) with the swing leg lifted.
  const planted = (x: number): LegPose => [[x, hipY], [x, 42], [x - 1, 48], 0];
  const fwd = (x: number): LegPose => [[x, hipY], [17, 42], [19, 48], 0];
  const back = (x: number): LegPose => [[x, hipY], [13, 42], [10, 46], 2];
  const swung = (x: number): LegPose => [[x, hipY], [18, 41], [15, 45], 3];
  let far: LegPose;
  let near: LegPose;
  const crouch = pose.startsWith('crouch');
  if (crouch) {
    // Crouching at the stones (slice 26b): knees bent forward, hips low, the body lowered 7 px.
    far = [[12, 37], [19, 42], [14, 48], 0];
    near = [[14, 37], [21, 42], [17, 48], 0];
  } else if (dance) {
    [far, near] = df === 0 ? [back(14), fwd(16)] : df === 1 ? [swung(15), planted(15)] : df === 2 ? [fwd(16), back(14)] : [planted(15), swung(15)];
  } else if (!walking) {
    far = [[14, hipY], [13, 42], [12, 48], 0];
    near = [[16, hipY], [16, 42], [16, 48], 0];
  } else if (f === 0) [far, near] = [back(14), fwd(16)];
  else if (f === 1) [far, near] = [swung(15), planted(15)];
  else if (f === 2) [far, near] = [fwd(16), back(14)];
  else [far, near] = [planted(15), swung(15)];
  pajLeg(p, false, far, dance);
  pajLeg(p, true, near, dance);
  if (dance) pajBareTorso(p, bob);
  else pajTorso(p, crouch ? 7 : bob);
  if (carry) paintCarriedDog(p, bob);
  else if (stretch) paintStretchArms(p, pose === 'stretch1');
  else if (dance) paintStretchArms(p, df % 2 === 0, true);
  else if (pose === 'bend') {
    // Picking a stick up: the near arm reaches down and forward to the grass, hand open.
    pajArm(p, 17, 22, 23, 43, true);
  } else if (crouch) {
    // A short pick-up: the arm of normal length drops from the low shoulder to the stones by his shoes; crouch1 lifts a stone.
    if (pose === 'crouch0') pajArm(p, 17, 29, 22, 41, true);
    else {
      pajArm(p, 17, 29, 22, 39, true);
      p.rect(23, 41, 3, 2, PAL.stoneLight);
      p.set(23, 41, PAL.white);
    }
  } else if (pose === 'flick0') {
    // Skipping a pebble (slice 26b), wind-up: the near arm back and low, a flat stone pinched in the fingers.
    pajArm(p, 17, 22, 8, 33, true);
    p.rect(5, 36, 3, 2, PAL.stoneLight);
    p.set(5, 36, PAL.white);
  } else if (pose === 'flick1') {
    // The flick: the arm swung forward at hip height, the hand open (the stone has gone).
    pajArm(p, 17, 22, 28, 27, true);
  } else if (pose !== 'throw') {
    pajArm(p, 16, 22 + bob, 16 + swing, 31 + bob, true);
  }
  pajHead(p, crouch ? 7 : bob, dance ? 'shaman' : cap ? 'cap' : 'hair');
  if (pose === 'throw') {
    // The arm winds up in front of the beard, stick in the fist.
    for (let dx = 0; dx < 4; dx++) p.line(17 + dx, 22, 24 + dx, 11, dx === 3 ? PAL.jacketDark : dx === 0 ? PAL.jacketLight : PAL.jacket);
    p.rect(25, 7, 4, 5, PAL.skin);
    p.rect(28, 7, 1, 5, PAL.skinShade);
    p.blit(STICK, 25, 6);
  }
  return p.outline().done();
}
