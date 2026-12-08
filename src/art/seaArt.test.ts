import { describe, expect, it } from 'vitest';
import { DOCK, FAR_SHORE_Y, NEAR_SHORE_TOP, SHORE_Y, W, WATER_BOTTOM } from './layout';
import {
  beamAt,
  beamNight,
  beamStrength,
  BEAM_PERIOD,
  boardWaterY,
  HIGH_WATER_MAX_Y,
  gullAt,
  makeGulls,
  makeSwellBands,
  makeWhitecaps,
  onSeaWater,
  seaFarRaster,
  seaNearShoreRaster,
  seaPierRaster,
  seaPostRaster,
  seaReflectionRaster,
  seaWaterline,
  seaWaterRaster,
  SEA_POST,
  swellBob,
  tideEdgeY,
  TIDE_BOARD,
  whitecapAlpha,
} from './seaArt';

describe('the sea pictures', () => {
  it('have the lake picture sizes', () => {
    const water = seaWaterRaster();
    expect([water.width, water.height]).toEqual([W, WATER_BOTTOM - FAR_SHORE_Y]);
    const near = seaNearShoreRaster();
    expect([near.width, near.height]).toEqual([W, 640 - NEAR_SHORE_TOP]);
    const pier = seaPierRaster();
    expect([pier.width, pier.height]).toEqual([DOCK.w, DOCK.h]);
    const post = seaPostRaster();
    expect([post.width, post.height]).toEqual([SEA_POST.w, SEA_POST.h]);
    const far = seaFarRaster();
    expect(far.width).toBe(W);
    for (let f = 0; f < 3; f++) expect(seaReflectionRaster(far, f).width).toBe(W);
  });
});

describe('the tide on the beach', () => {
  it('rises monotonically and never passes the high-water limit', () => {
    for (let x = 0; x < W; x++) {
      let prev = -1;
      for (let l = 0; l <= 1.0001; l += 0.1) {
        const y = tideEdgeY(x, l);
        expect(y).toBeGreaterThanOrEqual(prev);
        expect(y).toBeLessThanOrEqual(HIGH_WATER_MAX_Y);
        prev = y;
      }
      expect(tideEdgeY(x, 0)).toBe(seaWaterline(x));
    }
  });
  it('the low-water line sits near the shore, and water is open only above it', () => {
    expect(seaWaterline(100)).toBeGreaterThan(SHORE_Y - 4);
    expect(onSeaWater(180, 300)).toBe(true);
    expect(onSeaWater(180, FAR_SHORE_Y - 5)).toBe(false);
    expect(onSeaWater(180, SHORE_Y + 40)).toBe(false);
    expect(onSeaWater(-1, 300)).toBe(false);
  });
  it('the tide board reads higher for a higher tide and clamps', () => {
    expect(boardWaterY(1)).toBeLessThan(boardWaterY(0));
    expect(boardWaterY(-3)).toBe(boardWaterY(0));
    expect(boardWaterY(9)).toBe(boardWaterY(1));
    expect(boardWaterY(0)).toBeLessThanOrEqual(TIDE_BOARD.y + TIDE_BOARD.h);
  });
});

describe('the moving parts', () => {
  it('swell bob stays small', () => {
    for (const b of makeSwellBands()) for (let t = 0; t < 30; t += 0.7) expect(Math.abs(swellBob(b, t))).toBeLessThanOrEqual(4);
  });
  it('whitecaps fade in 0..1', () => {
    for (const w of makeWhitecaps())
      for (let t = 0; t < 30; t += 0.9) {
        const a = whitecapAlpha(w, t);
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThanOrEqual(1);
      }
  });
  it('gulls fly above the water', () => {
    const gulls = makeGulls();
    expect(gulls.length).toBeGreaterThan(0);
    for (const g of gulls) for (let t = 0; t < 60; t += 1.3) expect(gullAt(g, t).y).toBeLessThan(FAR_SHORE_Y + 40);
  });
  it('the beam turns round every period and glares when it points at us', () => {
    expect(beamAt(0).length).toBeGreaterThan(300);
    expect(beamAt(BEAM_PERIOD / 4).glare).toBeGreaterThan(0.99);
    expect(beamAt(BEAM_PERIOD / 4).length).toBeLessThan(5);
    expect(beamAt(0).side).toBe(1);
    expect(beamAt(BEAM_PERIOD / 2).side).toBe(-1);
  });
  it('the beam shines at night, fades over 20 minutes, and is off by day', () => {
    expect(beamStrength(23 * 60)).toBe(1);
    expect(beamStrength(3 * 60)).toBe(1);
    expect(beamStrength(12 * 60)).toBe(0);
    expect(beamStrength(20 * 60 - 10)).toBeCloseTo(0.5);
    expect(beamStrength(6 * 60 + 10)).toBeCloseTo(0.5);
    expect(beamNight(21 * 60)).toBe(true);
    expect(beamNight(12 * 60)).toBe(false);
  });
});
