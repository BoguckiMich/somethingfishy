/**
 * The finale's timeline (slice 51f, S5 "In Waves"), pure: a function of the real milliseconds since it began, nothing else. The scene's `FinaleView` draws it, the ambient bed reads
 * `finaleBed`, and the rules of WHEN it plays live in `core/story/story.ts` (`finaleMode`). The numbers are the whole feel of the ending, so they are named here and tested.
 *
 *   0.0 s   the swell stops, the sea goes flat, the gulls and the surf fall silent, the water takes the Pale One's green stillness
 *   7.5 s   far out a huge pale eye begins to open, very slowly (a peek, a pause, then the rest)
 *  15.0 s   the eye finds her: its gaze drifts down the water to the pier and rests on her
 *  22.0 s   one slow blink
 *  26.5 s   one slow wave leaves the eye and rolls in to the pier, taking its time
 *  29.5 s   the eye closes again, as slowly as it opened
 *  33.8 s   the wave reaches the planks and leaves something shining
 *  35.0 s   the shine can be tapped; Pajkel says his line at 36.5 s
 *
 * After the tap the cards play (the timeline is held), then the sea comes slowly back to life (`reliefAt`).
 */

export const FINALE = {
  /** The sea goes flat: 0 -> 1 over this long. */
  flatMs: 4200,
  /** The eye: starts to open, the peek's end, the hold, fully open. */
  eyeStartMs: 7500,
  eyePeekMs: 10000,
  eyeHoldMs: 11200,
  eyeOpenMs: 15500,
  /** The gaze: starts to wander, begins to settle on her, rests on her. */
  gazeFromMs: 11500,
  gazeSettleMs: 15000,
  gazeRestMs: 19000,
  /** The one slow blink: from, length. */
  blinkAtMs: 22000,
  blinkMs: 2600,
  /** The wave: from the eye, how long it takes to reach the planks. */
  waveAtMs: 26500,
  waveMs: 7300,
  /** The eye closes again (from, length). */
  eyeCloseAtMs: 29500,
  eyeCloseMs: 5200,
  /** The shine appears on the planks (the wave reaches them), takes this long to come in, and may be tapped once it is this strong. */
  shineAtMs: 33800,
  shineInMs: 1700,
  tapAtMs: 35000,
  /** Pajkel's line. */
  sayAtMs: 36500,
  /** After the cards the sea comes back to life over this long. */
  reliefMs: 9000,
  /** The warm overlay of a finale that comes at the wrong hour (`late`: not at dawn), strength 0..1 at full flatness. */
  lateTint: 0.2,
  /** The green stillness at its fullest (alpha of the water overlay; the Pale One's window is 0.22). */
  tint: 0.2,
} as const;

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
/** Smooth start and end. */
const smooth = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
const seg = (t: number, from: number, to: number): number => clamp01((t - from) / (to - from));

export interface FinaleFrame {
  /** How flat and silent the sea is, 0..1 (the swell, the gulls, the surf, the green stillness). */
  flat: number;
  /** The eye: how open (0 shut .. 1 wide open), counting the blink; the glow it casts 0..1 (it lags a little behind the lid). */
  open: number;
  glow: number;
  /** Where the eye looks, as the iris's offset from its middle in -1..1 (x right, y down); (0, 0.35) is "at her". */
  gaze: { x: number; y: number };
  /** The wave's progress, -1 before it starts, 0 at the eye .. 1 at the planks. */
  wave: number;
  /** The shine on the planks, 0..1 (alpha); the tap is welcome from `tappable`. */
  shine: number;
  tappable: boolean;
  /** Pajkel's line is due (from `sayAtMs` on; the scene says it once). */
  sayDue: boolean;
}

/** The whole picture at `t` ms into the finale. */
export function finaleFrame(t: number): FinaleFrame {
  const flat = smooth(seg(t, 0, FINALE.flatMs));
  // The lid: a peek (0 -> 0.28), a pause, then the rest; it stays open to the blink, then closes at the end.
  let lid = 0;
  if (t >= FINALE.eyeStartMs) {
    lid = t < FINALE.eyePeekMs ? 0.28 * smooth(seg(t, FINALE.eyeStartMs, FINALE.eyePeekMs)) : t < FINALE.eyeHoldMs ? 0.28 : 0.28 + 0.72 * smooth(seg(t, FINALE.eyeHoldMs, FINALE.eyeOpenMs));
  }
  // One slow blink: down to shut and up again, a bell (the lid is shut for a breath in the middle).
  const b = seg(t, FINALE.blinkAtMs, FINALE.blinkAtMs + FINALE.blinkMs);
  const blink = b <= 0 || b >= 1 ? 0 : Math.min(1, Math.sin(Math.PI * b) * 1.35);
  const closing = 1 - smooth(seg(t, FINALE.eyeCloseAtMs, FINALE.eyeCloseAtMs + FINALE.eyeCloseMs));
  const open = lid * (1 - blink) * closing;
  // The glow follows the open eye, slowly.
  const glow = Math.min(1, lid * 1.0) * closing * (0.82 + 0.18 * Math.sin(t / 1900)) * (1 - 0.7 * blink);
  // The gaze wanders (a slow lissajous), then settles on her: down the water, a little left of the middle where the pier is.
  const wander = 1 - smooth(seg(t, FINALE.gazeSettleMs, FINALE.gazeRestMs));
  const wx = 0.55 * Math.sin(t / 1700) * smooth(seg(t, FINALE.gazeFromMs - 600, FINALE.gazeFromMs + 1200));
  const wy = 0.18 * Math.sin(t / 2300 + 1);
  const gaze = { x: wx * wander + 0.06 * (1 - wander), y: wy * wander + 0.38 * (1 - wander) };
  const wave = t < FINALE.waveAtMs ? -1 : clamp01((t - FINALE.waveAtMs) / FINALE.waveMs);
  const shine = smooth(seg(t, FINALE.shineAtMs, FINALE.shineAtMs + FINALE.shineInMs));
  return { flat, open, glow, gaze, wave, shine, tappable: t >= FINALE.tapAtMs, sayDue: t >= FINALE.sayAtMs };
}

/** Where the finale is when it is over: the timeline stops here while the shine waits for a tap (the eye is shut, the sea flat). */
export const FINALE_HOLD_MS = FINALE.sayAtMs;

/** How flat the sea still is `ms` after the cards were closed: it comes back to life over `reliefMs` (1 -> 0). */
export const reliefFlat = (ms: number): number => 1 - smooth(ms / FINALE.reliefMs);

/** The ambient bed during the finale (slice 51f), pure: `flat` and `glow` from `finaleFrame` (or `reliefFlat`). Each is the factor on a layer (1 = untouched); `tone` is the gentle hollow note while the eye is open. */
export function finaleBed(flat: number, glow = 0): { surf: number; gulls: number; birds: number; water: number; bell: number; horn: number; crickets: number; tone: number } {
  const k = clamp01(flat);
  return { surf: 1 - k, gulls: 1 - k, birds: 1 - k, water: 1 - 0.85 * k, bell: 1 - k, horn: 1 - k, crickets: 1 - 0.6 * k, tone: 0.45 * clamp01(glow) * k };
}

// ---- The pendant's glint ---------------------------------------------------------------------------------

/** The Pale Scale's glint: a 1-pixel twinkle for `ms` every `periodMs` (so it is an occasional thing, not a blinking light); `phaseMs` keeps two kinds of frames from agreeing. */
export const PENDANT_GLINT = { periodMs: 8200, ms: 220, firstMs: 2600 } as const;

/** Is the pendant glinting at this real time (ms since the scene began)? */
export function pendantGlinting(elapsedMs: number): boolean {
  const t = elapsedMs - PENDANT_GLINT.firstMs;
  return t >= 0 && t % PENDANT_GLINT.periodMs < PENDANT_GLINT.ms;
}
