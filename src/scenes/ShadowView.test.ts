import { describe, expect, it } from 'vitest';
import { shadowPixels } from './ShadowView';

describe('shadowPixels', () => {
  it('keeps negative x coordinates (a shadow off the left edge)', () => {
    const px = shadowPixels({ x: -10, y: 100, heading: 0, lengthCm: 40 }, 0);
    expect(px.length).toBeGreaterThan(0);
    for (const [x, y] of px) {
      expect(x).toBeLessThan(5);
      expect(x).toBeGreaterThan(-40);
      expect(y).toBeGreaterThan(80);
      expect(y).toBeLessThan(120);
    }
    expect(px.some(([x]) => x < 0)).toBe(true);
  });
});
