import type { Species } from './fish';

/**
 * Pajkel's kitchen (slice 40): the spices, the two ways to cook and each species' favourite spice. Tunable data, no logic (rules in core/cooking.ts).
 */

/** The eight jars (sea salt came with the Sea pier, slice 51b). `salt` is the "Salt & pepper" that comes free with the grill (and is also sold at the lake); the others are bought, by place. */
export type SpiceId = 'salt' | 'dill' | 'lemon' | 'garlic' | 'paprika' | 'juniper' | 'chilli' | 'seasalt';

/** The taste family of a spice: Pajkel's hint says which one a fish wants ("something sharper"). */
export type SpiceFamily = 'plain' | 'fresh' | 'warm' | 'sharp' | 'briny';

export interface Spice {
  id: SpiceId;
  name: string;
  /** The place whose shop sells it. */
  place: 'quiet-lake' | 'river-bend' | 'old-quarry' | 'sea-pier';
  /** Coins for one jar (`SPICE_JAR_USES` uses). */
  price: number;
  family: SpiceFamily;
  /** One line for the shop card. */
  effect: string;
}

/** One jar is this many uses (one dish each). */
export const SPICE_JAR_USES = 5;
/** The most uses of one spice she can hold (a hand-edited save cannot grow it). */
export const SPICE_MAX = 99;

export const SPICES: readonly Spice[] = [
  { id: 'salt', name: 'Salt & pepper', place: 'quiet-lake', price: 20, family: 'plain', effect: 'A plain classic for any fish' },
  { id: 'dill', name: 'Dill', place: 'quiet-lake', price: 45, family: 'fresh', effect: 'Fresh and green, for the grill and the smoker' },
  { id: 'lemon', name: 'Lemon', place: 'quiet-lake', price: 45, family: 'fresh', effect: 'A bright squeeze over the fish' },
  { id: 'garlic', name: 'Garlic', place: 'river-bend', price: 60, family: 'warm', effect: 'Warm and rich, a river favourite' },
  { id: 'paprika', name: 'Paprika', place: 'river-bend', price: 60, family: 'warm', effect: 'Sweet and red, a warm rub' },
  { id: 'juniper', name: 'Juniper', place: 'old-quarry', price: 80, family: 'sharp', effect: 'Sharp and piney, made for the smoker' },
  { id: 'chilli', name: 'Smoked chilli', place: 'old-quarry', price: 80, family: 'sharp', effect: 'Sharp and smoky with a bite' },
  { id: 'seasalt', name: 'Sea salt', place: 'sea-pier', price: 35, family: 'briny', effect: 'Coarse grey crystals from the shore, for the fish of the sea' },
];

export const SPICE_IDS: readonly SpiceId[] = SPICES.map((s) => s.id);
export const spiceById = (id: string | undefined): Spice | undefined => SPICES.find((s) => s.id === id);
export const isSpiceId = (v: unknown): v is SpiceId => typeof v === 'string' && SPICES.some((s) => s.id === v);

/** The word Pajkel uses for each family in his hint ("Eel wants something sharper, I think."). */
export const FAMILY_HINT: Record<SpiceFamily, string> = { plain: 'plainer', fresh: 'fresher', warm: 'warmer', sharp: 'sharper', briny: 'saltier' };

export type CookMethod = 'grill' | 'smoker';
export const COOK_METHODS: readonly CookMethod[] = ['grill', 'smoker'];
export const isMethod = (v: unknown): v is CookMethod => v === 'grill' || v === 'smoker';

/**
 * The two ways to cook. `minutes` is on the GAME clock (one in-game day = 20 real minutes, so the grill's 60 min is about 50 s and the smoker's
 * 240 min about 3 min 20 s). Price of a dish = fish price x (`mult` + a spice bonus).
 *
 * The multipliers are the spec's. Income is capped by `dailyLimit` instead of by value (decided 2026-11-29 after the economy sim: lower
 * multipliers made cooking barely worth it, uncapped it was +80 %). See docs/ECONOMY_SIM.md, "Pajkel's kitchen".
 */
export const COOK = {
  grill: { slots: 1, minutes: 60, mult: 1.5, verb: 'Grilled', name: 'Grill' },
  smoker: { slots: 2, minutes: 240, mult: 2.0, verb: 'Smoked', name: 'Smoker' },
  /** Any spice adds this to the multiplier; the species' favourite adds `favBonus` instead (not both). */
  spiceBonus: 0.4,
  favBonus: 1.0,
  /** Pajkel cooks at most this many dishes per method per in-game day (counted when cooking starts). */
  dailyLimit: 2,
  /** The most finished dishes she can hold, counting the ones still cooking. */
  maxDishes: 20,
  /** The third miss with the wrong spice: Pajkel gives the answer. */
  missesToReveal: 3,
} as const;

/** Each cookable species' favourite spice for the grill and for the smoker (never the free salt). */
export const FAVOURITES: Readonly<Record<string, Readonly<Record<CookMethod, SpiceId>>>> = {
  // Quiet Lake
  roach: { grill: 'lemon', smoker: 'dill' },
  rudd: { grill: 'dill', smoker: 'lemon' },
  bleak: { grill: 'lemon', smoker: 'paprika' },
  perch: { grill: 'lemon', smoker: 'garlic' },
  crucian: { grill: 'garlic', smoker: 'paprika' },
  eel: { grill: 'paprika', smoker: 'juniper' },
  ide: { grill: 'dill', smoker: 'garlic' },
  asp: { grill: 'lemon', smoker: 'chilli' },
  bream: { grill: 'garlic', smoker: 'paprika' },
  tench: { grill: 'dill', smoker: 'juniper' },
  carp: { grill: 'paprika', smoker: 'chilli' },
  pike: { grill: 'garlic', smoker: 'juniper' },
  zander: { grill: 'lemon', smoker: 'paprika' },
  burbot: { grill: 'garlic', smoker: 'juniper' },
  catfish: { grill: 'chilli', smoker: 'paprika' },
  // River bend
  trout: { grill: 'dill', smoker: 'juniper' },
  grayling: { grill: 'lemon', smoker: 'dill' },
  nase: { grill: 'garlic', smoker: 'paprika' },
  chub: { grill: 'paprika', smoker: 'garlic' },
  barbel: { grill: 'chilli', smoker: 'garlic' },
  vimba: { grill: 'dill', smoker: 'lemon' },
  // Old quarry
  orfe: { grill: 'lemon', smoker: 'juniper' },
  ruffe: { grill: 'garlic', smoker: 'chilli' },
  vendace: { grill: 'dill', smoker: 'chilli' },
  whitefish: { grill: 'lemon', smoker: 'juniper' },
  lamprey: { grill: 'chilli', smoker: 'juniper' },
  // Sea pier (slice 51b): sea salt is the favourite of five of the seven (smoked herring, smoked mackerel, grilled flounder, grilled garfish, grilled cod)
  herring: { grill: 'dill', smoker: 'seasalt' },
  mackerel: { grill: 'lemon', smoker: 'seasalt' },
  flounder: { grill: 'seasalt', smoker: 'dill' },
  garfish: { grill: 'seasalt', smoker: 'paprika' },
  seabass: { grill: 'lemon', smoker: 'garlic' },
  cod: { grill: 'seasalt', smoker: 'juniper' },
  conger: { grill: 'chilli', smoker: 'juniper' },
};

/** Can this species be cooked? Every ordinary fish; the trophies and the legendaries never. */
export const isCookable = (sp: Species | undefined): boolean => sp !== undefined && FAVOURITES[sp.id] !== undefined;

/** The favourite spice of a species for a method, or undefined for a fish that cannot be cooked. */
export const favouriteSpice = (speciesId: string, method: CookMethod): SpiceId | undefined => FAVOURITES[speciesId]?.[method];
