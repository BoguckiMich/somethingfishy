import { describe, expect, it } from 'vitest';
import { BITE_FX_MS, NIBBLE_FX_MS, biteFx, nibbleFx, nightTip, tipFlash } from './biteFx';

describe('nibbleFx', () => {
  it('throws 4 droplets plus a small ring, then ends', () => {
    const px = nibbleFx(100);
    expect(px.filter((p) => p.dy < 2)).toHaveLength(4);
    expect(px.length).toBeGreaterThanOrEqual(6);
    expect(nibbleFx(NIBBLE_FX_MS)).toEqual([]);
    expect(nibbleFx(Infinity)).toEqual([]);
  });
  it('uses whole pixels only, and fades', () => {
    for (const t of [0, 60, 200, 400]) {
      for (const p of nibbleFx(t)) {
        expect(Number.isInteger(p.dx) && Number.isInteger(p.dy)).toBe(true);
        expect(p.alpha).toBeGreaterThan(0);
        expect(p.alpha).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('biteFx', () => {
  it('is brighter than a nibble: gold and white, opening wider over time', () => {
    const early = biteFx(20);
    const late = biteFx(BITE_FX_MS - 20);
    expect(early.some((p) => p.tone === 'gold') && early.some((p) => p.tone === 'white')).toBe(true);
    const width = (a: typeof early) => Math.max(...a.map((p) => Math.abs(p.dx)));
    expect(width(late)).toBeGreaterThan(width(early));
    expect(nibbleFx(20).every((p) => p.tone === 'foam')).toBe(true);
  });
  it('keeps a softer splash going while the window is open, in whole pixels', () => {
    const later = biteFx(900);
    expect(later.length).toBeGreaterThan(0);
    expect(later.every((p) => Number.isInteger(p.dx) && Number.isInteger(p.dy) && p.alpha <= 0.55)).toBe(true);
    expect(biteFx(-1)).toEqual([]);
  });
});

describe('tip', () => {
  it('flashes between bright and dim during the bite', () => {
    const values = new Set([0, 30, 80, 140, 200, 260, 330].map(tipFlash));
    expect(values).toEqual(new Set([1, 0.25]));
    expect(tipFlash(-5)).toBe(0);
  });
  it('is brighter at night with a halo, plain by day', () => {
    expect(nightTip(0).halo).toBe(0);
    expect(nightTip(0).colour).toBe(0xff7d5e);
    expect(nightTip(1).halo).toBeGreaterThan(nightTip(0.2).halo);
    expect(nightTip(1).colour).toBe(0xfff2b0);
  });
});
