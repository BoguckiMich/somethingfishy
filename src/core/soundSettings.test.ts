import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SOUND_SETTINGS,
  loadSoundSettings,
  normalizeSoundSettings,
  saveSoundSettings,
  SOUND_SETTINGS_KEY,
  volumeGain,
} from './soundSettings';

const memory = (initial?: string) => {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(SOUND_SETTINGS_KEY, initial);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
};

describe('sound settings', () => {
  it('uses its own key', () => {
    expect(SOUND_SETTINGS_KEY).toBe('rybki.settings.v1');
  });

  it('defaults to full volume for both', () => {
    expect(DEFAULT_SOUND_SETTINGS).toEqual({ sfx: 100, ambience: 100, haptics: true, catchStyle: 'line', lang: 'en' });
    expect(loadSoundSettings(undefined)).toEqual({ sfx: 100, ambience: 100, haptics: true, catchStyle: 'line', lang: 'en' });
    expect(loadSoundSettings(memory())).toEqual({ sfx: 100, ambience: 100, haptics: true, catchStyle: 'line', lang: 'en' });
  });

  it('round-trips through storage', () => {
    const m = memory();
    expect(saveSoundSettings(m, { sfx: 0, ambience: 40, haptics: false, catchStyle: 'classic', catchStylePicked: true, lang: 'en' })).toBe(true);
    expect(loadSoundSettings(m)).toEqual({ sfx: 0, ambience: 40, haptics: false, catchStyle: 'classic', catchStylePicked: true, lang: 'en' });
    expect(JSON.parse(m.data.get(SOUND_SETTINGS_KEY)!)).toEqual({ sfx: 0, ambience: 40, haptics: false, catchStyle: 'classic', catchStylePicked: true, lang: 'en' });
  });

  it('reads the old on/off toggles as full / silent', () => {
    expect(loadSoundSettings(memory('{"sfx":false,"ambience":true}'))).toEqual({ sfx: 0, ambience: 100, haptics: true, catchStyle: 'line', lang: 'en' });
  });

  it('clamps and rounds volumes to whole percents', () => {
    expect(normalizeSoundSettings({ sfx: 150, ambience: -3 })).toEqual({ sfx: 100, ambience: 0, haptics: true, catchStyle: 'line', lang: 'en' });
    expect(normalizeSoundSettings({ sfx: 33.6, ambience: 50 })).toEqual({ sfx: 34, ambience: 50, haptics: true, catchStyle: 'line', lang: 'en' });
  });

  it('survives junk', () => {
    expect(loadSoundSettings(memory('{not json'))).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(loadSoundSettings(memory('42'))).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(loadSoundSettings(memory('null'))).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(loadSoundSettings(memory('{"sfx":"no","ambience":null}'))).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(normalizeSoundSettings({ sfx: Number.NaN, ambience: Infinity })).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('keeps a valid field next to a broken one', () => {
    expect(loadSoundSettings(memory('{"sfx":20,"ambience":"x"}'))).toEqual({ sfx: 20, ambience: 100, haptics: true, catchStyle: 'line', lang: 'en' });
    expect(normalizeSoundSettings({ ambience: 0 })).toEqual({ sfx: 100, ambience: 0, haptics: true, catchStyle: 'line', lang: 'en' });
  });

  it('reports a failed write without throwing', () => {
    const broken = {
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(saveSoundSettings(broken, DEFAULT_SOUND_SETTINGS)).toBe(false);
    expect(saveSoundSettings(undefined, DEFAULT_SOUND_SETTINGS)).toBe(false);
  });
});

describe('volumeGain', () => {
  it('maps 0..100 to a gain on a perceptual (squared) curve', () => {
    expect(volumeGain(0)).toBe(0);
    expect(volumeGain(100)).toBe(1);
    expect(volumeGain(50)).toBeCloseTo(0.25);
  });

  it('haptics default on, read as saved, and junk falls back to on', () => {
    expect(loadSoundSettings(memory('{"haptics":false}')).haptics).toBe(false);
    expect(loadSoundSettings(memory('{"haptics":"no"}')).haptics).toBe(true);
    expect(normalizeSoundSettings(undefined).haptics).toBe(true);
  });
});

describe('catch style (slice 28; Line default since 2026-11-27)', () => {
  it('defaults to line, and junk falls back to line', () => {
    expect(DEFAULT_SOUND_SETTINGS.catchStyle).toBe('line');
    expect(loadSoundSettings(memory('{"catchStyle":"line"}')).catchStyle).toBe('line');
    expect(loadSoundSettings(memory('{"catchStyle":"sideways"}')).catchStyle).toBe('line');
    expect(loadSoundSettings(memory('{"sfx":20}')).catchStyle).toBe('line');
    expect(normalizeSoundSettings(undefined).catchStyle).toBe('line');
  });

  it('an old saved classic that nobody picked becomes line', () => {
    expect(loadSoundSettings(memory('{"sfx":40,"ambience":100,"haptics":true,"catchStyle":"classic"}')).catchStyle).toBe('line');
  });

  it('a picked classic stays classic and round-trips through storage', () => {
    const m = memory();
    expect(saveSoundSettings(m, { sfx: 100, ambience: 100, haptics: true, catchStyle: 'classic', catchStylePicked: true, lang: 'en' })).toBe(true);
    expect(loadSoundSettings(m)).toEqual({ sfx: 100, ambience: 100, haptics: true, catchStyle: 'classic', catchStylePicked: true, lang: 'en' });
    // Saving other settings later keeps the choice.
    expect(saveSoundSettings(m, { ...loadSoundSettings(m), sfx: 10 })).toBe(true);
    expect(loadSoundSettings(m).catchStyle).toBe('classic');
  });

  it('round-trips line through storage', () => {
    const m = memory();
    expect(saveSoundSettings(m, { sfx: 100, ambience: 100, haptics: true, catchStyle: 'line', catchStylePicked: true, lang: 'en' })).toBe(true);
    expect(loadSoundSettings(m).catchStyle).toBe('line');
  });
});

describe('language (slice 44)', () => {
  it('defaults to English and keeps a valid choice', () => {
    expect(DEFAULT_SOUND_SETTINGS.lang).toBe('en');
    expect(normalizeSoundSettings({}).lang).toBe('en');
    expect(normalizeSoundSettings({ lang: 'pl' }).lang).toBe('pl');
  });
  it('turns junk into English', () => {
    for (const junk of ['de', 3, null, undefined, {}, 'PL']) expect(normalizeSoundSettings({ lang: junk }).lang).toBe('en');
  });
  it('round-trips through storage', () => {
    const m = memory();
    expect(saveSoundSettings(m, { ...DEFAULT_SOUND_SETTINGS, lang: 'pl' })).toBe(true);
    expect(loadSoundSettings(m).lang).toBe('pl');
  });
});
