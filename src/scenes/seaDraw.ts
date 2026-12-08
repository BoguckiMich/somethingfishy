import type Phaser from 'phaser';
import { PAL } from '../art/palette';
import { S } from '../art/seaArt';
import { multiply } from './fxMath';

/**
 * Small shared pieces of the Sea pier's pictures (slice 51c): a gull in flight and the wing beat that animates it. Used by the sea moments (scenes/SeaMomentsView.ts) and the S2 chapter
 * (scenes/StoryView.ts); the sea's own drifting gulls in scenes/SeaView.ts draw the same shape.
 */

/** Wing positions of a gull in flight as pixel offsets (x, y) in units of `size` px: up, level, down. */
const WINGS: readonly (readonly [number, number][])[] = [
  [[-3, -2], [-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1], [3, -2]],
  [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0]],
  [[-3, 1], [-2, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1]],
];

/** The wing for a beat clock in ms (a full beat every 360 ms: up, level, down, level). */
export const wingAt = (ms: number): 0 | 1 | 2 => [0, 1, 2, 1][Math.floor(Math.max(0, ms) / 90) % 4] as 0 | 1 | 2;

/** A gull in flight at (x, y), seen from the front: white with dark wing tips, one `size` px per art dot. */
export function drawGullFlying(g: Phaser.GameObjects.Graphics, x: number, y: number, wing: 0 | 1 | 2, size: number, tint: number, alpha: number): void {
  const white = multiply(PAL.white, tint);
  const tip = multiply(S.rock1, tint);
  for (const [dx, dy] of WINGS[wing]) {
    g.fillStyle(Math.abs(dx) === 3 ? tip : white, alpha).fillRect(Math.round(x + dx * size), Math.round(y + dy * size), size, size);
  }
}
