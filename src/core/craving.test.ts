import { afterEach, describe, expect, it } from 'vitest';
import { dishName, sellAllDishes, type Dish } from './cooking';
import { CRAVING, cravingOptions, ensureCraving, forceCraving, giveCraving, nextHintKey, openCraving, parseCravingFlag, reservedDishIndex } from './craving';
import { addDays } from './daily/dates';
import { SPECIES } from './data/fish';
import { COOK_METHODS, isCookable } from './data/kitchen';
import { newPlayer, type PlayerState } from './inventory';
import { normalizeSave } from './save';
import { setLanguage, trList } from '../i18n';
import { ALL_RECIPES } from './cooking';

const TODAY = '2026-12-23';
const LAKE = ['quiet-lake'];
const caught = (...ids: string[]): PlayerState['log'] => Object.fromEntries(ids.map((id) => [id, { count: 1, bestLengthCm: 20, bestWeightG: 100 }]));
const cook = (over: Partial<PlayerState> = {}): PlayerState => ({ ...newPlayer(), camp: ['grill'], log: caught('perch', 'roach'), ...over });
const dish = (speciesId: string, price: number, method: Dish['method'] = 'grill'): Dish => ({ speciesId, method, price });
const wanting = (over: Partial<PlayerState> = {}): PlayerState => cook({ craving: { date: TODAY, speciesId: 'perch', method: 'grill' }, ...over });

describe('the roll', () => {
  it('needs a kitchen and a caught cookable fish of an open place', () => {
    expect(cravingOptions(cook({ camp: [] }), LAKE)).toEqual([]);
    expect(cravingOptions(cook({ log: {} }), LAKE)).toEqual([]);
    expect(cravingOptions(cook({ log: caught('trout') }), LAKE)).toEqual([]);
    expect(cravingOptions(cook({ log: caught('trout') }), ['quiet-lake', 'river-bend'])).toEqual([{ speciesId: 'trout', method: 'grill' }]);
    expect(cravingOptions(cook({ log: caught('goldenTench') }), LAKE)).toEqual([]);
    expect(ensureCraving(cook({ camp: [] }), TODAY, LAKE).craving).toBeUndefined();
  });
  it('is the same for the same day and state, and stays for the day', () => {
    const a = ensureCraving(cook(), TODAY, LAKE);
    expect(ensureCraving(cook(), TODAY, LAKE).craving).toEqual(a.craving);
    const more = { ...a, log: caught('bream', 'carp', 'eel', 'perch', 'roach'), camp: ['grill', 'smoker'] as PlayerState['camp'] };
    expect(ensureCraving(more, TODAY, LAKE)).toBe(more);
  });
  it('avoids yesterday\'s fish, or its method when there is only one fish', () => {
    let p = ensureCraving(cook(), TODAY, LAKE);
    for (let i = 1; i <= 20; i++) {
      const before = p.craving!;
      p = ensureCraving(p, addDays(TODAY, i), LAKE);
      expect(p.craving!.speciesId).not.toBe(before.speciesId);
    }
    let one = ensureCraving(cook({ log: caught('perch'), camp: ['grill', 'smoker'] }), TODAY, LAKE);
    const first = one.craving!.method;
    one = ensureCraving(one, addDays(TODAY, 1), LAKE);
    expect(one.craving!.method).not.toBe(first);
    const only = ensureCraving(ensureCraving(cook({ log: caught('perch') }), TODAY, LAKE), addDays(TODAY, 1), LAKE);
    expect(only.craving).toMatchObject({ speciesId: 'perch', date: addDays(TODAY, 1) });
  });
});

describe('giving', () => {
  it('pays double, eats the dish once and counts it', () => {
    const p = wanting({ coins: 10, dishes: [dish('roach', 30), dish('perch', 40), dish('perch', 50)] });
    const r = giveCraving(p, 1, TODAY);
    expect(r.ok && r.coins).toBe(80);
    expect(r.state.coins).toBe(90);
    expect(r.state.dishes).toEqual([dish('roach', 30), dish('perch', 50)]);
    expect(r.state.cravingsMet).toBe(1);
    expect(openCraving(r.state, TODAY)).toBeUndefined();
    expect(giveCraving(r.state, 1, TODAY).ok).toBe(false);
    expect(giveCraving(p, 0, TODAY).ok).toBe(false);
    expect(giveCraving(p, 1, addDays(TODAY, 1)).ok).toBe(false);
  });
  it('"Sell dishes" keeps the best wanted one', () => {
    const p = wanting({ dishes: [dish('perch', 40), dish('perch', 50), dish('roach', 30), dish('perch', 60, 'smoker')] });
    expect(reservedDishIndex(p, TODAY)).toBe(1);
    const r = sellAllDishes(p, 1);
    expect(r.ok && r.coins).toBe(130);
    expect(r.state.dishes).toEqual([dish('perch', 50)]);
    expect(sellAllDishes(r.state, 0).ok).toBe(false);
    expect(reservedDishIndex(p, addDays(TODAY, 1))).toBe(-1);
  });
  it('the fifth reveals a hint for an unfound recipe of a caught fish', () => {
    const p = wanting({ cravingsMet: CRAVING.hintEvery - 1, dishes: [dish('perch', 40)], recipes: ['roach:grill'] });
    const r = giveCraving(p, 0, TODAY);
    expect(r.ok && r.reward).toEqual({ kind: 'hint', key: 'perch:grill' });
    expect(r.state.recipeHints).toEqual(['perch:grill']);
    expect(r.state.coins).toBe(p.coins + 80);
  });
  it('pays a little extra when there is nothing left to hint at', () => {
    const p = wanting({ cravingsMet: 9, dishes: [dish('perch', 40)], recipes: [...ALL_RECIPES] });
    expect(nextHintKey(p, 'x')).toBeUndefined();
    const r = giveCraving(p, 0, TODAY);
    expect(r.ok && r.reward).toEqual({ kind: 'coins', coins: CRAVING.extraCoins });
    expect(r.state.coins).toBe(p.coins + 80 + CRAVING.extraCoins);
  });
});

describe('saves and the dev flag', () => {
  it('old saves load without the new keys', () => {
    const p = normalizeSave({ player: newPlayer() }).player;
    for (const k of ['craving', 'cravingsMet', 'recipeHints']) expect(p).not.toHaveProperty(k);
  });
  it('keeps good fields and drops or clamps bad ones', () => {
    const good = { craving: { date: TODAY, speciesId: 'perch', method: 'smoker', done: true, said: true }, cravingsMet: 7, recipeHints: ['perch:grill'] };
    expect(normalizeSave({ player: { ...newPlayer(), ...good } }).player).toMatchObject(good);
    const bad = normalizeSave({ player: { ...newPlayer(), craving: { date: 'soon', speciesId: 'perch', method: 'grill' }, cravingsMet: 1e30, recipeHints: ['nope', 5] } }).player;
    expect(bad.craving).toBeUndefined();
    expect(bad.cravingsMet).toBe(CRAVING.maxMet);
    expect(bad.recipeHints).toBeUndefined();
  });
  it('parses the flag and forces the craving', () => {
    expect(parseCravingFlag('perch')).toEqual({ speciesId: 'perch', method: 'grill' });
    expect(parseCravingFlag('eel:smoker')).toEqual({ speciesId: 'eel', method: 'smoker' });
    expect(parseCravingFlag('1')).toBeNull();
    expect(openCraving(forceCraving(newPlayer(), 'perch', 'grill', TODAY), TODAY)).toMatchObject({ speciesId: 'perch' });
  });
});

describe('bubble lines', () => {
  afterEach(() => setLanguage('en'));
  it('fit a bubble (40 characters) for every dish in both languages', () => {
    for (const lang of ['en', 'pl'] as const) {
      setLanguage(lang);
      for (const line of trList('craving.eat')) expect(line.length, line).toBeLessThanOrEqual(40);
      for (const sp of SPECIES.filter((s) => isCookable(s)))
        for (const method of COOK_METHODS)
          for (const line of trList('craving.ask', { dish: dishName({ speciesId: sp.id, method }) })) expect(line.length, line).toBeLessThanOrEqual(40);
    }
  });
});
