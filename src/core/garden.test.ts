import { describe, expect, it } from 'vitest';
import { buyCampItem } from './camp';
import { OLD_QUARRY_STOCK } from './data/shopStock';
import { BED_KINDS, GARDEN_ITEMS, STARTER_BEDS, bedKindById } from './data/garden';
import {
  addGardenItem,
  addScraps,
  advanceGarden,
  bedMinutesLeft,
  bedNeed,
  bedProgress,
  bayReport,
  bedStatus,
  buyBed,
  buyGardenItem,
  compostOf,
  gardenCalls,
  gardenOf,
  gardenStockOf,
  gardenSummary,
  newGarden,
  normalizeGarden,
  normalizeGardenSave,
  presetGarden,
  stockTank,
  tankFishIn,
  tapBed,
  tendAll,
  toolWorkable,
  tendBed,
  toolReady,
  withGarden,
  type Bed,
} from './garden';
import { baitCount, newPlayer, type PlayerState } from './inventory';
import { normalizeSave } from './save';
import { startCooking } from './cooking';
import { seededRng } from './random';

const rng = () => 0; // always the minimum
const stocked = (): PlayerState => ({ ...newPlayer(), coins: 10_000, camp: ['glasshouse'], gardenStock: { seeds: 10, compost: 6, fertiliser: 3 } });
/** Tend corn bed 0 up to "sown and watered", all at game minute `now`. */
const sown = (p: PlayerState, now = 0): PlayerState => {
  let s = p;
  for (const tool of ['hoe', 'seeds', 'can'] as const) s = tendBed(s, now, 0, tool, rng).state;
  return s;
};

describe('the beds', () => {
  it('start as four corn plots and one worm bed, bare', () => {
    const g = newGarden(100);
    expect(g.beds.map((b) => b.kind)).toEqual([...STARTER_BEDS]);
    expect(g.beds.every((b) => bedStatus(b) === 'prep')).toBe(true);
    expect(g.at).toBe(100);
  });

  it('tune a corn crop to one game day and a worm bed to half a day', () => {
    const minutes = (id: string) => bedKindById(id)!.stages.reduce((s, st) => s + st.minutes, 0);
    expect(minutes('corn')).toBe(1440);
    expect(minutes('worms')).toBe(720);
    for (const k of BED_KINDS) expect(k.stages.length).toBeGreaterThan(0);
  });

  it('say what a bed needs next, step by step', () => {
    const corn: Bed = { kind: 'corn', prep: 0, stage: 0, progress: 0, watered: false, fed: false };
    expect(bedNeed(corn)).toBe('hoe');
    expect(bedNeed({ ...corn, prep: 1 })).toBe('seeds');
    expect(bedNeed({ ...corn, prep: 2 })).toBe('can');
    expect(bedNeed({ ...corn, prep: 2, watered: true })).toBeNull();
    expect(bedNeed({ ...corn, prep: 2, stage: 3 })).toBe('harvest');
    expect(bedNeed({ kind: 'worms', prep: 0, stage: 0, progress: 0, watered: false, fed: false })).toBe('feed');
  });
});

describe('the first watering', () => {
  it('a freshly sown plot and a freshly composted worm bed are dry and need water for their first stage', () => {
    let p = stocked();
    for (const tool of ['hoe', 'seeds'] as const) p = tendBed(p, 0, 0, tool, rng).state;
    expect(gardenOf(p, 0).beds[0]).toMatchObject({ watered: false, stage: 0 });
    expect(bedNeed(gardenOf(p, 0).beds[0])).toBe('can');
    expect(gardenOf(p, 5000).beds[0]).toMatchObject({ stage: 0, progress: 0 });
    p = tendBed(p, 0, 4, 'feed', rng).state;
    expect(bedStatus(gardenOf(p, 0).beds[4])).toBe('dry');
    expect(bedNeed(gardenOf(p, 0).beds[4])).toBe('can');
  });
});

describe('the Feed tool in bulk', () => {
  it('says which item ran out and lights up only for what it can really do', () => {
    let p: PlayerState = { ...stocked(), gardenStock: { seeds: 4, compost: 4, fertiliser: 3 } };
    p = tendAll(tendAll(p, 0, 'hoe', rng).state, 0, 'seeds', rng).state;
    expect(toolWorkable(p, gardenOf(p, 0)).feed).toBe(4); // 3 plots by fertiliser + the worm box by compost
    const fed = tendAll(p, 0, 'feed', rng);
    expect(fed.done).toBe(4);
    expect(fed.needStock).toBe(true);
    expect(fed.missing).toBe('fertiliser');
    expect(gardenStockOf(fed.state, 'compost')).toBe(2);
    expect(toolWorkable(fed.state, gardenOf(fed.state, 0)).feed).toBe(0);
  });
});

describe('growing on the game clock', () => {
  it('grows a watered bed by the minutes that passed, and a stage ends dry', () => {
    const p = sown(stocked());
    const half = gardenOf(p, 240).beds[0];
    expect(half).toMatchObject({ stage: 0, progress: 240, watered: true });
    const done = gardenOf(p, 480).beds[0];
    expect(done).toMatchObject({ stage: 1, progress: 0, watered: false });
    expect(bedStatus(done)).toBe('dry');
  });

  it('pauses a dry bed: nothing grows and nothing dies', () => {
    const p = sown(stocked());
    const dry = gardenOf(p, 480);
    const much = advanceGarden(dry, 480 + 50_000);
    expect(much.beds[0]).toMatchObject({ stage: 1, progress: 0, watered: false });
  });

  it('ripens after three waterings and 24 game hours, then waits', () => {
    let p = sown(stocked());
    p = tendBed(p, 480, 0, 'can', rng).state;
    p = tendBed(p, 960, 0, 'can', rng).state;
    expect(bedStatus(gardenOf(p, 1000).beds[0])).toBe('growing');
    expect(bedStatus(gardenOf(p, 1440).beds[0])).toBe('ripe');
    expect(gardenOf(p, 99_999).beds[0].stage).toBe(3);
    expect(bedProgress(gardenOf(p, 1440).beds[0])).toBe(1);
  });

  it('does the same in one big step as in many small ones', () => {
    const g = withGarden(sown(stocked()), gardenOf(sown(stocked()), 0)).garden!;
    let small = g;
    for (let t = 10; t <= 480; t += 10) small = advanceGarden(small, t);
    expect(advanceGarden(g, 480).beds).toEqual(small.beds);
  });

  it('only moves the stamp when the clock goes back (a dev flag)', () => {
    const g = advanceGarden(sown(stocked(), 500).garden!, 500);
    const back = advanceGarden(g, 100);
    expect(back.at).toBe(100);
    expect(back.beds).toEqual(g.beds);
  });

  it('counts the progress and the minutes left', () => {
    const b = gardenOf(sown(stocked()), 240).beds[0];
    expect(bedProgress(b)).toBeCloseTo(240 / 1440);
    expect(bedMinutesLeft(b)).toBe(1440 - 240);
    expect(bedMinutesLeft(newGarden(0).beds[0])).toBe(1440);
  });
});

describe('tending', () => {
  it('hoes, sows (one seed) and waters a corn plot', () => {
    let p = stocked();
    let r = tendBed(p, 0, 0, 'hoe', rng);
    expect(r.ok).toBe(true);
    p = r.state;
    expect(gardenStockOf(p, 'seeds')).toBe(10);
    r = tendBed(p, 0, 0, 'seeds', rng);
    p = r.state;
    expect(gardenStockOf(p, 'seeds')).toBe(9);
    expect(bedNeed(gardenOf(p, 0).beds[0])).toBe('can');
    p = tendBed(p, 0, 0, 'can', rng).state;
    expect(bedStatus(gardenOf(p, 0).beds[0])).toBe('growing');
  });

  it('refuses the wrong tool and a prep step without stock, leaving the state alone', () => {
    const p = stocked();
    expect(tendBed(p, 0, 0, 'can', rng)).toMatchObject({ ok: false, error: 'wrongTool', state: p });
    expect(tendBed(p, 0, 0, 'harvest', rng).error).toBe('wrongTool');
    expect(tendBed(p, 0, 9, 'hoe', rng).error).toBe('noBed');
    const noSeeds = tendBed({ ...tendBed(p, 0, 0, 'hoe', rng).state, gardenStock: {} }, 0, 0, 'seeds', rng);
    expect(noSeeds).toMatchObject({ ok: false, error: 'needStock' });
  });

  it('gives a worm bed compost (two) as its prep and then waters it', () => {
    let p = stocked();
    p = tendBed(p, 0, 4, 'feed', rng).state;
    expect(compostOf(p)).toBe(4);
    p = tendBed(p, 0, 4, 'can', rng).state;
    expect(bedStatus(gardenOf(p, 0).beds[4])).toBe('growing');
    expect(gardenOf(p, 360).beds[4].stage).toBe(1);
    expect(tendBed({ ...p, gardenStock: { compost: 1 } }, 0, 3, 'feed', rng).error).toBe('wrongTool');
  });

  it('harvests ripe corn into corn bait and starts the bed over', () => {
    const p = withGarden(stocked(), presetGarden('ripe', 0));
    const r = tendBed(p, 0, 0, 'harvest', () => 0.5);
    expect(r.harvest).toMatchObject({ index: 0, bait: 'corn', n: 10 });
    expect(baitCount(r.state, 'corn')).toBe(10);
    expect(bedStatus(gardenOf(r.state, 0).beds[0])).toBe('prep');
    expect(gardenOf(r.state, 0).beds[0].prep).toBe(0);
  });

  it('harvests worms into the worm count', () => {
    const p = withGarden(stocked(), presetGarden('ripe', 0));
    const r = tendBed(p, 0, 4, 'harvest', () => 0.99);
    expect(r.harvest).toMatchObject({ bait: 'worm', n: 20 });
    expect(r.state.worms).toBe(p.worms + 20);
  });

  it('keeps every harvest inside the data range', () => {
    const p = withGarden(stocked(), presetGarden('ripe', 0));
    const random = seededRng(7);
    for (let i = 0; i < 60; i++) {
      const c = tendBed(p, 0, 0, 'harvest', random).harvest!.n;
      const w = tendBed(p, 0, 4, 'harvest', random).harvest!.n;
      expect(c).toBeGreaterThanOrEqual(8);
      expect(c).toBeLessThanOrEqual(12);
      expect(w).toBeGreaterThanOrEqual(10);
      expect(w).toBeLessThanOrEqual(20);
    }
  });

  it('fertiliser (Feed on a sown corn plot) once per crop gives half again as much corn', () => {
    let p = sown(stocked());
    p = tendBed(p, 0, 0, 'feed', rng).state;
    expect(gardenStockOf(p, 'fertiliser')).toBe(2);
    expect(tendBed(p, 0, 0, 'feed', rng).error).toBe('wrongTool'); // only once
    const ripe = withGarden(p, { ...gardenOf(p, 0), beds: gardenOf(p, 0).beds.map((b, i) => (i === 0 ? { ...b, stage: 3, watered: false, progress: 0 } : b)) });
    const r = tendBed(ripe, 0, 0, 'harvest', () => 0.5);
    expect(r.harvest!.n).toBe(15);
    // and the next crop is not fertilised
    expect(gardenOf(r.state, 0).beds[0].fed).toBe(false);
  });

  it('does not fertilise a bare bed, a worm bed or a ripe one', () => {
    const p = stocked();
    expect(tendBed(p, 0, 0, 'feed', rng).error).toBe('wrongTool');
    const ripe = withGarden(p, presetGarden('ripe', 0));
    expect(tendBed(ripe, 0, 0, 'feed', rng).error).toBe('wrongTool');
    expect(tendBed({ ...ripe, garden: presetGarden('mixed', 0) }, 0, 4, 'feed', rng).error).toBe('wrongTool');
  });

  it('does the next step on a tap, and says when the bed just grows', () => {
    let p = stocked();
    p = tapBed(p, 0, 0, rng).state; // hoe
    p = tapBed(p, 0, 0, rng).state; // seeds
    p = tapBed(p, 0, 0, rng).state; // water
    expect(bedStatus(gardenOf(p, 0).beds[0])).toBe('growing');
    expect(tapBed(p, 0, 0, rng)).toMatchObject({ ok: false, error: 'wrongTool' });
  });

  it('applies a tool to every bed it can work on, until the stock runs out', () => {
    const p = { ...stocked(), gardenStock: { seeds: 2 } };
    const hoed = tendAll(p, 0, 'hoe', rng);
    expect(hoed.done).toBe(4); // the four corn plots; the worm bed does not need a hoe
    const sowed = tendAll(hoed.state, 0, 'seeds', rng);
    expect(sowed.done).toBe(2);
    expect(sowed.needStock).toBe(true);
    expect(gardenStockOf(sowed.state, 'seeds')).toBe(0);
    const watered = tendAll(sowed.state, 0, 'can', rng);
    expect(watered.done).toBe(2);
  });

  it('collects every ripe bed with the Harvest tool', () => {
    const p = withGarden(stocked(), presetGarden('ripe', 0));
    const r = tendAll(p, 0, 'harvest', rng);
    expect(r.done).toBe(5);
    expect(r.harvests.map((h) => h.bait)).toEqual(['corn', 'corn', 'corn', 'corn', 'worm']);
    expect(baitCount(r.state, 'corn')).toBe(32);
  });

  it('never mutates its input', () => {
    const p = stocked();
    const frozen = JSON.stringify(p);
    tendAll(p, 0, 'hoe', rng);
    tendBed(p, 0, 0, 'hoe', rng);
    expect(JSON.stringify(p)).toBe(frozen);
  });

  it('lights the tools that have work and counts the beds', () => {
    const g = presetGarden('mixed', 0);
    expect(toolReady(g)).toEqual({ hoe: 1, seeds: 0, can: 1, feed: 1, harvest: 1, fish: 0 }); // feed: bed 2 can still be fertilised (bed 1 already is)
    expect(gardenSummary(withGarden(stocked(), g), 0)).toEqual({ ripe: 1, dry: 1, prep: 1, growing: 2 });
  });
});

describe('the stock and the shop', () => {
  it('adds and takes garden items, never below 0 or above 99', () => {
    let p = addGardenItem(newPlayer(), 'seeds', 3);
    expect(gardenStockOf(p, 'seeds')).toBe(3);
    p = addGardenItem(p, 'seeds', -10);
    expect(p.gardenStock).toBeUndefined();
    expect(gardenStockOf(addGardenItem(newPlayer(), 'compost', 500), 'compost')).toBe(99);
    expect(addGardenItem(newPlayer(), 'nope' as 'seeds', 1)).toEqual(newPlayer());
  });

  it('leaves fish scraps when Pajkel starts a dish', () => {
    expect(compostOf(addScraps(newPlayer()))).toBe(1);
    const p: PlayerState = { ...newPlayer(), camp: ['grill'], bag: [{ speciesId: 'perch', lengthCm: 20, weightG: 200, price: 10 }], spices: { salt: 5 } };
    const r = startCooking(p, 0, 'grill', undefined, 600, null);
    expect(r.ok).toBe(true);
    expect(compostOf(r.state)).toBe(1);
  });

  it('sells packs, only once she owns the glasshouse, at every place', () => {
    const p = { ...newPlayer(), coins: 1000 };
    expect(buyGardenItem(p, 'seeds')).toMatchObject({ ok: false, error: 'locked' });
    const own = { ...p, camp: ['glasshouse'] };
    const r = buyGardenItem(own, 'seeds');
    expect(r.ok).toBe(true);
    expect(gardenStockOf(r.state, 'seeds')).toBe(5);
    expect(r.state.coins).toBe(990);
    expect(buyGardenItem(own, 'compost', OLD_QUARRY_STOCK).ok).toBe(true);
    expect(buyGardenItem({ ...own, coins: 3 }, 'fertiliser')).toMatchObject({ ok: false, error: 'needCoins', missing: 17 });
    expect(buyGardenItem(own, 'tractor')).toMatchObject({ ok: false, error: 'notSold' });
    expect(GARDEN_ITEMS.map((i) => i.id)).toEqual(['seeds', 'fertiliser', 'compost', 'fishfood']);
  });

  it('comes with seeds and compost when the glasshouse is bought', () => {
    const r = buyCampItem({ ...newPlayer(), coins: 2000 }, 'glasshouse');
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(500);
    expect(gardenStockOf(r.state, 'seeds')).toBe(4);
    expect(compostOf(r.state)).toBe(2);
    // not bought away from Quiet Lake
    expect(buyCampItem({ ...newPlayer(), coins: 2000 }, 'glasshouse', OLD_QUARRY_STOCK)).toMatchObject({ ok: false, error: 'notSoldHere' });
  });
});

describe('the saved garden', () => {
  it('roundtrips through the save', () => {
    const p = withGarden({ ...stocked(), camp: ['glasshouse'] }, presetGarden('mixed', 1234));
    const save = normalizeSave(JSON.parse(JSON.stringify({ player: p, clock: { day: 1, minute: 60 } })));
    expect(save.player.garden).toEqual(p.garden);
    expect(save.player.gardenStock).toEqual(p.gardenStock);
  });

  it('is no key at all in an old save or an empty garden', () => {
    const save = normalizeSave({ player: { ...newPlayer() }, clock: {} });
    expect('garden' in save.player).toBe(false);
    expect('gardenStock' in save.player).toBe(false);
    expect(normalizeGardenSave({ garden: 'x', gardenStock: { seeds: -4, nope: 3 } })).toEqual({});
  });

  it('cleans junk: unknown kinds, ranges, a stage without its prep, missing beds', () => {
    const g = normalizeGarden({
      at: -5,
      beds: [{ kind: 'corn', prep: 9, stage: 99, progress: 5, watered: true, fed: true }, { kind: 'tractor' }, { kind: 'corn', prep: 0, stage: 2, progress: 50, watered: true, fed: true }, 7],
    })!;
    expect(g.at).toBe(0);
    expect(g.beds).toHaveLength(5); // padded back up to the starter beds
    expect(g.beds[0]).toMatchObject({ kind: 'corn', prep: 2, stage: 3, watered: false, progress: 0 }); // ripe: no watering, no progress
    expect(g.beds[1]).toMatchObject({ kind: 'corn', prep: 0, stage: 0, watered: false, fed: false });
    expect(normalizeGarden({ beds: [] })).toBeUndefined();
    expect(normalizeGarden(null)).toBeUndefined();
  });

  it('keeps the garden and the stock off a player without the glasshouse (nothing calls)', () => {
    expect(gardenCalls(newPlayer(), 0)).toBe(false);
    const p = withGarden({ ...newPlayer(), camp: ['glasshouse'] }, presetGarden('dry', 0));
    expect(gardenCalls(p, 0)).toBe(true);
    expect(gardenCalls(withGarden(p, presetGarden('empty', 0)), 0)).toBe(false);
  });
});

describe('the bait farm (slice 49)', () => {
  const small = (id: string) => ({ speciesId: id, lengthCm: 12, weightG: 30, price: 4 });
  const farm = (): PlayerState => {
    const p = { ...stocked(), bag: [small('roach'), small('perch'), small('rudd'), small('bleak')], gardenStock: { compost: 6, fishfood: 6, seeds: 4 } };
    return buyBed(buyBed(p, 0, 'flybox').state, 0, 'tank').state;
  };
  const idx = (p: PlayerState, kind: string) => gardenOf(p, 0).beds.findIndex((b) => b.kind === kind);

  it('sells each extra bed once, for coins, after the glasshouse', () => {
    const p = { ...newPlayer(), coins: 5000 };
    expect(buyBed(p, 0, 'tank')).toMatchObject({ ok: false, error: 'locked' });
    const own = { ...p, camp: ['glasshouse'] };
    const r = buyBed(own, 0, 'flybox');
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(4600);
    expect(gardenOf(r.state, 0).beds.at(-1)?.kind).toBe('flybox');
    expect(buyBed(r.state, 0, 'flybox')).toMatchObject({ ok: false, error: 'owned' });
    expect(buyBed({ ...own, coins: 100 }, 0, 'tank')).toMatchObject({ ok: false, error: 'needCoins', missing: 700 });
    expect(buyBed(own, 0, 'corn')).toMatchObject({ ok: false, error: 'notSold' });
  });

  it('grows maggots in the fly box: scraps, then water twice, then 10-15 maggots', () => {
    let p = farm();
    const i = idx(p, 'flybox');
    p = tendBed(p, 0, i, 'feed', rng).state;
    expect(gardenStockOf(p, 'compost')).toBe(3);
    for (let n = 0; n < 2; n++) p = tendBed(p, n * 300, i, 'can', rng).state;
    expect(bedStatus(gardenOf(p, 600).beds[i])).toBe('ripe');
    const r = tendBed(p, 600, i, 'harvest', () => 0.999);
    expect(r.harvest).toMatchObject({ bait: 'maggots', n: 15 });
    expect(baitCount(r.state, 'maggots')).toBe(15);
    expect(bedNeed(gardenOf(r.state, 600).beds[i])).toBe('feed');
  });

  it('takes two small fish from the bag for the tank, and keeps them for good', () => {
    let p = farm();
    const i = idx(p, 'tank');
    expect(bedNeed(gardenOf(p, 0).beds[i])).toBe('fish');
    expect(tapBed(p, 0, i, rng)).toMatchObject({ ok: false, error: 'needFish' });
    expect(tankFishIn(p)).toEqual([0, 2, 3]);
    expect(stockTank(p, 0, i, [0, 1])).toMatchObject({ ok: false, error: 'needFish' }); // a perch is not a small fish
    expect(stockTank(p, 0, i, [0])).toMatchObject({ ok: false, error: 'needFish' });
    expect(stockTank(p, 0, i, [0, 0])).toMatchObject({ ok: false, error: 'needFish' });
    const r = stockTank(p, 0, i, [0, 2]);
    expect(r.ok).toBe(true);
    p = r.state;
    expect(p.bag.map((f) => f.speciesId)).toEqual(['perch', 'bleak']);
    expect(gardenOf(p, 0).beds[i].fish).toEqual(['roach', 'rudd']);
    p = tendBed(p, 0, i, 'feed', rng).state;
    expect(gardenStockOf(p, 'fishfood')).toBe(4);
    for (let n = 0; n < 2; n++) p = tendBed(p, n * 480, i, 'can', rng).state;
    const h = tendBed(p, 960, i, 'harvest', rng);
    expect(h.harvest).toMatchObject({ bait: 'live', n: 5 });
    const after = gardenOf(h.state, 960).beds[i];
    expect(after.fish).toEqual(['roach', 'rudd']);
    expect(bedNeed(after)).toBe('feed'); // fed again, no new fish
  });

  it('is not hurt by a bad saved tank', () => {
    const bad = { at: 0, beds: [...STARTER_BEDS.map((kind) => ({ kind })), { kind: 'tank', prep: 2, stage: 0, fish: ['carp', 7] }] };
    expect(normalizeGarden(bad)!.beds.at(-1)).toMatchObject({ kind: 'tank', prep: 0 });
    const ok = normalizeGarden({ ...bad, beds: [...bad.beds.slice(0, -1), { kind: 'tank', prep: 2, fish: ['bleak', 'roach', 'rudd'] }] })!;
    expect(ok.beds.at(-1)?.fish).toEqual(['bleak', 'roach']);
  });

  it('presets the extra beds too', () => {
    const g = presetGarden('ripe', 0, ['flybox', 'tank']);
    expect(g.beds.slice(-2).map(bedStatus)).toEqual(['ripe', 'ripe']);
    expect(g.beds.at(-1)?.fish).toHaveLength(2);
  });

  it('reports what a bay wants and which other bays call (slice 49 polish)', () => {
    const p = farm();
    const beds = gardenOf(p, 0).beds;
    const bayOf = beds.map((b) => (b.kind === 'flybox' || b.kind === 'tank' ? 1 : 0));
    // Bay 0 (the corn and worms): nothing ripe or dry, but the tank on bay 1 wants fish and the fly box wants scraps.
    const here = bayReport(beds, bayOf, 0);
    expect(here).toMatchObject({ ripe: 0, dry: 0, needsFish: false, callingBays: [1] });
    // Bay 1: the tank's call is its own, not another bay's (the worm bed on bay 0 wants compost).
    const there = bayReport(beds, bayOf, 1);
    expect(there.needsFish).toBe(true);
    expect(there.callingBays).toEqual([0]);
    // All ripe: counted on the bay on screen, and the other bay still calls.
    const ripe = presetGarden('ripe', 0, ['flybox', 'tank']).beds;
    const ripeBays = ripe.map((b) => (b.kind === 'flybox' || b.kind === 'tank' ? 1 : 0));
    expect(bayReport(ripe, ripeBays, 0).ripe).toBe(ripe.filter((b) => ripeBays[ripe.indexOf(b)] === 0).length);
    expect(bayReport(ripe, ripeBays, 0).callingBays).toEqual([1]);
    // A single bay never has another one calling.
    expect(bayReport(ripe, ripe.map(() => 0), 0).callingBays).toEqual([]);
  });
});
