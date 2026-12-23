import type { Value } from '../types';
import { morningFind } from './morningFind';

/**
 * English, area "common": toasts, feeding Bestia, bags (A3 words pass + slices 25-36).
 * Placeholders: {player} {companion} {dog} {place} {water} from the text context, plus the call's params. See ../index.ts.
 */
export const common = {
  ...morningFind,
  'common.releasedBack': 'Released it back into {water}',
  /** The Ironjaw's noon window opens (slice 35e), once per session. */
  'common.noonToast': 'Something hums below...',
  /** The Other Angler's lantern window opens (slice 51d), once per session. */
  'common.lanternToast': 'A faint light, far out under the water...',
  'common.noPagesYet': 'No pages yet. Watch {water} for bottles and odd things.',
  'common.roadFixedLines': ['The road to the river is fixed.', '{companion} packs the car.', '{dog} packs a stick.'],
  'common.newRecord': 'New record!',
  'common.lineHintHold': 'Hold to reel · let go when it pulls',
  'common.lineHintLean': 'Slide your thumb against its pull',
  'common.newGearInShop': 'New gear in the shop!',
  'common.reelInForBait': 'Reel in to change bait',
  'common.reelInFirstStory': 'Reel in first to read the story',
  // Feeding Bestia (slice 30)
  'common.feedNoTreats': 'Out of treats. The shop has some.',
  'common.feedFull': "She's full. Look at that belly.",
  'common.feedAsleep': '{dog} is asleep.',
  'common.feedBedtime': 'Bedtime first.',
  'common.feedAfter': '{dog} can eat after this one.',
  'common.feedHeading': 'For {dog}',
  // Bags (slice 36)
  'common.bagWarnTitle': 'Bag is full',
  'common.bagWarnText': 'Any fish you catch now needs a swap or goes back.',
  'common.bagWarnSell': 'Sell at the shop',
  'common.bagWarnAnyway': 'Fish anyway',
  'common.bagsHeading': 'Bags',
  /** W.'s note on the River bend's notice board (there is no tappable hut note, so the board carries it; slice 32). */
  'common.spinNoteW': "Fast for trout and asp, slow for pike. They hit when you stop. Don't let it rest on the roots. - W.",
} satisfies Record<string, Value>;
