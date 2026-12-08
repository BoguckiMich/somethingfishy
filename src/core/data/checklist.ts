import type { QuestReward } from '../quests/quests';
import type { TideState } from '../tide';

/**
 * The Quiet Lake checklist "The Doorstep" (slice 20): bundles of slots Pajkel's road needs filled.
 * A slot wants a given species, a fish of a minimum star, or a payment of coins. Tunable data.
 */
export type ChecklistSlot =
  | { kind: 'species'; id: string }
  /** Any one of these species ("perch or pike"); `label` is what the slot says. */
  | { kind: 'anyOf'; ids: readonly string[]; label: string }
  | { kind: 'star'; min: 'silver' | 'gold' }
  /** A river fish with a story told by its catch (slice 25e): caught at dusk, while {dog} played fetch, or perfectly. `label` is what the slot says. */
  | { kind: 'tag'; tag: CatchTag; label: string }
  /** A fossil found at the Old quarry (slice 35d): shown, not handed in (she keeps it). `label` is what the slot says. */
  | { kind: 'fossil'; label: string }
  /** A rock-pool find tapped on the wet sand at the Sea pier (slice 51c): shown, not handed in, like a fossil. `label` is what the slot says. */
  | { kind: 'pool'; label: string }
  /** A sea catch made while the tide was in one of these states (slice 51c). `label` is what the slot says. */
  | { kind: 'tide'; states: readonly TideState[]; label: string }
  /** A fish of this star or better from one place (slice 51c: "Every Bottle Ends Here"). `place` is a Location id. `label` is what the slot says. */
  | { kind: 'starAt'; place: string; min: 'gold'; label: string }
  | { kind: 'coins'; amount: number };

/**
 * What a catch can carry (stored on the bag fish). The river's: caught at dusk, while Bestia played fetch, or perfectly (all three also need the
 * fish to come from the River bend). The quarry's (slice 35d): caught by day, between 01:00 and 05:00 ("warm"), or by casting at a shadow ("sight";
 * all three need a fish of the Old quarry).
 */
export type CatchTag = 'dusk' | 'fetch' | 'perfect' | 'day' | 'warm' | 'sight';

/** The tags a quarry catch carries (the rest belong to the river). */
export const QUARRY_TAGS: readonly CatchTag[] = ['day', 'warm', 'sight'];

export interface ChecklistBundle {
  id: string;
  name: string;
  /** One dim line under the name. */
  flavour: string;
  slots: readonly ChecklistSlot[];
  /** Paid once, when the last slot is filled. */
  reward: QuestReward;
}

const sp = (id: string): ChecklistSlot => ({ kind: 'species', id });

export const CHECKLIST_TITLE = 'The Doorstep';

const any = (label: string, ...ids: string[]): ChecklistSlot => ({ kind: 'anyOf', ids, label });
const tag = (t: CatchTag, label: string): ChecklistSlot => ({ kind: 'tag', tag: t, label });

export const CHECKLIST: readonly ChecklistBundle[] = [
  {
    id: 'dawn-chorus', name: 'Dawn Chorus', flavour: 'Early fish for early birds.',
    slots: [sp('roach'), sp('rudd'), sp('bleak')],
    reward: { coins: 60, worms: 0, bait: { id: 'corn', n: 10 } },
  },
  {
    id: 'night-shift', name: 'Night Shift', flavour: 'Things that bite after bedtime.',
    slots: [sp('eel'), sp('zander'), sp('catfish')],
    reward: { coins: 200, worms: 0, bait: { id: 'glow', n: 3 } },
  },
  {
    id: 'bottom-of-things', name: 'The Bottom of Things', flavour: 'Ask the ones who live down there.',
    slots: [sp('bream'), sp('tench'), sp('crucian'), sp('carp')],
    reward: { coins: 150, worms: 0, bait: { id: 'strip', n: 10 } },
  },
  {
    id: 'shiny-ones', name: 'Shiny Ones', flavour: "Show the lake you're serious.",
    slots: [{ kind: 'star', min: 'gold' }, { kind: 'star', min: 'gold' }, { kind: 'star', min: 'gold' }],
    reward: { coins: 300, worms: 0 },
  },
  {
    id: 'duck-tax', name: 'Duck Tax', flavour: 'For the duck. You know why.',
    slots: [sp('bleak')],
    reward: { coins: 0, worms: 5 },
  },
  {
    id: 'petrol', name: 'Petrol Money', flavour: "The car won't drive on vibes.",
    slots: [{ kind: 'coins', amount: 500 }],
    reward: { coins: 0, worms: 0 },
  },
];

/** The bundle the dev flag `&cl=done` leaves open. */
export const PETROL_ID = 'petrol';

/**
 * The River bend checklist "Against the Current" (slice 25e): STORY.md section 5 plus RIVER_BEND.md decision 7 (the sixth bundle,
 * a perfect catch at the river). Bundle ids are saved: never rename. Rewards are tuned like the lake's (coins, a pack of bait, worms).
 */
export const RIVER_CHECKLIST_TITLE = 'Against the Current';

export const RIVER_CHECKLIST: readonly ChecklistBundle[] = [
  {
    id: 'swift-water', name: 'Swift Water', flavour: 'Fish that never sit still.',
    slots: [sp('trout'), sp('grayling'), sp('chub')],
    reward: { coins: 150, worms: 0, bait: { id: 'maggots', n: 10 } },
  },
  {
    id: 'the-hunter', name: 'The Hunter', flavour: 'It hits the surface like a slap.',
    slots: [sp('asp'), any('perch or pike', 'perch', 'pike')],
    reward: { coins: 200, worms: 0, bait: { id: 'strip', n: 10 } },
  },
  {
    id: 'ferry-fare', name: 'Ferry Fare', flavour: 'W. always charged the fare. Even to fish.',
    slots: [{ kind: 'coins', amount: 800 }],
    reward: { coins: 0, worms: 0 },
  },
  {
    id: 'upstream-mail', name: 'Upstream Mail', flavour: 'The Ferryman works the evening shift.',
    slots: [tag('dusk', 'a dusk catch'), tag('dusk', 'a dusk catch'), tag('dusk', 'a dusk catch')],
    reward: { coins: 250, worms: 0, bait: { id: 'glow', n: 3 } },
  },
  {
    id: 'stick-for-the-road', name: 'A Stick for the Road', flavour: 'She has her priorities.',
    slots: [tag('fetch', 'a fish caught while {dog} fetches')],
    reward: { coins: 0, worms: 8 },
  },
  {
    id: 'ferrymans-toll', name: "Ferryman's Toll", flavour: 'Pay it with a perfect catch.',
    slots: [tag('perfect', 'a perfect river catch')],
    reward: { coins: 300, worms: 0 },
  },
];

/**
 * The Old quarry checklist "Deep Time" (slice 35d): STORY.md section 5 plus OLD_QUARRY.md section 8 (the two extra bundles). Bundle ids are saved: never rename.
 * Clear Water takes any three quarry fish caught by day (deviation: not three different species). Living Fossils wants the two odd catches of the pit.
 * Gate Key Fund never counts for the gear gates (those count the lake's bundles only).
 */
export const QUARRY_CHECKLIST_TITLE = 'Deep Time';

export const QUARRY_CHECKLIST: readonly ChecklistBundle[] = [
  {
    id: 'clear-water', name: 'Clear Water', flavour: 'If you can see them, they can see you.',
    slots: [tag('day', 'a daylight catch'), tag('day', 'a daylight catch'), tag('day', 'a daylight catch')],
    reward: { coins: 150, worms: 0, bait: { id: 'corn', n: 10 } },
  },
  {
    id: 'living-fossils', name: 'Living Fossils', flavour: 'Older than they look. Much older.',
    slots: [sp('burbot'), sp('lamprey')],
    reward: { coins: 250, worms: 0, bait: { id: 'strip', n: 10 } },
  },
  {
    id: 'warm-spring', name: 'Warm Spring', flavour: 'The water came up warm.',
    slots: [tag('warm', 'a catch at 01 to 05'), tag('warm', 'a catch at 01 to 05')],
    reward: { coins: 250, worms: 0, bait: { id: 'glow', n: 3 } },
  },
  {
    id: 'gate-key-fund', name: 'Gate Key Fund', flavour: 'Someone has to fix the gate properly.',
    slots: [{ kind: 'coins', amount: 1500 }],
    reward: { coins: 0, worms: 0 },
  },
  {
    id: 'sight-unseen', name: 'Sight Unseen', flavour: 'You saw it. It saw you. You won.',
    slots: [tag('sight', 'a shadow catch'), tag('sight', 'a shadow catch')],
    reward: { coins: 300, worms: 0 },
  },
  {
    id: 'rock-collection', name: 'Rock Collection', flavour: 'Two stones with a past. {dog} has plans for them.',
    slots: [{ kind: 'fossil', label: 'a fossil found' }, { kind: 'fossil', label: 'a fossil found' }],
    reward: { coins: 0, worms: 10 },
  },
];

/**
 * The Sea pier checklist "In Waves" (slice 51c): STORY.md section 5 plus SEA_PIER.md section 8 (Deep Water and Rock Pools). Bundle ids are saved: never rename.
 * Tide Table is three slots, a rising-tide catch, a high-tide catch and a falling-or-low one, so the three are always three different states (deviation: the spec says "any 3 different").
 * Lighthouse Oil never counts for the gear gates (those count their own place's bundles without it). Rock Pools shows the finds tapped at low tide (like the quarry's fossils).
 * Every Bottle Ends Here wants one gold-star fish from each of the four places (a fish carries its place: `river`, `quarry`, `sea`, else the lake).
 */
export const SEA_CHECKLIST_TITLE = 'In Waves';

export const SEA_CHECKLIST: readonly ChecklistBundle[] = [
  {
    id: 'tide-table', name: 'Tide Table', flavour: 'The sea keeps its own clock.',
    slots: [
      { kind: 'tide', states: ['rising'], label: 'a rising-tide catch' },
      { kind: 'tide', states: ['high'], label: 'a high-tide catch' },
      { kind: 'tide', states: ['falling', 'low'], label: 'a falling or low-tide catch' },
    ],
    reward: { coins: 200, worms: 0, bait: { id: 'strip', n: 10 } },
  },
  {
    id: 'gull-tax', name: 'Gull Tax', flavour: 'Pay them, or they take the chips.',
    slots: [sp('herring'), sp('herring')],
    reward: { coins: 150, worms: 0, bait: { id: 'maggots', n: 10 } },
  },
  {
    id: 'lighthouse-oil', name: 'Lighthouse Oil', flavour: "Keep the light on. Someone's watching it.",
    slots: [{ kind: 'coins', amount: 2500 }],
    reward: { coins: 0, worms: 0 },
  },
  {
    id: 'every-bottle', name: 'Every Bottle Ends Here', flavour: 'Bring a little of everywhere.',
    slots: [
      { kind: 'starAt', place: 'quiet-lake', min: 'gold', label: 'a gold fish from the lake' },
      { kind: 'starAt', place: 'river-bend', min: 'gold', label: 'a gold fish from the river' },
      { kind: 'starAt', place: 'old-quarry', min: 'gold', label: 'a gold fish from the quarry' },
      { kind: 'starAt', place: 'sea-pier', min: 'gold', label: 'a gold fish from the sea' },
    ],
    reward: { coins: 400, worms: 0, bait: { id: 'glow', n: 5 } },
  },
  {
    id: 'deep-water', name: 'Deep Water', flavour: 'The ones under the pier.',
    slots: [sp('cod'), sp('conger')],
    reward: { coins: 300, worms: 0, bait: { id: 'glow', n: 3 } },
  },
  {
    id: 'rock-pools', name: 'Rock Pools', flavour: '{dog} found a crab. The crab found {dog}.',
    slots: [{ kind: 'pool', label: 'a rock-pool find' }, { kind: 'pool', label: 'a rock-pool find' }, { kind: 'pool', label: 'a rock-pool find' }],
    reward: { coins: 0, worms: 10 },
  },
];

/** A place's checklist: what the panel is called, what the map button says, and its bundles. */
export interface PlaceChecklist {
  id: string;
  title: string;
  /** What the panel's header says (short enough to fit; the title shows in the line under it). */
  panelTitle: string;
  /** "Quiet Lake checklist" on the map and notice-board buttons. */
  label: string;
  bundles: readonly ChecklistBundle[];
}

export const CHECKLISTS: readonly PlaceChecklist[] = [
  { id: 'quiet-lake', title: CHECKLIST_TITLE, panelTitle: CHECKLIST_TITLE, label: 'Quiet Lake checklist', bundles: CHECKLIST },
  { id: 'river-bend', title: RIVER_CHECKLIST_TITLE, panelTitle: 'River checklist', label: 'River bend checklist', bundles: RIVER_CHECKLIST },
  { id: 'old-quarry', title: QUARRY_CHECKLIST_TITLE, panelTitle: 'Quarry checklist', label: 'Old quarry checklist', bundles: QUARRY_CHECKLIST },
  { id: 'sea-pier', title: SEA_CHECKLIST_TITLE, panelTitle: 'Sea checklist', label: 'Sea pier checklist', bundles: SEA_CHECKLIST },
];

/** The checklist of a place (Quiet Lake's for anything unknown). */
export const checklistFor = (place: string | undefined): PlaceChecklist => CHECKLISTS.find((c) => c.id === place) ?? CHECKLISTS[0];

/** Every bundle of every place (the saved state keeps one flat map, bundle ids are unique). */
export const ALL_BUNDLES: readonly ChecklistBundle[] = CHECKLISTS.flatMap((c) => c.bundles);
