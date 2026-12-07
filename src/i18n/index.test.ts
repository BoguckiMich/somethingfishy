import { afterEach, describe, expect, it } from 'vitest';
import { CAMP_ITEMS } from '../core/data/camp';
import { BEDTIME_LINES, CHAT_LINES, GIVE_UP_LINES, GOLD_LINES, MEDAL_LINES, WELCOME_LINES } from '../core/data/pajkelLines';
import { STORY_LINES } from '../core/data/story';
import { TROPHY_TEXT } from '../core/data/rare';
import { EN_STRINGS } from './en';
import { PL_STRINGS } from './pl';
import { article, DEFAULT_TEXT_CONTEXT, fill, fillText, language, pluralForm, setLanguage, setTextContext, textContext, tr, trList } from './index';
import { buildTextContext } from './places';

afterEach(() => {
  setLanguage('en');
  setTextContext(DEFAULT_TEXT_CONTEXT);
});

describe('fill', () => {
  const ctx = { player: 'Mia', companion: 'Tom', dog: 'Rex', place: 'River bend', water: 'the river' };
  it('fills every placeholder, more than once', () => {
    expect(fill('{dog}, come! {dog}! {player} and {companion}', ctx)).toBe('Rex, come! Rex! Mia and Tom');
    expect(fill('Fish at {place}, back into {water}', ctx)).toBe('Fish at River bend, back into the river');
  });
  it('leaves plain text and unknown or missing placeholders alone', () => {
    expect(fill('Nothing here', ctx)).toBe('Nothing here');
    expect(fill('{nobody} {dog}', { player: 'A' })).toBe('{nobody} {dog}');
  });
  it('a case on a placeholder falls back to the bare form (English has one form) and never inflects a name', () => {
    expect(fill('into {water:gen}, at {place:loc}', ctx)).toBe('into the river, at River bend');
    expect(fill('{dog:gen} {player:acc}', ctx)).toBe('Rex Mia');
  });
  it('uses the named case when the context has the form', () => {
    const pl = buildTextContext({ player: 'Alex', companion: 'Pajkel', dog: 'Bestia' }, { id: 'old-quarry', name: 'Old quarry', background: 'quarry' }, 'pl');
    expect(fill('{water} {water:gen} {water:loc} {place:loc}', pl)).toBe('kamieniołom kamieniołomu kamieniołomie Starym Kamieniołomie');
  });
  it('fillText uses the current context and the params', () => {
    expect(fillText('Hi {player}')).toBe('Hi Alex');
    setTextContext({ ...DEFAULT_TEXT_CONTEXT, player: 'Zed' });
    expect(fillText('Hi {player}')).toBe('Hi Zed');
    expect(textContext().player).toBe('Zed');
    expect(fillText('{n} of {max}, {zzz}', { n: 2, max: 5 })).toBe('2 of 5, {zzz}');
  });
});

describe('tr', () => {
  it('looks a key up, fills the context and the params', () => {
    expect(tr('common.releasedBack')).toBe('Released it back into the lake');
    expect(tr('baitBox.day', { n: 2, max: 5 })).toBe('Day 2 of 5');
    expect(tr('compass.readyElsewhere', { target: 'River bend' })).toBe('Something is waiting for you at River bend.');
  });
  it('trList returns a filled pool', () => {
    expect(trList('common.roadFixedLines')).toEqual(['The road to the river is fixed.', 'Pajkel packs the car.', 'Bestia packs a stick.']);
  });
  it('follows the language, and falls back to English for a key a language lacks', () => {
    setLanguage('pl');
    expect(language()).toBe('pl');
    expect(tr('common.newRecord')).toBe('Nowy rekord!');
    const saved = (PL_STRINGS as Record<string, unknown>)['common.newRecord'];
    delete (PL_STRINGS as Record<string, unknown>)['common.newRecord'];
    try {
      expect(tr('common.newRecord')).toBe('New record!');
    } finally {
      (PL_STRINGS as Record<string, unknown>)['common.newRecord'] = saved;
    }
  });
  it('Polish cases come from the text context: the same key reads right at the lake and at the river', () => {
    setLanguage('pl');
    const prof = { player: 'Alex', companion: 'Pajkel', dog: 'Bestia' };
    setTextContext(buildTextContext(prof, { id: 'quiet-lake', name: 'Quiet Lake', background: 'lake' }, 'pl'));
    expect(tr('common.releasedBack')).toBe('Wpuszczono z powrotem do jeziora');
    setTextContext(buildTextContext(prof, { id: 'river-bend', name: 'River bend', background: 'river' }, 'pl'));
    expect(tr('common.releasedBack')).toBe('Wpuszczono z powrotem do rzeki');
    expect(tr('common.noPagesYet')).toContain('na rzece');
    expect(tr('common.feedHeading')).toBe('Dla psa: Bestia');
  });
});

describe('plurals', () => {
  const p = { one: 'ONE', few: 'FEW', many: 'MANY', other: 'OTHER' };
  it('English: one and other (0 is other)', () => {
    expect([0, 1, 2, 5, 21].map((n) => pluralForm(p, n, 'en'))).toEqual(['OTHER', 'ONE', 'OTHER', 'OTHER', 'OTHER']);
  });
  it('Polish: one, few, many (0 is many; 22 is few; 12 is many)', () => {
    expect([0, 1, 2, 4, 5, 12, 14, 21, 22, 25, 112].map((n) => pluralForm(p, n, 'pl'))).toEqual(['MANY', 'ONE', 'FEW', 'FEW', 'MANY', 'MANY', 'MANY', 'MANY', 'FEW', 'MANY', 'MANY']);
  });
  it('falls back to other for a missing form or a missing n', () => {
    expect(pluralForm({ one: 'a', other: 'b' }, 3, 'pl')).toBe('b');
    expect(pluralForm({ one: 'a', other: 'b' }, undefined, 'en')).toBe('b');
  });
  it('tr picks the form by params.n', () => {
    expect(tr('quest.catchAny', { n: 3 })).toBe('Catch 3 fish');
    setLanguage('pl');
    expect(tr('quest.catchAny', { n: 1 })).toBe('Złów rybę');
    expect(tr('quest.catchAny', { n: 3 })).toBe('Złów 3 ryby');
    expect(tr('quest.catchAny', { n: 5 })).toBe('Złów 5 ryb');
    expect(tr('quest.catchAny', { n: 22 })).toBe('Złów 22 ryby');
    expect(tr('quest.catchAny', { n: 0 })).toBe('Złów 0 ryb');
  });
});

describe('article', () => {
  it('picks a or an', () => {
    expect(article('eel')).toBe('an');
    expect(article('Asp')).toBe('an');
    expect(article('perch')).toBe('a');
  });
});

describe('no hardcoded names in shown data', () => {
  const NAMES = /\b(Alex|Pajkel|Bestia)\b/;
  const table = (t: Record<string, unknown>): string[] => Object.values(t).flatMap((v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? (v as string[]) : Object.values(v as Record<string, string>)));
  const all: string[] = [
    ...Object.values(JSON.parse(JSON.stringify({ ...CHAT_LINES, ...WELCOME_LINES }))).flatMap((v) => JSON.stringify(v).match(/"[^"]+"/g) ?? []),
    ...BEDTIME_LINES, ...GIVE_UP_LINES, ...GOLD_LINES, ...MEDAL_LINES, ...Object.values(STORY_LINES),
    ...Object.values(TROPHY_TEXT.pajkelFirst), TROPHY_TEXT.backInLake,
    ...table(EN_STRINGS), ...table(PL_STRINGS),
    ...CAMP_ITEMS.flatMap((c) => [c.name, c.effect]),
  ];
  it('uses placeholders instead', () => {
    for (const t of all) expect(t).not.toMatch(NAMES);
  });
});
