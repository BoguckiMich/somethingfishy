/**
 * Bites readable with the sound off (slice 37). Pure: where the little pixels go, per frame, relative to the
 * bobber's centre (integers). The scene draws them as 1 px squares in the foam / gold / white of the palette.
 *
 * - A nibble throws 4 droplets up and out (a tiny arc) and leaves a 2 px dot ring on the surface.
 * - The real bite (the hook window) is brighter: a gold and white ring of splash that opens up, spray over the
 *   float, and the float's tip flashes.
 * - At night the float's tip is drawn brighter, with a faint halo, so it can be seen in the dark.
 */

export type FxTone = 'foam' | 'gold' | 'white';

export interface FxPixel {
  dx: number;
  dy: number;
  tone: FxTone;
  alpha: number;
  /** Side of the square in game pixels (1 or 2). */
  size: 1 | 2;
}

/** How long the nibble droplets last. */
export const NIBBLE_FX_MS = 450;
/** How long the bite splash takes to open up (it then repeats softly while the window stays open). */
export const BITE_FX_MS = 420;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** The four droplets' launch directions: up and out. */
const DROPS: readonly [number, number][] = [[-3, -4], [3, -4], [-1, -6], [1, -5]];

/** Droplets and a dot ring for a nibble `ageMs` ago; empty once it is over. */
export function nibbleFx(ageMs: number): FxPixel[] {
  if (!(ageMs >= 0) || ageMs >= NIBBLE_FX_MS) return [];
  const t = ageMs / NIBBLE_FX_MS;
  const out: FxPixel[] = [];
  for (const [vx, vy] of DROPS) {
    // x flies out, y goes up then falls back (a parabola), all rounded to whole pixels.
    const dx = Math.round(vx * t * 1.6);
    const dy = Math.round(vy * 2.2 * t * (1 - t) * 2) + 0;
    out.push({ dx, dy: dy - 1, tone: 'foam', alpha: 1 - t * 0.6, size: 2 });
  }
  // A ring of 4 dots on the surface that opens from 3 to 6 px.
  const r = Math.round(3 + 3 * t);
  for (const sx of [-1, 1]) out.push({ dx: sx * r, dy: 2, tone: 'foam', alpha: 0.9 * (1 - t), size: 1 });
  for (const sx of [-1, 1]) out.push({ dx: sx * Math.round(r * 0.6), dy: 3, tone: 'foam', alpha: 0.7 * (1 - t), size: 1 });
  return out;
}

/** Splash for the real bite `ageMs` after the float went under: a bright gold and white ring, then spray. Loops softly every ~700 ms. */
export function biteFx(ageMs: number): FxPixel[] {
  if (!(ageMs >= 0)) return [];
  const first = ageMs < BITE_FX_MS;
  const t = first ? ageMs / BITE_FX_MS : ((ageMs - BITE_FX_MS) % 700) / 700;
  const strength = first ? 1 : 0.55;
  const out: FxPixel[] = [];
  // Ring of 8 pixels opening from 4 to 12 px wide (squashed to look flat on the water).
  const r = 4 + 8 * t;
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0.7, 0.45], [-0.7, 0.45], [0.7, -0.45], [-0.7, -0.45], [0, 0.5], [0, -0.5]];
  dirs.forEach(([ux, uy], i) => {
    out.push({ dx: Math.round(ux * r), dy: Math.round(uy * r * 0.7) + 2, tone: i % 2 ? 'white' : 'gold', alpha: strength * (1 - t * 0.5), size: i % 2 ? 1 : 2 });
  });
  // Spray over the float: three bright pixels leaping up.
  if (first) {
    const rise = Math.round(5 * Math.sin(t * Math.PI));
    out.push({ dx: -2, dy: -4 - rise, tone: 'white', alpha: 1 - t, size: 2 });
    out.push({ dx: 0, dy: -7 - rise, tone: 'gold', alpha: 1 - t, size: 2 });
    out.push({ dx: 2, dy: -4 - rise, tone: 'white', alpha: 1 - t, size: 2 });
  }
  return out;
}

/** How bright the float's tip flashes, 0..1: it blinks quickly, twice a quarter-second, while the bite window is open. */
export function tipFlash(biteAgeMs: number): number {
  if (!(biteAgeMs >= 0)) return 0;
  return Math.sin(biteAgeMs / 45) > 0 ? 1 : 0.25;
}

/** The tip's look at night (`night` 0 = day .. 1 = darkest): a brighter colour and a halo alpha. Day gives no halo. */
export function nightTip(night: number): { colour: number; halo: number } {
  const n = clamp01(night);
  return { colour: n > 0.35 ? 0xfff2b0 : 0xff7d5e, halo: n > 0.1 ? 0.15 + 0.3 * n : 0 };
}
