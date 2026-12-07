/** The weather dance (slice 46): three shop ingredients, one of each per dance. Tunable data; the rules are in core/dance.ts. */
export type DanceItemId = 'herbs' | 'owlFeather' | 'pineResin';

export interface DanceItem {
  /** Item id: the shop icon (art/shopIconArt.ts), the shop stock and the saved count use it. The name and the joke live in i18n (`dance.<id>.name`, `dance.<id>.effect`). */
  id: DanceItemId;
  /** Coins for one. */
  price: number;
}

/** About 1,000 coins for one dance (300 + 300 + 400). */
export const DANCE_ITEMS: readonly DanceItem[] = [
  { id: 'herbs', price: 300 },
  { id: 'owlFeather', price: 300 },
  { id: 'pineResin', price: 400 },
];

export const DANCE_ITEM_IDS: readonly DanceItemId[] = DANCE_ITEMS.map((i) => i.id);
export const isDanceItemId = (v: unknown): v is DanceItemId => typeof v === 'string' && DANCE_ITEMS.some((i) => i.id === v);
export const danceItemById = (id: string): DanceItem | undefined => DANCE_ITEMS.find((i) => i.id === id);

/** The most of one ingredient she can hold (a hand-edited save cannot grow it). */
export const DANCE_MAX = 99;

/** The dance itself, in real ms. */
export const DANCE_TIMING = {
  /** The whole dance; inputs are blocked for this long. */
  totalMs: 6000,
  /** The fire and the dancers fade in over this long, and out over the last `outMs`. */
  inMs: 500,
  outMs: 500,
  /** The weather crossfade (the usual 10 s one) starts this far into the dance. */
  flipAtMs: 5500,
  /** One lap round the fire. */
  lapMs: 1500,
  /** A drum thump every this long, and the moments of the two howls. */
  thumpMs: 500,
  howlsAtMs: [1800, 4200],
  /** How long the "Awooo!" shows. */
  howlTextMs: 900,
} as const;
