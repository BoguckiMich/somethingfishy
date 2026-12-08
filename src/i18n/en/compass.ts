import type { Value } from '../types';

/**
 * English, area "compass": the story compass ("What's next"), and the bait box rounds (slice 42).
 * `{target}` (a place name) is a param of `compass.readyElsewhere`; `{n}` is the number word from `compass.numberWords`.
 */
export const compass = {
  /** What the player has to do for each chapter's milestone to be met (checked against `storyMilestones` and `STORY_TUNING`). */
  'compass.hint.Q1': 'Catch your first fish.',
  'compass.hint.Q2': 'Claim a job from the notice board.',
  // The deep zone starts at 15 m; the Bamboo Rod casts 14 m, the Fiberglass Rod 26 m.
  'compass.hint.Q3': 'Catch a fish in the deep water, past 15 m. The Fiberglass Rod reaches it.',
  'compass.hint.Q4': 'Stay out after dark, from 21:00. Or fill three bundles.',
  'compass.hint.Q5': 'Fill your first checklist bundle.',
  // The carbon rod is gated behind two finished bundles (GEAR_GATES).
  'compass.hint.Q6': 'Get the carbon rod. The shop sells it after two bundles.',
  'compass.hint.Q7': 'Fill five checklist bundles.',
  'compass.hint.R1': 'Drive to the River bend.',
  'compass.hint.R2': 'Catch a fish at the river.',
  'compass.hint.R3': 'Catch a fish in the seam, where fast water meets slow.',
  'compass.hint.R4': 'Fish the river at dusk. Or just keep fishing.',
  'compass.hint.R5': 'Fill a River bend bundle.',
  'compass.hint.R6': 'Finish the River bend checklist.',
  'compass.hint.O1': 'Drive to the Old quarry.',
  'compass.hint.O2': 'Catch a fish at the quarry.',
  'compass.hint.O3': 'Watch the cliff for a glint. Or just keep fishing.',
  'compass.hint.O4': 'Be at the quarry around noon (11:00-13:00). Or just keep fishing.',
  'compass.hint.O5': 'Fill a quarry bundle.',
  'compass.hint.O6': 'Fill a second quarry bundle.',
  'compass.hint.O7': 'Finish the quarry checklist.',
  'compass.hint.S1': 'Drive to the Sea pier.',
  'compass.hint.S2': 'Come back to the sea on another day. Or just keep fishing here.',
  'compass.hint.S3': 'Another day at the pier. Or just keep fishing.',
  'compass.hint.S4': 'Fill a sea checklist bundle.',
  'compass.hint.S5': 'Finish the sea checklist, then be at the pier at dawn (05:00-07:00).',

  'compass.title': "What's next",
  'compass.next': 'Next: ',
  'compass.readyHere': 'A sealed note is waiting here. Check the water or the notice board.',
  'compass.readyElsewhere': 'Something is waiting for you at {target}.',
  'compass.tomorrow': "W.'s notes drift in slowly: {n} a day. The next one comes tomorrow.",
  'compass.done': 'Every page here is read.',
  /** The sea once its checklist is done and the finale waits for the dawn (slice 51c, 51f). */
  'compass.seaDoneChecklist': 'The checklist is done. Now only the dawn.',
  /** The finale (slice 51f): the sea's last line once it is told (nothing ends: she keeps fishing), and the line while the dawn is here. */
  'compass.seaTold': 'The story is told. Nothing ends, though: the tide still comes in, the bottles still drift, the fish still bite. Keep fishing.',
  'compass.seaReady': 'The sea is awake. Watch the water.',
  'compass.quarryDone': 'The road ends at the sea. W. is waiting there.',
  /** The day's cap spelled out for the "tomorrow" line: index 0 = one. Beyond the list the digits are shown. */
  'compass.numberWords': ['one', 'two', 'three', 'four', 'five'],

  /** The daily bait box, in rounds of five. */
  'baitBox.day': 'Day {n} of {max}',
  'baitBox.topHint': 'Day 5: the big box. Tomorrow a new round starts.',
} satisfies Record<string, Value>;
