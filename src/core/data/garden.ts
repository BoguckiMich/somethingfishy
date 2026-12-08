/**
 * The glasshouse (slice 47): the beds, the crops and what the shop sells for them. Pure data; the rules are in core/garden.ts.
 * A bed kind is a recipe: the prep steps (tools, in order, some use up stock), the growing stages (each needs one watering and some
 * game minutes) and what the harvest gives. A new kind (the maggot fly box and the live-bait tank, slice 49) is one more entry here.
 */
/** `fish` is not a tool-bar tool: it is the tank's "put two small fish in" step, done from the bag with a pick card. */
export type GardenTool = 'hoe' | 'seeds' | 'can' | 'feed' | 'harvest' | 'fish';
/** Things the garden uses up: the seed packet, the fertiliser, the compost (from Pajkel's kitchen scraps or the shop) and the fish food of the tank. */
export type GardenItemId = 'seeds' | 'fertiliser' | 'compost' | 'fishfood';
export type BedKindId = 'corn' | 'worms' | 'flybox' | 'tank';

export interface PrepStep {
  tool: GardenTool;
  /** Used up when the step is done. */
  use?: { item: GardenItemId; n: number };
}

export interface BedKind {
  id: BedKindId;
  name: string;
  /** How the glasshouse lays it out: a small `plot` (two to a row), a wide `box` (a row of its own) or the tall `tank` (a row of its own, taller). */
  layout: 'plot' | 'box' | 'tank';
  /** Done in order before anything grows: corn is hoed and then sown, the worm bed gets compost. */
  prep: readonly PrepStep[];
  /** The growing stages, each needing one watering; the picture follows them. After the last one the bed is ripe. */
  stages: readonly { name: string; minutes: number }[];
  /** What a harvest gives: this bait (a bait id of core/data/baits, `worm` = worms), `min`..`max` of it. */
  yield: { bait: string; min: number; max: number };
  /** After a harvest the bed starts again at this prep step instead of the first (the tank keeps its fish: it only wants feeding). */
  restart?: number;
  /** An extra bed she buys inside the glasshouse (slice 49), once, for this many coins. Absent = one of the starter beds. */
  price?: number;
  /** Fertiliser once per crop: the harvest gives `yieldMult` times as much. Absent = no fertiliser for this kind. */
  fertiliser?: { yieldMult: number };
}

export const BED_KINDS: readonly BedKind[] = [
  {
    id: 'corn',
    name: 'Corn plot',
    layout: 'plot',
    prep: [{ tool: 'hoe' }, { tool: 'seeds', use: { item: 'seeds', n: 1 } }],
    // Three growing stages of 8 game hours: one crop is one game day if she waters it each time.
    stages: [
      { name: 'Seedling', minutes: 480 },
      { name: 'Young corn', minutes: 480 },
      { name: 'Tall corn', minutes: 480 },
    ],
    yield: { bait: 'corn', min: 8, max: 12 },
    fertiliser: { yieldMult: 1.5 },
  },
  {
    id: 'worms',
    name: 'Worm bed',
    layout: 'box',
    prep: [{ tool: 'feed', use: { item: 'compost', n: 2 } }],
    // Two stages of 6 game hours: half a game day.
    stages: [
      { name: 'Settling in', minutes: 360 },
      { name: 'Wriggling', minutes: 360 },
    ],
    yield: { bait: 'worm', min: 10, max: 20 },
  },
  {
    id: 'flybox',
    name: 'Fly box',
    layout: 'box',
    price: 400,
    // Fish scraps (compost) go in under the mesh lid; the flies do the rest.
    prep: [{ tool: 'feed', use: { item: 'compost', n: 3 } }],
    // Two stages of 5 game hours: ten hours from scraps to maggots, so about one a day.
    stages: [
      { name: 'Eggs', minutes: 300 },
      { name: 'Wriggling', minutes: 300 },
    ],
    yield: { bait: 'maggots', min: 10, max: 15 },
  },
  {
    id: 'tank',
    name: 'Live-bait tank',
    layout: 'tank',
    price: 800,
    // Two small fish from her bag (kept in the tank for good), then fish food each round; the breeding takes two stages of 8 game hours.
    prep: [{ tool: 'fish' }, { tool: 'feed', use: { item: 'fishfood', n: 2 } }],
    restart: 1,
    stages: [
      { name: 'Spawning', minutes: 480 },
      { name: 'Growing', minutes: 480 },
    ],
    yield: { bait: 'live', min: 5, max: 8 },
  },
];

export const bedKindById = (id: string): BedKind | undefined => BED_KINDS.find((k) => k.id === id);

/** The beds she starts with, in the order the glasshouse lays them out. */
export const STARTER_BEDS: readonly BedKindId[] = ['corn', 'corn', 'corn', 'corn', 'worms'];

/** What she gets with the glasshouse so the first day is not a shopping trip. */
/** The extra beds she can buy inside the glasshouse (slice 49), cheapest first. */
export const EXTRA_BEDS: readonly BedKind[] = BED_KINDS.filter((k) => k.price !== undefined).sort((a, b) => a.price! - b.price!);
/** The fish the tank takes (small ones only) and how many start it. */
export const TANK_FISH: readonly string[] = ['roach', 'rudd', 'bleak'];
export const TANK_START_FISH = 2;

export const GLASSHOUSE_GIFT: Readonly<Partial<Record<GardenItemId, number>>> = { seeds: 4, compost: 2 };

/** One shop item of the garden: bought in packs. */
export interface GardenItem {
  id: GardenItemId;
  name: string;
  pack: number;
  price: number;
  effect: string;
}

export const GARDEN_ITEMS: readonly GardenItem[] = [
  { id: 'seeds', name: 'Corn seeds', pack: 5, price: 10, effect: 'One seed grows one corn plot' },
  { id: 'fertiliser', name: 'Fertiliser', pack: 5, price: 20, effect: 'Once per crop: half again as much corn' },
  { id: 'compost', name: 'Compost', pack: 4, price: 16, effect: 'Two make a worm bed, three a fly box. {companion} saves scraps too' },
  { id: 'fishfood', name: 'Fish food', pack: 5, price: 12, effect: 'Two feed the live-bait tank for a round' },
];
export const GARDEN_ITEM_IDS: readonly GardenItemId[] = GARDEN_ITEMS.map((i) => i.id);
export const gardenItemById = (id: string): GardenItem | undefined => GARDEN_ITEMS.find((i) => i.id === id);

/** One more of each of these per dish Pajkel cooks (the fish scraps go in the compost). */
export const SCRAPS_PER_DISH = 1;
/** Most of one garden item she can carry. */
export const GARDEN_STOCK_MAX = 99;
