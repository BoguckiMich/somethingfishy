import { describe, expect, it } from 'vitest';
import { buyCampItem } from './camp';
import {
  cooksLeft, ALL_RECIPES, RECIPE_CARDS, addSpice, allRecipes, allSpices, buySpice, collectDone, cookCheck, cookable, devDishes, dishMultiplier, dishName, dishPrice, dishesOf, dishesValue,
  gameMinute, hintLine, isFavourite, jobProgress, jobsOf, normalizeKitchen, ownedSpices, recipeFound, recipeKey, revealLine, sellAllDishes, sellDish, slotsFree, spiceCount, startCooking,
} from './cooking';
import { COOK, COOK_METHODS, FAVOURITES, SPICES, SPICE_IDS, SPICE_JAR_USES, SPICE_MAX, favouriteSpice, isCookable } from './data/kitchen';
import { POOL_SPECIES, SPECIES, speciesById } from './data/fish';
import { LOCATIONS, OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER } from './data/locations';
import { sold } from './data/shopStock';
import { newPlayer, priceFor, type BagFish, type PlayerState } from './inventory';
import { newQuests } from './quests/quests';
import { normalizeSave } from './save';

/** A small fish (the shortest the species gets: no star, so it is never a gold keeper). */
const fish = (speciesId: string, price = 20): BagFish => ({ speciesId, lengthCm: speciesById(speciesId)?.lengthCm[0] ?? 25, weightG: 300, price });
/** A player with both methods, salt in the jar, and these fish in the bag. */
const cook = (ids: string[] = ['roach'], extra: Partial<PlayerState> = {}): PlayerState => ({ ...newPlayer(), coins: 10_000, camp: ['grill', 'smoker'], spices: { salt: 5, dill: 5, lemon: 5, juniper: 5 }, bag: ids.map((id) => fish(id)), ...extra });
const NONE = null; // no checklist place: nothing is a "fits the checklist" keeper

describe('spices and favourites (data)', () => {
  it('sells the agreed spices at the agreed prices, by place', () => {
    const at = (place: string) => SPICES.filter((s) => s.place === place).map((s) => [s.id, s.price]);
    expect(at('quiet-lake')).toEqual([['salt', 20], ['dill', 45], ['lemon', 45]]);
    expect(at('river-bend')).toEqual([['garlic', 60], ['paprika', 60]]);
    expect(at('old-quarry')).toEqual([['juniper', 80], ['chilli', 80]]);
    expect(at('sea-pier')).toEqual([['seasalt', 35]]); // the cheap jar of the sea shop (slice 51b)
    expect(SPICE_JAR_USES).toBe(5);
  });

  it('puts each spice in its own place shop and nowhere else', () => {
    const stocks = [QUIET_LAKE, RIVER_BEND, OLD_QUARRY, SEA_PIER];
    for (const sp of SPICES) {
      const where = stocks.filter((l) => sold(l.shop, sp.id)).map((l) => l.id);
      expect(where, sp.id).toEqual([sp.place]);
    }
  });

  it('gives every ordinary fish a favourite for each method, never salt, and no trophy or legendary one', () => {
    for (const sp of SPECIES) {
      // The cave's own (slice 61) are not cookable, so the recipe total is the same for everyone.
      const unique = sp.rarity === 'trophy' || sp.rarity === 'legendary' || sp.side === true;
      expect(isCookable(sp), sp.id).toBe(!unique);
      if (unique) continue;
      for (const m of COOK_METHODS) {
        const f = favouriteSpice(sp.id, m)!;
        expect(SPICE_IDS, `${sp.id} ${m}`).toContain(f);
        expect(f).not.toBe('salt');
      }
    }
    expect(Object.keys(FAVOURITES).sort()).toEqual(POOL_SPECIES.map((s) => s.id).sort());
  });

  it('keeps the examples of the spec and uses every spice as somebody\'s favourite', () => {
    expect(favouriteSpice('perch', 'grill')).toBe('lemon');
    expect(favouriteSpice('eel', 'smoker')).toBe('juniper');
    expect(favouriteSpice('trout', 'grill')).toBe('dill');
    expect(favouriteSpice('bream', 'smoker')).toBe('paprika');
    const used = new Set(Object.values(FAVOURITES).flatMap((f) => [f.grill, f.smoker]));
    for (const id of SPICE_IDS.filter((i) => i !== 'salt')) expect(used.has(id), id).toBe(true);
  });

  it('has one recipe card per species and method', () => {
    expect(ALL_RECIPES).toHaveLength(POOL_SPECIES.length * 2);
    expect(RECIPE_CARDS).toHaveLength(ALL_RECIPES.length);
    expect(new Set(ALL_RECIPES).size).toBe(ALL_RECIPES.length);
  });
});

describe('prices and names', () => {
  it('multiplies by the method, a spice and the favourite', () => {
    expect(dishMultiplier('perch', 'grill', undefined)).toBe(1.5);
    expect(dishMultiplier('perch', 'grill', 'salt')).toBeCloseTo(1.9, 10);
    expect(dishMultiplier('perch', 'grill', 'lemon')).toBeCloseTo(2.5, 10);
    expect(dishMultiplier('eel', 'smoker', undefined)).toBe(2);
    expect(dishMultiplier('eel', 'smoker', 'dill')).toBeCloseTo(2.4, 10);
    expect(dishMultiplier('eel', 'smoker', 'juniper')).toBeCloseTo(3, 10);
    expect(dishPrice(20, 'perch', 'grill', 'lemon')).toBe(50);
    expect(dishPrice(7, 'roach', 'grill', undefined)).toBe(11); // 10.5 rounds
  });

  it('names the dish', () => {
    expect(dishName({ speciesId: 'perch', method: 'grill' })).toBe('Grilled perch');
    expect(dishName({ speciesId: 'eel', method: 'smoker', spice: 'juniper' })).toBe('Smoked eel with juniper');
    expect(dishName({ speciesId: 'crucian', method: 'grill', spice: 'salt' })).toBe('Grilled crucian carp with salt & pepper');
    expect(dishName({ speciesId: 'chub', method: 'smoker', spice: 'chilli' })).toBe('Smoked chub with smoked chilli');
  });

  it('knows a favourite dish', () => {
    expect(isFavourite({ speciesId: 'perch', method: 'grill', spice: 'lemon' })).toBe(true);
    expect(isFavourite({ speciesId: 'perch', method: 'smoker', spice: 'lemon' })).toBe(false);
    expect(isFavourite({ speciesId: 'perch', method: 'grill' })).toBe(false);
  });
});

describe('starting a dish', () => {
  it('takes the fish out of the bag, uses one pinch of the spice and fixes the price', () => {
    const r = startCooking(cook(['perch', 'roach']), 0, 'grill', 'lemon', 100, NONE);
    expect(r.ok).toBe(true);
    const s = r.state;
    expect(s.bag.map((f) => f.speciesId)).toEqual(['roach']);
    expect(spiceCount(s, 'lemon')).toBe(4);
    expect(jobsOf(s)).toEqual([{ speciesId: 'perch', method: 'grill', spice: 'lemon', price: 50, startAt: 100 }]);
    expect(slotsFree(s, 'grill')).toBe(0);
  });

  it('removes a spice from the list when the last use goes', () => {
    const s = startCooking(cook(['roach'], { spices: { salt: 1 } }), 0, 'grill', 'salt', 0, NONE).state;
    expect(s.spices).toBeUndefined();
  });

  it('cooks without a spice and leaves the jars alone', () => {
    const p = cook(['roach']);
    const s = startCooking(p, 0, 'smoker', undefined, 0, NONE).state;
    expect(s.spices).toEqual(p.spices);
    expect(jobsOf(s)[0].spice).toBeUndefined();
    expect(jobsOf(s)[0].price).toBe(40); // 20 x 2.0
  });

  it('needs the method, a free slot and the spice', () => {
    expect(cookCheck(cook(['roach'], { camp: [] }), 0, 'grill', undefined, NONE)).toBe('noMethod');
    expect(cookCheck(cook(['roach'], { camp: ['smoker'] }), 0, 'grill', undefined, NONE)).toBe('noMethod');
    expect(cookCheck(cook(['roach']), 0, 'grill', 'garlic', NONE)).toBe('noSpice');
    expect(cookCheck(cook(['roach']), 3, 'grill', undefined, NONE)).toBe('badIndex');
    const busy = startCooking(cook(['roach', 'rudd']), 0, 'grill', undefined, 0, NONE).state;
    expect(cookCheck(busy, 0, 'grill', undefined, NONE)).toBe('full');
    expect(startCooking(busy, 0, 'grill', undefined, 0, NONE).ok).toBe(false);
    expect(cookCheck(busy, 0, 'smoker', undefined, NONE)).toBeUndefined();
  });

  it('holds one fish in the grill and two in the smoker', () => {
    let s = cook(['roach', 'rudd', 'bleak', 'perch', 'ide']);
    for (let i = 0; i < 2; i++) s = startCooking(s, 0, 'smoker', undefined, 1440 * i, NONE).state;
    expect(slotsFree(s, 'smoker')).toBe(0);
    expect(startCooking(s, 0, 'smoker', undefined, 1440 * 2, NONE)).toMatchObject({ ok: false, error: 'full' });
    s = startCooking(s, 0, 'grill', undefined, 1440 * 2, NONE).state;
    expect(jobsOf(s)).toHaveLength(3);
    expect(s.bag).toHaveLength(2);
  });

  it('refuses a trophy and a fish that fits the checklist (the keepers), but a gold fish cooks', () => {
    const base = cook(['goldenTench']);
    expect(cookCheck(base, 0, 'grill', undefined, NONE)).toBe('keeper');
    expect(cookable(base, 0, NONE)).toBe(false);
    const gold = cook(['perch'], { bag: [{ ...fish('perch'), lengthCm: speciesById('perch')!.lengthCm[1] }] });
    expect(cookCheck(gold, 0, 'grill', undefined, NONE)).not.toBe('keeper');
    // At Quiet Lake's checklist a roach fits an open species slot, so it is a keeper there.
    const lake = cook(['roach']);
    expect(cookable(lake, 0, undefined)).toBe(false);
    expect(cookCheck(lake, 0, 'grill', undefined, undefined)).toBe('keeper');
  });

  it('does not offer the Cook button without a grill or smoker', () => {
    expect(cookable(cook(['roach'], { camp: [] }), 0, NONE)).toBe(false);
    expect(cookable(cook(['roach'], { camp: ['grill'] }), 0, NONE)).toBe(true);
  });

  it('caps the dishes at 20, counting those still cooking', () => {
    const dishes = Array.from({ length: 19 }, () => ({ speciesId: 'roach', method: 'grill' as const, price: 5 }));
    const p = cook(['rudd', 'bleak'], { dishes });
    const one = startCooking(p, 0, 'grill', undefined, 0, NONE);
    expect(one.ok).toBe(true);
    expect(cookCheck(one.state, 0, 'smoker', undefined, NONE)).toBe('dishesFull');
  });

  it('never mutates its input', () => {
    const p = cook(['roach']);
    const snap = JSON.stringify(p);
    startCooking(p, 0, 'grill', 'salt', 5, NONE);
    expect(JSON.stringify(p)).toBe(snap);
  });
});

describe('the daily limit', () => {
  const day = (d: number, minute = 600) => (d - 1) * 1440 + minute;
  const fill = (n: number) => cook(Array.from({ length: n }, () => 'roach'));

  it('lets Pajkel cook the daily limit of grill dishes and smoker dishes a day, counted when cooking starts', () => {
    let s = fill(9);
    expect(cooksLeft(s, 'grill', day(1))).toBe(COOK.dailyLimit);
    for (let i = 0; i < COOK.dailyLimit; i++) {
      s = startCooking(s, 0, 'grill', undefined, day(1, 100 + i * 100), NONE).state;
      s = collectDone(s, day(1, 100 + i * 100 + 60)).player; // the slot is free again
    }
    expect(cooksLeft(s, 'grill', day(1, 700))).toBe(0);
    expect(cooksLeft(s, 'smoker', day(1, 700))).toBe(COOK.dailyLimit);
    expect(cookCheck(s, 0, 'grill', undefined, NONE, day(1, 700))).toBe('doneToday');
    expect(startCooking(s, 0, 'grill', undefined, day(1, 700), NONE)).toMatchObject({ ok: false, error: 'doneToday' });
    expect(startCooking(s, 0, 'smoker', undefined, day(1, 700), NONE).ok).toBe(true);
  });

  it('resets when the game day changes (also across midnight and a nap)', () => {
    let s = fill(4);
    for (let i = 0; i < COOK.dailyLimit; i++) {
      s = startCooking(s, 0, 'smoker', undefined, day(1, 1300), NONE).state;
    }
    expect(cooksLeft(s, 'smoker', day(1, 1439))).toBe(0);
    expect(cooksLeft(s, 'smoker', day(2, 0))).toBe(COOK.dailyLimit);
    s = collectDone(s, day(2, 600)).player;
    expect(startCooking(s, 0, 'smoker', undefined, day(2, 600), NONE).state.cookDay).toEqual({ day: 2, grill: 0, smoker: 1 });
  });

  it('saves the day and counts, bounded', () => {
    const roundTrip = (cookDay: unknown) => normalizeSave({ player: { ...newPlayer(), cookDay }, clock: {} }).player.cookDay;
    expect(roundTrip({ day: 4, grill: 2, smoker: 1 })).toEqual({ day: 4, grill: 2, smoker: 1 });
    expect(roundTrip({ day: 4, grill: 99, smoker: -3 })).toEqual({ day: 4, grill: COOK.dailyLimit, smoker: 0 });
    for (const junk of [null, 5, { day: 'x', grill: 1 }, { day: 0, grill: 1 }, { day: 2, grill: 0, smoker: 0 }, []]) expect(roundTrip(junk)).toBeUndefined();
  });
});

describe('timing on the game clock', () => {
  it('counts the minutes since day 1 00:00', () => {
    expect(gameMinute({ day: 1, minute: 360 })).toBe(360);
    expect(gameMinute({ day: 3, minute: 10 })).toBe(2 * 1440 + 10);
  });

  it('clamps a job that starts in the future (the clock went back) and returns the changed player without events', () => {
    const s = startCooking(cook(['roach']), 0, 'smoker', undefined, 100_000, NONE).state;
    const r = collectDone(s, 1000);
    expect(r.events).toHaveLength(0);
    expect(r.player).not.toBe(s);
    expect(jobsOf(r.player)[0].startAt).toBe(1000);
  });

  it('finishes the grill after 60 minutes and the smoker after 240, each counted from when it went in', () => {
    let s = startCooking(cook(['roach', 'rudd', 'bleak']), 0, 'smoker', undefined, 0, NONE).state;
    s = startCooking(s, 0, 'smoker', undefined, 100, NONE).state;
    s = startCooking(s, 0, 'grill', undefined, 120, NONE).state;
    expect(collectDone(s, 179).events).toHaveLength(0);
    let r = collectDone(s, 180); // the grill: 120 + 60
    expect(r.events.map((e) => e.method)).toEqual(['grill']);
    expect(dishesOf(r.player)).toHaveLength(1);
    expect(slotsFree(r.player, 'grill')).toBe(1);
    r = collectDone(r.player, 239);
    expect(r.events).toHaveLength(0);
    r = collectDone(r.player, 240); // the first smoker fish
    expect(r.events).toHaveLength(1);
    r = collectDone(r.player, 339);
    expect(r.events).toHaveLength(0);
    r = collectDone(r.player, 340); // the second
    expect(r.events).toHaveLength(1);
    expect(dishesOf(r.player)).toHaveLength(3);
    expect(r.player.cooking).toBeUndefined();
  });

  it('counts a night, a nap or a big jump of the clock', () => {
    const s = startCooking(cook(['roach']), 0, 'smoker', undefined, gameMinute({ day: 1, minute: 22 * 60 }), NONE).state;
    const r = collectDone(s, gameMinute({ day: 2, minute: 6 * 60 }));
    expect(dishesOf(r.player)).toHaveLength(1);
  });

  it('reports the progress of a job', () => {
    const s = startCooking(cook(['roach']), 0, 'grill', undefined, 100, NONE).state;
    const job = jobsOf(s)[0];
    expect(jobProgress(job, 100)).toBe(0);
    expect(jobProgress(job, 130)).toBe(0.5);
    expect(jobProgress(job, 500)).toBe(1);
    expect(jobProgress(job, 50)).toBe(0); // a clock set back
  });

  it('does not wait for ever when the clock was set back', () => {
    const s = startCooking(cook(['roach']), 0, 'grill', undefined, 1_000_000, NONE).state;
    const r = collectDone(s, 10);
    expect(r.events).toHaveLength(0);
    expect(jobsOf(r.player)[0].startAt).toBe(10);
    expect(collectDone(r.player, 70).events).toHaveLength(1);
  });

  it('changes nothing while nothing is done', () => {
    const p = cook(['roach']);
    expect(collectDone(p, 1000).player).toBe(p);
  });
});

let dayCounter = 0;
describe('recipes and Pajkel\'s hints', () => {
  const cookDish = (p: PlayerState, speciesId: string, method: 'grill' | 'smoker', spice: Parameters<typeof startCooking>[3]) => {
    const withFish = { ...p, bag: [fish(speciesId)], camp: ['grill', 'smoker'] };
    const at = 1440 * ++dayCounter; // a new game day each time: the daily limit is not what these tests are about
    const started = startCooking(withFish, 0, method, spice, at, NONE);
    expect(started.ok).toBe(true);
    return collectDone(started.state, at + 1000);
  };

  it('finds a recipe the first time the favourite spice is used, and not again', () => {
    const p = cook([], { spices: { lemon: 9 } });
    const a = cookDish(p, 'perch', 'grill', 'lemon');
    expect(a.events[0].recipe).toBe(recipeKey('perch', 'grill'));
    expect(recipeFound(a.player, 'perch', 'grill')).toBe(true);
    expect(recipeFound(a.player, 'perch', 'smoker')).toBe(false);
    const b = cookDish(a.player, 'perch', 'grill', 'lemon');
    expect(b.events[0].recipe).toBeUndefined();
    expect(b.player.recipes).toEqual([recipeKey('perch', 'grill')]);
  });

  it('hints once by taste family after the first miss, then stays quiet, then gives the answer on the third', () => {
    let p = cook([], { spices: { salt: 9 } });
    const lines: (string | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      const r = cookDish(p, 'eel', 'smoker', 'salt');
      lines.push(r.events[0].line);
      p = r.player;
    }
    expect(lines).toEqual([hintLine('eel', 'smoker'), undefined, revealLine('eel', 'smoker'), undefined]);
    expect(hintLine('eel', 'smoker')).toBe('Not bad. Eel wants something sharper, I think.');
    expect(revealLine('eel', 'smoker')).toBe('Juniper. It has to be juniper.');
    expect(p.cookMiss?.[recipeKey('eel', 'smoker')]).toBe(4);
  });

  it('never gives the spice away in the hint, only its family', () => {
    for (const sp of POOL_SPECIES) for (const m of COOK_METHODS) {
      const line = hintLine(sp.id, m).toLowerCase();
      for (const s of SPICES) expect(line, `${sp.id} ${m}`).not.toContain(s.name.toLowerCase());
    }
  });

  it('counts misses per fish and method, and a dish without a spice is not a try', () => {
    let p = cook([], { spices: { salt: 9 } });
    p = cookDish(p, 'eel', 'smoker', undefined).player;
    expect(p.cookMiss).toBeUndefined();
    const r = cookDish(p, 'eel', 'grill', 'salt');
    expect(r.events[0].line).toBe(hintLine('eel', 'grill'));
    expect(Object.keys(r.player.cookMiss!)).toEqual([recipeKey('eel', 'grill')]);
  });

  it('says nothing more once the recipe is known', () => {
    let p = allRecipes(cook([], { spices: { salt: 9 } }));
    const r = cookDish(p, 'eel', 'smoker', 'salt');
    expect(r.events[0].line).toBeUndefined();
    p = r.player;
    expect(p.recipes).toHaveLength(ALL_RECIPES.length);
  });
});

describe('selling dishes', () => {
  const withDishes = (): PlayerState => ({ ...newPlayer(), quests: newQuests(), dishes: [{ speciesId: 'perch', method: 'grill', spice: 'lemon', price: 50 }, { speciesId: 'eel', method: 'smoker', price: 80 }] });

  it('sells one and all, in order, for the price fixed at cooking', () => {
    const one = sellDish(withDishes(), 1);
    expect(one).toMatchObject({ ok: true, coins: 80 });
    expect(one.state.coins).toBe(80);
    expect(dishesOf(one.state).map((d) => d.speciesId)).toEqual(['perch']);
    expect(sellDish(withDishes(), 5).ok).toBe(false);
    const all = sellAllDishes(withDishes());
    expect(all).toMatchObject({ ok: true, coins: 130 });
    expect(all.state.coins).toBe(130);
    expect(all.state.dishes).toBeUndefined();
    expect(sellAllDishes(all.state).ok).toBe(false);
    expect(dishesValue(dishesOf(withDishes()))).toBe(130);
  });

  it('counts for the sell-coins quests', () => {
    const p = withDishes();
    const quests = { ...p.quests!, list: [{ kind: 'sellCoins' as const, params: { target: 100 }, progress: 0, done: false, claimed: false, reward: { coins: 10, worms: 0 } }] };
    const r = sellAllDishes({ ...p, quests });
    expect(r.state.quests!.list[0].progress).toBe(100); // capped at its target
    expect(r.state.quests!.list[0].done).toBe(true);
  });

  it('builds dev dishes', () => {
    const p = devDishes(newPlayer(), 6);
    expect(dishesOf(p)).toHaveLength(6);
    expect(dishesOf(devDishes(newPlayer(), 99))).toHaveLength(COOK.maxDishes);
  });
});

describe('spices in the shop', () => {
  it('buys a jar of five uses at the place that sells it', () => {
    const p = { ...newPlayer(), coins: 100 };
    const r = buySpice(p, 'dill', QUIET_LAKE.shop);
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(55);
    expect(spiceCount(r.state, 'dill')).toBe(5);
    expect(spiceCount(buySpice(r.state, 'dill', QUIET_LAKE.shop).state, 'dill')).toBe(10);
  });

  it('refuses a spice from another place, a poor purse and an unknown id, without touching the state', () => {
    const p = { ...newPlayer(), coins: 100 };
    expect(buySpice(p, 'juniper', QUIET_LAKE.shop)).toMatchObject({ ok: false, error: 'notSoldHere', state: p });
    expect(buySpice({ ...p, coins: 10 }, 'dill', QUIET_LAKE.shop)).toMatchObject({ ok: false, error: 'needCoins', missing: 35 });
    expect(buySpice(p, 'pepper', QUIET_LAKE.shop)).toMatchObject({ ok: false, error: 'notSold' });
    expect(buySpice({ ...p, coins: 500 }, 'juniper', OLD_QUARRY.shop).ok).toBe(true);
    expect(buySpice({ ...p, coins: 500 }, 'garlic', RIVER_BEND.shop).ok).toBe(true);
  });

  it('caps the jars', () => {
    expect(spiceCount(addSpice(newPlayer(), 'dill', 500), 'dill')).toBe(SPICE_MAX);
    const full = { ...newPlayer(), coins: 999, spices: { dill: SPICE_MAX } };
    expect(buySpice(full, 'dill', QUIET_LAKE.shop).ok).toBe(false);
    expect(addSpice(newPlayer(), 'nope', 3)).toEqual(newPlayer());
  });

  it('lists the spices owned in shop order, and dev flag fills all', () => {
    const p = addSpice(addSpice(newPlayer(), 'lemon', 2), 'salt', 3);
    expect(ownedSpices(p)).toEqual([{ id: 'salt', count: 3 }, { id: 'lemon', count: 2 }]);
    expect(ownedSpices(allSpices(newPlayer())).map((s) => s.count)).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
  });
});

describe('the grill and the smoker in the camp shop', () => {
  it('cost 1400 and 2600, and the grill brings a free jar of salt & pepper (only once)', () => {
    const p = { ...newPlayer(), coins: 10_000 };
    const g = buyCampItem(p, 'grill');
    expect(g.ok).toBe(true);
    expect(g.state.coins).toBe(8600);
    expect(spiceCount(g.state, 'salt')).toBe(5);
    expect(buyCampItem(g.state, 'grill').ok).toBe(false);
    expect(spiceCount(g.state, 'salt')).toBe(5);
    const s = buyCampItem(g.state, 'smoker');
    expect(s.state.coins).toBe(6000);
    expect(spiceCount(s.state, 'salt')).toBe(5); // the smoker brings none
  });

  it('are not sold at the river or the quarry', () => {
    expect(sold(RIVER_BEND.shop, 'grill')).toBe(false);
    expect(buyCampItem({ ...newPlayer(), coins: 9999 }, 'grill', RIVER_BEND.shop)).toMatchObject({ ok: false, error: 'notSoldHere' });
    expect(LOCATIONS.length).toBe(4);
  });
});

describe('saving the kitchen', () => {
  const roundTrip = (p: Partial<PlayerState> & Record<string, unknown>): PlayerState => normalizeSave({ player: { ...newPlayer(), ...p }, clock: {} }).player;

  it('stores nothing for a player who never cooked', () => {
    const p = roundTrip({});
    for (const k of ['spices', 'cooking', 'dishes', 'recipes', 'cookMiss']) expect(k in p).toBe(false);
  });

  it('keeps a real kitchen through a save', () => {
    const real = startCooking(cook(['perch', 'eel']), 0, 'smoker', 'juniper', 500, NONE).state;
    const done = { ...real, dishes: [{ speciesId: 'perch', method: 'grill' as const, spice: 'lemon' as const, price: 50 }], recipes: [recipeKey('perch', 'grill')], cookMiss: { [recipeKey('eel', 'smoker')]: 2 } };
    const back = roundTrip(JSON.parse(JSON.stringify(done)));
    expect(back.spices).toEqual(done.spices);
    expect(back.cooking).toEqual(done.cooking);
    expect(back.dishes).toEqual(done.dishes);
    expect(back.recipes).toEqual(done.recipes);
    expect(back.cookMiss).toEqual(done.cookMiss);
  });

  it('drops junk and cuts everything to its limit', () => {
    const k = normalizeKitchen({
      spices: { salt: 3.7, dill: -2, lemon: 'x', juniper: 1e9, pepper: 4 },
      dishes: [
        ...Array.from({ length: 40 }, () => ({ speciesId: 'roach', method: 'grill', price: 5 })),
        { speciesId: 'nope', method: 'grill', price: 5 },
        { speciesId: 'goldenTench', method: 'grill', price: 5 },
        { speciesId: 'roach', method: 'fry', price: 5 },
        { speciesId: 'roach', method: 'grill', price: -1 },
        'x',
      ],
      cooking: [
        { speciesId: 'roach', method: 'grill', price: 5, startAt: 3 },
        { speciesId: 'rudd', method: 'grill', price: 5, startAt: 3 }, // a second grill job: no slot
        ...Array.from({ length: 6 }, () => ({ speciesId: 'bleak', method: 'smoker', spice: 'dill', price: 5, startAt: 1e30 })),
        { speciesId: 'roach', method: 'smoker', price: 5, startAt: 'soon' },
      ],
      recipes: ['perch:grill', 'perch:grill', 'perch:fry', 'nope:grill', 7],
      cookMiss: { 'eel:smoker': 99, 'eel:fry': 3, 'perch:grill': 'x' },
    });
    expect(k.spices).toEqual({ salt: 3, juniper: SPICE_MAX });
    expect(k.dishes).toHaveLength(COOK.maxDishes);
    // No room for jobs: the 20 dishes fill the cap.
    expect(k.cooking).toBeUndefined();
    expect(k.recipes).toEqual(['perch:grill']);
    expect(k.cookMiss).toEqual({ 'eel:smoker': 9 });
  });

  it('keeps at most the slots of each method and a finite start', () => {
    const k = normalizeKitchen({
      cooking: [
        { speciesId: 'roach', method: 'grill', price: 5, startAt: 3 },
        { speciesId: 'rudd', method: 'grill', price: 5, startAt: 3 },
        ...Array.from({ length: 6 }, () => ({ speciesId: 'bleak', method: 'smoker', spice: 'dill', price: 5, startAt: 1e30 })),
        { speciesId: 'roach', method: 'smoker', price: 5, startAt: Infinity },
      ],
    });
    expect(k.cooking!.filter((j) => j.method === 'grill')).toHaveLength(1);
    expect(k.cooking!.filter((j) => j.method === 'smoker')).toHaveLength(2);
    expect(k.cooking!.every((j) => Number.isFinite(j.startAt) && j.startAt <= 1.5e8)).toBe(true);
  });

  it('survives garbage', () => {
    for (const junk of [null, 5, 'x', [], { spices: 'x', dishes: 'x', cooking: 'x', recipes: 'x', cookMiss: 'x' }]) {
      expect(() => normalizeSave({ player: junk, clock: {} })).not.toThrow();
    }
    expect(normalizeKitchen({ spices: [1], dishes: {}, cooking: 3, recipes: 'x', cookMiss: [] })).toEqual({});
  });

  it('prices a dish from the bag fish price, not from a fresh roll', () => {
    const sp = speciesById('perch')!;
    expect(dishPrice(priceFor(sp, 20), 'perch', 'grill', 'lemon')).toBe(Math.round(priceFor(sp, 20) * 2.5));
  });
});
