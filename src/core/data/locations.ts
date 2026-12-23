import type { AimRange } from '../casting';
import type { WaterFeature } from '../features';
import type { CompanionSpots, Location } from '../location';
import { RIVER_CURRENT } from '../current';
import { POOL_SPECIES } from './fish';
import { CAVE_ID } from './cave';
import { POND_ID } from './ice';
import { OLD_QUARRY_STOCK, QUIET_LAKE_STOCK, RIVER_BEND_STOCK, SEA_PIER_STOCK } from './shopStock';

/** The species that live at the River bend only (slice 25d): they never bite at Quiet Lake. */
const ANY_HOURS = ['dawn', 'day', 'dusk', 'night'] as const;
const RIVER_ONLY: readonly string[] = ['trout', 'grayling', 'nase', 'chub', 'barbel', 'vimba'];
/** The species that live at the Old quarry only (slice 35b). The burbot is shared with the lake. */
const QUARRY_ONLY: readonly string[] = ['orfe', 'ruffe', 'vendace', 'whitefish', 'lamprey'];
/** The species that live at the Sea pier only (slice 51b). The eel is shared with the lake. */
const SEA_ONLY: readonly string[] = ['herring', 'mackerel', 'flounder', 'garfish', 'seabass', 'cod', 'conger'];

/** Every fish that bites at the lake with the plain weight (the trophies and the legendary are rolled apart, see `specials`). */
const LAKE_FISH: Record<string, number> = Object.fromEntries(POOL_SPECIES.filter((s) => !RIVER_ONLY.includes(s.id) && !QUARRY_ONLY.includes(s.id) && !SEA_ONLY.includes(s.id)).map((s) => [s.id, 1]));

/** The companions' ground at Quiet Lake: what the behaviour had as constants before M2 groundwork B (a test keeps them equal). */
const QUIET_COMPANIONS: CompanionSpots = {
  paj: { x: 150, y: 406 },
  dog: { x: 178, y: 430 },
  pajDown: [{ x: 148, y: 440 }, { x: 148, y: 484 }],
  dogDown: [{ x: 178, y: 444 }, { x: 178, y: 486 }],
  grassY: 470,
  playPaj: { x: 112, y: 540 },
  playDog: { x: 140, y: 544 },
  carStand: { x: 34, y: 560 },
  carDog: { x: 60, y: 564 },
  fireKeepOff: { halfW: 22, below: 46, standX: 130 },
  // Pajkel at the grill (slice 40): left of it, clear of the lanes down from the dock; Bestia sits left of him, facing him.
  grill: { stand: { x: 188, y: 498 }, dogSit: { x: 162, y: 503 } },
  zigzag: { midX: 200, rightX: [240, 320], leftX: [90, 150], y: [508, 584], homeX: [100, 124], homeY: [548, 566] },
  // The stones are at x 93-115, y 460-472: he stands at their right, clear of the trophy board and campfire, and Bestia sits by the dock corner (she faces left, toward him).
  shore: {
    stand: { x: 122, y: 479 },
    dogSit: { x: 150, y: 484 },
    pajDockVia: { x: 140, y: 480 },
    dogDockVia: { x: 160, y: 488 },
    pajLane: { belowY: 488, y: 484, minX: 140 },
    dogVia: { x: 150, y: 489 },
  },
};

/** The aim of the open water (slice 35c at the quarry; slice 54 at the lake and the river): the thumb's x clamped to 30-330, the home column 256 is where a plain cast lands. */
const OPEN_AIM: AimRange = { minX: 30, maxX: 330, homeX: 256 };

/**
 * Quiet Lake's water features (slice 54). Screen x and metres; none touches the home column 256 +- 10, so a thumb straight ahead fishes the open water
 * as ever. The lake's pool is not exact: `weights` also let the named species bite here whatever their depth class (the tench in the lily pads).
 */
const LAKE_FEATURES: readonly WaterFeature[] = [
  { id: 'lilyPads', kind: 'lilyPads', shape: 'ellipse', x0: 12, x1: 116, fromM: 6, toM: 14, effect: { weights: { tench: 2, rudd: 2, crucian: 2 }, waitMul: 0.85 } },
  { id: 'reedBed', kind: 'reedBed', shape: 'ellipse', x0: 288, x1: 332, fromM: 4, toM: 12, effect: { weights: { pike: 2, perch: 2 } } },
  { id: 'sunkenLog', kind: 'sunkenLog', shape: 'box', x0: 128, x1: 214, fromM: 18, toM: 26, effect: { weights: { carp: 1.8, bream: 1.8, catfish: 1.8 }, snag: 0.05 } },
];

/**
 * The River bend's water features (slice 54). Their y follows the band's bend (`art/riverArt.bandBendY`) on screen. The gravel run brings the riffle's grayling
 * and trout up into the seam and the pool (`base`: their riffle weights), the boulder's eddy is slack water (the drift runs at half speed).
 */
const RIVER_FEATURES: readonly WaterFeature[] = [
  { id: 'boulderEddy', kind: 'boulderEddy', shape: 'ellipse', x0: 276, x1: 334, fromM: 14, toM: 22, effect: { weights: { chub: 2, barbel: 2 }, driftMul: 0.5 } },
  { id: 'willow', kind: 'willow', shape: 'ellipse', x0: 10, x1: 96, fromM: 6, toM: 12, effect: { weights: { chub: 1.8, trout: 1.8 } } },
  { id: 'gravelRun', kind: 'gravelRun', shape: 'box', x0: 122, x1: 224, fromM: 20, toM: 30, effect: { weights: { grayling: 1.8, trout: 1.8 }, base: { grayling: 1, trout: 1.2 } } },
];

export const QUIET_LAKE: Location = {
  id: 'quiet-lake',
  name: 'Quiet Lake',
  maxDistanceM: 40,
  zones: [
    { id: 'shallow', name: 'Shallow water', fromM: 0, toM: 15, fishZone: 'shallow' },
    { id: 'deep', name: 'Deep water', fromM: 15, toM: 40, fishZone: 'deep' },
  ],
  fishPool: { species: LAKE_FISH, specials: true },
  background: 'lake',
  spots: {
    dock: { x: 116, y: 358 },
    car: { x: 0, y: 500 },
    carHit: { x: 0, y: 494, w: 84, h: 58 },
    sign: { x: 276, y: 498 },
    crate: { x: 214, y: 458 },
    trophy: { x: 58, y: 492 },
    lantern: { x: 180, y: 388 },
    stones: { x: 93, y: 458 },
    camp: { tent: { x: 14, y: 494 }, pole: { x: 85, y: 447 }, fire: { x: 106, y: 497 }, bed: { x: 164, y: 421 }, sock: { x: 330, y: 496 }, grill: { x: 212, y: 498 }, smoker: { x: 242, y: 498 } },
    bowl: { x: 24, y: 553 },
    playArea: { x0: 100, x1: 322, y0: 500, y1: 554 },
    companions: QUIET_COMPANIONS,
  },
  momentsId: 'lake',
  checklistId: 'quiet-lake',
  storyPlaceId: 'quiet-lake',
  shop: QUIET_LAKE_STOCK,
  // Slice 54: the cast is aimed with the thumb, at the lily pads, the reeds and the sunken log.
  aim: OPEN_AIM,
  features: LAKE_FEATURES,
};

/**
 * The River bend (slice 25a, fish 25d). The river's own species live in the bands (RIVER_BEND.md sections 3 and 5): riffle = trout, grayling,
 * nase, barbel and the small chub (the chub is filler: no species may dominate a band); seam = chub, the asp, barbel, vimba; bend pool = barbel, the rare big chub, and perch
 * and pike as slow-water visitors. The weights are multipliers on the rarity weight (common 60, uncommon 30, rare 10). The art, the
 * current, the checklist, the story and the moments come in slices 25b-25g.
 */
export const RIVER_BEND: Location = {
  id: 'river-bend',
  name: 'River bend',
  maxDistanceM: 40,
  zones: [
    // The chub's size follows the water: the length roll is skewed small in the riffle (exponent 3) and big in the pool (exponent 1).
    { id: 'riffle', name: 'Riffle', fromM: 0, toM: 12, fishZone: 'shallow', fishPool: { nase: 0.5, trout: 1.2, grayling: 1, chub: 0.5, barbel: 0.6 }, sizeSkew: { chub: 3 } },
    { id: 'seam', name: 'Seam', fromM: 12, toM: 26, fishZone: 'shallow', fishPool: { chub: 0.5, asp: 3, barbel: 1, vimba: 1 } },
    { id: 'pool', name: 'Bend pool', fromM: 26, toM: 40, fishZone: 'deep', fishPool: { barbel: 1, chub: 0.3, perch: 0.8, pike: 0.8 }, sizeSkew: { chub: 1 }, times: { perch: ANY_HOURS, pike: ANY_HOURS } },
  ],
  // Which species live here at all (the keys; the weights are the bands' own). The trophies and the legendary of the lake do not.
  fishPool: { species: { nase: 1, trout: 1, grayling: 1, chub: 1, asp: 1, barbel: 1, vimba: 1, perch: 1, pike: 1 }, specials: true },
  background: 'river',
  // The river art (25b) kept the lake's near shore: landing, car, camp and the grass lawn stand where they did, so the companions walk the
  // same ground. Since slice 33 the skipping stones lie on the near bank here too (the same cluster left of the landing, below the river's
  // waterline) and Pajkel does the same pebble outing; a test checks every point is on land (not in the river, not in the hut), and that the
  // pebbles touch down on open river water only.
  spots: { ...QUIET_LAKE.spots, companions: QUIET_COMPANIONS },
  momentsId: 'river',
  checklistId: 'river-bend',
  storyPlaceId: 'river-bend',
  shop: RIVER_BEND_STOCK,
  current: RIVER_CURRENT,
  // Slice 54: aimed at the willow, the boulder's eddy and the gravel run; the drift starts from where the bobber landed.
  aim: OPEN_AIM,
  features: RIVER_FEATURES,
};

/**
 * The Old quarry (slice 35a, fish 35b; docs/OLD_QUARRY.md sections 2, 3 and 5). Clear water you look into: a pale ledge, the drop-off and the black pit.
 * Ledge = golden orfe, ruffe, perch, tench; drop-off = whitefish, vendace, perch, pike; the pit = whitefish, burbot, lamprey. The weights are multipliers on
 * the rarity weight (common 60, uncommon 30, rare 10; the burbot is rare, so it has x3 to weigh as much as an uncommon). `times` widen a shared species'
 * hours so every band bites at every hour (the pit's burbot also comes at dusk and its lamprey at dawn: something to catch at the edges of the day).
 * Slice 35d gave it a checklist, a story and moments; slice 35e its three trophies and the Ironjaw (`specials` on; the trophy board stands by the gate). The shelf stands where the dock stands.
 */
export const OLD_QUARRY: Location = {
  id: 'old-quarry',
  name: 'Old quarry',
  maxDistanceM: 40,
  zones: [
    { id: 'ledge', name: 'Ledge', fromM: 0, toM: 12, fishZone: 'shallow', fishPool: { orfe: 1, ruffe: 1, perch: 0.6, tench: 0.6 }, times: { tench: ['dawn', 'dusk', 'night'] } },
    { id: 'dropoff', name: 'Drop-off', fromM: 12, toM: 26, fishZone: 'deep', fishPool: { whitefish: 1, vendace: 1, perch: 0.8, pike: 0.5 }, times: { perch: ANY_HOURS, pike: ['day', 'dusk', 'night'] } },
    {
      id: 'pit', name: 'The pit', fromM: 26, toM: 40, fishZone: 'deep', fishPool: { whitefish: 1, burbot: 3, lamprey: 1 },
      // The pit's fish are bigger than the shallows' (a lower exponent rolls longer fish), and it bites at every hour.
      sizeSkew: { whitefish: 1.3, burbot: 1.4, lamprey: 1.5 },
      times: { whitefish: ['dawn', 'day', 'dusk'], burbot: ['dusk', 'night'], lamprey: ['dawn', 'night'] },
    },
  ],
  fishPool: { species: { orfe: 1, ruffe: 1, perch: 1, tench: 1, whitefish: 1, vendace: 1, pike: 1, burbot: 1, lamprey: 1 }, specials: true },
  background: 'quarry',
  // The trophy board (slice 35e) stands on the gravel by the rusted gate instead of by the car.
  spots: { ...QUIET_LAKE.spots, trophy: { x: 252, y: 454 }, companions: QUIET_COMPANIONS },
  // Slice 35d: its own moments, checklist "Deep Time" and chapters O1-O7.
  momentsId: 'quarry',
  checklistId: 'old-quarry',
  storyPlaceId: 'old-quarry',
  shop: OLD_QUARRY_STOCK,
  // Clear water (slice 35c): the cast is aimed with the thumb, and shadows cruise over the ledge and the drop-off (never the pit).
  aim: OPEN_AIM,
  shadowBands: ['ledge', 'dropoff'],
};

/**
 * The Sea pier (slice 51a place and tide, 51b fish; docs/SEA_PIER.md sections 2-5). Breathing water: the tide (core/tide.ts; its effects on the bites in core/seaTide.ts) and a long wooden pier.
 * The surf (0-12 m) breaks over sand: flounder and garfish (and sea bass while the tide rises, `SEA_TIDE.risingSurfPool`). The pier posts (12-26 m) stand in weedy water: mackerel by day, herring
 * at the edges of the day and at night, sea bass. The open sea (26-40 m) is deep and dark: cod, the conger eel (rare, so x1.2 gives it a share of the night), the lake's eel, and the herring and
 * mackerel that follow the shoals out. The weights are multipliers on the rarity weight (common 60, uncommon 30, rare 10). `times` widen a species' hours so every band bites at every hour (the
 * posts' herring also at night, the open sea's cod also at dawn). The tide adds to these pools while it is rising, high or low. The checklist "In Waves", the story S1-S4 and the moments came with 51c; its three trophies and the Other Angler came with 51d (`specials` on). The pier stands where the dock stands, so the companions' ground is the lake's and the bed, naps, bowl, stones and the pebble outing just work.
 */
export const SEA_PIER: Location = {
  id: 'sea-pier',
  name: 'Sea pier',
  maxDistanceM: 40,
  zones: [
    { id: 'surf', name: 'The surf', fromM: 0, toM: 12, fishZone: 'shallow', fishPool: { flounder: 1, garfish: 1.2 } },
    { id: 'posts', name: 'Pier posts', fromM: 12, toM: 26, fishZone: 'deep', fishPool: { mackerel: 1, herring: 1, seabass: 0.8 }, times: { herring: ['dawn', 'dusk', 'night'] } },
    {
      id: 'open', name: 'Open sea', fromM: 26, toM: 40, fishZone: 'deep', fishPool: { cod: 1, conger: 1.2, eel: 0.8, herring: 0.8, mackerel: 0.8 },
      // The open sea's fish are the big ones (a lower exponent rolls longer fish).
      sizeSkew: { cod: 1.3, conger: 1.3 },
      times: { cod: ['dawn', 'dusk', 'night'] },
    },
  ],
  fishPool: { species: { herring: 1, mackerel: 1, flounder: 1, garfish: 1, seabass: 1, cod: 1, conger: 1, eel: 1 }, specials: true },
  background: 'sea',
  spots: { ...QUIET_LAKE.spots, companions: QUIET_COMPANIONS },
  momentsId: 'sea',
  checklistId: 'sea-pier',
  storyPlaceId: 'sea-pier',
  shop: SEA_PIER_STOCK,
};

/**
 * The Frozen pond (slice 60): a SIDE place, open in winter only (core/pond.ts). It is deliberately not in `LOCATIONS`, which is the
 * ordered chain of story places: nothing that walks the story (checklists, the road's unlock order, chapters, "all fish", quests,
 * craving, mastery-page rewards) knows it exists. You fish it through a hole (core/iceFishing.ts), so it has no cast zones to speak of.
 */
export const FROZEN_POND: Location = {
  id: POND_ID,
  name: 'Frozen pond',
  maxDistanceM: 40,
  zones: [{ id: 'pond', name: 'Under the ice', fromM: 0, toM: 40, fishZone: 'deep' }],
  fishPool: { species: { perch: 1, ruffe: 1, vendace: 1, whitefish: 1, burbot: 1 }, exact: true, specials: true },
  background: 'pond',
  // No skipping stones on ice: the pebble outing is off.
  spots: { ...QUIET_LAKE.spots, stones: undefined, companions: { ...QUIET_COMPANIONS, shore: null } },
  momentsId: null,
  checklistId: null,
  storyPlaceId: null,
  shop: QUIET_LAKE_STOCK,
  ice: true,
};

export const LOCATIONS: readonly Location[] = [QUIET_LAKE, RIVER_BEND, OLD_QUARRY, SEA_PIER];
/**
 * The Underground lake (slice 61), the cave under the Old quarry: a side place entered at the ring of stones, only after the finale (core/cave.ts).
 * Plain cast and wait, a float only. The margin is in reach of any rod; the black water starts where the starter rod's last meters are.
 */
export const UNDERGROUND_LAKE: Location = {
  id: CAVE_ID,
  name: 'Underground lake',
  maxDistanceM: 40,
  zones: [
    { id: 'margin', name: 'The margin', fromM: 0, toM: 10, fishZone: 'shallow', fishPool: { blindCrucian: 1, glowGudgeon: 1 } },
    { id: 'black', name: 'The black water', fromM: 10, toM: 40, fishZone: 'deep', fishPool: { caveCatfish: 1, blindCrucian: 0.4 } },
  ],
  fishPool: { species: { blindCrucian: 1, glowGudgeon: 1, caveCatfish: 1 }, exact: true, specials: true },
  background: 'cave',
  spots: { ...QUIET_LAKE.spots, stones: undefined, companions: { ...QUIET_COMPANIONS, shore: null } },
  momentsId: null,
  checklistId: null,
  storyPlaceId: null,
  shop: FROZEN_POND.shop,
  cave: true,
};

/** Places off the story's road. */
export const SIDE_LOCATIONS: readonly Location[] = [FROZEN_POND, UNDERGROUND_LAKE];
export const ALL_LOCATIONS: readonly Location[] = [...LOCATIONS, ...SIDE_LOCATIONS];
export const isSidePlace = (id: string | undefined): boolean => SIDE_LOCATIONS.some((l) => l.id === id);

/** The place with that id, or Quiet Lake for anything unknown. */
export const locationById = (id: string | undefined): Location => ALL_LOCATIONS.find((l) => l.id === id) ?? QUIET_LAKE;

/** Size of the road-map picture in art pixels (slice 18); the pins below sit inside it. */
export const MAP_SIZE = { w: 150, h: 110 };

export interface MapPlace {
  id: string;
  name: string;
  /** One or two lines shown under the map when the place is selected. */
  blurb: string;
  /** `open` is a place she can fish now; `soon` shows a work-in-progress sign and "Coming soon". */
  status: 'open' | 'soon';
  /** Where the pin stands on the map picture (art pixels): the tip of the pin. */
  pin: { x: number; y: number };
}

/** The Frozen pond's pin (slice 60): a side place, shown on the map once she knows it. */
export const POND_MAP_PLACE: MapPlace = { id: POND_ID, name: 'Frozen pond', blurb: 'A small pond in the woods, under thick ice. One warm patch never freezes.', status: 'soon', pin: { x: 74, y: 30 } };

/** The places on the road map, in the order they are listed. Only Quiet Lake exists yet. */
export const MAP_PLACES: readonly MapPlace[] = [
  { id: QUIET_LAKE.id, name: 'Quiet Lake', blurb: 'Home. The fish know you here.', status: 'open', pin: { x: 34, y: 90 } },
  { id: 'river-bend', name: 'River bend', blurb: 'Moving water you read. An old ferry landing and a hut by the bank.', status: 'soon', pin: { x: 98, y: 64 } },
  { id: 'old-quarry', name: 'Old quarry', blurb: 'Deep, clear water. Something down there is waiting.', status: 'soon', pin: { x: 30, y: 50 } },
  { id: 'sea-pier', name: 'Sea pier', blurb: 'The gulls have opinions about your sandwich. Loud ones.', status: 'soon', pin: { x: 120, y: 26 } },
];
