/**
 * The Christmas cosmetics (slice 48): what can be worn, on whom, and which of them exclude each other.
 * Pure data. The pictures are drawn by `src/art/xmasArt.ts`; the names are i18n keys `xmas.item.<id>`.
 */
export type XmasTarget = 'alex' | 'paj' | 'dog' | 'car' | 'camp';
export const XMAS_TARGETS: readonly XmasTarget[] = ['alex', 'paj', 'dog', 'car', 'camp'];

/** Two items of the same target and slot cannot be worn together (a hat replaces a hat). Camp and car things each have their own slot. */
export interface XmasItem {
  id: string;
  target: XmasTarget;
  slot: string;
}

export const XMAS_ITEMS: readonly XmasItem[] = [
  { id: 'santaHat', target: 'alex', slot: 'hat' },
  { id: 'sweater', target: 'alex', slot: 'body' },
  { id: 'scarf', target: 'alex', slot: 'neck' },
  { id: 'elfHat', target: 'paj', slot: 'hat' },
  { id: 'uglySweater', target: 'paj', slot: 'body' },
  { id: 'antlers', target: 'dog', slot: 'hat' },
  { id: 'bandana', target: 'dog', slot: 'neck' },
  { id: 'wreath', target: 'car', slot: 'front' },
  { id: 'carLights', target: 'car', slot: 'lights' },
  { id: 'tree', target: 'camp', slot: 'tree' },
  { id: 'campLights', target: 'camp', slot: 'lights' },
  { id: 'snowman', target: 'camp', slot: 'snowman' },
  // The birthday party hats (kept in the wardrobe by the birthday person): they take the hat slot.
  { id: 'partyAlex', target: 'alex', slot: 'hat' },
  { id: 'partyPajkel', target: 'paj', slot: 'hat' },
  // The finale's gift (slice 51f): given by the story, worn all year. Its own slot, so it hangs under a scarf.
  { id: 'paleScale', target: 'alex', slot: 'pendant' },
];

/** The Pale Scale pendant (slice 51f): not a Christmas thing, so the advent calendar never gives it. */
export const PENDANT_ID = 'paleScale';

export const ITEM_IDS: readonly string[] = XMAS_ITEMS.map((i) => i.id);
export const itemById = (id: string): XmasItem | undefined => XMAS_ITEMS.find((i) => i.id === id);
export const itemsOf = (target: XmasTarget): XmasItem[] => XMAS_ITEMS.filter((i) => i.target === target);
/** The cosmetics the advent calendar can give (everything but the party hats). */
export const ADVENT_ITEM_IDS: readonly string[] = XMAS_ITEMS.filter((i) => !i.id.startsWith('party') && i.id !== PENDANT_ID).map((i) => i.id);
