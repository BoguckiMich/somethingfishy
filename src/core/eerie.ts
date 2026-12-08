import type { AmbientMix } from './ambientMix';
import { EERIE_TUNING } from './data/legendary';
import { FERRY_WINDOW, FERRYMAN, IRONJAW, LANTERN_WINDOW, NOON_WINDOW, OTHER_ANGLER } from './data/legendary';
import type { WeatherId } from './data/weather';
import type { TideState } from './tide';
import { inAnglerWindow, inFerrymanWindow, inIronjawWindow, inPaleWindow, noonLightReaches } from './legendary';

/**
 * How eerie the lake is (pure): 0 normal, 1 the Pale One's window (02:00-04:00: still water, a slight
 * green tint, quiet crickets), 2 a fight with a legendary (stronger tint, all ambient gone, a low
 * drone). The scene and the sound only read this; neither decides anything itself.
 */
export type EerieLevel = 0 | 1 | 2;

export function eerieLevel(minute: number, fightingLegendary: boolean): EerieLevel {
  if (fightingLegendary) return 2;
  return inPaleWindow(minute) ? 1 : 0;
}

/**
 * The Ferryman's window (slice 25f, pure): at the River bend, while the clock is at dusk, every `periodMs` the ferry rope creaks by itself
 * for `creakMs` and the current slows for a moment. `sinceMs` is the real time since the window opened (the scene counts it while the
 * clock is in the window and resets it to 0 outside). Returns how far into a creak it is.
 */
export interface FerryCreak {
  /** 0 = no creak, else the creak's progress 0..1 (it eases in and out: sin of the progress). */
  progress: number;
  /** The current's speed factor, 1 = normal, FERRY_WINDOW.slowTo at the middle of a creak. */
  current: number;
  /** The rope's extra sway in px (a damped swing, zero outside a creak). */
  sway: number;
  /** Which creak of the window this is (0 = the first, -1 = none yet); the scene plays the sound once per index, when `soundDue`. */
  index: number;
  /** True from `soundAtMs` into a creak until its end. */
  soundDue: boolean;
}

export function ferryCreak(sinceMs: number): FerryCreak {
  const none: FerryCreak = { progress: 0, current: 1, sway: 0, index: -1, soundDue: false };
  const t = sinceMs - FERRY_WINDOW.firstMs;
  if (!(t >= 0)) return none;
  const into = t % FERRY_WINDOW.periodMs;
  if (into >= FERRY_WINDOW.creakMs) return none;
  const progress = into / FERRY_WINDOW.creakMs;
  const bell = Math.sin(Math.PI * progress);
  return {
    progress,
    current: 1 - (1 - FERRY_WINDOW.slowTo) * bell,
    sway: FERRY_WINDOW.swayPx * bell * Math.sin(2 * Math.PI * FERRY_WINDOW.swings * progress),
    index: Math.floor(t / FERRY_WINDOW.periodMs),
    soundDue: into >= FERRY_WINDOW.soundAtMs,
  };
}

/** Does the creak window apply now? Only at the River bend, while the clock is at dusk. */
export const ferryWindowOpen = (placeId: string, minute: number): boolean => placeId === FERRYMAN.placeId && inFerrymanWindow(minute);

/**
 * The Ironjaw's noon window (slice 35e, pure): at the Old quarry, 11:00 to 13:00 on a sunny or overcast day (`devOpen` holds it open).
 * The scene eases between open and closed over `NOON_WINDOW.ease`.
 */
export const noonWindowOpen = (placeId: string, minute: number, weather: WeatherId | undefined, devOpen = false): boolean =>
  placeId === IRONJAW.placeId && (devOpen || (inIronjawWindow(minute) && noonLightReaches(weather)));

/** The noon window at `k` (0 closed .. 1 open): the water's white overlay, the ring's alpha, the cricket factor and the hum's gain. */
export const noonLook = (k: number): { brighten: number; ring: number; crickets: number; hum: number } => ({
  brighten: NOON_WINDOW.brighten * k,
  ring: NOON_WINDOW.ring * k,
  crickets: 1 + (NOON_WINDOW.crickets - 1) * k,
  hum: NOON_WINDOW.hum * k,
});

/**
 * The Other Angler's lantern window (slice 51d, pure): at the Sea pier, 00:00 to 03:00 while the tide is high (`devOpen` holds it open). The scene eases it in and out over
 * `LANTERN_WINDOW.ease`. `tide` is the state the player sees.
 */
export const lanternWindowOpen = (placeId: string, minute: number, tide: TideState | undefined, devOpen = false): boolean =>
  placeId === OTHER_ANGLER.placeId && (devOpen || (inAnglerWindow(minute) && tide === OTHER_ANGLER.tide));

/** The lantern window at `k` (0 closed .. 1 open): the light's alpha, the swell's scale, the gulls' factor and the hollow tone's gain. */
export const lanternLook = (k: number): { glow: number; swell: number; gulls: number; tone: number } => ({
  glow: LANTERN_WINDOW.glow * k,
  swell: 1 + (LANTERN_WINDOW.swell - 1) * k,
  gulls: 1 + (LANTERN_WINDOW.gulls - 1) * k,
  tone: LANTERN_WINDOW.tone * k,
});

/** What the picture does at a level: green overlay alpha and how still the water is (0..1). */
export function eerieLook(level: EerieLevel): { tint: number; calm: number } {
  return { tint: EERIE_TUNING.tint[level], calm: EERIE_TUNING.calm[level] };
}

/** The ambient layers plus the drone. */
export type LayerMix = AmbientMix & { drone: number };

/** The time-of-day ambient mix reshaped for the eerie level. */
export function eerieMix(mix: AmbientMix, level: EerieLevel): LayerMix {
  if (level === 2) return { water: 0, birds: 0, frogs: 0, crickets: 0, drone: EERIE_TUNING.drone[2] };
  if (level === 1) return { ...mix, crickets: mix.crickets * EERIE_TUNING.windowCrickets, drone: EERIE_TUNING.drone[1] };
  return { ...mix, drone: EERIE_TUNING.drone[0] };
}
