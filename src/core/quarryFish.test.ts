import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../art/raster';
import { weatherEffects } from './daily/weather';
import { POOL_SPECIES, SPECIES, speciesById } from './data/fish';
import { LOCATIONS, OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { WEATHER_IDS } from './data/weather';
import { candidates, fightProfile, pickSpecies, rollHookedFish, rollLength, weightG } from './fish';
import { ODD_TAG, lockedHint, pageProgress, placesOf, speciesAtPlace, whereWhen, wherePlaces } from './fishLog';
import { poolAt, zoneAt } from './location';

const TIMES = ['dawn', 'day', 'dusk', 'night'] as const;
const NEW = ['orfe', 'ruffe', 'vendace', 'whitefish', 'lamprey'];
const QUARRY_IDS = [...NEW, 'burbot', 'perch', 'pike', 'tench'];
const midOf = (i: number) => (OLD_QUARRY.zones[i].fromM + OLD_QUARRY.zones[i].toM) / 2;
/** The species that can bite in band `i` at `time` (and weather). */
const biters = (i: number, time: (typeof TIMES)[number], weather?: (typeof WEATHER_IDS)[number]): Set<string> => {
  const z = OLD_QUARRY.zones[i];
  return new Set(candidates(z.fishZone, time, weather ? weatherEffects(weather, 12 * 60) : undefined, poolAt(OLD_QUARRY, midOf(i))).map((s) => s.id));
};

describe('quarry species data (slice 35b, OLD_QUARRY.md section 5)', () => {
  const row = (id: string) => {
    const s = speciesById(id)!;
    return [s.times.join(','), s.rarity, s.pattern, (s.likes ?? []).join(',')];
  };

  it('the five new species follow the design table', () => {
    expect(row('orfe')).toEqual(['day', 'common', 'smooth', 'sunny']);
    expect(row('ruffe')).toEqual(['dawn,day,dusk,night', 'common', 'darting', '']);
    expect(row('vendace')).toEqual(['dawn,dusk', 'common', 'floater', 'overcast']);
    expect(row('whitefish')).toEqual(['day', 'uncommon', 'smooth', 'sunny']);
    expect(row('lamprey')[1]).toBe('uncommon');
    expect(speciesById('lamprey')!.pattern).toBe('sinker'); // the heaviest pattern a normal fish has (abyssal belongs to the legendaries)
    expect(speciesById('lamprey')!.times).toContain('night');
  });

  it('the burbot is the lake\'s own species, shared with the quarry pit (it keeps its lake numbers)', () => {
    const b = speciesById('burbot')!;
    expect([b.zone, b.times.join(','), b.rarity, b.likes?.join(',')]).toEqual(['deep', 'night', 'rare', 'rain,fog']);
    expect(placesOf(b)).toEqual(['Quiet Lake', 'Old quarry']);
  });

  it('only the burbot, the lamprey and the conger of the sea are odd catches', () => {
    expect(SPECIES.filter((s) => s.odd).map((s) => s.id).sort()).toEqual(['burbot', 'conger', 'lamprey']); // the conger eel joined them at the sea (51b)
    expect(ODD_TAG).toBe('Odd catch');
  });

  it('lengths and weights are realistic', () => {
    const w = (id: string, cm: number) => weightG(speciesById(id)!, cm);
    expect(w('orfe', 40)).toBeGreaterThan(600);
    expect(w('orfe', 40)).toBeLessThan(900);
    expect(w('ruffe', 15)).toBeGreaterThan(30);
    expect(w('ruffe', 15)).toBeLessThan(60);
    expect(w('vendace', 25)).toBeGreaterThan(80);
    expect(w('vendace', 25)).toBeLessThan(150);
    expect(w('whitefish', 45)).toBeGreaterThan(800);
    expect(w('whitefish', 45)).toBeLessThan(1200);
    expect(w('lamprey', 45)).toBeGreaterThan(100);
    expect(w('lamprey', 45)).toBeLessThan(200);
  });

  it('prices sit with the river fish of the same rarity: commons a few coins, the uncommons 20-40', () => {
    const price = (id: string) => speciesById(id)!.basePrice;
    for (const id of ['orfe', 'ruffe', 'vendace']) expect(price(id), id).toBeLessThanOrEqual(10);
    expect(price('ruffe')).toBeLessThan(price('orfe'));
    for (const id of ['whitefish', 'lamprey']) {
      expect(price(id), id).toBeGreaterThanOrEqual(20);
      expect(price(id), id).toBeLessThanOrEqual(45);
    }
  });

  it('every fight stays inside the difficulty bands of the existing fish (shallow fish never above 0.4)', () => {
    for (const id of NEW) {
      const s = speciesById(id)!;
      const top = fightProfile(s, s.lengthCm[1]).difficulty;
      expect(top, id).toBeLessThanOrEqual(s.zone === 'shallow' ? 0.4 : 0.8);
    }
    expect(speciesById('lamprey')!.difficulty).toBeLessThanOrEqual(speciesById('zander')!.difficulty); // the hardest uncommon (0.7)
  });

  it('facts are short, and the log text names the quarry bands', () => {
    for (const id of NEW) expect(speciesById(id)!.fact.length, id).toBeLessThan(130);
    expect(speciesById('orfe')!.fact).toContain('1960');
    expect(wherePlaces(speciesById('orfe')!)).toBe('Old quarry: ledge');
    expect(wherePlaces(speciesById('whitefish')!)).toBe('Old quarry: drop-off, the pit');
    expect(wherePlaces(speciesById('lamprey')!)).toBe('Old quarry: the pit');
    expect(wherePlaces(speciesById('burbot')!)).toBe('Quiet Lake · Old quarry: the pit');
    expect(whereWhen(speciesById('vendace')!)).toBe('Drop-off · dawn, dusk');
    expect(lockedHint(speciesById('lamprey')!).text).toBe('The pit · at dawn and night');
  });
});

describe('quarry pools by band, hour and weather', () => {
  it('ledge = golden orfe, ruffe, perch, tench; drop-off = whitefish, vendace, perch, pike; the pit = whitefish, burbot, lamprey', () => {
    const all = (i: number) => new Set(TIMES.flatMap((t) => [...biters(i, t)]));
    expect([...all(0)].sort()).toEqual(['orfe', 'perch', 'ruffe', 'tench']);
    expect([...all(1)].sort()).toEqual(['perch', 'pike', 'vendace', 'whitefish']);
    expect([...all(2)].sort()).toEqual(['burbot', 'lamprey', 'whitefish']);
    expect(Object.keys(OLD_QUARRY.fishPool.species).sort()).toEqual([...QUARRY_IDS].sort());
  });

  it('the day, dawn and night fish are where the design puts them', () => {
    expect(biters(0, 'day').has('orfe')).toBe(true);
    expect(biters(0, 'night').has('orfe')).toBe(false);
    expect(biters(0, 'night').has('ruffe')).toBe(true);
    expect(biters(1, 'dawn').has('vendace')).toBe(true);
    expect(biters(1, 'dusk').has('vendace')).toBe(true);
    expect(biters(1, 'day').has('vendace')).toBe(false);
    expect(biters(1, 'day').has('whitefish')).toBe(true);
    expect(biters(2, 'day').has('whitefish')).toBe(true);
    expect(biters(2, 'night').has('burbot')).toBe(true);
    expect(biters(2, 'night').has('lamprey')).toBe(true);
    expect(biters(2, 'night').has('whitefish')).toBe(false);
  });

  it('overcast lets the vendace bite all day (it likes it)', () => {
    expect(biters(1, 'day', 'overcast').has('vendace')).toBe(true);
    expect(biters(1, 'day', 'sunny').has('vendace')).toBe(false);
  });

  it('every band has bites at every hour in every weather, and a pick is always one of the band\'s own species', () => {
    OLD_QUARRY.zones.forEach((z, i) => {
      const pool = poolAt(OLD_QUARRY, midOf(i));
      for (const t of TIMES) {
        for (const w of [undefined, ...WEATHER_IDS]) expect(biters(i, t, w).size, `${z.id} ${t} ${w}`).toBeGreaterThanOrEqual(1);
        for (let seed = 1; seed <= 60; seed++) {
          const s = pickSpecies(z.fishZone, t, mulberry32(seed), undefined, undefined, undefined, pool);
          expect(Object.keys(z.fishPool ?? {}), `${z.id} ${t}`).toContain(s.id);
        }
      }
    });
  });

  it('every species is reachable: each of the nine bites somewhere, and shows up in thousands of casts', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 3000; seed++) {
      const i = seed % 3;
      const hooked = rollHookedFish(OLD_QUARRY.zones[i].fishZone, TIMES[seed % 4], mulberry32(seed), undefined, { placeId: 'old-quarry', bandId: OLD_QUARRY.zones[i].id, distanceM: midOf(i), minute: 12 * 60 }, undefined, undefined, undefined, poolAt(OLD_QUARRY, midOf(i)));
      seen.add(hooked.speciesId);
    }
    expect([...seen].sort()).toEqual([...QUARRY_IDS].sort());
  });

  it('the pit rolls bigger whitefish than the drop-off (the size skew)', () => {
    const mean = (i: number) => {
      const sp = speciesById('whitefish')!;
      const pool = poolAt(OLD_QUARRY, midOf(i));
      let sum = 0;
      for (let seed = 1; seed <= 400; seed++) sum += rollLength(sp, mulberry32(seed), pool);
      return sum / 400;
    };
    expect(mean(2)).toBeGreaterThan(mean(1) + 3);
  });

  it('the burbot weighs about as much as an uncommon fish in the pit (its rarity is rare, the pool gives x3)', () => {
    const night = candidates('deep', 'night', undefined, poolAt(OLD_QUARRY, midOf(2)));
    expect(night.map((s) => s.id).sort()).toEqual(['burbot', 'lamprey']);
    let burbot = 0;
    for (let seed = 1; seed <= 600; seed++) if (pickSpecies('deep', 'night', mulberry32(seed), undefined, undefined, undefined, poolAt(OLD_QUARRY, midOf(2))).id === 'burbot') burbot++;
    expect(burbot).toBeGreaterThan(220);
    expect(burbot).toBeLessThan(380);
  });
});

describe('the quarry fish live nowhere else', () => {
  it('the lake and the river never bite them', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND]) {
      for (const id of NEW) expect(loc.fishPool.species[id], `${loc.id} ${id}`).toBeUndefined();
    }
    for (let seed = 1; seed <= 400; seed++) {
      const d = (seed * 7) % 40;
      for (const loc of [QUIET_LAKE, RIVER_BEND]) {
        const z = zoneAt(loc, d);
        const hooked = rollHookedFish(z.fishZone, TIMES[seed % 4], mulberry32(seed), undefined, { distanceM: d, minute: 12 * 60 }, undefined, undefined, undefined, poolAt(loc, d));
        expect(NEW, `${loc.id} ${d}`).not.toContain(hooked.speciesId);
      }
    }
  });

  it('they are pool species (sold, bagged, starred) and no trophy or legendary', () => {
    for (const id of NEW) expect(POOL_SPECIES.map((s) => s.id)).toContain(id);
  });
});

describe('the Old quarry log page (slice 35b)', () => {
  it('lists the nine fish of its pools, then its three trophies and its legendary (13), and counts found n/13', () => {
    const ids = speciesAtPlace('old-quarry').map((s) => s.id);
    expect([...ids].sort()).toEqual([...QUARRY_IDS, 'oldCopper', 'glassPike', 'miner', 'ironjaw'].sort());
    expect(ids.slice(0, 9).sort()).toEqual([...QUARRY_IDS].sort());
    expect(ids.slice(9)).toEqual(['oldCopper', 'glassPike', 'miner', 'ironjaw']);
    expect(pageProgress({}, 'old-quarry')).toEqual({ found: 0, total: 13, complete: false });
    const all = Object.fromEntries(ids.map((id) => [id, { count: 1, bestLengthCm: 10, bestWeightG: 10 }]));
    expect(pageProgress(all, 'old-quarry')).toEqual({ found: 13, total: 13, complete: true });
    expect(pageProgress({ lamprey: all.lamprey, burbot: all.burbot }, 'old-quarry').found).toBe(2);
  });

  it('the shared fish keep their other pages, and the lake and river totals only grew by the burbot-free numbers', () => {
    expect(speciesAtPlace('quiet-lake').map((s) => s.id)).toContain('burbot');
    expect(speciesAtPlace('quiet-lake').map((s) => s.id)).not.toContain('lamprey');
    expect(speciesAtPlace('river-bend').map((s) => s.id)).not.toContain('whitefish');
    expect(LOCATIONS).toHaveLength(4);
  });
});
