import { afterEach, describe, expect, it } from 'vitest';
import * as pajkelLines from '../core/data/pajkelLines';
import { SPECIES } from '../core/data/fish';
import { bootLanguage } from './bootLanguage';
import { DATA_MODULES, visitText } from './data';
import { fillText, setLanguage, tx } from './index';
import { PL_TEXT } from './pl/text';

afterEach(() => setLanguage('en'));

const has = (t: string): boolean => Object.prototype.hasOwnProperty.call(PL_TEXT, t);
const forms = (v: (typeof PL_TEXT)[string]): string[] => (typeof v === 'string' ? [v] : Object.values(v as unknown as Record<string, string>));
const holders = (t: string): string[] => [...t.matchAll(/\{(\w+)(?::\w+)?\}/g)].map((m) => m[1]);

const SOURCES = Object.entries(import.meta.glob('../**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).filter(([f]) => !/\.test\.|\/(dev|sim)\/|^\.\//.test(f));

/** Names that are the same in both languages, and what is not a text for the player. */
const SAME = /^(#|\d|[^A-Za-z]*$|--|[A-Z]\d$)/;

describe('Polish by the English text (slice 64)', () => {
  it('every text of the game data has its Polish', () => {
    const names = new Set(SPECIES.map((s) => s.name));
    const missing = new Set<string>();
    const seen = new Set<object>();
    for (const m of [...DATA_MODULES, pajkelLines]) for (const table of Object.values(m)) visitText(typeof table === 'string' ? [table] : table, (t) => {
      if (!has(t) && !names.has(t) && !SAME.test(t)) missing.add(t);
      return t;
    }, seen);
    expect([...missing].join("\n")).toBe("");
  });

  it('every tx() and fillText() text in the code has its Polish', () => {
    const missing = new Set<string>();
    expect(SOURCES.length).toBeGreaterThan(100);
    for (const [f, code] of SOURCES) for (const m of code.matchAll(/\b(?:tx|fillText)\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) {
      const text = (m[1] ?? m[2]).replace(/\\n/g, '\n').replace(/\\(['"])/g, '$1');
      if (!has(text)) missing.add(`${f}: ${text}`);
    }
    expect([...missing].join("\n")).toBe("");
  });

  it('the Polish uses only placeholders the English has, and never bends a name', () => {
    for (const [en, pl] of Object.entries(PL_TEXT)) for (const f of forms(pl)) {
      for (const h of holders(f)) expect([...holders(en), 'player'], en).toContain(h);
      expect(f, en).not.toMatch(/\{(player|companion|dog):/);
      expect(f.trim(), en).not.toBe('');
    }
  });

  it('tx fills the arguments, picks the plural and leaves English alone', () => {
    expect(tx('+{0} coins', 5)).toBe('+5 coins');
    setLanguage('pl');
    expect([1, 3, 5, 22].map((n) => tx('+{0} coins', n))).toEqual(['+1 moneta', '+3 monety', '+5 monet', '+22 monety']);
    expect(fillText('One sec!')).toBe('Sekunda!');
    expect(tx('not a text of the game')).toBe('not a text of the game');
  });

  it('a new Polish phone starts in Polish; a saved choice and the flag win', () => {
    const store = (v: string | null) => ({ getItem: () => v });
    expect(bootLanguage(null, store(null), 'pl-PL')).toBe('pl');
    expect(bootLanguage(null, store(null), 'en-GB')).toBe('en');
    expect(bootLanguage(null, store('{"lang":"en"}'), 'pl-PL')).toBe('en');
    expect(bootLanguage(null, store('{"lang":"pl"}'), 'en-GB')).toBe('pl');
    expect(bootLanguage('en', store(null), 'pl')).toBe('en');
    expect(bootLanguage(null, undefined, 'pl')).toBe('en');
  });
});
