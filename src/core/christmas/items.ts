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
  /** Sold in the shop for this many coins, from `CLOTHES_FROM` on; the others are found. */
  price?: number;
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
  // Clothes for the whole year (sold in the shop); a hat takes the hat slot, so putting one on takes the Santa hat off.
  { id: 'strawHat', target: 'alex', slot: 'hat', price: 300 },
  { id: 'beret', target: 'alex', slot: 'hat', price: 300 },
  { id: 'flowerCrown', target: 'alex', slot: 'hat', price: 400 },
  { id: 'flannel', target: 'alex', slot: 'body', price: 450 },
  { id: 'sailorTee', target: 'alex', slot: 'body', price: 350 },
  { id: 'raincoat', target: 'alex', slot: 'body', price: 600 },
  { id: 'bucketHat', target: 'paj', slot: 'hat', price: 300 },
  { id: 'navyCap', target: 'paj', slot: 'hat', price: 250 },
  { id: 'lumberShirt', target: 'paj', slot: 'body', price: 450 },
  { id: 'oilskin', target: 'paj', slot: 'body', price: 600 },
  { id: 'blueBandana', target: 'dog', slot: 'neck', price: 200 },
  { id: 'bowTie', target: 'dog', slot: 'neck', price: 250 },
  { id: 'daisyCollar', target: 'dog', slot: 'neck', price: 300 },
];

/** The Pale Scale pendant (slice 51f): not a Christmas thing, so the advent calendar never gives it. */
export const PENDANT_ID = 'paleScale';

export const ITEM_IDS: readonly string[] = XMAS_ITEMS.map((i) => i.id);
export const itemById = (id: string): XmasItem | undefined => XMAS_ITEMS.find((i) => i.id === id);
export const itemsOf = (target: XmasTarget): XmasItem[] => XMAS_ITEMS.filter((i) => i.target === target);
/** The cosmetics the advent calendar can give (everything but the party hats). */
export const ADVENT_ITEM_IDS: readonly string[] = XMAS_ITEMS.filter((i) => !i.id.startsWith('party') && i.id !== PENDANT_ID && i.price === undefined).map((i) => i.id);

/** The clothes the shop sells, and the first day it does: the day after the Christmas season they were made to follow. */
export const CLOTHES: readonly (XmasItem & { price: number })[] = XMAS_ITEMS.filter((i): i is XmasItem & { price: number } => i.price !== undefined);
export const CLOTHES_FROM = '2027-01-07';
export const clothesOnSale = (today: string): boolean => today >= CLOTHES_FROM;
