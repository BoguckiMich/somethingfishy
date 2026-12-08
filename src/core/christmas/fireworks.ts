import type { FireworksKind } from './moments';

/**
 * The New Year fireworks as a plan (slice 48): when each rocket goes up, where it bursts (game pixels, over the water and the far shore) and in what
 * colour. Fixed, so the same kind always plays the same show. At the real midnight: a long show; the first open on Jan 1: a small burst.
 */
export interface Burst {
  /** Ms after the show starts that the rocket leaves the far shore. */
  at: number;
  x: number;
  /** Where it bursts. */
  y: number;
  color: number;
  /** 0.7..1.3: the size of the burst. */
  size: number;
}

export const FIREWORK_COLORS = [0xff5a4a, 0xffd35a, 0x6adc9a, 0x6aa8ff, 0xf08aa8, 0xffffff] as const;

/** The rocket takes this long to rise before it bursts. */
export const ROCKET_MS = 900;
/** The sparks live this long. */
export const SPARK_MS = 1700;

const SHOWS: Record<FireworksKind, readonly { at: number; x: number; y: number; size: number }[]> = {
  midnight: [
    { at: 0, x: 180, y: 90, size: 1.2 },
    { at: 1400, x: 90, y: 110, size: 1 },
    { at: 2400, x: 270, y: 100, size: 1 },
    { at: 4200, x: 140, y: 70, size: 1.1 },
    { at: 4800, x: 230, y: 80, size: 1.1 },
    { at: 7000, x: 60, y: 90, size: 0.9 },
    { at: 7600, x: 300, y: 85, size: 0.9 },
    { at: 8200, x: 180, y: 60, size: 1.3 },
    { at: 11000, x: 110, y: 100, size: 1 },
    { at: 11500, x: 250, y: 105, size: 1 },
    { at: 13000, x: 180, y: 85, size: 1.3 },
    { at: 14200, x: 70, y: 70, size: 1 },
    { at: 14800, x: 290, y: 70, size: 1 },
    { at: 17000, x: 150, y: 95, size: 1.1 },
    { at: 17400, x: 215, y: 90, size: 1.1 },
    { at: 18000, x: 180, y: 65, size: 1.3 },
    { at: 20500, x: 100, y: 80, size: 1.2 },
    { at: 20900, x: 260, y: 80, size: 1.2 },
    { at: 21400, x: 180, y: 105, size: 1.3 },
  ],
  burst: [
    { at: 0, x: 180, y: 85, size: 1.2 },
    { at: 1300, x: 100, y: 105, size: 1 },
    { at: 2200, x: 260, y: 100, size: 1 },
    { at: 4000, x: 180, y: 70, size: 1.3 },
  ],
};

export function fireworksPlan(kind: FireworksKind): Burst[] {
  return SHOWS[kind].map((b, i) => ({ ...b, color: FIREWORK_COLORS[(i * 5 + (i >> 1)) % FIREWORK_COLORS.length] }));
}

/** How long a show lasts in all (the last rocket's burst has faded). */
export const showLengthMs = (kind: FireworksKind): number => Math.max(...SHOWS[kind].map((b) => b.at)) + ROCKET_MS + SPARK_MS;
