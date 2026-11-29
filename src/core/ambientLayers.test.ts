import { describe, expect, it } from 'vitest';
import { gateByVolume, layersToRun } from './ambientLayers';

const gains = { water: 1, birds: 0.4, hum: 0, current: 0.0001, rain: 0.02 };

describe('layersToRun', () => {
  it('runs audible layers and parks silent ones', () => {
    expect(layersToRun(gains)).toEqual({ water: true, birds: true, hum: false, current: false, rain: true });
  });
});

describe('gateByVolume', () => {
  it('silences everything at volume 0 and nothing otherwise', () => {
    expect(layersToRun(gateByVolume(gains, 0))).toEqual({ water: false, birds: false, hum: false, current: false, rain: false });
    expect(gateByVolume(gains, 40)).toBe(gains);
  });
});
