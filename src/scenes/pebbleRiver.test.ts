import { describe, expect, it } from 'vitest';
import { farShoreY, onOpenWater, rightBankEdge, riverWaterline } from '../art/riverArt';
import { RIVER_BEND } from '../core/data/locations';
import { pebbleRoute } from './pebbleRoute';

describe('pebbles at the River bend (slice 33)', () => {
  const stand = RIVER_BEND.spots.companions.shore!.stand;

  it('every touch-down of every throw is on open river water: never the gravel bar, the bank or the far shore', () => {
    // His hand is a few px left of and above his feet; try a spread of starting points around that.
    for (const dx of [-12, -6, 0]) {
      for (const dy of [-14, -9, -4]) {
        const from = { x: stand.x + dx, y: stand.y + dy };
        for (const skips of [1, 2, 3, 4, 5]) {
          for (const side of [-1, 0, 1]) {
            for (const pt of pebbleRoute(skips, side, from)) {
              const where = `${skips} skips, side ${side}, from ${from.x},${from.y}: ${pt.x.toFixed(0)},${pt.y.toFixed(0)}`;
              expect(pt.y, `${where} below the waterline`).toBeLessThan(riverWaterline(pt.x) - 3);
              expect(pt.y, `${where} off the far shore`).toBeGreaterThan(farShoreY(pt.x) + 3);
              expect(pt.x, `${where} left of the bank`).toBeLessThan(rightBankEdge(pt.y) - 3);
              expect(onOpenWater(pt.x, pt.y, 1), `${where} open water`).toBe(true);
            }
          }
        }
      }
    }
  });
});
