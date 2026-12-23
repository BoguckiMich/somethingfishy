import { CLOTH, alexHat, topOf, weave } from './garments';
import { INK, Ink, type Place } from './ink';
import type { Sprite } from './pixelGrid';

/**
 * Alex (slice 63): long dark hair, blue-grey eyes, her black tee with the jagged logo, black capris, white shoes. Seen from behind at the edge of
 * the dock, glancing left or right, turning the reel, and from the front with a catch. Pure: no Phaser. Sizes and anchors are in GAME pixels; the
 * pictures are `PEOPLE_DENSITY` times as fine.
 */

export const ALEX_SIZE = { w: 44, h: 64 };
/** The middle of her body, in game pixels from the left of the frame. */
export const ALEX_CENTRE_X = 22;
/** Where the rod is held (her right hand). */
export const ALEX_HAND = { x: 35, y: 42 };
/** Row of the soles of her shoes. */
export const ALEX_FEET_Y = 63;
/** Centre of the fish she holds. The fish itself is a separate sprite (see fishArt.ts). */
export const SHOW_OFF_FISH_ANCHOR = { x: 22, y: 45 };

export type AlexHead = 'forward' | 'left' | 'right';
export const ALEX_HEADS: readonly AlexHead[] = ['forward', 'left', 'right'];
export const alexKey = (head: AlexHead, breath: 0 | 1, glasses = false) => `alex:${glasses ? 'g:' : ''}${head}:${breath}`;
/** The two crank frames (slice 32): the same Alex with her right fist turning the spinning reel. */
export const alexCrankKey = (head: AlexHead, crank: 0 | 1, glasses = false) => `alex:${glasses ? 'g:' : ''}${head}:crank${crank}`;
export const ALEX_HANDS_KEY = 'alex:showoff:hands';
export const alexShowOffKey = (breath: 0 | 1, glasses = false) => `alex:showoff:${glasses ? 'g:' : ''}${breath}`;

const SKIN = 0xf8cfab;
const SHADE = 0xe3a47e;
const HAIR = 0x6b483b;
const HAIR_DARK = 0x4a3029;
const HAIR_HI = 0x9a7058;
const WHITE = 0xfdfaf4;
const BLUSH = 0xf1a08c;
const IRIS = 0x5d89a8;
const IRIS_HI = 0xa9d8e8;
const LENS = 0x231c28;
const LENS_HI = 0x8b7f95;

/** Garment ids she wears; the margin (game pixels) leaves room for a hat. */
export interface Dress {
  wear: readonly string[];
  pad: { x: number; top: number };
}
const PLAIN: Dress = { wear: [], pad: { x: 0, top: 0 } };

const BODY: Place = { from: [60, 140], to: [66, 160], scale: 0.926 };
/** The head sits on the neck, a fifth bigger than the body; it sinks one picture pixel as she breathes out. */
const headAt = (breath: number): Place => ({ from: [60, 74], to: [66, 99 + 2 * breath], scale: 1.111 });

function canvas(d: Dress): Ink {
  return new Ink(ALEX_SIZE.w + 2 * d.pad.x, ALEX_SIZE.h + d.pad.top, d.pad.x, d.pad.top);
}

/** Black capris, bare calves, white shoes. */
function legs(k: Ink): void {
  for (const [x, toe] of [[57, -1], [75, 1]] as const) {
    k.limbs([{ pts: [[x, 168], [x, 180]], w: 7.5 }], SKIN, SHADE);
    k.at({ from: [0, 0], to: [x, 0], flip: toe > 0 }, () => k.shape('M-6 181H6V190H-8Q-10 185 -6 181Z', WHITE).line('M-7 189H5', 0xa9a3ad, 2));
  }
  k.shape('M50 150L49 172H64L66 160L68 172H83L82 150Z', 0x2b2934).flat('M52 154L51.500 170H55.500L56 154Z', 0x474555);
}

function logo(k: Ink, y: number): void {
  k.at({ from: [60, 116], to: [60, y] }, () => k.line('M47 110L49 118L52 111L55 118L58 109M62 109L65 118L68 111L71 118L73 110M53 122L56 117L60 122L64 117L67 122', WHITE, 2.3));
}

/** The body of her top, front or back; a coat is longer. */
function torso(k: Ink, top: ReturnType<typeof topOf>): void {
  const hem = top.coat ? 148 : 134;
  k.shape(`M47 78C40 79 37 83 37 90L42 104L${top.coat ? 38 : 41} ${hem}Q60 ${hem + 6} ${top.coat ? 82 : 79} ${hem}L78 104L83 90C83 83 80 79 73 78Q60 74 47 78Z`, CLOTH[1]);
  k.flat(`M44 98L43 ${hem - 1}L49 ${hem}L50 98Z`, CLOTH[0]).flat(`M71 92L70 ${hem + 1}L78 ${hem - 1}L77 104L81 90Z`, CLOTH[2]);
  if (top.coat || top.long) k.line(`M43 ${hem - 4}Q60 ${hem + 1} 77 ${hem - 4}`, CLOTH[2], 2.2);
}

type P2 = [number, number];
/** An arm in the body's numbers: skin and hand, then the sleeve (short, or down to the wrist). */
function arm(k: Ink, top: ReturnType<typeof topOf>, s: P2, e: P2, h: P2): void {
  k.limbs([{ pts: [s, e, h], w: 8.5 }, { pts: [h], w: 10.5 }], SKIN, SHADE);
  const wrist: P2 = [e[0] + (h[0] - e[0]) * 0.62, e[1] + (h[1] - e[1]) * 0.62];
  k.limbs([{ pts: top.long ? [s, e, wrist] : [s, [s[0] + (e[0] - s[0]) * 0.6, s[1] + (e[1] - s[1]) * 0.6]], w: 11.5 }], CLOTH[1], CLOTH[2]);
}

/** The cord and the Pale Scale (slice 51f), with its twinkle. */
function pendant(k: Ink, x: number, y: number, glint: boolean): void {
  k.shape(`M${x} ${y - 5}L${x + 5} ${y + 1}Q${x + 4} ${y + 7} ${x} ${y + 8}Q${x - 4} ${y + 7} ${x - 5} ${y + 1}Z`, glint ? 0xf4fdff : 0xa9d2ee).dot(x - 1, y + 1, 1.8, 2.6, glint ? 0xffffff : 0xe0f3fb);
}

function scarf(k: Ink, tail: number): void {
  k.shape(`M${tail - 6} 86L${tail - 7} 114H${tail + 6}L${tail + 5} 86Z`, 0xc8302e).flat(`M${tail - 7} 102H${tail + 6}V107H${tail - 7}Z`, 0xfaf6ea).line(`M${tail + 3} 90L${tail + 4} 112`, 0x8c1f2a, 2.5);
  k.shape('M41 76Q60 86 79 76Q83 82 80 88Q60 97 40 88Q37 82 41 76Z', 0xc8302e).line('M43 81Q60 90 77 81', 0xe85a50, 3);
  for (const [x, y] of [[48, 88], [60, 90.5], [72, 88]]) k.line(`M${x} ${y - 5}L${x - 1} ${y + 1}`, 0xfaf6ea, 3.4);
}

/** The back of her head: a fall of dark hair, parted. */
function hairBack(k: Ink): void {
  k.shape('M60 10C35 9 31 32 32 50C33 70 27 84 29 98C33 102 37 100 39 97L43 103L49 98L56 105L62 99L69 104L74 98L80 102L83 97Q88 101 92 97C93 84 87 70 88 50C89 30 85 9 60 10Z', HAIR);
  k.flat('M76 16C85 24 84 40 84 52C84 70 90 84 88 97L83 97L80 102L76 98C80 80 76 50 76 16Z', HAIR_DARK);
  k.line('M61 12C59 22 58 32 58 44M50 15C42 30 42 50 40 70C39 82 39 90 39 96M56 40C52 62 52 80 49 97M66 30C68 56 66 80 62 98M74 24C76 50 75 76 74 97', HAIR_DARK, 1.6);
  k.line('M41 34Q49 25 57 27M64 27Q71 27 76 32', HAIR_HI, 3.2);
}

/** Glancing to the left: her profile comes out from behind the hair. */
function hairTurned(k: Ink, glasses: boolean): void {
  k.shape('M40 26C35 32 33 40 32.500 47L28 55Q28 58 31.500 58.500L32 63Q33 71 42 71L56 68V26Z', SKIN);
  k.flat('M45 40L47 66L56 68V34Z', SHADE);
  k.dot(42, 60, 3.6, 2.4, BLUSH);
  k.dot(37.5, 51, 3.4, 5.6, WHITE).dot(36.8, 51.500, 2.6, 5, IRIS).dot(36.5, 54, 2, 2.2, IRIS_HI).dot(36.5, 50.5, 1.5, 2.6, INK);
  k.line('M33.500 46.500Q38 42.500 43 47', INK, 2.6);
  k.line('M33 64.500Q36 65.500 38 63', 0x8e3a3a, 1.8);
  if (glasses) k.shape('M32 45H44Q44 57 38 57Q32 57 32 45Z', LENS, LENS, 1).line('M44 47L54 46', LENS, 3).line('M35 48L39 48', LENS_HI, 2);
  k.shape('M64 10C46 8 35 17 34 31C34 34 34 36 35 38C41 37 45 33 47 29C46 42 48 52 46 62C44 76 41 86 42 98L48 103L54 98L60 105L66 99L73 104L78 98L84 102Q89 101 92 97C93 84 87 70 88 50C89 30 86 10 64 10Z', HAIR);
  k.flat('M78 16C86 26 84 40 84 52C84 70 90 84 88 97L84 101L79 98C82 80 79 50 78 16Z', HAIR_DARK);
  k.line('M56 13C50 18 48 24 47 32M60 16C54 34 56 50 53 68C51 80 50 90 50 98M66 22C64 48 64 76 61 100M73 24C76 50 75 76 73 99', HAIR_DARK, 1.6);
  k.line('M41 27Q47 19 54 18M64 26Q71 26 77 32', HAIR_HI, 3.2);
}

/** Alex from behind. `crank` (slice 32): one of the two reeling frames; `glasses` (slice 35f) only show when she is turned. */
export function alexSprite(head: AlexHead, breath: 0 | 1, crank?: 0 | 1, glasses = false, dress: Dress = PLAIN): Sprite {
  const k = canvas(dress);
  const top = topOf(dress.wear);
  const has = (id: string) => dress.wear.includes(id);
  legs(k);
  k.at(BODY, () => {
    torso(k, top);
    weave(k, top);
    if (top.tones === topOf([]).tones) logo(k, 121);
    arm(k, top, [41, 86], [34, 106], [33, 127]);
    // Her right hand, on the rod; it goes round with the reel.
    const cy = crank === undefined ? 0 : crank === 0 ? -5 : 5;
    arm(k, top, [79, 86], [88, 107 + cy * 0.4], [103, 104 + cy]);
    weave(k, top);
    k.at({ from: [96, 105], to: [96, 105 + cy * 0.6] }, () => k.shape('M93 101L97.500 100L98.500 110L94 111Z', WHITE, INK, 1.4));
  });
  k.at(headAt(breath), () => {
    if (head === 'forward') hairBack(k);
    else k.at({ from: [60, 0], to: [60, 0], flip: head === 'right' }, () => hairTurned(k, glasses));
  });
  k.at(BODY, () => {
    const glint = has('paleScaleGlint');
    if (has('paleScale') || glint) {
      k.at({ from: [60, 0], to: [60, 0], flip: head === 'right' }, () => {
        k.line('M42 80L33 91', 0x3b3040, 1.8);
        pendant(k, 32, 97, glint);
      });
    }
    if (has('scarf')) scarf(k, 68);
  });
  k.at(headAt(breath), () => alexHat(k, dress.wear, head === 'left' ? 1 : -1));
  return k.done();
}

/** Her two hands on the ends of the fish, drawn over it (same frame as her sprite). */
export function alexShowOffHandsSprite(): Sprite {
  const k = canvas(PLAIN);
  k.at(BODY, () => {
    for (const flip of [false, true]) {
      k.at({ from: [60, 0], to: [60, 0], flip }, () => k.limbs([{ pts: [[35, 113], [40, 113]], w: 10 }], SKIN, SHADE).line('M37 110L42 111', SHADE, 1.6));
    }
  });
  return k.done();
}

/** Alex from the front, a catch in her hands (the fish and the hands over it are separate pictures). */
export function alexShowOffSprite(breath: 0 | 1, glasses = false, dress: Dress = PLAIN): Sprite {
  const k = canvas(dress);
  const top = topOf(dress.wear);
  const has = (id: string) => dress.wear.includes(id);
  k.at(headAt(breath), () => k.shape('M60 10C34 9 30 32 31 50C32 72 26 84 28 98C34 104 42 100 46 98L74 98C80 102 88 103 92 97C93 84 87 70 88 50C89 30 84 10 60 10Z', HAIR_DARK));
  legs(k);
  k.at(BODY, () => {
    torso(k, top);
    if (top.coat) k.line('M60 88V152', CLOTH[2], 2);
    weave(k, top);
    if (top.tones === topOf([]).tones) logo(k, 122);
    if (top.coat) for (const y of [98, 126, 140]) k.dot(63, y, 1.8, 1.8, WHITE);
    k.shape('M52 66V79Q60 88 68 79V66Z', SHADE);
    for (const flip of [false, true]) {
      k.at({ from: [60, 0], to: [60, 0], flip }, () => {
        arm(k, top, [41, 86], [30, 104], [38, 113]);
        if (flip) k.line('M34 104L30 111', WHITE, 4.4);
      });
    }
    weave(k, top);
    if (has('paleScale') || has('paleScaleGlint')) {
      k.line('M51 80L60 92L69 80', 0x3b3040, 1.8);
      pendant(k, 60, 96, has('paleScaleGlint'));
    }
    if (has('scarf')) scarf(k, 70);
  });
  k.at(headAt(breath), () => {
    k.shape('M39 40Q38 64 50 70Q60 76 70 70Q82 64 81 40Q60 22 39 40Z', SKIN).flat('M40 41Q60 30 80 41L80 49Q66 40 60 42Q50 46 40 52Z', SHADE);
    k.dot(44.5, 59, 4, 2.3, BLUSH).dot(75.5, 59, 4, 2.3, BLUSH);
    for (const x of [50, 70]) k.dot(x, 51, 5, 6, WHITE).dot(x, 51.500, 4, 5.3, IRIS).dot(x, 54, 2.8, 2.5, IRIS_HI).dot(x, 51, 1.9, 2.6, INK).dot(x - 1.4, 48.8, 1.7, 1.8, WHITE);
    k.line('M44 48Q50 42 55.500 47M64.500 47Q70 42 76 48', INK, 2.4).line('M44 48L42.500 46.500M76 48L77.500 46.500', INK, 1.8);
    k.line('M59.500 58.500Q61 59.500 60.500 58', SHADE, 1.6).shape('M53.500 62.500Q60 65 66.500 62.500Q64 69 60 69Q56 69 53.500 62.500Z', WHITE, 0x8e3a3a, 1.5);
    if (glasses) {
      k.shape('M42 45H57Q58 58 50 58Q42 58 42 45Z', LENS, LENS, 1).shape('M63 45H78Q78 58 70 58Q62 58 63 45Z', LENS, LENS, 1).line('M39 46H81', LENS, 3);
      k.line('M46 49L50 49M67 49L71 49', LENS_HI, 2.4);
    }
    k.shape('M60 11C36 11 32 32 33 48C34 66 30 78 31 94C36 98 42 95 43 90C40 74 40 60 41 50C47 47 50 43 52 40L54 43C59 41 62 37 64 32C67 38 74 40 80 47C81 60 80 74 77 90C78 96 84 98 89 93C89 78 85 66 86 48C87 30 82 11 60 11Z', HAIR);
    k.line('M63 29C60 24 60 19 62 13M50 17C42 24 40 36 38 50C36 66 36 80 36 92M72 17C80 26 81 40 82 52C83 68 84 80 84 92M55 22C50 32 44 38 40 42', HAIR_DARK, 1.5);
    k.line('M44 27Q50 20 57 20M66 20Q73 21 77 28', HAIR_HI, 3).line('M34.500 66Q34 78 33.500 88', HAIR_HI, 1.5);
    alexHat(k, dress.wear, 1);
  });
  return k.done();
}
