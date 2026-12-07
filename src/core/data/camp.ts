/** The camp items on the grass by the car (GAME_DESIGN section 5, Pacing rework, slice 23e). A coin sink, for sale from the start. Rules live in core/camp.ts. */
export type CampId = 'campfire' | 'deckchair' | 'dogbed' | 'tent' | 'lights' | 'windsock' | 'grill' | 'smoker' | 'glasshouse';

export interface CampItem {
  /** Item id: the shop icon (art/shopIconArt.ts), the scene sprite (art/campArt.ts) and the saved list use it. */
  id: CampId;
  name: string;
  price: number;
  /** One line for the shop card, honest about what it does. */
  effect: string;
}

/** In shop order (the saved list is kept in this order too). */
export const CAMP_ITEMS: readonly CampItem[] = [
  { id: 'campfire', name: 'Campfire', price: 1200, effect: 'Crackles by the car, glows at dusk and night' },
  { id: 'deckchair', name: 'Deck chair for {companion}', price: 900, effect: 'A striped chair for {companion} on the dock' },
  { id: 'dogbed', name: "{dog}'s bed", price: 1500, effect: 'A bed for {dog} on the dock' },
  { id: 'tent', name: 'Tent', price: 2250, effect: 'A small tent by the car' },
  { id: 'lights', name: 'String lights', price: 1800, effect: 'Coloured lights that glow at night' },
  { id: 'windsock', name: 'Windsock', price: 600, effect: "Shows the wind: limp, half or full" },
  // Pajkel's kitchen (slice 40): cook fish from the bag for more coins. The grill comes with a free jar of salt & pepper.
  { id: 'grill', name: 'Grill', price: 1400, effect: 'Cooks one fish in an hour. Comes with salt & pepper' },
  { id: 'smoker', name: 'Smoker', price: 2600, effect: 'Smokes two fish at once, slowly. Worth more' },
  // The glasshouse (slice 47): no picture at the camp; a button in the top right corner of the lake opens it, at every place.
  { id: 'glasshouse', name: 'Glasshouse', price: 1500, effect: 'Grow corn and worms. Opens from a button, top right' },
];

export const CAMP_IDS: readonly CampId[] = CAMP_ITEMS.map((c) => c.id);
export const campItemById = (id: string): CampItem | undefined => CAMP_ITEMS.find((c) => c.id === id);
