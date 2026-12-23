import { afterEach, describe, expect, it } from 'vitest';
import { BAGS } from '../core/data/bags';
import { BAITS, WORM_ID } from '../core/data/baits';
import { COUNTED_SPECIES, SPECIES } from '../core/data/fish';
import { COOK_METHODS, SPICES } from '../core/data/kitchen';
import { dishName } from '../core/cooking';
import { questText, rewardText, type Quest } from '../core/quests/quests';
import { weeklyText } from '../core/quests/weekly';
import { checklistRewardText } from '../core/checklist/checklist';
import { gateText } from '../core/gearGates';
import { newPlayer } from '../core/inventory';
import { STORY_LINES } from '../core/data/story';
import { BAR, barWidths, worstCaseLabels } from '../ui/barLayout';
import { EN_AREAS, EN_STRINGS } from './en';
import { PL_AREAS, PL_STRINGS } from './pl';
import { PL_BAITS, PL_METHODS, PL_SPECIES, PL_SPICES_INST } from './pl/nouns';
import { LANGS, setLanguage, setTextContext, DEFAULT_TEXT_CONTEXT, tr, type Plural, type Value } from './index';

afterEach(() => {
  setLanguage('en');
  setTextContext(DEFAULT_TEXT_CONTEXT);
});

const kind = (v: Value): 'string' | 'list' | 'plural' => (typeof v === 'string' ? 'string' : Array.isArray(v) ? 'list' : 'plural');
const textsOf = (v: Value): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? [...(v as string[])] : Object.values(v as unknown as Record<string, string | undefined>).filter((x): x is string => typeof x === 'string'));
/** Placeholder names a value uses, ignoring the `:case` suffix. */
const placeholders = (v: Value): Set<string> => new Set(textsOf(v).flatMap((t) => [...t.matchAll(/\{([A-Za-z][A-Za-z0-9]*)(?::[a-z]+)?\}/g)].map((m) => m[1])));

describe('table parity (EN vs PL)', () => {
  it('has the same keys', () => {
    expect(Object.keys(PL_STRINGS).sort()).toEqual(Object.keys(EN_STRINGS).sort());
  });
  it('no key is defined in two areas', () => {
    for (const areas of [EN_AREAS, PL_AREAS]) {
      const keys = areas.flatMap((a) => Object.keys(a));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('every PL value is of the same kind as its EN value', () => {
    for (const [k, v] of Object.entries(EN_STRINGS)) expect(kind(PL_STRINGS[k as keyof typeof PL_STRINGS]), k).toBe(kind(v));
  });
  it('every EN placeholder appears in PL, and PL adds no unknown one', () => {
    const known = new Set(['player', 'companion', 'dog', 'place', 'water']);
    for (const [k, v] of Object.entries(EN_STRINGS)) {
      const en = placeholders(v);
      const pl = placeholders(PL_STRINGS[k as keyof typeof PL_STRINGS]);
      for (const p of en) expect(pl.has(p), `${k}: PL lacks {${p}}`).toBe(true);
      for (const p of pl) expect(en.has(p) || known.has(p), `${k}: PL adds {${p}}`).toBe(true);
    }
  });
  it('PL plurals give one / few / many / other; EN plurals one / other; lists are never empty', () => {
    for (const [k, v] of Object.entries(PL_STRINGS) as [string, Value][]) {
      if (kind(v) === 'plural') for (const f of ['one', 'few', 'many', 'other'] as const) expect(typeof (v as Plural)[f], `${k}.${f}`).toBe('string');
      if (kind(v) === 'list') expect((v as string[]).length, k).toBeGreaterThan(0);
    }
    for (const [k, v] of Object.entries(EN_STRINGS) as [string, Value][]) {
      if (kind(v) === 'plural') for (const f of ['one', 'other'] as const) expect(typeof (v as Plural)[f], `${k}.${f}`).toBe('string');
      if (kind(v) === 'list') expect((v as string[]).length, k).toBeGreaterThan(0);
    }
  });
  it('no value is empty or still English by accident (PL differs from EN unless it is a name or a symbol)', () => {
    const same = new Set(['bar.log', 'reward.join', 'xmas.who.alex', 'xmas.who.paj', 'xmas.who.dog', 'xmas.advent.bait', 'xmas.wardrobe.unknown', 'settings.languageName.en', 'settings.languageName.pl']);
    for (const [k, v] of Object.entries(EN_STRINGS)) {
      for (const t of textsOf(PL_STRINGS[k as keyof typeof PL_STRINGS])) expect(t.length, k).toBeGreaterThan(0);
      if (!same.has(k)) expect(JSON.stringify(PL_STRINGS[k as keyof typeof PL_STRINGS]), k).not.toBe(JSON.stringify(v));
    }
  });
  it('Pajkel\'s Polish story lines fit a bubble (40 characters)', () => {
    for (const id of ['capToday', 'r5', 'o6']) expect((PL_STRINGS[`pajkel.story.${id}` as keyof typeof PL_STRINGS] as string).length).toBeLessThanOrEqual(40);
  });
  it('the story lines follow the language', () => {
    expect(STORY_LINES.capToday).toBe('Enough mystery for today. Tomorrow!');
    setLanguage('pl');
    expect(STORY_LINES.capToday).toBe('Dość tajemnic na dziś. Do jutra!');
  });
});

describe('Polish nouns', () => {
  it('every species, bait, spice and cook method has an entry', () => {
    for (const s of SPECIES) expect(PL_SPECIES[s.id], s.id).toBeDefined();
    for (const b of [...BAITS.map((x) => x.id), WORM_ID]) expect(PL_BAITS[b], b).toBeDefined();
    for (const s of SPICES) expect(PL_SPICES_INST[s.id], s.id).toBeDefined();
    for (const m of COOK_METHODS) expect(PL_METHODS[m], m).toBeDefined();
  });
  it('has no entry for an id that does not exist', () => {
    expect(Object.keys(PL_SPECIES).sort()).toEqual(SPECIES.map((s) => s.id).sort());
  });
  it('dish names agree in gender', () => {
    setLanguage('pl');
    expect(dishName({ speciesId: 'roach', method: 'grill' })).toBe('Grillowana płoć');
    expect(dishName({ speciesId: 'perch', method: 'grill' })).toBe('Grillowany okoń');
    expect(dishName({ speciesId: 'eel', method: 'smoker', spice: 'juniper' })).toBe('Wędzony węgorz z jałowcem');
    expect(dishName({ speciesId: 'roach', method: 'smoker', spice: 'salt' })).toBe('Wędzona płoć z solą i pieprzem');
    expect(dishName({ speciesId: 'goldenTench', method: 'grill' })).toBe('Grillowany złoty lin');
  });
});

describe('Polish quests, weekly quests and rewards', () => {
  const quest = (kind: Quest['kind'], target: number, extra: Partial<Quest['params']> = {}): Quest => ({
    kind, params: { target, ...extra }, progress: 0, done: false, claimed: false, reward: { coins: 1, worms: 1 },
  });
  it('catch a species: accusative for one, then nominative plural, then genitive plural', () => {
    setLanguage('pl');
    expect(questText(quest('catchSpecies', 1, { speciesId: 'roach' }))).toBe('Złów płoć');
    expect(questText(quest('catchSpecies', 1, { speciesId: 'perch' }))).toBe('Złów okonia');
    expect(questText(quest('catchSpecies', 3, { speciesId: 'roach' }))).toBe('Złów 3 płocie');
    expect(questText(quest('catchSpecies', 5, { speciesId: 'roach' }))).toBe('Złów 5 płoci');
    expect(questText(quest('catchSpecies', 22, { speciesId: 'pike' }))).toBe('Złów 22 szczupaki');
    expect(questText(quest('catchSpecies', 12, { speciesId: 'pike' }))).toBe('Złów 12 szczupaków');
  });
  it('other quest kinds, weekly texts, rewards and gates read in Polish', () => {
    setLanguage('pl');
    expect(questText(quest('catchAtTime', 1, { timeOfDay: 'dusk' }))).toBe('Złów rybę o zmierzchu');
    expect(questText(quest('sellCoins', 100))).toBe('Sprzedaj ryby za 100 monet');
    expect(weeklyText({ kind: 'records', target: 3, progress: 0, done: false, claimed: false, reward: { coins: 1, worms: 1 } })).toBe('Pobij 3 rekordy życiowe');
    expect(rewardText({ coins: 20, worms: 3, bait: { id: 'corn', n: 4 } })).toBe('+20 monet · +3 robaki · +4 kukurydzy');
    expect(checklistRewardText({ coins: 60, worms: 0, bait: { id: 'maggots', n: 10 } })).toBe('+10 białych robaków · +60 monet');
    expect(gateText('braided', newPlayer())).toBe('Skończ główny zestaw 0/1 (lista Cichego Jeziora: dotknij auta)');
    expect(gateText('lead', newPlayer())).toBe('Odblokuje się po 2 zestawach z listy rzeki (0/2)');
  });
});

describe('every language fits the bottom bar', () => {
  it('English keeps the widths the bar always had', () => {
    setLanguage('en');
    expect(barWidths(worstCaseLabels())).toEqual({ bag: 98, shop: 52, log: 98, fits: true });
  });
  for (const lang of LANGS) {
    it(`${lang}: the worst-case labels fit their widths at the body size`, () => {
      setLanguage(lang);
      const labels = worstCaseLabels();
      const w = barWidths(labels);
      expect(w.fits, JSON.stringify(labels)).toBe(true);
      expect(w.bag + w.shop + w.log + BAR.bait + BAR.gear + BAR.gap * 4).toBe(BAR.row);
      // The text itself (10 px per character) fits inside each button, with the frame's air to spare.
      for (const k of ['bag', 'shop', 'log'] as const) expect([...labels[k]].length * BAR.charPx + BAR.pad, k).toBeLessThanOrEqual(w[k]);
    });
  }
  it('uses the biggest bag and a finished log as the worst case', () => {
    setLanguage('en');
    expect(worstCaseLabels()).toEqual({ bag: `Bag ${Math.max(...BAGS.map((b) => b.slots))}/${Math.max(...BAGS.map((b) => b.slots))}`, shop: 'Shop', log: `Log ${COUNTED_SPECIES.length}/${COUNTED_SPECIES.length}` });
  });
  it('a label that is too long does not fit', () => {
    expect(barWidths({ bag: 'Kosz 10/10', shop: 'Sklep', log: 'Ryby 38/38' }).fits).toBe(false);
  });
  it('the tab labels read in both languages', () => {
    setLanguage('pl');
    expect([tr('tabs.fish'), tr('tabs.sticks', { n: 1, m: 5 }), tr('tabs.fossils', { n: 6, m: 6 }), tr('tabs.recipes', { n: 52, m: 52 })]).toEqual(['Ryby', 'Patyki 1/5', 'Skamieniałości 6/6', 'Przepisy 52/52']);
  });
});
