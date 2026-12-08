import type { TimeOfDay } from '../clock';
import type { ZoneId } from '../location';
import type { TideState } from '../tide';
import type { WeatherId } from './weather';

/**
 * The three rare "trophy" fish of Quiet Lake (GAME_DESIGN section 5, Pacing rework, Grill round 1; slice 23d). Each one bites only
 * when ALL of its conditions hold, then with `chance` per landed cast it replaces the normal pick (like the Pale One, core/legendary.ts).
 * The rules live in core/rare.ts; the fish themselves (sizes, art, fight pattern) are plain species with rarity 'trophy' in data/fish.ts.
 */

export interface RareRule {
  speciesId: string;
  /** The place it lives at (core/data/locations ids); it never bites anywhere else. */
  placeId: string;
  /** The place's own band it must land in (a Zone.id: the river's 'riffle', 'seam', 'pool'); missing = any band (the lake's rules use `zone`). */
  bandId?: string;
  /** The day's weather that must be on (fog counts for the whole day here, not only until 10:00); missing = any weather (Old Flat). */
  weather?: WeatherId;
  /** The sea's tide as the player sees it (slice 51d): the state it must be in; missing = any. Only the Sea pier has one. */
  tide?: TideState;
  /** The cast must be a spinning lure (slice 51d, the Silver King): it is rolled when a predator follows the lure, never on a float cast. */
  lure?: true;
  /** The time-of-day buckets (core/clock) the cast may happen in; missing = any. */
  times?: TimeOfDay[];
  /** A clock window in whole hours instead: from (inclusive) to (exclusive). Missing = any. */
  hours?: { from: number; to: number };
  /** The zone the bobber lands in; missing = either. */
  zone?: ZoneId;
  /** The bait on the hook (its id); missing = any. */
  baitId?: string;
  /** The bobber must land at least this far out; missing = any distance (30 m is the carbon rod only). */
  minDistanceM?: number;
  /** ... and less than this far out (the Ferry pike's seam under the rope, 18-26 m); missing = no limit. */
  maxDistanceM?: number;
  /** The cast must be "at a shadow" (the `sight` flag of slice 35c): the bobber showed its bait to a fish shadow (the Glass pike). */
  sight?: true;
  /** After it is caught, the log card says where and when, in words. */
  where: string;
}

/**
 * Pajkel's plain nudge when a trophy's place, weather and time of day are right now and it is not caught yet (added 2026-11-29: the players
 * never found the Barbel King). Said once per window (real hour + time of day); the rest of the rule (band, bait, distance) is in the words.
 */
export const TROPHY_NOW_LINES: Record<string, string> = {
  goldenTench: 'Rain at first or last light... deep water. Gold weather.',
  mossback: 'Fog! Corn, and cast far out. 30 m or more.',
  silverGhost: 'Sunny noon. Maggots in the shallows, quick!',
  lantern: 'Rainy night on the riffle. Maggots. Watch for lights.',
  barbelKing: "Grey sky, grey light... the king's hour. Bend pool, fish strip!",
  ferryPike: 'Wind on the rope! Cast right under it, 18 to 26 m.',
  oldCopper: 'Grey dawn. Corn on the ledge, close in.',
  glassPike: 'Sunny day. Cast near a shadow at the drop-off.',
  miner: 'Rain at night. Fish strip in the pit. The Miner works now.',
  harbourmaster: 'Fog on the water, night in the open sea. Fish strip. Listen for the horn.',
  silverKing: 'Wind up and the tide coming in! Spinning rod, the surf, any lure.',
  oldFlat: 'Low tide, daylight, the surf. Lugworm on the hook!',
};

/** Pajkel's bait line when a trophy's window is open and her bait is wrong for it (`{bait}` = the bait's name, `{fish}` = a short name of the trophy). */
export const TROPHY_BAIT_LINE = "{bait}! {fish} won't touch anything else.";
export const TROPHY_SHORT: Record<string, string> = {
  goldenTench: 'The gold one', mossback: 'The old carp', silverGhost: 'The ghost', lantern: 'The Lantern', barbelKing: 'The king',
  ferryPike: 'The rope pike', oldCopper: 'Old Copper', glassPike: 'The glass pike', miner: 'The Miner',
  harbourmaster: 'The Harbourmaster', silverKing: 'The Silver King', oldFlat: 'Old Flat',
};

export const RARE_TUNING = {
  /** Chance per landed cast, inside all the conditions, that the rare fish replaces the normal pick. */
  chance: 0.2,
  /** A trophy that stays outside the green zone for longer than this in one go slips away (fight code, core/catchBar.ts). */
  slipAfterMs: 2500,
  /** How long the show-off of a first catch lasts (real ms); the Pale One has 10 s, a new species 8 s. */
  showOffMs: 9000,
};

/** The ids of the places the rules are written for (the same strings as Location.id; core/data/locations imports nothing from here). */
export const LAKE_ID = 'quiet-lake';
export const RIVER_ID = 'river-bend';
export const QUARRY_ID = 'old-quarry';
export const SEA_ID = 'sea-pier';

/** The Ferry pike must land in the seam under the rope: the whole seam, 18 to 26 m (decided 2026-11-26, docs/RIVER_BEND.md section 5). */
export const FERRY_PIKE_BAND = { fromM: 18, toM: 26 } as const;

export const RARE_RULES: readonly RareRule[] = [
  {
    speciesId: 'goldenTench', placeId: LAKE_ID, weather: 'rain', times: ['dawn', 'dusk'], zone: 'deep', where: 'Deep water · rain · dawn or dusk',
  },
  {
    speciesId: 'mossback', placeId: LAKE_ID, weather: 'fog', baitId: 'corn', minDistanceM: 30, where: 'Far water, 30 m or more · fog · corn',
  },
  {
    speciesId: 'silverGhost', placeId: LAKE_ID, weather: 'sunny', hours: { from: 11, to: 13 }, zone: 'shallow', baitId: 'maggots', where: 'Shallow water · sunny · 11:00 to 13:00 · maggots',
  },
  // River bend (slice 25f). The bands are the river's own (`bandId`), so the lake's `zone` stays unset.
  {
    speciesId: 'lantern', placeId: RIVER_ID, weather: 'rain', times: ['night'], bandId: 'riffle', baitId: 'maggots', where: 'The riffle · rain · night · maggots',
  },
  {
    speciesId: 'barbelKing', placeId: RIVER_ID, weather: 'overcast', times: ['dawn', 'dusk'], bandId: 'pool', baitId: 'strip', where: 'The bend pool · overcast · dawn or dusk · fish strip',
  },
  {
    speciesId: 'ferryPike', placeId: RIVER_ID, weather: 'windy', times: ['day'], bandId: 'seam', minDistanceM: FERRY_PIKE_BAND.fromM, maxDistanceM: FERRY_PIKE_BAND.toM, where: 'Under the ferry rope, 18 to 26 m · windy · day',
  },
  // Old quarry (slice 35e). Bands are the quarry's own.
  {
    speciesId: 'oldCopper', placeId: QUARRY_ID, weather: 'overcast', times: ['dawn'], bandId: 'ledge', baitId: 'corn', where: 'The ledge · overcast · dawn · corn',
  },
  {
    speciesId: 'glassPike', placeId: QUARRY_ID, weather: 'sunny', times: ['day'], bandId: 'dropoff', sight: true, where: 'The drop-off · sunny · day · cast at a shadow',
  },
  {
    speciesId: 'miner', placeId: QUARRY_ID, weather: 'rain', times: ['night'], bandId: 'pit', baitId: 'strip', where: 'The pit · rain · night · fish strip',
  },
  // Sea pier (slice 51d, docs/SEA_PIER.md section 5). Bands are the sea's own; the tide is the one the player sees (core/tide.ts).
  {
    speciesId: 'harbourmaster', placeId: SEA_ID, weather: 'fog', times: ['night'], bandId: 'open', baitId: 'strip', where: 'Open sea · fog · night · fish strip',
  },
  {
    speciesId: 'silverKing', placeId: SEA_ID, weather: 'windy', tide: 'rising', bandId: 'surf', lure: true, where: 'The surf · windy · rising tide · a spinning lure',
  },
  {
    speciesId: 'oldFlat', placeId: SEA_ID, times: ['day'], tide: 'low', bandId: 'surf', baitId: 'lugworm', where: 'The surf · low tide · day · lugworm',
  },
];

/** The ids of all the trophies, in board order (the lake's three, then the river's, the quarry's and the sea's). */
export const TROPHY_IDS: readonly string[] = RARE_RULES.map((r) => r.speciesId);

/** The trophies that live at a place, in board order. */
export const trophyIdsAt = (placeId: string): string[] => RARE_RULES.filter((r) => r.placeId === placeId).map((r) => r.speciesId);

/**
 * Where the half-hints come through (the hint text itself is `Species.logHint`):
 * the golden tench in a bottle note (data/moments.ts), Old Mossback from Pajkel (here), the silver ghost on the notice board
 * (which lists every hint still unknown as a "rumour").
 */
export const PAJKEL_HINT_LINES: Record<string, readonly string[]> = {
  mossback: [
    'They say an old carp, green as the shore, comes out of the fog...',
    'Old carp in the fog, far out. A sweet bite, they say.',
    'Fog and corn, far out. Just saying.',
  ],
  // The river's (slice 25f): Pajkel hints at the Barbel King; the Lantern's and the Ferry pike's hints come on the notice board and in a paper boat.
  barbelKing: [
    'W. told me about an old king in the bend pool. White whiskers, he said.',
    "The old barbel eats at dawn or dusk, when the sky can't make up its mind.",
    'Overcast, dawn or dusk, the deep bend. And something that smells of fish.',
  ],
  ferryPike: [
    'Hear the rope? Something hunts under it when the wind shakes it.',
    'A pike under the ferry rope. Windy day, any bait, right under it.',
  ],
  // The quarry's (slice 35e): Pajkel hints at Old Copper and the Glass pike; the Miner's hint is on the quarry board's notice.
  oldCopper: [
    'Something copper patrols the ledge at first light. When the sky is grey.',
    'Grey dawn, the ledge, a bit of corn. Just saying.',
  ],
  glassPike: [
    'See a big shadow? Not every one is small.',
    'Bright day, the drop-off. Cast near the biggest shadow you can see.',
  ],
  // The sea's (slice 51d): Pajkel hints at Old Flat and the Silver King; the Harbourmaster's hint is on the sea board's notice and in the fog.
  oldFlat: [
    'Low tide, the wet sand, daylight. Something flat and the size of a door.',
    'Old flounder, low tide, day. They like a worm that was dug, not bought.',
  ],
  silverKing: [
    'Windy, and the water coming in? Something silver rides in with it.',
    'The surf, a rising tide, a gusty day. Bring the spinning rod.',
  ],
};

/** Which place Pajkel's idle hints belong to: each place hints at the one trophy he has a line for (until it is caught). */
export const PAJKEL_HINT_FISH: Record<string, readonly string[]> = { [LAKE_ID]: ['mossback'], [RIVER_ID]: ['barbelKing', 'ferryPike'], [QUARRY_ID]: ['oldCopper', 'glassPike'], [SEA_ID]: ['oldFlat', 'silverKing'] };

/**
 * The river's bottle note (slice 25f): the River bend has no bottle moment, so a paper boat that holds no worms may carry a folded hint
 * about a trophy not caught yet instead. Chance per such boat, and the card's title.
 */
export const BOAT_NOTE = { chance: 0.5, title: 'Paper boat note' };

/** Pajkel says a hint line now and then while idle: real ms between lines, shorter on the day with the matching weather. */
export const HINT_GAP_MS = { normal: { min: 150_000, max: 330_000 }, matching: { min: 50_000, max: 120_000 } };

export const TROPHY_TEXT = {
  firstLine: 'Mounted on the trophy board!',
  /** Pajkel's line at the first catch of each trophy (one bubble, wraps to two lines). */
  pajkelFirst: {
    goldenTench: 'A golden tench! It is real!',
    mossback: 'Old Mossback! I never believed it.',
    silverGhost: 'A silver ghost! Unreal, {player}.',
    lantern: 'The Lantern! The river lit up!',
    barbelKing: 'The Barbel King! Look at that moustache!',
    ferryPike: 'The ferry pike! It is real!',
    oldCopper: 'Old Copper! A coin with fins!',
    glassPike: 'The glass pike! I can see its ribs!',
    miner: 'The Miner! Its little lamp!',
    harbourmaster: 'The Harbourmaster! Look at that scar!',
    silverKing: 'The Silver King! It rode the tide!',
    oldFlat: 'Old Flat! It is a DOOR, {player}!',
  } as Record<string, string>,
  /** Said when a later catch of the same trophy is not bigger than the one on the board. */
  backInLake: 'Back into {water} it goes',
  /** The river board's title (slice 25f): the lake's stays 'Trophy board'. */
  riverBoardTitle: 'River trophies',
  /** The quarry board's title (slice 35e). */
  quarryBoardTitle: 'Quarry trophies',
  /** The sea board's title (slice 51d). */
  seaBoardTitle: 'Sea trophies',
  board: { title: 'Trophy board', empty: 'Nothing mounted yet.' },
};
