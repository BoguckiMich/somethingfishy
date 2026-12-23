import { describe, expect, it } from 'vitest';
import { SPECIES } from '../core/data/fish';
import { FISH_PORTRAITS, PORTRAIT_LAMPS } from './fishPortrait';
import { lakeShoreRaster } from './groundArt';
import { lightPoolRaster } from './lightArt';
import { shoreLine } from './scenery';
import { NEAR_SHORE_TOP, W } from './layout';

describe('the shore, the lamps and the portraits', () => {
  it('paints the shore the size of the scene, the same every time, with solid ground below the waterline', () => {
    for (const winter of [false, true]) {
      const r = lakeShoreRaster(winter);
      expect([r.width, r.height]).toEqual([W, 640 - NEAR_SHORE_TOP]);
      expect(Array.from(lakeShoreRaster(winter).data)).toEqual(Array.from(r.data));
      for (let x = 0; x < r.width; x++) for (let y = shoreLine(x); y < 640 - NEAR_SHORE_TOP; y++) if (r.alphaAt(x, y) !== 255) throw new Error(`hole at ${x},${y}`);
    }
  });

  it('fades a pool of light to nothing at its edge, brightest in the middle', () => {
    const r = lightPoolRaster(40, 30, 1);
    expect(r.alphaAt(40, 30)).toBe(255);
    for (let x = 0; x < r.width; x++) expect(r.alphaAt(x, 0)).toBe(0);
    for (let y = 0; y < r.height; y++) expect(r.alphaAt(0, y)).toBe(0);
  });

  it('has a portrait of every trophy and legendary, not cut off at the border, that fits the catch card', () => {
    expect(Object.keys(FISH_PORTRAITS).sort()).toEqual(SPECIES.filter((s) => s.rarity === 'trophy' || s.rarity === 'legendary').map((s) => s.id).sort());
    for (const [id, make] of Object.entries(FISH_PORTRAITS)) {
      const r = make();
      expect(r.width, id).toBeLessThanOrEqual(192);
      expect(r.height, id).toBeLessThanOrEqual(106);
      const lamp = PORTRAIT_LAMPS[id as keyof typeof PORTRAIT_LAMPS];
      if (lamp) expect(r.get(lamp.x, lamp.y), id).toBe(0xffffff);
      for (let x = 0; x < r.width; x++) expect(r.alphaAt(x, 0) + r.alphaAt(x, r.height - 1), `${id} at x ${x}`).toBe(0);
      for (let y = 0; y < r.height; y++) expect(r.alphaAt(0, y) + r.alphaAt(r.width - 1, y), `${id} at y ${y}`).toBe(0);
    }
  });
});
