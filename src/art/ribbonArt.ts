import { sprite, type Sprite } from './pixelGrid';

/** The derby's small ribbons (slice 62b): a rosette with two tails; blue for first, red, gold, and green for taking part. */
const GRID = `
  ...kkkkk...
  .kkaaaaakk.
  .kaacccaak.
  kaacwwccaak
  kaacwcccaak
  kaacccccaak
  .kaacccaak.
  .kkaaaaakk.
  ..kakkkak..
  .kaak.kaak.
  .kak...kak.
  .kk.....kk.`;

const COLOURS = [0x4f79b8, 0xc4503a, 0xd8a53a, 0x6a9a48];

export const ribbonSprite = (place: number): Sprite => sprite(GRID, { k: 0x241a2e, a: COLOURS[Math.min(COLOURS.length, Math.max(1, place)) - 1], c: 0xf3e3bf, w: 0xfff8e8 });
