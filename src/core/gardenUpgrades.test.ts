import { describe, expect, it } from 'vitest';
import { DECORATIONS, GARDEN_UPGRADES, SOIL_STAGE_MULT } from './data/gardenUpgrades';
import { STARTER_BEDS, bedKindById } from './data/garden';
import { bedNeed, bedProgress, gardenMods, gardenOf, tendBed, toolReady, withGarden, type GardenState } from './garden';
import {
  buyDecor,
  buyUpgrade,
  decorOn,
  decorShown,
  grantAllUpgrades,
  hasUpgrade,
  normalizeDecor,
  normalizeUpgrades,
  plotCount,
  setDecor,
  upgradeStatus,
} from './gardenUpgrades';
import { glasshouseSlots } from '../art/glasshouseLayout';
import { newPlayer, type PlayerState } from './inventory';
import { normalizeSave } from './save';

const rng = () => 0;
const rich = (): PlayerState => ({ ...newPlayer(), coins: 10_000, camp: ['glasshouse'], gardenStock: { seeds: 20, compost: 6, fertiliser: 3 } });
const buy = (p: PlayerState, id: string, now = 0): PlayerState => {
  const r = buyUpgrade(p, now, id);
  if (!r.ok) throw new Error(`could not buy ${id}: ${r.error}`);
  return r.state;
};
/** Corn bed 0 hoed, sown and watered at minute `now`. */
const sown = (p: PlayerState, now = 0): PlayerState => {
  let s = p;
  for (const tool of ['hoe', 'seeds', 'can'] as const) s = tendBed(s, now, 0, tool, rng).state;
  return s;
};
const cornStage = (p: PlayerState, now: number) => gardenOf(p, now).beds[0];

describe('the price list', () => {
  it('has the agreed prices', () => {
    const price = Object.fromEntries(GARDEN_UPGRADES.map((u) => [u.id, u.price]));
    expect(price).toEqual({ plot5: 600, plot6: 900, bigCan: 500, sprinkler: 2000, soil: 1200 });
    for (const d of DECORATIONS) expect(d.price).toBeGreaterThanOrEqual(100);
    for (const d of DECORATIONS) expect(d.price).toBeLessThanOrEqual(500);
  });
});

describe('buying an upgrade', () => {
  it('charges the price and remembers it', () => {
    const r = buyUpgrade(rich(), 0, 'bigCan');
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(10_000 - 500);
    expect(hasUpgrade(r.state, 'bigCan')).toBe(true);
    expect(upgradeStatus(r.state, 'bigCan')).toBe('owned');
  });

  it('needs the glasshouse, the coins and the upgrade it builds on, and only sells each once', () => {
    expect(buyUpgrade({ ...rich(), camp: [] }, 0, 'soil')).toMatchObject({ ok: false, error: 'locked' });
    expect(buyUpgrade({ ...rich(), coins: 499 }, 0, 'bigCan')).toMatchObject({ ok: false, error: 'needCoins', missing: 1 });
    expect(buyUpgrade(rich(), 0, 'sprinkler')).toMatchObject({ ok: false, error: 'needFirst' });
    expect(buyUpgrade(rich(), 0, 'plot6')).toMatchObject({ ok: false, error: 'needFirst' });
    expect(upgradeStatus(rich(), 'sprinkler')).toBe('needsFirst');
    expect(buyUpgrade(rich(), 0, 'nonsense')).toMatchObject({ ok: false, error: 'notSold' });
    const once = buy(rich(), 'soil');
    expect(buyUpgrade(once, 0, 'soil')).toMatchObject({ ok: false, error: 'owned' });
    expect(once.coins).toBe(10_000 - 1200);
  });

  it('opens the sprinkler once the big can is owned', () => {
    const p = buy(rich(), 'bigCan');
    expect(upgradeStatus(p, 'sprinkler')).toBe('available');
    expect(buy(p, 'sprinkler').coins).toBe(10_000 - 500 - 2000);
  });
});

describe('the extra plots', () => {
  it('add corn beds after the starter beds (the first bay stays as it was), one at a time', () => {
    const p = buy(rich(), 'plot5');
    expect(plotCount(p, 0)).toBe(5);
    expect(gardenOf(p, 0).beds.map((b) => b.kind)).toEqual(['corn', 'corn', 'corn', 'corn', 'worms', 'corn']);
    const q = buy(p, 'plot6');
    expect(plotCount(q, 0)).toBe(6);
    expect(gardenOf(q, 0).beds.map((b) => b.kind)).toEqual(['corn', 'corn', 'corn', 'corn', 'worms', 'corn', 'corn']);
    expect(plotCount(rich(), 0)).toBe(STARTER_BEDS.filter((k) => k === 'corn').length);
  });

  it('keep the beds she bought earlier (fly box, tank) after the plots', () => {
    let p = rich();
    p = withGarden(p, { at: 0, beds: [...gardenOf(p, 0).beds, { kind: 'flybox', prep: 0, stage: 0, progress: 0, watered: false, fed: false }] });
    const q = buy(p, 'plot5');
    expect(gardenOf(q, 0).beds.map((b) => b.kind)).toEqual(['corn', 'corn', 'corn', 'corn', 'worms', 'corn', 'flybox']);
  });

  it('all fit on the bays without a bed on top of another', () => {
    const q = buy(buy(rich(), 'plot5'), 'plot6');
    const slots = glasshouseSlots(gardenOf(q, 0).beds.map((b) => b.kind), ['flybox', 'tank']);
    expect(slots).toHaveLength(9);
    for (const s of slots) for (const o of slots) if (s !== o && s.bay === o.bay) expect(s.rect.x < o.rect.x + o.rect.w && o.rect.x < s.rect.x + s.rect.w && s.rect.y < o.rect.y + o.rect.h && o.rect.y < s.rect.y + s.rect.h).toBe(false);
  });
});

describe('better soil', () => {
  it('shortens every stage to three quarters', () => {
    expect(SOIL_STAGE_MULT).toBe(0.75);
    const stage = bedKindById('corn')!.stages[0].minutes; // 480
    const plain = sown(rich());
    const better = sown(buy(rich(), 'soil'));
    expect(gardenMods(better).speed).toBe(0.75);
    // 380 minutes: still seedling for a plain bed, already past it with the better soil (480 x 0.75 = 360).
    expect(cornStage(plain, 380).stage).toBe(0);
    expect(cornStage(better, 380).stage).toBe(1);
    expect(cornStage(better, stage * 0.75 - 1).stage).toBe(0);
  });

  it('does not reach back in time: growing before the purchase counts at the old speed', () => {
    const p = sown(rich());
    // 300 minutes pass at the old speed (of 480), then she buys the soil: 180 more minutes at x0.75 finish the 360 minute stage... no, 300 are banked.
    const q = buy(p, 'soil', 300);
    expect(cornStage(q, 300).progress).toBe(300);
    expect(cornStage(q, 300 + 59).stage).toBe(0);
    expect(cornStage(q, 300 + 60).stage).toBe(1);
  });

  it('keeps the progress bar honest', () => {
    const q = buy(sown(rich()), 'soil');
    const full = bedProgress(cornStage(q, 180), 0.75);
    expect(full).toBeCloseTo(180 / (3 * 360), 5);
  });
});

describe('the big can', () => {
  it('makes one watering last two stages, not three', () => {
    const p = sown(buy(rich(), 'bigCan'));
    expect(cornStage(p, 0).soak).toBe(true);
    const a = cornStage(p, 480); // the first stage is done: the second is wet already
    expect(a.stage).toBe(1);
    expect(a.watered).toBe(true);
    expect(a.soak).toBeUndefined();
    const b = cornStage(p, 960); // the second is done: dry again, needs a new watering
    expect(b.stage).toBe(2);
    expect(b.watered).toBe(false);
    expect(bedNeed(b)).toBe('can');
  });

  it('keeps the minutes left over when the next stage is wet', () => {
    const p = sown(buy(rich(), 'bigCan'));
    expect(cornStage(p, 600).progress).toBe(120);
  });

  it('is plain without it: a stage ends dry and the leftover is lost', () => {
    const p = sown(rich());
    const a = cornStage(p, 600);
    expect(a).toMatchObject({ stage: 1, watered: false, progress: 0 });
    expect('soak' in a).toBe(false);
  });

  it('sets no soak for the last stage', () => {
    let p = sown(buy(rich(), 'bigCan'));
    p = tendBed(p, 960, 0, 'can', rng).state;
    expect(cornStage(p, 960).stage).toBe(2);
    expect(cornStage(p, 960).soak).toBeUndefined();
  });
});

describe('the sprinkler', () => {
  const spr = (): PlayerState => buy(buy(rich(), 'bigCan'), 'sprinkler');

  it('waters a dry bed at once and takes the thirst out of the beds', () => {
    let p = spr();
    for (const tool of ['hoe', 'seeds'] as const) p = tendBed(p, 0, 0, tool, rng).state;
    const bed = cornStage(p, 0);
    expect(bed.watered).toBe(true);
    expect(toolReady(gardenOf(p, 0)).can).toBe(0);
  });

  it('grows a crop from seed to ripe on its own, over the whole day', () => {
    let p = spr();
    for (const tool of ['hoe', 'seeds'] as const) p = tendBed(p, 0, 0, tool, rng).state;
    expect(cornStage(p, 1439).stage).toBe(2);
    expect(bedNeed(cornStage(p, 1440))).toBe('harvest');
    expect(bedNeed(cornStage(p, 99_999))).toBe('harvest');
  });

  it('runs a nap and a night in one go (the game clock jumps)', () => {
    let p = spr();
    for (const tool of ['hoe', 'seeds'] as const) p = tendBed(p, 0, 0, tool, rng).state;
    expect(cornStage(p, 700).stage).toBe(1);
    expect(cornStage(p, 700).progress).toBe(220);
  });

  it('works together with the better soil: a crop takes 18 game hours', () => {
    let p = buy(spr(), 'soil');
    for (const tool of ['hoe', 'seeds'] as const) p = tendBed(p, 0, 0, tool, rng).state;
    expect(bedNeed(cornStage(p, 1080))).toBe('harvest');
    expect(cornStage(p, 1079).stage).toBe(2);
  });

  it('waters beds that already stood dry when it was bought, from then on only', () => {
    let p = sown(buy(rich(), 'bigCan'));
    p = tendBed(p, 480, 0, 'can', rng).state; // (stage 1 was wet already: needs nothing)
    p = { ...p };
    const dry = cornStage(buy(p, 'sprinkler', 960), 960);
    expect(dry.watered).toBe(true);
  });

  it('leaves unsown beds alone', () => {
    const p = spr();
    expect(cornStage(p, 500).watered).toBe(false);
    expect(gardenOf(p, 500).beds.every((b) => !b.watered)).toBe(true);
  });
});

describe('decorations', () => {
  it('are bought once, start on, and switch off and on', () => {
    const r = buyDecor(rich(), 'gnome');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.coins).toBe(10_000 - 100);
    expect(decorOn(r.state, 'gnome')).toBe(true);
    const off = setDecor(r.state, 'gnome', false);
    expect(decorOn(off, 'gnome')).toBe(false);
    expect(off.gardenDecor?.owned).toEqual(['gnome']);
    expect(decorOn(setDecor(off, 'gnome', true), 'gnome')).toBe(true);
    expect(buyDecor(r.state, 'gnome')).toMatchObject({ ok: false, error: 'owned' });
  });

  it('need the glasshouse and the coins; an unowned one cannot be switched on', () => {
    expect(buyDecor({ ...rich(), camp: [] }, 'gnome')).toMatchObject({ ok: false, error: 'locked' });
    expect(buyDecor({ ...rich(), coins: 99 }, 'gnome')).toMatchObject({ ok: false, error: 'needCoins', missing: 1 });
    expect(setDecor(rich(), 'rocker', true).gardenDecor).toBeUndefined();
  });

  it('are listed in shop order', () => {
    let p = rich();
    for (const id of ['rocker', 'gnome', 'radio']) {
      const r = buyDecor(p, id);
      if (r.ok) p = r.state;
    }
    expect(decorShown(p)).toEqual(['gnome', 'radio', 'rocker']);
  });
});

describe('the dev flag and the save', () => {
  it('?gupgrades=all owns everything for no coins', () => {
    const p = grantAllUpgrades(rich(), 0);
    expect(p.coins).toBe(10_000);
    expect(p.gardenUpgrades).toEqual(GARDEN_UPGRADES.map((u) => u.id));
    expect(plotCount(p, 0)).toBe(6);
    expect(decorShown(p)).toHaveLength(DECORATIONS.length);
    expect(grantAllUpgrades(p, 0).gardenUpgrades).toEqual(p.gardenUpgrades);
    expect(plotCount(grantAllUpgrades(p, 0), 0)).toBe(6);
  });

  it('round-trips through the save and old saves read as none', () => {
    const p = grantAllUpgrades(rich(), 0);
    const back = normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: p, clock: { day: 1, minute: 0 } }))).player;
    expect(back.gardenUpgrades).toEqual(p.gardenUpgrades);
    expect(back.gardenDecor).toEqual(p.gardenDecor);
    expect(gardenOf(back, 0).beds.filter((b) => b.kind === 'corn')).toHaveLength(6);
    const old = normalizeSave({ version: 1, player: rich(), clock: { day: 1, minute: 0 } }).player;
    expect('gardenUpgrades' in old).toBe(false);
    expect('gardenDecor' in old).toBe(false);
  });

  it('cleans junk: unknown ids, a sprinkler without its can, doubles, off-but-not-owned', () => {
    expect(normalizeUpgrades(['sprinkler', 'soil', 'soil', 'bogus', 7])).toEqual(['soil']);
    expect(normalizeUpgrades(['bigCan', 'sprinkler'])).toEqual(['bigCan', 'sprinkler']);
    expect(normalizeUpgrades('x')).toEqual([]);
    expect(normalizeDecor({ owned: ['gnome', 'x'], on: ['gnome', 'rocker'] })).toEqual({ owned: ['gnome'], on: ['gnome'] });
    expect(normalizeDecor({ owned: [], on: [] })).toBeUndefined();
    expect(normalizeDecor(null)).toBeUndefined();
  });

  it('keeps a soaked bed only while it is watered and has a next stage', () => {
    const g: GardenState = { at: 5, beds: [{ kind: 'corn', prep: 2, stage: 2, progress: 3, watered: true, fed: false, soak: true }, { kind: 'corn', prep: 2, stage: 0, progress: 0, watered: false, fed: false, soak: true }, ...STARTER_BEDS.slice(2).map((kind) => ({ kind, prep: 0, stage: 0, progress: 0, watered: false, fed: false }))] };
    const back = normalizeSave({ version: 1, player: { ...rich(), garden: g }, clock: { day: 1, minute: 0 } }).player.garden!;
    expect(back.beds[0].soak).toBeUndefined();
    expect(back.beds[1].soak).toBeUndefined();
  });
});
