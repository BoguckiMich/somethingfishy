import type { Value } from '../types';

/**
 * English, area "pond" (slice 60): the Frozen pond. Pajkel's bubbles are 40 characters or fewer. The `pond.hint.*` lines are his
 * hints about the Frostjaw: its hour, its depth and how it takes the bait.
 */
export const pond = {
  'pond.tab': 'Pond',
  'pond.idle': 'Tap a hole to fish',
  'pond.lower': 'Hold to lower · tap to jig',
  'pond.pullUp': 'Pull up',
  'pond.band.under': 'Under the ice',
  'pond.band.middle': 'Half way down',
  'pond.band.bottom': 'On the bottom',
  'pond.boardTitle': 'Pond trophies',
  'pond.map.thawed': 'No ice until winter.',
  'pond.map.winterOnly': 'Winter only',
  'pond.map.frozenTag': 'Frozen in winter',
  'pond.map.buy': 'Buy ice drill ({n} coins)',
  'pond.map.needDrill': 'You need an ice drill to fish it.',
  'pond.map.needCoins': 'Not enough coins',
  'pond.drillBought': 'Ice drill bought!',
  'pond.arrive': 'Three holes. My toes: zero.',
  'pond.jigLine': 'Little taps. Fish are nosy, not brave.',
  'pond.spooked': 'Gently! You are scaring the neighbours.',
  'pond.thawed': 'Ice is gone. Back to our lake.',
  'pond.hint': ['A big shadow. Only after dark.', 'It likes a bait that dances. Gently.', 'Half way down. Not the bottom.', 'Icy teeth. I saw them. Probably.'],
  'pond.caught': 'That fish has frost on its FACE.',
  'pond.chat': ['My snowman needs a hat. Or a job.', 'Thermos: the real legend.', 'That patch never freezes. Odd.', '{dog}, stop eating the snow.'],
} satisfies Record<string, Value>;
