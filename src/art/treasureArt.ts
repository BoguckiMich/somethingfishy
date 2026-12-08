import { PAL } from './palette';
import { sprite, type Sprite } from './pixelGrid';

/**
 * The treasure chest (slice 53), 16 x 16, closed and open, pure. A small wooden chest with two gold straps and a lock; open, the lid stands up behind it,
 * the inside is dark and full of coins that catch the light. */

const COLORS = { o: PAL.outline, W: PAL.woodLight, w: PAL.wood, d: PAL.woodDark, y: PAL.woodDeep, g: PAL.gold, G: PAL.strawDark, h: PAL.strawLight, s: PAL.white, k: PAL.outline };

export const CHEST_CLOSED_ROWS: readonly string[] = [
  '................',
  '................',
  '................',
  '..oooooooooooo..',
  '.oWWWWWWWWWWWWo.',
  '.oWgGWWWWWWgGWo.',
  '.oWgGwwwwwwgGwo.',
  '.oooooooooooooo.',
  '.oWgGWWhhWWgGWo.',
  '.owgGwwhkwwgGwo.',
  '.owgGwwwwwwgGwo.',
  '.owgGwwwwwwgGwo.',
  '.odgGddddddgGdo.',
  '.oooooooooooooo.',
  '................',
  '................',
];

export const CHEST_OPEN_ROWS: readonly string[] = [
  '.......s........',
  '.....s....s.....',
  '..oooooooooooo..',
  '.oWWWWWWWWWWWWo.',
  '.oWgGWWWWWWgGWo.',
  '.odgGddddddgGdo.',
  '.oooooooooooooo.',
  '.oyyyyyyyyyyyyo.',
  '.oyghgshgsghgyo.',
  '.owgGwwwwwwgGwo.',
  '.owgGwwwwwwgGwo.',
  '.owgGwwwwwwgGwo.',
  '.odgGddddddgGdo.',
  '.oooooooooooooo.',
  '................',
  '................',
];

let closed: Sprite | undefined;
let open: Sprite | undefined;

/** The chest, closed or open (built once). */
export function chestSprite(isOpen: boolean): Sprite {
  if (isOpen) return (open ??= sprite(CHEST_OPEN_ROWS.join('\n'), COLORS));
  return (closed ??= sprite(CHEST_CLOSED_ROWS.join('\n'), COLORS));
}
