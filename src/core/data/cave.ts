/** The Underground lake (slice 61): the cave under the Old quarry, opened by the finale. Tunable data; the rules are in core/cave.ts. */

export const CAVE_ID = 'underground-lake';

/** The Firstborn, the Pale One's much older sibling. It rises at night (game clock) to something that glows, once a night at most. */
export const FIRSTBORN = {
  speciesId: 'firstborn',
  placeId: CAVE_ID,
  /** The band it lives in (the cave's far one). */
  bandId: 'black',
  minDistanceM: 10,
  /** The bait that calls it. */
  baitId: 'glow',
  /** Chance per qualifying cast. */
  chance: 0.3,
} as const;

/** The mushrooms: once a night they give up glow bait, so the Firstborn never depends on the daily box. */
export const GLOW_PICK = {
  give: 2,
  /** Only while she carries fewer than this. */
  below: 3,
} as const;
