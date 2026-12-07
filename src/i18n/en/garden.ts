import type { Value } from '../types';

/**
 * English, area "garden" (slice 47): the glasshouse's own lines (the shop's item names still come from core/data/garden.ts through `fillText`).
 * The info line under the beds holds one line of about 34 characters; Pajkel's lines may take two.
 */
export const garden = {
  'garden.back': 'Back',
  'garden.hint': 'Tap a bed or a tool to tend',
  'garden.ripeN': { one: '{n} bed is ready to pick', other: '{n} beds are ready to pick' },
  'garden.dryN': { one: '{n} bed is thirsty', other: '{n} beds are thirsty' },
  'garden.growing': 'Growing. Come back later.',
  'garden.needSeeds': 'Out of seeds. The shop has more.',
  'garden.needCompost': 'Needs 2 compost. Cook, or buy some.',
  'garden.needFertiliser': 'No fertiliser. The shop has it.',
  'garden.nothing.hoe': 'No bed needs hoeing.',
  'garden.nothing.seeds': 'No bed needs seeds.',
  'garden.nothing.can': 'No bed needs water.',
  'garden.nothing.feed': 'Nothing to feed right now.',
  'garden.nothing.harvest': 'Nothing is ripe yet.',
  'garden.corn': '+{n} corn',
  'garden.worms': { one: '+{n} worm', other: '+{n} worms' },
  'garden.shopHeading': 'Garden',
  /** First visit and first harvest (Pajkel, two lines at most). */
  'garden.hello': '{companion}: Hoe, sow, water. Corn takes a day, worms half.',
  'garden.firstHarvest': '{companion}: Your own bait. {dog} approves.',
} satisfies Record<string, Value>;
