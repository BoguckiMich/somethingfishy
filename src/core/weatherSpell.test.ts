import { describe, expect, it } from 'vitest';
import { fogStrength, weatherForHour } from './daily/weather';
import { WEATHER_IDS, WEATHER_LOOK } from './data/weather';
import { SPELL_MAX_MS, makeSpell, normalizeSpell, spellActive, spellMsLeft, spellUntilMs, weatherInEffect } from './weatherSpell';

describe('weather spell', () => {
  it('danced at 14:20 it holds until 16:00 local time', () => {
    const now = new Date(2026, 11, 7, 14, 20, 33, 500);
    expect(new Date(spellUntilMs(now))).toEqual(new Date(2026, 11, 7, 16, 0, 0, 0));
  });

  it('danced at 23:50 it holds until 01:00 the next day', () => {
    expect(new Date(spellUntilMs(new Date(2026, 11, 7, 23, 50)))).toEqual(new Date(2026, 11, 8, 1, 0, 0, 0));
  });

  it('is active until its end and not after', () => {
    const now = new Date(2026, 11, 7, 14, 20);
    const s = makeSpell('fog', now);
    expect(spellActive(s, now.getTime())).toBe(true);
    expect(spellActive(s, s.untilMs - 1)).toBe(true);
    expect(spellActive(s, s.untilMs)).toBe(false);
    expect(spellActive(undefined, 0)).toBe(false);
    expect(spellMsLeft(s, now.getTime())).toBe(s.untilMs - now.getTime());
    expect(spellMsLeft(s, s.untilMs + 5)).toBe(0);
  });

  it('a hand-edited far-future spell is not honoured', () => {
    const now = Date.now();
    expect(spellActive({ weather: 'rain', untilMs: now + SPELL_MAX_MS + 60_000 }, now)).toBe(false);
  });

  it('the weather in effect is the spell while it is on, then the forecast again', () => {
    const date = '2026-12-07';
    const now = new Date(2026, 11, 7, 14, 20);
    // A weather that is not the forecast for hour 14 and 15 and 16.
    const hourly = (h: number) => weatherForHour(date, h)!;
    const pick = WEATHER_IDS.find((w) => w !== hourly(14) && w !== hourly(15))!;
    const s = makeSpell(pick, now);
    expect(weatherInEffect(s, now.getTime(), date, 14)).toBe(pick);
    expect(weatherInEffect(s, now.getTime() + 3600_000, date, 15)).toBe(pick);
    expect(weatherInEffect(s, s.untilMs, date, 16)).toBe(hourly(16));
    expect(weatherInEffect(undefined, now.getTime(), date, 14)).toBe(hourly(14));
    expect(weatherInEffect(s, now.getTime(), 'nope', 14)).toBe(pick);
    expect(weatherInEffect(undefined, now.getTime(), 'nope', 14)).toBeUndefined();
  });

  it('a spell for fog never thins below the fog floor, whatever the hour', () => {
    for (let m = 0; m < 1440; m += 15) expect(fogStrength(m)).toBeGreaterThanOrEqual(WEATHER_LOOK.fogFloor);
  });

  it('normalizes what was saved', () => {
    expect(normalizeSpell({ weather: 'rain', untilMs: 1_800_000_000_000.7 })).toEqual({ weather: 'rain', untilMs: 1_800_000_000_000 });
    for (const junk of [null, 5, 'x', [], {}, { weather: 'snow', untilMs: 5 }, { weather: 'rain', untilMs: -1 }, { weather: 'rain', untilMs: NaN }, { weather: 'rain', untilMs: Infinity }, { weather: 'rain', untilMs: 'x' }]) {
      expect(normalizeSpell(junk)).toBeUndefined();
    }
  });
});
