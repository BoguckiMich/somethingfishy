import { INK, type Ink } from './ink';

/**
 * What Alex and Pajkel can wear (slice 63). A garment is drawn as part of the figure, not laid over it: the figure asks which cloth its top is made
 * of and which hat it has on, so sleeves follow the arms and hats the head in every pose. Pure: no Phaser.
 */

export type Tones = readonly [light: number, plain: number, dark: number];
/** The place holders a top is drawn in; `weave` then turns them into its cloth. */
export const CLOTH: Tones = [0x1000001, 0x1000002, 0x1000003];

export interface Top {
  tones: Tones;
  /** The colour of a spot of cloth by picture pixel (`lit`: 0 light, 1 plain, 2 dark); plain cloth has none. */
  weave?: (x: number, y: number, lit: 0 | 1 | 2) => number;
  long: boolean;
  /** Reaches down over the hips. */
  coat?: boolean;
  /** Bare skin (the weather dance). */
  bare?: boolean;
}

export const BLACK: Tones = [0x474555, 0x2b2934, 0x1b1a21];
export const CL = {
  red: [0xd0594a, 0xb23c34, 0x7f2630],
  berry: [0xc2506e, 0x9c3554, 0x6b2340],
  navy: [0x52699c, 0x36487a, 0x232f56],
  cream: [0xfffaf0, 0xf0e6d2, 0xc9b99c],
  yellow: [0xffe07a, 0xf2bd3a, 0xc08a22],
  straw: [0xf6dc94, 0xdfb762, 0xa9803c],
  khaki: [0xb9b184, 0x968e62, 0x6c6644],
  blue: [0x74a8e0, 0x4a7fd0, 0x2f5aa0],
  xred: [0xe85a50, 0xc8302e, 0x8c1f2a],
  xgreen: [0x4aa05e, 0x2f7d4a, 0x1d5233],
  purple: [0xf08aa8, 0x8a5ac8, 0x5f3a98],
} satisfies Record<string, Tones>;
const WHITE = 0xfaf6ea;
const WHITE_SHADE = 0xd5d8e4;
const GOLD = 0xffd35a;

const checks = (t: Tones, bar: number) => (x: number, y: number, lit: 0 | 1 | 2): number => {
  const a = x % 7 < 2;
  const b = y % 7 < 2;
  return a && b ? CL.navy[2] : a || b ? bar : x % 7 === 4 || y % 7 === 4 ? t[0] : t[lit];
};
const TEE: Top = { tones: BLACK, long: false };
const TOPS: Record<string, Top> = {
  sweater: { tones: CL.xred, long: true, weave: (x, y, lit) => (y % 12 < 3 ? ((x + y) % 3 === 0 ? WHITE : CL.xgreen[lit]) : y % 12 === 5 && x % 2 === 0 ? WHITE : CL.xred[lit]) },
  flannel: { tones: CL.blue, long: true, weave: checks(CL.blue, CL.navy[1]) },
  sailorTee: { tones: CL.cream, long: false, weave: (_x, y, lit) => (y % 5 < 2 ? CL.navy[lit] : CL.cream[lit]) },
  raincoat: { tones: CL.yellow, long: true, coat: true },
  uglySweater: { tones: CL.xgreen, long: true, weave: (x, y, lit) => (y % 11 < 3 ? CL.xred[lit] : y % 11 === 5 ? (x % 3 === 0 ? GOLD : WHITE) : y % 11 === 8 && x % 5 === 1 ? WHITE : CL.xgreen[lit]) },
  lumberShirt: { tones: CL.red, long: true, weave: checks(CL.red, CL.navy[2]) },
  oilskin: { tones: CL.yellow, long: true, coat: true },
};

export const topOf = (wear: readonly string[]): Top => TOPS[wear.find((w) => w in TOPS) ?? ''] ?? TEE;

/** Turns the place holders drawn so far into cloth. */
export function weave(k: Ink, top: Top): void {
  k.repaint((c, x, y) => {
    const lit = c - CLOTH[0];
    if (lit < 0 || lit > 2) return c;
    return top.weave ? top.weave(x, y, lit as 0 | 1 | 2) : top.tones[lit];
  });
}

/** The striped cone of a birthday, standing on `(x, y)`. */
function partyHat(k: Ink, x: number, y: number, t: Tones): void {
  k.at({ from: [0, 0], to: [x, y] }, () => {
    k.shape('M-13 0L1 -34L14 0Q0 5 -13 0Z', t[1]);
    k.flat('M-11 0L0 -30L-3 2Z', t[0]).flat('M-8 -9L9 -15L11 -10L-10 -4Z', GOLD).flat('M-3 -21L4 -24L6 -19L-5 -16Z', GOLD);
    k.ball(1, -35, 5, 5, WHITE);
  });
}

/** Alex's hats, in the numbers of her head: the crown of her hair is at (60, 10), 28 to each side of the middle. `side` is where the tip hangs. */
export function alexHat(k: Ink, wear: readonly string[], side: 1 | -1): void {
  const has = (id: string) => wear.includes(id);
  k.at({ from: [60, 0], to: [60, 0], flip: side < 0 }, () => {
    if (has('partyAlex')) partyHat(k, 60, 13, CL.blue);
    else if (has('santaHat')) {
      k.shape('M33 24C34 4 50 -8 68 -8C88 -8 97 4 98 20L90 20C87 11 82 9 79 11C84 15 87 20 87 24Q60 14 33 24Z', CL.xred[1]);
      k.flat('M76 -4C88 -2 95 6 96 18L91 18C88 8 84 4 76 -4Z', CL.xred[2]).line('M42 14C45 5 52 0 60 -2', CL.xred[0], 4);
      k.shape('M30 26Q60 13 90 26L91 35Q60 22 29 35Z', WHITE).line('M33 33Q60 21 87 33', WHITE_SHADE, 2.5);
      k.ball(95, 24, 7, 7, WHITE).dot(97, 27, 3.5, 3, WHITE_SHADE);
    } else if (has('strawHat')) {
      k.shape('M15 28C20 20 40 17 60 17C80 17 100 20 105 28C98 35 80 34 60 33C40 34 22 35 15 28Z', CL.straw[1]);
      k.line('M20 27C30 21 44 20 58 20', CL.straw[0], 3).line('M24 31Q60 29 97 31', CL.straw[2], 2.4);
      k.shape('M35 24C34 4 42 -6 60 -6C78 -6 86 4 85 24Q60 29 35 24Z', CL.straw[1]);
      k.flat('M35 16Q60 21 85 16V24Q60 29 35 24Z', CL.red[1]).line('M36 19Q48 22 54 22', CL.red[0], 3).line('M42 12C42 4 47 -1 54 -2', CL.straw[0], 4).line('M78 12C78 5 75 1 71 -1', CL.straw[2], 3);
    } else if (has('beret')) {
      k.shape('M31 25C24 14 36 -1 60 -2C88 -3 104 8 97 20C93 27 86 26 87 27Q60 18 31 25Z', CL.berry[1]);
      k.flat('M80 1C100 4 102 18 95 22L85 25C92 16 91 8 80 1Z', CL.berry[2]).line('M38 14C42 6 50 2 58 2', CL.berry[0], 4.5);
      k.line('M33 26Q60 17 86 27', CL.berry[2], 3.5).line('M66 -3L69 -9', INK, 5).line('M66 -3L69 -8', CL.berry[1], 2.4);
    } else if (has('flowerCrown')) {
      k.line('M32 30Q60 12 88 30', INK, 8).line('M32 30Q60 12 88 30', CL.xgreen[1], 4.5);
      for (const [x, y, c] of [[34, 28, WHITE], [46, 22, CL.purple[0]], [60, 19.5, WHITE], [74, 22, CL.blue[0]], [86, 28, WHITE]] as const) {
        k.ball(x, y, 5.5, 5.5, c).dot(x, y, 2.4, 2.4, GOLD);
      }
    }
  });
}

/** Pajkel's hats, in the numbers of his standing head: the crown at (79, 4), 28 to each side. `back`: he looks away, so no peak shows. */
export function pajHat(k: Ink, wear: readonly string[], back = false): void {
  const has = (id: string) => wear.includes(id);
  const dome = (t: Tones) => {
    k.shape('M50 27C46 6 58 -3 79 -3C100 -3 111 7 107 25Q78 17 50 27Z', t[1]);
    k.flat('M92 -1C106 4 109 14 106 23L98 21C101 12 99 5 92 -1Z', t[2]).line('M58 12C61 5 68 1 76 1', t[0], 5);
  };
  if (has('partyPajkel')) partyHat(k, 78, 6, CL.purple);
  else if (has('elfHat')) {
    k.shape('M50 24C52 2 62 -12 82 -18C100 -22 116 -12 120 0L113 3C108 -4 104 -5 100 -3C106 6 108 14 107 23Q78 15 50 24Z', CL.xgreen[1]);
    k.flat('M100 -17C112 -13 118 -6 119 0L114 2C109 -5 104 -8 100 -17Z', CL.xgreen[2]).line('M60 10C64 -1 72 -8 80 -11', CL.xgreen[0], 5);
    k.shape('M47 22Q78 12 109 22L110 30Q78 20 46 31Z', CL.xred[1]);
    for (const [x, y] of [[53, 25], [65, 21.5], [78, 20], [91, 21.5], [104, 25]]) k.dot(x, y, 3, 3, WHITE);
    k.ball(118, 6, 5, 5, GOLD);
  } else if (has('navyCap')) {
    dome(CL.navy);
    if (back) k.line('M66 20Q78 15 90 20', CL.navy[2], 4);
    else k.shape('M82 18Q106 13 121 25Q122 29 116 29Q100 23 82 24Z', CL.navy[1]).line('M88 23Q104 21 117 27', CL.navy[2], 3).ball(88, 8, 5, 5, CL.cream[1]);
  } else if (has('bucketHat')) {
    dome(CL.khaki);
    k.flat('M50 19Q78 9 107 18V24Q78 16 50 26Z', CL.red[1]);
    k.shape('M49 24Q78 14 108 23L121 32Q80 21 38 35Z', CL.khaki[1]).line('M48 28Q78 19 106 26', CL.khaki[0], 3);
    k.ball(63, 16, 3.5, 3.5, GOLD).line('M66 16L73 13', WHITE, 2.5);
  }
}
