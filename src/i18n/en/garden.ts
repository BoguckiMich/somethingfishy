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
  'garden.needCompost': 'Not enough compost. Cook, or buy some.',
  'garden.needFishFood': 'No fish food. The shop has it.',
  'garden.needFertiliser': 'No fertiliser. The shop has it.',
  'garden.nothing.hoe': 'No bed needs hoeing.',
  'garden.nothing.seeds': 'No bed needs seeds.',
  'garden.nothing.can': 'No bed needs water.',
  'garden.nothing.feed': 'Nothing to feed right now.',
  'garden.nothing.harvest': 'Nothing is ripe yet.',
  'garden.corn': '+{n} corn',
  'garden.worms': { one: '+{n} worm', other: '+{n} worms' },
  'garden.maggots': { one: '+{n} maggot', other: '+{n} maggots' },
  'garden.live': '+{n} live bait',
  'garden.shopHeading': 'Garden',
  /** The bait farm (slice 49): the second bay, the beds for sale, the tank's pick card. */
  'garden.bay': 'Bay {n}/{max}',
  'garden.kind.flybox': 'Fly box',
  'garden.kind.tank': 'Live-bait tank',
  'garden.forSale': '{name}: {price} coins',
  'garden.buyAsk': '{name}: {price} coins. Tap again to buy.',
  'garden.bought.flybox': 'The fly box is yours.',
  'garden.bought.tank': 'The live-bait tank is yours.',
  'garden.otherBay': 'Bay {n} needs you',
  'garden.needCoins': 'Need {n} more coins.',
  'garden.tankNeedsFish': 'Put two small fish in: roach, rudd or bleak.',
  'garden.noSmallFish': 'The tank wants 2 roach, rudd or bleak from the bag.',
  'garden.fishIn': 'Two fish swim in. They stay for good.',
  'garden.pickTitle': 'Fish for the tank',
  'garden.pickHint': 'Pick two small fish. They stay in the tank and breed.',
  'garden.pickCount': '{n} of 2 picked',
  'garden.pickGo': 'Put them in',
  /** First visit and first harvest (Pajkel, two lines at most). */
  'garden.hello': '{companion}: Hoe, sow, water. Corn takes a day, worms half.',
  'garden.firstMaggots': "{player}, they're wriggling. That's the good news.",
  'garden.firstLive': '{companion}: Tiny fish, big appetites. The pike will love these.',
  'garden.firstHarvest': '{companion}: Your own bait. {dog} approves.',
} satisfies Record<string, Value>;
