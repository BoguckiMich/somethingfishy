import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../art/raster';
import { weatherEffects } from './daily/weather';
import { fishOfTheDay } from './daily/fotd';
import { POOL_SPECIES, SPECIES, speciesById } from './data/fish';
import { FAVOURITES, SPICES, favouriteSpice } from './data/kitchen';
import { LOCATIONS, OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER } from './data/locations';
import { RODS } from './data/rods';
import { WEATHER_IDS } from './data/weather';
import { sold } from './data/shopStock';
import { ALL_RECIPES, dishName, dishPrice, hintLine, recipeKey, revealLine } from './cooking';
import { candidates, fightProfile, pickSpecies, rollHookedFish, rollLength, weightG } from './fish';
import { ODD_TAG, lockedHint, pageProgress, placesOf, speciesAtPlace, whereWhen, wherePlaces } from './fishLog';
import { INITIAL_STATE, step, type FishingState, type SessionContext } from './fishingSession';
import { newPlayer } from './inventory';
import { canBiteWithin, poolAt, zoneAt, type Location } from './location';
import { withPlace } from './place';
import { retargetQuests, rollDay } from './quests/quests';
import { seededRng } from './random';
import { SEA_TIDE, tideBiteMul, tidePoolAt, tideSizeMul } from './seaTide';
import { TIDE_STATES, type TideState } from './tide';

const TIMES = ['dawn', 'day', 'dusk', 'night'] as const;
const NEW = ['herring', 'mackerel', 'flounder', 'garfish', 'seabass', 'cod', 'conger'];
const SURF = 6;
const POSTS = 20;
const OPEN = 33;

const biters = (distanceM: number, time: (typeof TIMES)[number], tide?: TideState, weather?: (typeof WEATHER_IDS)[number]): Set<string> => {
  const z = zoneAt(SEA_PIER, distanceM);
  return new Set(candidates(z.fishZone, time, weather ? weatherEffects(weather, 12 * 60) : undefined, tidePoolAt(SEA_PIER, distanceM, tide)).map((s) => s.id));
};

describe('sea species data (slice 51b, SEA_PIER.md section 5)', () => {
  const row = (id: string) => {
    const s = speciesById(id)!;
    return [s.times.join(','), s.rarity, s.pattern, (s.likes ?? []).join(',')];
  };

  it('the seven follow the design table', () => {
    expect(row('herring')).toEqual(['dawn,dusk', 'common', 'floater', 'overcast']);
    expect(row('mackerel')).toEqual(['day', 'common', 'darting', 'sunny']);
    expect(row('flounder')).toEqual(['dawn,day,dusk,night', 'common', 'sinker', '']);
    expect(row('garfish')).toEqual(['day', 'uncommon', 'darting', 'sunny']);
    expect(row('seabass')).toEqual(['dawn,day,dusk', 'uncommon', 'smooth', 'windy']);
    expect(row('cod')).toEqual(['dusk,night', 'uncommon', 'sinker', 'rain,fog']);
    expect(row('conger')).toEqual(['night', 'rare', 'erratic', '']);
  });

  it('only the conger is odd here, and the facts are short', () => {
    expect(NEW.filter((id) => speciesById(id)!.odd)).toEqual(['conger']);
    expect(ODD_TAG).toBe('Odd catch');
    for (const id of NEW) expect(speciesById(id)!.fact.length, id).toBeLessThan(90);
  });

  it('lengths and weights are realistic', () => {
    const w = (id: string, cm: number) => weightG(speciesById(id)!, cm);
    expect(w('herring', 28)).toBeGreaterThan(120);
    expect(w('herring', 28)).toBeLessThan(220);
    expect(w('mackerel', 38)).toBeGreaterThan(350);
    expect(w('mackerel', 38)).toBeLessThan(600);
    expect(w('flounder', 35)).toBeGreaterThan(350);
    expect(w('flounder', 35)).toBeLessThan(550);
    expect(w('garfish', 65)).toBeGreaterThan(200);
    expect(w('garfish', 65)).toBeLessThan(450);
    expect(w('seabass', 60)).toBeGreaterThan(1800);
    expect(w('seabass', 60)).toBeLessThan(3000);
    expect(w('cod', 80)).toBeGreaterThan(3500);
    expect(w('cod', 80)).toBeLessThan(5500);
    expect(w('conger', 120)).toBeGreaterThan(3500);
    expect(w('conger', 120)).toBeLessThan(7000);
  });

  it('prices sit a step above the quarry\'s: the commons 11-16, the uncommons 30-46, the rare conger 85', () => {
    for (const id of ['herring', 'mackerel', 'flounder']) expect(speciesById(id)!.basePrice, id).toBeGreaterThan(speciesById('orfe')!.basePrice);
    for (const id of ['garfish', 'seabass', 'cod']) expect(speciesById(id)!.basePrice, id).toBeGreaterThanOrEqual(speciesById('whitefish')!.basePrice);
    expect(speciesById('conger')!.basePrice).toBeGreaterThan(speciesById('burbot')!.basePrice);
    expect(speciesById('conger')!.basePrice).toBeLessThan(speciesById('catfish')!.basePrice);
  });

  it('shallow fish stay under the 0.4 cap and the deep ones are real fights', () => {
    for (const id of ['herring', 'mackerel', 'flounder', 'garfish']) {
      const s = speciesById(id)!;
      expect(s.zone).toBe('shallow');
      expect(fightProfile(s, s.lengthCm[1]).difficulty, id).toBeLessThanOrEqual(0.4);
    }
    for (const id of ['seabass', 'cod', 'conger']) expect(speciesById(id)!.zone).toBe('deep');
  });

  it('are pool species (sold, bagged, starred)', () => {
    for (const id of NEW) expect(POOL_SPECIES.map((s) => s.id)).toContain(id);
  });
});

describe('sea pools by band, hour, weather and tide', () => {
  it('surf = flounder, garfish; posts = mackerel, herring, sea bass; open sea = cod, conger, eel, herring, mackerel', () => {
    expect(Object.keys(SEA_PIER.zones[0].fishPool!).sort()).toEqual(['flounder', 'garfish']);
    expect(Object.keys(SEA_PIER.zones[1].fishPool!).sort()).toEqual(['herring', 'mackerel', 'seabass']);
    expect(Object.keys(SEA_PIER.zones[2].fishPool!).sort()).toEqual(['cod', 'conger', 'eel', 'herring', 'mackerel']);
  });

  it('the day, dawn and night fish are where the design puts them (falling tide = the plain pools)', () => {
    expect(biters(SURF, 'day', 'falling')).toEqual(new Set(['flounder', 'garfish']));
    expect(biters(SURF, 'night', 'falling')).toEqual(new Set(['flounder']));
    expect(biters(POSTS, 'day', 'falling')).toEqual(new Set(['mackerel', 'seabass']));
    expect(biters(POSTS, 'dawn', 'falling')).toEqual(new Set(['herring', 'seabass']));
    expect(biters(POSTS, 'night', 'falling')).toEqual(new Set(['herring']));
    expect(biters(OPEN, 'day', 'falling')).toEqual(new Set(['mackerel']));
    expect(biters(OPEN, 'dawn', 'falling')).toEqual(new Set(['herring', 'cod']));
    expect(biters(OPEN, 'night', 'falling')).toEqual(new Set(['cod', 'conger', 'eel']));
  });

  it('every band bites at every hour in every weather and every tide, and a pick is always the pool\'s own', () => {
    for (const d of [SURF, POSTS, OPEN]) {
      for (const t of TIMES) {
        for (const tide of [undefined, ...TIDE_STATES]) {
          for (const w of [undefined, ...WEATHER_IDS]) {
            const set = biters(d, t, tide, w);
            expect(set.size, `${d} ${t} ${tide} ${w}`).toBeGreaterThan(0);
            for (const id of set) expect(SEA_PIER.fishPool.species[id], id).toBeDefined();
          }
        }
      }
    }
  });

  it('every species is reachable and shows up over thousands of casts', () => {
    const seen = new Map<string, number>();
    for (let seed = 1; seed <= 3000; seed++) {
      const d = [SURF, POSTS, OPEN][seed % 3];
      const tide = TIDE_STATES[seed % 4];
      const h = rollHookedFish(zoneAt(SEA_PIER, d).fishZone, TIMES[(seed >> 2) % 4], mulberry32(seed), undefined, undefined, undefined, undefined, undefined, tidePoolAt(SEA_PIER, d, tide));
      seen.set(h.speciesId, (seen.get(h.speciesId) ?? 0) + 1);
    }
    for (const id of Object.keys(SEA_PIER.fishPool.species)) expect(seen.get(id) ?? 0, id).toBeGreaterThan(20);
  });

  it('weather likes (section 6): sun for mackerel and garfish, overcast for herring, rain and fog for cod, wind for sea bass', () => {
    const share = (id: string, d: number, time: (typeof TIMES)[number], weather: (typeof WEATHER_IDS)[number] | undefined, n = 4000): number => {
      const fx = weather ? weatherEffects(weather, 12 * 60) : undefined;
      const rng = seededRng(11);
      let hits = 0;
      for (let i = 0; i < n; i++) if (pickSpecies(zoneAt(SEA_PIER, d).fishZone, time, rng, undefined, undefined, fx, poolAt(SEA_PIER, d)).id === id) hits++;
      return hits / n;
    };
    expect(share('seabass', POSTS, 'day', 'windy')).toBeGreaterThan(share('seabass', POSTS, 'day', undefined) * 1.15);
    expect(share('cod', OPEN, 'night', 'rain')).toBeGreaterThan(share('cod', OPEN, 'night', undefined) * 1.1);
    expect(share('conger', OPEN, 'night', 'fog')).toBeGreaterThan(share('conger', OPEN, 'night', undefined) * 1.3); // fog doubles the rare
    // Overcast lets the herring bite all day (it likes it).
    expect(biters(POSTS, 'day', undefined, 'overcast').has('herring')).toBe(true);
    expect(biters(POSTS, 'day', undefined, 'sunny').has('herring')).toBe(false);
    expect(speciesById('mackerel')!.likes).toContain('sunny');
    expect(speciesById('garfish')!.likes).toContain('sunny');
  });

  it('the conger weighs like a quarter of a night bite in the open sea (rare x1.2), and the eel is shared from the lake', () => {
    let conger = 0;
    let eel = 0;
    const n = 4000;
    const rng = seededRng(5);
    for (let i = 0; i < n; i++) {
      const id = pickSpecies('deep', 'night', rng, undefined, undefined, undefined, poolAt(SEA_PIER, OPEN)).id;
      if (id === 'conger') conger++;
      if (id === 'eel') eel++;
    }
    expect(conger / n).toBeGreaterThan(0.1);
    expect(conger / n).toBeLessThan(0.25);
    expect(eel / n).toBeGreaterThan(0.2);
    expect(placesOf(speciesById('eel')!)).toEqual(['Quiet Lake', 'Sea pier']);
  });

  it('the open sea rolls bigger cod than the posts do at high tide share (the size skew)', () => {
    const mean = (pool: ReturnType<typeof poolAt>) => {
      const rng = seededRng(3);
      let sum = 0;
      for (let i = 0; i < 3000; i++) sum += rollLength(speciesById('cod')!, rng, pool);
      return sum / 3000;
    };
    expect(mean(poolAt(SEA_PIER, OPEN))).toBeGreaterThan(mean({ ...poolAt(SEA_PIER, OPEN), sizeSkew: undefined }));
  });
});

describe('the tide\'s effects (SEA_PIER.md section 4)', () => {
  it('rising: sea bass joins the surf, the countdown runs x1.3 in the surf and at the posts, not in the open sea', () => {
    expect(biters(SURF, 'day', 'rising').has('seabass')).toBe(true);
    expect(biters(SURF, 'day', 'falling').has('seabass')).toBe(false);
    expect(biters(SURF, 'night', 'rising').has('seabass')).toBe(false); // it still keeps its own hours
    expect(tideBiteMul(SEA_PIER, SURF, 'rising')).toBe(1.3);
    expect(tideBiteMul(SEA_PIER, POSTS, 'rising')).toBe(1.3);
    expect(tideBiteMul(SEA_PIER, OPEN, 'rising')).toBe(1);
  });

  it('high: the posts also roll from the open sea at weight 0.5, sizes skew up x1.15, the surf and the open sea keep their pools', () => {
    expect(biters(POSTS, 'night', 'high')).toEqual(new Set(['herring', 'cod', 'conger', 'eel']));
    expect(biters(POSTS, 'day', 'high')).toEqual(new Set(['mackerel', 'seabass']));
    const p = tidePoolAt(SEA_PIER, POSTS, 'high');
    expect(p.species.cod).toBeCloseTo(0.5, 10);
    expect(p.species.conger).toBeCloseTo(0.6, 10);
    expect(p.species.herring).toBeCloseTo(1 + 0.4, 10);
    expect(p.species.mackerel).toBeCloseTo(1 + 0.4, 10);
    expect(p.species.seabass).toBe(0.8);
    expect(tidePoolAt(SEA_PIER, SURF, 'high')).toStrictEqual(poolAt(SEA_PIER, SURF));
    expect(tidePoolAt(SEA_PIER, OPEN, 'high')).toStrictEqual(poolAt(SEA_PIER, OPEN));
    expect(tideSizeMul(SEA_PIER, 'high')).toBeCloseTo(1 / 1.15, 10);
    expect(tideBiteMul(SEA_PIER, POSTS, 'high')).toBe(1);
  });

  it('falling is normal: the very same pools, no speed change, no size change', () => {
    for (const d of [SURF, POSTS, OPEN]) {
      expect(tidePoolAt(SEA_PIER, d, 'falling')).toStrictEqual(poolAt(SEA_PIER, d));
      expect(tideBiteMul(SEA_PIER, d, 'falling')).toBe(1);
    }
    expect(tideSizeMul(SEA_PIER, 'falling')).toBe(1);
    expect(tideSizeMul(SEA_PIER, 'rising')).toBe(1);
    expect(tideSizeMul(SEA_PIER, 'low')).toBe(1);
  });

  it('low: surf bites x0.8 and the flounder x1.5; the posts and the open sea are untouched', () => {
    expect(tideBiteMul(SEA_PIER, SURF, 'low')).toBe(0.8);
    expect(tideBiteMul(SEA_PIER, POSTS, 'low')).toBe(1);
    expect(tidePoolAt(SEA_PIER, SURF, 'low').species.flounder).toBeCloseTo(1.5, 10);
    expect(tidePoolAt(SEA_PIER, SURF, 'low').species.garfish).toBe(1.2);
    expect(tidePoolAt(SEA_PIER, POSTS, 'low')).toStrictEqual(poolAt(SEA_PIER, POSTS));
    const share = (tide: TideState) => {
      const rng = seededRng(9);
      let hits = 0;
      for (let i = 0; i < 4000; i++) if (pickSpecies('shallow', 'day', rng, undefined, undefined, undefined, tidePoolAt(SEA_PIER, SURF, tide)).id === 'flounder') hits++;
      return hits / 4000;
    };
    expect(share('low')).toBeGreaterThan(share('falling') + 0.05);
  });

  it('rising and low make the sea bite sooner and later in a real session (same seed, same wait)', () => {
    const wait = (tide: TideState | undefined, d: number): number => {
      let total = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const ctx: SessionContext = { location: SEA_PIER, rod: RODS[2], barGear: RODS[2].barGear, rng: seededRng(seed), timeOfDay: () => 'day', tide: () => tide };
        let state: FishingState = step({ kind: 'casting', power: 1, distanceM: d, zone: zoneAt(SEA_PIER, d).fishZone }, { type: 'landed' }, ctx).state;
        let ms = 0;
        while (state.kind === 'waiting' && ms < 900_000) {
          state = step(state, { type: 'tick', dtMs: 25 }, ctx).state;
          ms += 25;
        }
        total += ms;
      }
      return total;
    };
    const base = wait('falling', SURF);
    expect(wait('rising', SURF) / base).toBeCloseTo(1 / 1.3, 1);
    expect(wait('low', SURF) / base).toBeCloseTo(1 / 0.8, 1);
    expect(wait('rising', POSTS) / wait('falling', POSTS)).toBeCloseTo(1 / 1.3, 1);
    expect(wait('rising', OPEN)).toBe(wait('falling', OPEN));
  });

  it('the lake, the river and the quarry never read the tide: equal pools, same plays, byte for byte', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND, OLD_QUARRY] as Location[]) {
      for (const d of [3, 20, 33]) {
        for (const tide of TIDE_STATES) expect(tidePoolAt(loc, d, tide), `${loc.id} ${d} ${tide}`).toStrictEqual(poolAt(loc, d));
        expect(tideBiteMul(loc, d, 'rising')).toBe(1);
        expect(tideSizeMul(loc, 'high')).toBe(1);
      }
      const play = (tide: (() => TideState | undefined) | undefined): string => {
        const out: unknown[] = [];
        for (let seed = 1; seed <= 25; seed++) {
          const d = 4 + ((seed * 7) % 34);
          const ctx: SessionContext = { location: loc, rod: RODS[2], barGear: RODS[2].barGear, rng: seededRng(seed), timeOfDay: () => (['dawn', 'day', 'dusk', 'night'] as const)[seed % 4], minute: () => 12 * 60, ...(tide ? { tide } : {}) };
          let state: FishingState = step({ kind: 'casting', power: 1, distanceM: d, zone: zoneAt(loc, d).fishZone }, { type: 'landed' }, ctx).state;
          let ms = 0;
          while (state.kind === 'waiting' && ms < 900_000) {
            state = step(state, { type: 'tick', dtMs: 25 }, ctx).state;
            ms += 25;
          }
          out.push(ms, state);
        }
        return JSON.stringify(out);
      };
      const plain = play(undefined);
      for (const tide of TIDE_STATES) expect(play(() => tide), `${loc.id} ${tide}`).toBe(plain);
    }
  });

  it('the data are the spec\'s', () => {
    expect(SEA_TIDE.risingBiteMul).toBe(1.3);
    expect(SEA_TIDE.lowSurfBiteMul).toBe(0.8);
    expect(SEA_TIDE.lowFlounderWeight).toBe(1.5);
    expect(SEA_TIDE.highOpenWeight).toBe(0.5);
    expect(SEA_TIDE.highSizeSkew).toBe(1.15);
    expect(INITIAL_STATE.kind).toBe('idle');
  });
});

describe('the sea fish live nowhere else (the eel is shared)', () => {
  it('the lake, the river and the quarry never bite them', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND, OLD_QUARRY]) for (const id of NEW) expect(loc.fishPool.species[id], `${loc.id} ${id}`).toBeUndefined();
    for (let seed = 1; seed <= 400; seed++) {
      const d = (seed * 7) % 40;
      for (const loc of [QUIET_LAKE, RIVER_BEND, OLD_QUARRY]) {
        const hooked = rollHookedFish(zoneAt(loc, d).fishZone, TIMES[seed % 4], mulberry32(seed), undefined, { distanceM: d, minute: 12 * 60 }, undefined, undefined, undefined, poolAt(loc, d));
        expect(NEW, `${loc.id} ${d}`).not.toContain(hooked.speciesId);
      }
    }
  });

  it('only the sea page lists them; every location still has pools that are subsets of its species', () => {
    for (const loc of LOCATIONS) for (const z of loc.zones) for (const id of Object.keys(z.fishPool ?? {})) expect(loc.fishPool.species[id], `${loc.id} ${z.id} ${id}`).toBeDefined();
    for (const id of NEW) expect(placesOf(speciesById(id)!)).toEqual(['Sea pier']);
  });
});

describe('the Sea pier log page (slice 51b)', () => {
  it('lists the eight fish of its pools (the eel first, then the new seven in roster order), and counts found n/8', () => {
    const ids = speciesAtPlace('sea-pier').map((s) => s.id);
    expect(ids).toEqual(['eel', ...NEW, 'harbourmaster', 'silverKing', 'oldFlat', 'otherAngler']); // then the sea's trophies and its legendary (slice 51d)
    expect(pageProgress({}, 'sea-pier')).toEqual({ found: 0, total: 12, complete: false });
    expect(speciesAtPlace('quiet-lake').map((s) => s.id)).toContain('eel');
    expect(speciesAtPlace('quiet-lake').map((s) => s.id)).not.toContain('cod');
  });

  it('sea-only fish say their bands, shared ones add the sea after their own places', () => {
    expect(wherePlaces(speciesById('flounder')!)).toBe('Sea pier: the surf');
    expect(wherePlaces(speciesById('seabass')!)).toBe('Sea pier: pier posts'); // the rising tide adds the surf, not the plain pool
    expect(wherePlaces(speciesById('cod')!)).toBe('Sea pier: open sea');
    expect(wherePlaces(speciesById('herring')!)).toBe('Sea pier: pier posts, open sea');
    expect(wherePlaces(speciesById('eel')!)).toBe('Quiet Lake · Sea pier: open sea');
    expect(whereWhen(speciesById('flounder')!)).toBe('The surf · any time');
    expect(whereWhen(speciesById('cod')!)).toBe('Open sea · dusk, night');
    expect(lockedHint(speciesById('garfish')!).text).toBe('The surf · by day');
  });
});

describe('sea salt and the sea recipes (slice 51b)', () => {
  it('sea salt is the sea shop\'s only spice, one cheap jar, and sold nowhere else', () => {
    const salt = SPICES.find((s) => s.id === 'seasalt')!;
    expect([salt.place, salt.price, salt.family]).toEqual(['sea-pier', 35, 'briny']);
    expect(salt.price).toBeLessThan(80);
    for (const loc of LOCATIONS) expect(sold(loc.shop, 'seasalt'), loc.id).toBe(loc.id === 'sea-pier');
  });

  it('every sea fish can be cooked both ways; five of the seven favour sea salt, and nothing on the lake or river does', () => {
    for (const id of NEW) {
      expect(FAVOURITES[id], id).toBeDefined();
      expect(ALL_RECIPES).toContain(recipeKey(id, 'grill'));
      expect(ALL_RECIPES).toContain(recipeKey(id, 'smoker'));
    }
    const wantsSalt = NEW.filter((id) => favouriteSpice(id, 'grill') === 'seasalt' || favouriteSpice(id, 'smoker') === 'seasalt');
    expect(wantsSalt).toEqual(['herring', 'mackerel', 'flounder', 'garfish', 'cod']);
    for (const sp of POOL_SPECIES) if (!NEW.includes(sp.id)) for (const m of ['grill', 'smoker'] as const) expect(favouriteSpice(sp.id, m), `${sp.id} ${m}`).not.toBe('seasalt');
  });

  it('names the dishes and prices them like the others (favourite = +1.0 on the method)', () => {
    expect(dishName({ speciesId: 'mackerel', method: 'smoker', spice: 'seasalt' })).toBe('Smoked mackerel with sea salt');
    expect(dishName({ speciesId: 'seabass', method: 'grill', spice: 'lemon' })).toBe('Grilled sea bass with lemon');
    expect(dishName({ speciesId: 'herring', method: 'smoker', spice: 'seasalt' })).toBe('Smoked herring with sea salt');
    expect(dishName({ speciesId: 'garfish', method: 'grill', spice: 'seasalt' })).toBe('Grilled garfish with sea salt');
    expect(dishPrice(14, 'mackerel', 'smoker', 'seasalt')).toBe(42);
    expect(dishPrice(46, 'cod', 'grill', 'seasalt')).toBe(115);
    expect(dishPrice(14, 'mackerel', 'smoker', 'salt')).toBe(34); // the free salt is only +0.4
    expect(hintLine('mackerel', 'smoker')).toContain('saltier');
    expect(revealLine('mackerel', 'smoker')).toBe('Sea salt. It has to be sea salt.');
  });
});

describe('quests and the fish of the day at the sea', () => {
  const atSea = (extra: object = {}) => withPlace({ ...newPlayer(), rodId: 'carbon', ...extra }, 'sea-pier');

  it('the fish of the day is a sea fish she can reach, whatever the day', () => {
    const live = new Set(Object.keys(SEA_PIER.fishPool.species));
    for (let d = 1; d <= 28; d++) {
      const f = fishOfTheDay(`2026-12-${String(d).padStart(2, '0')}`, atSea())!;
      expect(live.has(f.id), `${d} ${f.id}`).toBe(true);
      expect(canBiteWithin(SEA_PIER, f, 40)).toBe(true);
    }
    const bamboo = fishOfTheDay('2026-12-05', atSea({ rodId: 'bamboo' }))!;
    expect(canBiteWithin(SEA_PIER, bamboo, 14)).toBe(true);
  });

  it('species quests rolled at the sea ask for sea fish, and a lake quest carried to the sea is swapped for one', () => {
    for (let d = 1; d <= 20; d++) {
      for (const q of rollDay(`2026-12-${String(d).padStart(2, '0')}`, atSea())) {
        const id = (q.params as { speciesId?: string }).speciesId;
        if (id) expect(SEA_PIER.fishPool.species[id], `${d} ${id}`).toBeDefined();
      }
    }
    const quest = { kind: 'catchSpecies' as const, params: { target: 2, speciesId: 'roach' }, progress: 0, done: false, claimed: false, reward: { coins: 10, worms: 0 } };
    const here = atSea({ quests: { date: '2026-12-01', rerollUsed: false, list: [quest] } });
    const fixed = retargetQuests(here).quests!.list[0].params as { speciesId: string };
    expect(SEA_PIER.fishPool.species[fixed.speciesId]).toBeDefined();
  });

  it('the species list has no stray ids', () => {
    expect(SPECIES.filter((s) => NEW.includes(s.id))).toHaveLength(7);
  });
});
