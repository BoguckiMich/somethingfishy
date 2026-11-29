import { describe, expect, it } from 'vitest';
import { FAR_SHORE_Y } from '../art/layout';
import { onQuarryWater, quarryWaterline } from '../art/quarryArt';
import { OLD_QUARRY } from '../core/data/locations';
import { pebbleRoute } from './pebbleRoute';

describe('pebbles at the Old quarry (slice 35a)', () => {
  const stand = OLD_QUARRY.spots.companions.shore!.stand;

  it('every touch-down of every throw is on open quarry water: never the bank, a boulder, the shelf or the far wall', () => {
    for (const dx of [-12, -6, 0]) {
      for (const dy of [-14, -9, -4]) {
        const from = { x: stand.x + dx, y: stand.y + dy };
        for (const skips of [1, 2, 3, 4, 5]) {
          for (const side of [-1, 0, 1]) {
            for (const pt of pebbleRoute(skips, side, from)) {
              const where = `${skips} skips, side ${side}, from ${from.x},${from.y}: ${pt.x.toFixed(0)},${pt.y.toFixed(0)}`;
              expect(pt.y, `${where} below the waterline`).toBeLessThan(quarryWaterline(pt.x) - 3);
              expect(pt.y, `${where} off the far wall`).toBeGreaterThan(FAR_SHORE_Y + 3);
              expect(onQuarryWater(pt.x, pt.y, 1), `${where} open water`).toBe(true);
            }
          }
        }
      }
    }
  });
});
