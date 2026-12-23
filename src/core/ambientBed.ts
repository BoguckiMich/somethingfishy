import { capSum } from './loudness';
import { ambientMix, NO_QUARRY_MIX, NO_RIVER_MIX, NO_SEA_MIX, NO_WEATHER_MIX, quarryMix, riverMix, seaMix, weatherMix } from './ambientMix';
import type { WeatherId } from './data/weather';
import { finaleBed } from './finale';
import { eerieMix, lanternLook, noonLook, type EerieLevel } from './eerie';
import { dipCrickets } from './moments/moments';

/**
 * The ambient bed's target gains for a moment (pure), moved here from the audio facade in slice 52 so the sum of the layers can be tested: the
 * clock, the weather and camp, the river, the quarry, the Pale One's eerie levels and the Ironjaw's noon window all say how loud each layer is, and
 * several layers play at once. The sum of `gain x level` is capped (`AMBIENT_SUM_CAP`) and a drive ducks the whole bed.
 */
export const AMBIENT_LAYERS = ['water', 'birds', 'frogs', 'crickets', 'drone', 'rain', 'wind', 'fire', 'current', 'drip', 'hum', 'surf', 'gulls', 'bell', 'horn', 'tone'] as const;
export type AmbientLayer = (typeof AMBIENT_LAYERS)[number];
export type LayerGains = Record<AmbientLayer, number>;

/** Loudness of each layer at gain 1: the ambience sits well under the effects. */
export const AMBIENT_LEVEL: LayerGains = { water: 0.28, birds: 0.5, frogs: 0.42, crickets: 0.05, drone: 0.5, rain: 0.4, wind: 0.36, fire: 0.42, current: 0.4, drip: 0.55, hum: 0.14, surf: 0.3, gulls: 0.35, bell: 0.4, horn: 0.5, tone: 0.12 };

/**
 * The most the layers' nominal levels may add up to. The worst real mix (rain at 20:30 at the river with the fire) sums to 1.65 uncapped
 * and measures about -7 dBFS peak offline (docs/SOUND_PASS.md); the cap leaves that untouched and only catches a solo-everything board or a future layer (all layers at 1 is 4.2 and clips at +2 dBFS).
 */
export const AMBIENT_SUM_CAP = 1.7;

/** While the car drives off the whole bed drops to this share, and comes back at the new place. */
export const TRAVEL_DUCK = 0.3;

export interface BedInput {
  /** The clock, in minutes (a pinned board minute included). */
  minute: number;
  eerie: EerieLevel;
  /** An uncanny moment is on screen (the crickets dip). */
  uncanny: boolean;
  weather: WeatherId | undefined;
  /** The campfire crackle is allowed (owned, or the dev board). */
  fire: boolean;
  river: boolean;
  quarry: boolean;
  /** Underground (slice 61): with `quarry`'s still water and drips; no birds, crickets, frogs or weather. */
  cave?: boolean;
  /** The Sea pier (slice 51a): surf, gulls, a buoy bell and the foghorn in fog. */
  sea: boolean;
  /** The Ironjaw's noon window, 0..1. */
  noon: number;
  /** The Other Angler's lantern window (slice 51d), 0..1; missing = closed. */
  lantern?: number;
  /** The finale (slice 51f): how flat the sea is (0..1) and how open the eye's glow; the surf, gulls, birds and bell fall silent. Missing = no finale. */
  finale?: { flat: number; glow: number };
}

/** The target gain of every layer, 0..1, as the clock, weather and place say it: before the cap, the drive duck and the Ambience volume gate (`finishBed`). */
export function bedGains(i: BedInput): LayerGains {
  const clock = dipCrickets(eerieMix(ambientMix(i.minute), i.eerie), i.uncanny);
  // The Pale One's fight silences the weather and the camp too.
  const fight = i.eerie === 2;
  const wx = fight ? { ...NO_WEATHER_MIX, birdDuck: 1 } : weatherMix(i.weather, i.minute, i.fire);
  // The river's current; the Pale One's fight (a lake thing) silences it too.
  const rv = fight ? NO_RIVER_MIX : riverMix(i.river, i.weather);
  const qm = fight ? NO_QUARRY_MIX : quarryMix(i.quarry, i.weather);
  const sm = fight ? NO_SEA_MIX : seaMix(i.sea, i.weather, i.minute);
  const look = noonLook(i.noon);
  const lan = lanternLook(i.lantern ?? 0);
  const fin = finaleBed(i.finale?.flat ?? 0, i.finale?.glow ?? 0);
  const gains = {
    ...clock,
    crickets: clock.crickets * look.crickets * sm.cricketDuck * fin.crickets,
    hum: fight ? 0 : look.hum,
    water: clock.water * rv.waterDuck * qm.waterDuck * sm.waterDuck * fin.water,
    frogs: clock.frogs * qm.frogDuck * sm.frogDuck,
    birds: clock.birds * wx.birdDuck * sm.birdDuck * fin.birds,
    rain: wx.rain,
    wind: wx.wind,
    fire: wx.fire,
    current: rv.current,
    drip: qm.drip,
    surf: sm.surf * fin.surf,
    gulls: sm.gulls * lan.gulls * fin.gulls,
    bell: sm.bell * fin.bell,
    horn: sm.horn * fin.horn,
    tone: fight ? 0 : Math.max(lan.tone, fin.tone),
  } as LayerGains;
  return i.cave ? { ...gains, birds: 0, frogs: 0, crickets: 0, rain: 0, wind: 0, fire: 0 } : gains;
}

/** The cap and the drive duck: the sum of `gain x level` never passes `AMBIENT_SUM_CAP` (whatever solo or a future layer adds), and a drive (`travel` 0..1) drops the whole bed to `TRAVEL_DUCK`. */
export function finishBed(g: LayerGains, travel = 0): LayerGains {
  return scaleGains(g, capSum(g, AMBIENT_LEVEL, AMBIENT_SUM_CAP) * (1 - (1 - TRAVEL_DUCK) * Math.min(1, Math.max(0, travel))));
}

/** The sum of the layers' nominal levels (what the cap limits). */
export const levelSum = (g: LayerGains): number => AMBIENT_LAYERS.reduce((s, l) => s + g[l] * AMBIENT_LEVEL[l], 0);

function scaleGains(g: LayerGains, k: number): LayerGains {
  if (k === 1) return g;
  const out = { ...g };
  for (const l of AMBIENT_LAYERS) out[l] = g[l] * k;
  return out;
}
