/**
 * Slice 42 strings (story compass, bait box rounds, the Sea pier wall): one block so the i18n migration can move them together.
 * Plain English with placeholders; resolve with `tr()` from ./en (`{player} {companion} {dog} {place} {water}`).
 * `{target}` (a place name) and `{n}` (a number word) are filled by `compassLine`, not by `tr()`.
 */

/** What the player has to do for each chapter's milestone to be met (checked against `storyMilestones` and `STORY_TUNING`). */
export const COMPASS_HINTS: Record<string, string> = {
  Q1: 'Catch your first fish.',
  Q2: 'Claim a job from the notice board.',
  // The deep zone starts at 15 m; the Bamboo Rod casts 14 m, the Fiberglass Rod 26 m.
  Q3: 'Catch a fish in the deep water, past 15 m. The Fiberglass Rod reaches it.',
  Q4: 'Stay out after dark, from 21:00. Or fill three bundles.',
  Q5: 'Fill your first checklist bundle.',
  // The carbon rod is gated behind two finished bundles (GEAR_GATES).
  Q6: 'Get the carbon rod. The shop sells it after two bundles.',
  Q7: 'Fill five checklist bundles.',
  R1: 'Drive to the River bend.',
  R2: 'Catch a fish at the river.',
  R3: 'Catch a fish in the seam, where fast water meets slow.',
  R4: 'Fish the river at dusk. Or just keep fishing.',
  R5: 'Fill a River bend bundle.',
  R6: 'Finish the River bend checklist.',
  O1: 'Drive to the Old quarry.',
  O2: 'Catch a fish at the quarry.',
  O3: 'Watch the cliff for a glint. Or just keep fishing.',
  O4: 'Be at the quarry around noon (11:00-13:00). Or just keep fishing.',
  O5: 'Fill a quarry bundle.',
  O6: 'Fill a second quarry bundle.',
  O7: 'Finish the quarry checklist.',
};

export const COMPASS_TEXT = {
  title: "What's next",
  nextPrefix: 'Next: ',
  readyHere: 'A sealed note is waiting here. Check the water or the notice board.',
  readyElsewhere: 'Something is waiting for you at {target}.',
  tomorrow: "W.'s notes drift in slowly: {n} a day. The next one comes tomorrow.",
  done: 'Every page here is read.',
  quarryDone: 'The road ends at the sea. W. is waiting there. (Coming in a later update.)',
} as const;

/** The day's cap spelled out for the "tomorrow" line. */
export const NUMBER_WORDS: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };

/** Pajkel's new lines (ids are saved in the story queue; bubbles stay at 40 characters or less). */
export const COMPASS_STORY_LINES: Record<string, string> = {
  /** Said once per real date when the next chapter is ready but today's cap is reached. */
  capToday: 'Enough mystery for today. Tomorrow!',
  /** After R5 ("Odd fish aren't really fish..."). */
  r5: 'Dreams? I dream about sandwiches.',
  /** After O6 ("It's lonely."). */
  o6: 'Lonely. Huh. Leave it a sandwich?',
};

/** The daily bait box, now in rounds of five. */
export const BAIT_BOX_TEXT = {
  day: 'Day {n} of {max}',
  topHint: 'Day 5: the big box. Tomorrow a new round starts.',
} as const;

/** The Sea pier on the road map once the quarry checklist is done: no longer a dead end. */
export const SEA_PIER_TEXT = {
  status: 'Next trip',
  blurbEnd: 'The road to the sea opens in a later update.',
} as const;
