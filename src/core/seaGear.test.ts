import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STARTER_BAR_GEAR } from './data/barGear';
import { BAITS, baitById } from './data/baits';
import { ALL_BUNDLES, CHECKLISTS, type ChecklistBundle, type PlaceChecklist } from './data/checklist';
import { GEAR_GATES } from './data/gearGates';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER } from './data/locations';
import { RODS } from './data/rods';
import { SEA_GEAR_ITEMS } from './data/seaGear';
import { OLD_QUARRY_STOCK, QUIET_LAKE_STOCK, RIVER_BEND_STOCK, SEA_PIER_STOCK, sold } from './data/shopStock';
import { spawnWeight } from './fish';
import { step, type FishingState, type SessionContext } from './fishingSession';
import { gateText, gearOpenedBy, gearUnlocked } from './gearGates';
import { addBait, baitCount, buyBait, buySeaGear, chooseBait, digLugworms, newPlayer, ownedBaits, ownedSeaGear, seaGearOf, type PlayerState } from './inventory';
import { seededRng } from './random';
import { normalizeSave } from './save';
import { canDig, digCount, leadBiteMul, lowTideCycle, lugwormBiteMul, NO_SEA_GEAR, SEA_GEAR, type SeaGearOwned } from './seaGear';
import { TIDE_STATES, tideAt, type TideState } from './tide';
import { isSeen, normalizeSeen } from './tips';
import { favouriteBaits } from './fishKnowledge';

const carbon = RODS[2];

/** The sea has no checklist until slice 51c: give it two stand-in bundles (and the coin-only one) for these tests, and take them away again. */
const FAKE: ChecklistBundle[] = ['sea-a', 'sea-b', 'lighthouse-oil'].map((id) => ({ id, name: id, flavour: '', slots: [{ kind: 'species', id: 'cod' }], reward: { coins: 0, worms: 0 } }) as ChecklistBundle);
const FAKE_LIST: PlaceChecklist = { id: 'sea-pier', title: 'In Waves', panelTitle: 'Sea checklist', label: 'Sea pier checklist', bundles: FAKE };
const mutableLists = CHECKLISTS as PlaceChecklist[];
const mutableBundles = ALL_BUNDLES as ChecklistBundle[];
const seaDone = (ids: string[], p: PlayerState = newPlayer()): PlayerState => ({ ...p, checklist: Object.fromEntries(FAKE.map((b) => [b.id, b.slots.map(() => ids.includes(b.id))])) });

describe('sea gear: data, gates and the shop (slice 51e)', () => {
  it('the prices and gates: grip lead 1200 after 1 sea bundle, bait spade 1500 after 2', () => {
    expect(SEA_GEAR_ITEMS.map((g) => [g.id, g.price])).toEqual([['grip', 1200], ['spade', 1500]]);
    expect(GEAR_GATES.grip).toMatchObject({ count: 1, place: 'sea-pier' });
    expect(GEAR_GATES.spade).toMatchObject({ count: 2, place: 'sea-pier' });
  });
  it('only the sea sells it, under "Sea tackle", and the placeholder line is gone', () => {
    for (const g of SEA_GEAR_ITEMS) {
      expect(sold(SEA_PIER_STOCK, g.id)).toBe(true);
      for (const other of [QUIET_LAKE_STOCK, RIVER_BEND_STOCK, OLD_QUARRY_STOCK]) expect(sold(other, g.id)).toBe(false);
    }
    expect(SEA_PIER_STOCK.gearTitle).toBe('Sea tackle');
    expect(SEA_PIER_STOCK.gearEmpty).toBeUndefined();
  });
  it('before the sea has a checklist the gates read 0 (they never fall back to the lake list)', () => {
    const lake: PlayerState = { ...newPlayer(), checklist: { 'dawn-chorus': [true], 'night-shift': [true], 'bottom-of-things': [true], 'shiny-ones': [true] } as never };
    expect(gearUnlocked('grip', lake)).toBe(false);
    expect(gearUnlocked('spade', lake)).toBe(false);
    expect(gateText('grip', lake)).toBe('Unlocks after 1 sea checklist bundle (0/1)');
  });

  describe('with a sea checklist', () => {
    beforeAll(() => {
      mutableLists.push(FAKE_LIST);
      mutableBundles.push(...FAKE);
    });
    afterAll(() => {
      mutableLists.splice(mutableLists.indexOf(FAKE_LIST), 1);
      for (const b of FAKE) mutableBundles.splice(mutableBundles.indexOf(b), 1);
    });
    it('counts the SEA bundles: 1 opens the grip lead, 2 the spade, and the coin-only Lighthouse Oil never counts', () => {
      expect(gearUnlocked('grip', newPlayer())).toBe(false);
      expect(gearUnlocked('grip', seaDone(['sea-a']))).toBe(true);
      expect(gearUnlocked('spade', seaDone(['sea-a']))).toBe(false);
      expect(gearUnlocked('spade', seaDone(['sea-a', 'sea-b']))).toBe(true);
      expect(gearUnlocked('grip', seaDone(['lighthouse-oil']))).toBe(false);
      expect(gearUnlocked('spade', seaDone(['lighthouse-oil', 'sea-a']))).toBe(false);
    });
    it('sea bundles open no lake, river or quarry gear', () => {
      const p = seaDone(['sea-a', 'sea-b']);
      for (const id of ['braided', 'float', 'lead', 'glasses', 'sinker']) expect(gearUnlocked(id, p), id).toBe(false);
    });
    it('the lock line names the sea checklist and finishing a bundle announces the gear it opened', () => {
      expect(gateText('grip', newPlayer())).toBe('Unlocks after 1 sea checklist bundle (0/1)');
      expect(gateText('spade', seaDone(['sea-a']))).toBe('Unlocks after 2 sea checklist bundles (1/2)');
      expect(gearOpenedBy('sea-a', seaDone(['sea-a']))).toEqual(['grip']);
      expect(gearOpenedBy('sea-b', seaDone(['sea-a', 'sea-b']))).toEqual(['spade']);
      expect(gearOpenedBy('lighthouse-oil', seaDone(['lighthouse-oil']))).toEqual([]);
    });
    it('buying: locked, then needs coins, then once, owned forever', () => {
      const open = seaDone(['sea-a', 'sea-b'], { ...newPlayer(), coins: 5000 });
      expect(buySeaGear({ ...newPlayer(), coins: 5000 }, 'grip', SEA_PIER_STOCK)).toMatchObject({ ok: false, error: 'locked' });
      expect(buySeaGear({ ...open, coins: 10 }, 'grip', SEA_PIER_STOCK)).toMatchObject({ ok: false, error: 'needCoins' });
      const bought = buySeaGear(open, 'grip', SEA_PIER_STOCK);
      if (!bought.ok) throw new Error('grip should be buyable');
      expect(bought.state.coins).toBe(3800);
      expect(bought.state.gripLead).toBe(true);
      expect(buySeaGear(bought.state, 'grip', SEA_PIER_STOCK)).toMatchObject({ ok: false, error: 'owned' });
      expect(buySeaGear(open, 'grip', QUIET_LAKE_STOCK)).toMatchObject({ ok: false, error: 'notSoldHere' });
      const both = buySeaGear(bought.state, 'spade', SEA_PIER_STOCK);
      if (!both.ok) throw new Error('spade should be buyable');
      expect(both.state.coins).toBe(2300);
      expect(ownedSeaGear(both.state).map((g) => g.id)).toEqual(['grip', 'spade']);
      expect(seaGearOf(both.state)).toEqual({ lead: true, spade: true });
    });
  });
});

describe('the grip lead (bite countdown)', () => {
  const owned: SeaGearOwned = { lead: true, spade: false };
  const ctxFor = (loc: typeof SEA_PIER, gear?: SeaGearOwned): SessionContext => ({
    location: loc,
    rod: carbon,
    barGear: STARTER_BAR_GEAR,
    rng: seededRng(11),
    timeOfDay: () => 'day',
    ...(gear ? { seaGear: () => gear } : {}),
  });
  const spentAt = (loc: typeof SEA_PIER, distanceM: number, gear?: SeaGearOwned) => {
    const ctx = ctxFor(loc, gear);
    const casting: FishingState = { kind: 'casting', power: 1, distanceM, zone: 'deep' };
    const landed = step(casting, { type: 'landed' }, ctx).state as { untilMs: number };
    const after = step(landed as unknown as FishingState, { type: 'tick', dtMs: 1000 }, ctx).state as { untilMs: number };
    return landed.untilMs - after.untilMs;
  };
  it('in the open sea the countdown runs x1.3; the surf and the posts are as ever', () => {
    expect(spentAt(SEA_PIER, 32)).toBeCloseTo(1000, 5);
    expect(spentAt(SEA_PIER, 32, owned)).toBeCloseTo(1300, 5);
    expect(spentAt(SEA_PIER, 6, owned)).toBeCloseTo(1000, 5);
    expect(spentAt(SEA_PIER, 18, owned)).toBeCloseTo(1000, 5);
  });
  it('only the sea reads it', () => {
    expect(leadBiteMul(owned, 'quiet-lake', 'open')).toBe(1);
    expect(leadBiteMul(owned, 'old-quarry', 'open')).toBe(1);
    expect(leadBiteMul(NO_SEA_GEAR, 'sea-pier', 'open')).toBe(1);
    expect(leadBiteMul(undefined, 'sea-pier', 'open')).toBe(1);
  });
  it('lake, river and quarry play byte-identically with the sea gear owned and a lugworm on the hook', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND, OLD_QUARRY]) {
      const run = (gear?: SeaGearOwned, bait?: string) => {
        const ctx: SessionContext = { ...ctxFor(loc as typeof SEA_PIER, gear), ...(bait ? { baitId: () => bait } : {}) };
        let s = { kind: 'casting', power: 1, distanceM: 30, zone: 'deep', ...(loc.current ? { drift: 0 } : {}) } as FishingState;
        const log: unknown[] = [];
        let r = step(s, { type: 'landed' }, ctx);
        log.push(r);
        s = r.state;
        for (let i = 0; i < 400 && s.kind === 'waiting'; i++) {
          r = step(s, { type: 'tick', dtMs: 100 }, ctx);
          s = r.state;
          log.push(r);
        }
        return JSON.stringify(log);
      };
      expect(run({ lead: true, spade: true })).toBe(run());
      // A lugworm changes the species weights only for the sea species, and the countdown not at all away from the sea (the very same waits).
      const worm = JSON.parse(run(undefined, 'lugworm')).map((x: { state: { untilMs?: number } }) => x.state.untilMs);
      const plain = JSON.parse(run()).map((x: { state: { untilMs?: number } }) => x.state.untilMs);
      expect(worm).toEqual(plain);
    }
  });
});

describe('the lugworm', () => {
  it('is a bait that is never sold, by id `lugworm`', () => {
    const b = baitById('lugworm');
    expect(b).toBeDefined();
    expect(b?.pack).toBeUndefined();
    expect(SEA_GEAR.lugwormId).toBe('lugworm');
    expect(buyBait({ ...newPlayer(), coins: 999 }, 'lugworm', SEA_PIER_STOCK)).toMatchObject({ ok: false, error: 'notSold' });
    for (const stock of [QUIET_LAKE_STOCK, SEA_PIER_STOCK]) expect(sold(stock, 'lugworm')).toBe(false);
  });
  it('sea species weigh x1.4 with it, the rest of the world is untouched', () => {
    for (const id of ['herring', 'mackerel', 'flounder', 'garfish', 'seabass', 'cod', 'conger']) {
      expect(baitById('lugworm')?.speciesBoost?.ids).toContain(id);
      expect(baitById('lugworm')?.speciesBoost?.factor).toBe(1.4);
    }
    const w = (id: string, bait?: string) => spawnWeight({ id, rarity: 'common' } as never, bait);
    expect(w('cod', 'lugworm')).toBeCloseTo(w('cod') * 1.4, 9);
    for (const id of ['perch', 'carp', 'pike', 'eel', 'ironjaw']) expect(w(id, 'lugworm')).toBe(w(id));
    expect(baitById('lugworm')?.rarityBoost).toBeUndefined();
  });
  it('shows as a favourite bait of the sea fish in the log', () => {
    expect(favouriteBaits({ id: 'flounder' } as never).map((b) => b.id)).toContain('lugworm');
    expect(favouriteBaits({ id: 'perch' } as never).map((b) => b.id)).not.toContain('lugworm');
  });
  it('speeds the bite x1.4 at the sea with it on the hook, and only there', () => {
    expect(lugwormBiteMul('lugworm', 'sea-pier')).toBe(1.4);
    expect(lugwormBiteMul('worm', 'sea-pier')).toBe(1);
    expect(lugwormBiteMul(undefined, 'sea-pier')).toBe(1);
    expect(lugwormBiteMul('lugworm', 'quiet-lake')).toBe(1);
    const ctx = (bait?: string): SessionContext => ({ location: SEA_PIER, rod: carbon, barGear: STARTER_BAR_GEAR, rng: seededRng(5), timeOfDay: () => 'day', ...(bait ? { baitId: () => bait } : {}) });
    const spent = (bait?: string) => {
      const c = ctx(bait);
      const landed = step({ kind: 'casting', power: 1, distanceM: 6, zone: 'shallow' }, { type: 'landed' }, c).state as { untilMs: number };
      const after = step(landed as unknown as FishingState, { type: 'tick', dtMs: 1000 }, c).state as { untilMs: number };
      return landed.untilMs - after.untilMs;
    };
    expect(spent('lugworm') / spent()).toBeCloseTo(1.4, 5);
  });
  it('sits in the bait list and the picker like the other baits, and can be chosen once she has some', () => {
    expect(BAITS.map((b) => b.id)).toContain('lugworm');
    const p = addBait(newPlayer(), 'lugworm', 4);
    expect(baitCount(p, 'lugworm')).toBe(4);
    expect(ownedBaits(p).map((b) => b.id)).toEqual(['worm', 'lugworm']);
    expect(chooseBait(p, 'lugworm').ok).toBe(true);
    expect(chooseBait(newPlayer(), 'lugworm').ok).toBe(false);
  });
});

describe('the bait spade: dig once per low tide', () => {
  const spade: SeaGearOwned = { lead: false, spade: true };
  /** A day and minute inside the n-th low tide that starts at or after the game start (day 1, 00:00 is the first minute of a low state). */
  const lowMinutes = (): { day: number; minute: number; state: TideState }[] => {
    const out: { day: number; minute: number; state: TideState }[] = [];
    for (let day = 1; day <= 6; day++) for (let minute = 0; minute < 1440; minute += 5) out.push({ day, minute, state: tideAt(day, minute).state });
    return out;
  };

  it('opens only at low tide, with the spade', () => {
    for (const s of TIDE_STATES) expect(canDig(spade, s, undefined, 1, 0), s).toBe(s === 'low');
    expect(canDig(NO_SEA_GEAR, 'low', undefined, 1, 0)).toBe(false);
    expect(canDig(undefined, 'low', undefined, 1, 0)).toBe(false);
    expect(canDig(spade, undefined, undefined, 1, 0)).toBe(false);
  });
  it('a whole low tide shares one cycle number, so one dig empties it; the next low tide is a fresh one', () => {
    const all = lowMinutes();
    const lows = all.filter((m) => m.state === 'low');
    // Group the low minutes into runs of consecutive samples.
    const runs: { day: number; minute: number }[][] = [];
    let prev: number | undefined;
    for (const m of all) {
      const t = (m.day - 1) * 1440 + m.minute;
      if (m.state === 'low') {
        if (prev === undefined || t - prev !== 5) runs.push([]);
        runs[runs.length - 1].push(m);
        prev = t;
      }
    }
    expect(lows.length).toBeGreaterThan(0);
    expect(runs.length).toBeGreaterThanOrEqual(6);
    const cycles = runs.map((r) => new Set(r.map((m) => lowTideCycle(m.day, m.minute))));
    for (const c of cycles) expect(c.size).toBe(1);
    const nums = cycles.map((c) => [...c][0]);
    expect(new Set(nums).size).toBe(nums.length); // each low tide has its own number
    // Dug in the first run: the rest of that run is closed, the next run open.
    const first = runs[0];
    const dug = lowTideCycle(first[0].day, first[0].minute);
    for (const m of first) expect(canDig(spade, 'low', dug, m.day, m.minute)).toBe(false);
    const next = runs[1][0];
    expect(canDig(spade, 'low', dug, next.day, next.minute)).toBe(true);
  });
  it('the tide state between two lows is never low', () => {
    // rising, high and falling stand between: the dig is closed there whatever was dug.
    for (const m of lowMinutes().filter((x) => x.state !== 'low')) expect(canDig(spade, m.state, undefined, m.day, m.minute)).toBe(false);
  });
  it('a dig gives 3-5 lugworms, marks the low tide and survives a save round trip', () => {
    const counts = new Set<number>();
    const rng = seededRng(3);
    for (let i = 0; i < 300; i++) counts.add(digCount(rng));
    expect([...counts].sort()).toEqual([3, 4, 5]);
    const r = digLugworms({ ...newPlayer(), baitSpade: true }, 7, seededRng(9));
    expect(r.n).toBeGreaterThanOrEqual(3);
    expect(r.n).toBeLessThanOrEqual(5);
    expect(baitCount(r.state, 'lugworm')).toBe(r.n);
    expect(r.state.lastDig).toBe(7);
    const back = normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: r.state }))).player;
    expect(back.lastDig).toBe(7);
    expect(baitCount(back, 'lugworm')).toBe(r.n);
    expect(back.baitSpade).toBe(true);
    // Digging again at the same low tide is closed; at the next one it adds to what she has.
    expect(canDig(seaGearOf(back), 'low', back.lastDig, 1, 0)).toBe(lowTideCycle(1, 0) !== 7);
    const again = digLugworms(back, 8, seededRng(10));
    expect(baitCount(again.state, 'lugworm')).toBe(r.n + again.n);
  });
});

describe('sea gear: save keys and first-use lines', () => {
  const load = (player: unknown) => normalizeSave({ version: 1, player }).player;
  it('keys are kept only when true; an old save and a new player have none; a bad last dig is dropped', () => {
    const p = load({ gripLead: true, baitSpade: true, lastDig: 12 });
    expect(p.gripLead).toBe(true);
    expect(p.baitSpade).toBe(true);
    expect(p.lastDig).toBe(12);
    expect('baitSpade' in load({ gripLead: true, baitSpade: 'yes' })).toBe(false);
    for (const bad of [-1, 1.5, 'x', null, 1e12]) expect('lastDig' in load({ lastDig: bad }), String(bad)).toBe(false);
    for (const key of ['gripLead', 'baitSpade', 'lastDig']) {
      expect(key in load({})).toBe(false);
      expect(key in newPlayer()).toBe(false);
    }
  });
  it("Pajkel's three lines are saved ids in `seen`", () => {
    const seen = normalizeSeen(['gripLine', 'digSpot', 'digLine', 'nonsense']);
    for (const id of ['gripLine', 'digSpot', 'digLine']) expect(isSeen(seen, id)).toBe(true);
    expect(seen).not.toContain('nonsense');
  });
});
