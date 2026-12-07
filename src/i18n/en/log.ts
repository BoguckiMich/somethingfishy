import type { Value } from '../types';

/** English, area "log": the fish log's filter chips, mastery and the rod line (slice 45). Pajkel's mastery lines are in "pajkel". */
export const log = {
  // The filter chips under the place tabs.
  'log.filterAll': 'All',
  'log.filterMissing': 'Missing',
  'log.filterNow': 'Now',
  'log.emptyNow': 'Nothing bites here right now. Try another time of day.',
  'log.emptyMissing': 'Every fish here is in the log!',
  // Mastery: the page counter, the card line (a gold star picture sits between the words) and the Prev / Next buttons.
  'log.crowns': 'Crowns {n}/{m}',
  'log.mastered': 'Mastered',
  'log.masteryHead': 'Mastery:',
  'log.masteryGoldDone': 'gold done',
  'log.masteryGoldTodo': 'gold needed',
  'log.masteryCaught': '{n}/{m} caught',
  'log.rodTooShort': "Your rod doesn't reach that far yet.",
  'log.back': 'Back',
  'log.prev': 'Prev',
  'log.next': 'Next',
} satisfies Record<string, Value>;
