import { describe, expect, it } from 'vitest';
import { FINDS } from '../core/morningFind';
import { findSilhouette, findSprite } from './findArt';

describe('find art', () => {
  it('has a small, well-formed picture and silhouette for every find', () => {
    for (const f of FINDS) {
      const s = findSprite(f.id);
      expect(s.width).toBeLessThanOrEqual(16);
      expect(s.height).toBeLessThanOrEqual(12);
      expect(findSilhouette(f.id).pixels.length).toBe(s.pixels.length);
    }
  });
});
