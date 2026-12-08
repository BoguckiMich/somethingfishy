/**
 * Tunables of the legendary fish "The Pale One" (GAME_DESIGN section 3, slice 12) and of the eerie
 * window around it. Logic lives in core/legendary.ts and core/eerie.ts.
 */
export const PALE_ONE = {
  speciesId: 'pale',
  /** The bobber must land at least this far out (in practice: the carbon rod only). */
  minDistanceM: 30,
  /** The in-game clock window, in hours: from (inclusive) to (exclusive). */
  fromHour: 2,
  toHour: 4,
  /** Chance per landed cast, inside the window and far enough out, that it replaces the normal pick. */
  chance: 0.25,
  /** How long its show-off lasts (real ms); longer than the new-species one. */
  showOffMs: 10_000,
};

/**
 * The legendary "The Ferryman" of the River bend (slice 25f, docs/RIVER_BEND.md section 5): a huge old sturgeon in the deep pool by the far
 * ferry post. It bites at dusk (the clock's dusk, 18:00 to 20:00) on a cast into the bend pool far enough out for the carbon rod only.
 * Logic in core/legendary.ts; the window's rope creak and slow current in core/eerie.ts.
 */
export const FERRYMAN = {
  speciesId: 'ferryman',
  placeId: 'river-bend',
  /** The band it lives in (a Zone.id of the River bend). */
  bandId: 'pool',
  /** The bobber must land at least this far out (the bend pool starts at 26 m; the fiberglass rod reaches exactly 26 m, so this is the carbon rod only). */
  minDistanceM: 30,
  /** The in-game clock window, in hours: from (inclusive) to (exclusive). The clock's dusk. */
  fromHour: 18,
  toHour: 20,
  chance: 0.25,
  showOffMs: 10_000,
};

/**
 * The legendary "The Ironjaw" of the Old quarry (slice 35e, docs/OLD_QUARRY.md section 5): an armoured placoderm in the pit. It bites at noon
 * (11:00 to 13:00), only when the day is sunny or overcast (the light has to reach the bottom), on a cast into the pit 30 m or more out (the
 * carbon rod only). Logic in core/legendary.ts; the noon window's brighter water, ring of stones and hum in core/eerie.ts.
 */
export const IRONJAW = {
  speciesId: 'ironjaw',
  placeId: 'old-quarry',
  /** The band it lives in (a Zone.id of the Old quarry). */
  bandId: 'pit',
  /** The pit starts at 26 m and the fiberglass rod reaches exactly 26 m: 30 m or more is the carbon rod only. */
  minDistanceM: 30,
  fromHour: 11,
  toHour: 13,
  /** The day's weather that lets the light reach the bottom (rain and fog, and the wind's ripples, keep it away). */
  weathers: ['sunny', 'overcast'] as const,
  chance: 0.25,
  showOffMs: 10_000,
};

/**
 * The legendary "The Other Angler" of the Sea pier (slice 51d, docs/SEA_PIER.md section 5): a deep-sea anglerfish with a small lantern. It bites from midnight to 03:00, only
 * at high tide, on a cast into the open sea 34 m or more out (the carbon rod only; fiberglass reaches 26 m, and the open sea runs from 26 to 40 m). Logic in core/legendary.ts;
 * the lantern window (a faint light bobbing far out, quiet gulls, a flatter swell, a hollow tone) in core/eerie.ts.
 */
export const OTHER_ANGLER = {
  speciesId: 'otherAngler',
  placeId: 'sea-pier',
  /** The band it lives in (a Zone.id of the Sea pier). */
  bandId: 'open',
  minDistanceM: 34,
  fromHour: 0,
  toHour: 3,
  /** The tide state it needs (the one the player sees). */
  tide: 'high' as const,
  chance: 0.25,
  showOffMs: 10_000,
};

/**
 * The lantern window (slice 51d): at the sea, 00:00 to 03:00 at high tide, a faint lantern light bobs far out under the water, the gulls fall silent, the swell flattens a step
 * and a low hollow tone plays. `ease` is how many real ms it takes to come or go.
 */
export const LANTERN_WINDOW = {
  /** The light's strength on the water (alpha of its glow) and how much the swell's bobbing is scaled down (1 = unchanged). */
  glow: 0.8,
  swell: 0.5,
  /** Gull gain factor inside the window (0 = silent). */
  gulls: 0,
  /** The hollow tone's gain 0..1. */
  tone: 1,
  ease: 2500,
};

/**
 * The noon window (slice 35e): at the quarry, while the clock is 11:00 to 13:00 and the day is sunny or overcast, the water brightens a step, a faint ring
 * of carved stones shows on the bottom of the pit, the crickets hush and a low ringing hum plays. `ease` is how many real ms it takes to come or go.
 */
export const NOON_WINDOW = {
  /** How much lighter the water gets (a white overlay on the water, alpha) and how strong the ring of stones shows (alpha). */
  brighten: 0.1,
  ring: 0.55,
  /** Cricket gain factor inside the window. */
  crickets: 0.1,
  /** The hum's gain 0..1. */
  hum: 1,
  ease: 2500,
};

/**
 * The Ferryman's window: while the clock is at dusk, now and then the ferry rope creaks by itself (a sound, and the rope sways a little
 * even without wind) and the current slows for a moment. Real-time cycle: `periodMs` between the starts of two creaks, the first one
 * `firstMs` after the window opens; each lasts `creakMs`, the current is down to `slowTo` of its speed at the middle of it.
 */
export const FERRY_WINDOW = {
  periodMs: 16_000,
  firstMs: 2_500,
  creakMs: 4_000,
  /** The current's speed factor at the deepest point of a creak (1 = normal). */
  slowTo: 0.12,
  /** The rope's extra sideways sway in px at the middle of a creak, and how many swings it makes in one. */
  swayPx: 9,
  swings: 2.5,
  /** The creak sound plays this far into a creak (ms), so the sway has started first. */
  soundAtMs: 250,
};

/** The window ambience (still lake, green tint, quiet crickets), by eerie level 0 / 1 / 2. */
export const EERIE_TUNING = {
  /** Green overlay strength on the water (alpha). */
  tint: [0, 0.22, 0.5] as const,
  /** How still the water is, 0..1. */
  calm: [0, 1, 1] as const,
  /** Cricket gain factor inside the window (level 1). */
  windowCrickets: 0.25,
  /** Drone gain (level 2 only). */
  drone: [0, 0, 1] as const,
};
