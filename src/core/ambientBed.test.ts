import { describe, expect, it } from 'vitest';
import { AMBIENT_LAYERS, AMBIENT_LEVEL, AMBIENT_SUM_CAP, bedGains, finishBed, levelSum, TRAVEL_DUCK, type BedInput, type LayerGains } from './ambientBed';
import { WEATHER_IDS } from './data/weather';
import type { EerieLevel } from './eerie';

/** Every mix the game can ask for: the clock x weather x place x camp fire x eerie level x noon window x uncanny moment. */
function* allMixes(): Generator<{ input: BedInput; gains: LayerGains }> {
  for (let minute = 0; minute < 1440; minute += 10) {
    for (const weather of [undefined, ...WEATHER_IDS]) {
      for (const place of ['lake', 'river', 'quarry', 'sea'] as const) {
        for (const fire of [false, true]) {
          for (const eerie of [0, 1, 2] as EerieLevel[]) {
            for (const lantern of place === 'sea' && minute < 180 ? [0, 1] : [0]) for (const noon of place === 'quarry' && minute >= 660 && minute < 780 && (weather === 'sunny' || weather === 'overcast') ? [0, 1] : [0]) {
              for (const uncanny of [false, true]) {
                const input: BedInput = { minute, eerie, uncanny, weather, fire, river: place === 'river', quarry: place === 'quarry', sea: place === 'sea', noon, lantern };
                yield { input, gains: bedGains(input) };
              }
            }
          }
        }
      }
    }
  }
}

describe('ambient bed headroom (slice 52)', () => {
  it('no real mix sums above the cap, so nothing is scaled down in play', { timeout: 60_000 }, () => {
    let worst = 0;
    let at = '';
    for (const { input, gains } of allMixes()) {
      const sum = levelSum(gains);
      if (sum > worst) {
        worst = sum;
        at = JSON.stringify(input);
      }
    }
    expect(worst, `worst mix: ${at}`).toBeLessThanOrEqual(AMBIENT_SUM_CAP);
  });

  it('every gain stays within 0..1', { timeout: 60_000 }, () => {
    for (const { gains } of allMixes()) for (const l of AMBIENT_LAYERS) {
      expect(gains[l]).toBeGreaterThanOrEqual(0);
      expect(gains[l]).toBeLessThanOrEqual(1);
    }
  });

  it('soloing every layer is capped to the same total', () => {
    const all = Object.fromEntries(AMBIENT_LAYERS.map((l) => [l, 1])) as LayerGains;
    expect(levelSum(all)).toBeGreaterThan(AMBIENT_SUM_CAP);
    expect(levelSum(finishBed(all))).toBeCloseTo(AMBIENT_SUM_CAP, 6);
    // The proportions between the layers stay.
    const capped = finishBed(all);
    expect(capped.rain / capped.water).toBeCloseTo(AMBIENT_LEVEL.water > 0 ? 1 : 0, 6);
  });

  it('a mix under the cap is left alone', () => {
    const g = bedGains({ minute: 12 * 60, eerie: 0, uncanny: false, weather: 'sunny', fire: false, river: false, quarry: false, sea: false, noon: 0 });
    expect(finishBed(g)).toEqual(g);
  });

  it('a drive ducks the whole bed by the same factor and keeps the layers in proportion', () => {
    const g = bedGains({ minute: 21 * 60, eerie: 0, uncanny: false, weather: 'rain', fire: true, river: true, quarry: false, sea: false, noon: 0 });
    const d = finishBed(g, 1);
    for (const l of AMBIENT_LAYERS) expect(d[l]).toBeCloseTo(g[l] * TRAVEL_DUCK, 9);
    expect(finishBed(g, 0)).toEqual(g);
  });
});
