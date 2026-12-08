/**
 * The loudness plan of the sound effects (slice 52, docs/SOUND_PASS.md). Every effect belongs to a family; a family has a level relative to the
 * world's sounds (UI clicks sit under them, jingles over them), and `SFX_TRIM_DB` is the per-effect correction measured offline
 * (`npm run dev`, then `node scripts/measure-sfx.mjs`) that brings an outlier to within about 3 dB of its family's median. Pure data.
 */
export type SfxFamily = 'ui' | 'event' | 'creature' | 'world' | 'detail' | 'jingle';

export const SFX_FAMILY: Record<string, SfxFamily> = {
  // UI and the fight's small ticks: quiet, many per minute.
  tap: 'ui',
  nibble: 'ui',
  reel: 'ui',
  page: 'ui',
  plant: 'ui',
  bubble: 'ui',
  // The fishing events: one each, they must be heard over the ambience.
  cast: 'event',
  plop: 'event',
  bite: 'event',
  hook: 'event',
  slack: 'event',
  snap: 'event',
  splash: 'event',
  bubbles: 'event',
  // Animals and voices.
  boof: 'creature',
  sleepyBoof: 'creature',
  quack: 'detail',
  chirp: 'detail',
  howl: 'creature',
  buzz: 'detail',
  // The world: things being done and places being used.
  thunk: 'world',
  creak: 'detail',
  sizzle: 'world',
  hoe: 'world',
  water: 'world',
  drum: 'world',
  drive: 'world',
  gust: 'world',
  dig: 'world',
  // Rewards and stingers: allowed to be louder by design.
  catch: 'jingle',
  fanfare: 'jingle',
  trophy: 'jingle',
  medal: 'jingle',
  coin: 'jingle',
  clink: 'jingle',
  sparkle: 'jingle',
  dinner: 'jingle',
  harvest: 'jingle',
  quest: 'jingle',
};

/** A family's level relative to the reference (the median of the event, creature and world sounds), in dB. */
export const FAMILY_OFFSET_DB: Record<SfxFamily, number> = { ui: -4, event: 0, creature: 0, world: 0, detail: -6, jingle: 3 };

/** Only an effect further than this from its family's target is trimmed (a little spread inside a family is character). */
export const TRIM_DEADBAND_DB = 2;

/** Trims stay within this range (dB): a sound that needs more is a sound to redesign, not to turn up. */
export const TRIM_LIMITS_DB: readonly [number, number] = [-8, 6];

/** The measured correction of an effect, dB (absent = none). Measured 2026-12-08 (docs/SOUND_PASS.md); re-measure after changing a sound. */
export const SFX_TRIM_DB: Record<string, number> = {
  cast: 6, plop: -4.5, bite: -3, hook: -5, slack: -3.5, bubbles: 2, splash: 3.5,
  reel: 6, bubble: 4, page: 5.5,
  boof: -3, howl: -2.5,
  quack: 5, chirp: 6, buzz: 6,
  thunk: -4.5, sizzle: 3.5, drum: -3.5, water: 6, drive: 3, gust: 5, dig: 6,
  fanfare: -3.5, trophy: -8, medal: -4, sparkle: 3.5, clink: 6,
};
