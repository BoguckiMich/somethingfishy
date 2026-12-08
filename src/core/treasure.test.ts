import { describe, expect, it } from 'vitest';
import type { FishProfile } from './catchBar';
import { STARTER_BAR_GEAR } from './data/barGear';
import { SPECIES } from './data/fish';
import { FOSSILS } from './data/fossils';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { LOOT_WEIGHTS, TREASURE_SEEN_ID, TREASURE_TUNING } from './data/treasure';
import { RODS } from './data/rods';
import type { GameEvent } from './events';
import { beginFight, tickFight, type CatchStyle } from './fight';
import { step, type FishingState, type SessionContext } from './fishingSession';
import type { HookedFish } from './fish';
import { newPlayer } from './inventory';
import { normalizeSeen } from './tips';
import { normalizeSave, newSave } from './save';
import { seededRng } from './random';
import { chestsOf, openChest, planTreasure, tickTreasure, treasureProgress, treasureVisible, baitsHere, chestBlinkHidden, chestLeftMs, type Loot, type TreasureState } from './treasure';

const EASY: FishProfile = { pattern: 'smooth', difficulty: 0.05 };
const PERCH: HookedFish = { speciesId: 'perch', lengthCm: 24, weightG: 210 };
const biteState: FishingState = { kind: 'bite', distanceM: 10, zone: 'shallow', hooked: PERCH, windowLeftMs: 1000 };

const chest = (over: Partial<TreasureState> = {}): TreasureState => ({ style: 'classic', appearMs: 2000, pos: 0.5, drift: 0.3, needMs: 1500, progressMs: 0, phase: 'hidden', ...over });

describe('the spawn roll', () => {
  it('is off without a treasure context, and never on a trophy or a legendary (even forced)', () => {
    expect(planTreasure(undefined, 'perch', 'classic')).toBeUndefined();
    const uniques = SPECIES.filter((s) => s.rarity === 'trophy' || s.rarity === 'legendary').map((s) => s.id);
    expect(uniques.length).toBeGreaterThanOrEqual(12);
    for (const id of uniques) {
      let draws = 0;
      const rng = () => (draws++, 0);
      expect(planTreasure({ rng, force: true }, id, 'line')).toBeUndefined();
      expect(draws).toBe(0); // not a single draw: the roll is skipped, not lost
    }
  });

  it('is about 12 % of ordinary fights, deterministic for a seed, and both styles get one', () => {
    const rng = seededRng(7);
    let n = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) if (planTreasure({ rng }, 'bream', i % 2 ? 'line' : 'classic')) n++;
    expect(n / N).toBeGreaterThan(0.105);
    expect(n / N).toBeLessThan(0.135);
    expect(planTreasure({ rng: seededRng(3), force: true }, 'perch', 'classic')).toEqual(planTreasure({ rng: seededRng(3), force: true }, 'perch', 'classic'));
  });

  it('the forced chest appears 1.5 to 3 s in (Line: sooner); Classic gets a spot inside the bar, both a window', () => {
    for (let seed = 1; seed < 200; seed++) {
      const c = planTreasure({ rng: seededRng(seed), force: true }, 'roach', 'classic')!;
      expect(c.appearMs).toBeGreaterThanOrEqual(1500);
      expect(c.appearMs).toBeLessThanOrEqual(3000);
      expect(c.pos).toBeGreaterThanOrEqual(TREASURE_TUNING.classic.posMin);
      expect(c.pos).toBeLessThanOrEqual(TREASURE_TUNING.classic.posMax);
      expect(c.needMs).toBe(1500);
      expect(c.windowMs).toBe(TREASURE_TUNING.classic.windowMs);
      const l = planTreasure({ rng: seededRng(seed), force: true }, 'roach', 'line')!;
      expect(l.appearMs).toBeGreaterThanOrEqual(300);
      expect(l.appearMs).toBeLessThanOrEqual(1000);
      expect(l.needMs).toBe(TREASURE_TUNING.line.needMs);
      expect(l.windowMs).toBe(TREASURE_TUNING.line.windowMs);
    }
  });

  it('the roll does not touch the fight rng: a fight is the same with and without a chest context that spawns nothing', () => {
    const fightRng = seededRng(42);
    const a = beginFight('classic', EASY, STARTER_BAR_GEAR, fightRng, 10, 'perch', undefined, false, planTreasure({ rng: () => 0.99 }, 'perch', 'classic'));
    const b = beginFight('classic', EASY, STARTER_BAR_GEAR, seededRng(42), 10, 'perch');
    expect(a).toEqual(b);
    expect('treasure' in a).toBe(false);
  });
});

describe('grabbing', () => {
  it('stays hidden until its time, then shows', () => {
    let t = chest();
    t = tickTreasure(t, 16, 1000, true);
    expect(t.phase).toBe('hidden');
    expect(t.progressMs).toBe(0); // overlap before it shows counts for nothing
    t = tickTreasure(t, 16, 2000, true);
    expect(t.phase).toBe('shown');
    expect(treasureVisible(t)).toBe(true);
  });

  it('Classic: 1.5 s of overlap in total, not in one go, grabs it; the chest sinks if the window runs out', () => {
    let t = chest({ phase: 'shown', windowMs: 4500 });
    let clock = 2000;
    for (let i = 0; i < 60; i++) t = tickTreasure(t, 16, (clock += 16), true); // ~0.96 s on it
    expect(t.phase).toBe('shown');
    for (let i = 0; i < 100; i++) t = tickTreasure(t, 16, (clock += 16), false); // a miss costs nothing and loses nothing
    expect(t.phase).toBe('shown');
    expect(t.progressMs).toBe(960);
    expect(treasureProgress(t)).toBeCloseTo(0.64, 2);
    for (let i = 0; i < 40; i++) t = tickTreasure(t, 16, (clock += 16), true);
    expect(t.phase).toBe('grabbed');
    expect(treasureProgress(t)).toBe(1);
    expect(tickTreasure(t, 16, clock + 16, false)).toBe(t); // grabbed stays grabbed
    // Never grabbed: it sinks once the window is over, and then it cannot be grabbed any more.
    const late = tickTreasure(chest({ phase: 'shown', windowMs: 4500 }), 16, 2000 + 4500 + 16, true);
    expect(late.phase).toBe('gone');
    expect(tickTreasure(late, 16, 9000, true).phase).toBe('gone');
  });

  it('Line: 1.2 s in the gold within the window, then the glint sinks and cannot be grabbed', () => {
    const base = chest({ style: 'line', needMs: 1200, windowMs: 4800, pos: 0, phase: 'shown', appearMs: 2000 });
    let t = base;
    let clock = 2000;
    for (let i = 0; i < 60; i++) t = tickTreasure(t, 16, (clock += 16), true); // 0.96 s
    expect(t.phase).toBe('shown');
    for (let i = 0; i < 20; i++) t = tickTreasure(t, 16, (clock += 16), true);
    expect(t.phase).toBe('grabbed');
    // Too little in the gold: it sinks at the end of the window.
    t = base;
    clock = 2000;
    while (clock < 2000 + 4800 - 16) t = tickTreasure(t, 16, (clock += 16), clock % 128 === 0);
    expect(t.phase).toBe('shown');
    t = tickTreasure(t, 16, 2000 + 4800 + 16, true);
    expect(t.phase).toBe('gone');
    expect(tickTreasure(t, 16, 9000, true).phase).toBe('gone');
    expect(treasureVisible(t)).toBe(false);
  });
});

describe('the sinking blink', () => {
  it('a chest with a window blinks only in its last second; one that stays, or a grabbed one, never does', () => {
    const t = chest({ phase: 'shown', appearMs: 2000, windowMs: 4500 });
    expect(chestLeftMs(t, 2000)).toBe(4500);
    expect(chestLeftMs(t, 7000)).toBe(0);
    expect([2000, 3000, 5000, 5400].every((ms) => !chestBlinkHidden(t, ms))).toBe(true);
    const hidden = [5500, 5600, 5700, 5800, 5900, 6000, 6100, 6200].filter((ms) => chestBlinkHidden(t, ms));
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.length).toBeLessThan(8);
    expect(chestBlinkHidden(chest({ phase: 'grabbed', windowMs: 4500 }), 6500)).toBe(false);
    expect(chestBlinkHidden(chest({ phase: 'shown' }), 6500)).toBe(false);
    expect(chestLeftMs(chest(), 9999)).toBe(Infinity);
  });
});

describe('inside a fight', () => {
  it('Classic: the zone sitting on the chest fills the ring through tickFight; the zone away from it does not', () => {
    const t: TreasureState = chest({ pos: 0.1, appearMs: 0 });
    let f = beginFight('classic', EASY, STARTER_BAR_GEAR, seededRng(5), 10, 'perch', undefined, false, t);
    f = { ...f, bar: { ...f.bar, holding: false } }; // the released zone rests at the bottom, over a chest at 0.1
    const rng = seededRng(9);
    for (let i = 0; i < 40; i++) f = tickFight(f, 16, EASY, STARTER_BAR_GEAR, rng).fight;
    expect(f.treasure!.progressMs).toBeGreaterThan(300);
    const far: TreasureState = chest({ pos: 0.9, appearMs: 0 });
    let g = beginFight('classic', EASY, STARTER_BAR_GEAR, seededRng(5), 10, 'perch', undefined, false, far);
    g = { ...g, bar: { ...g.bar, holding: false } };
    for (let i = 0; i < 40; i++) g = tickFight(g, 16, EASY, STARTER_BAR_GEAR, rng).fight;
    expect(g.treasure!.progressMs).toBe(0);
  });

  it('Line: the gold band counts, slack does not', () => {
    const t: TreasureState = chest({ style: 'line', pos: 0, appearMs: 0, needMs: 1200, windowMs: 4800 });
    const f = beginFight('line', EASY, STARTER_BAR_GEAR, seededRng(5), 14, 'perch', undefined, false, t);
    const mid = (f.line!.goldLo + f.line!.goldHi) / 2;
    const inside = tickFight({ ...f, line: { ...f.line!, tension: mid, phase: 'calm', phaseT: 9 } }, 16, EASY, STARTER_BAR_GEAR, seededRng(1));
    // First tick shows the chest, the next counts.
    const second = tickFight(inside.fight, 16, EASY, STARTER_BAR_GEAR, seededRng(1));
    expect(inside.fight.treasure!.phase).toBe('shown');
    expect(second.fight.treasure!.progressMs).toBeGreaterThan(0);
    const slack = tickFight({ ...inside.fight, line: { ...inside.fight.line!, tension: 0.05 } }, 16, EASY, STARTER_BAR_GEAR, seededRng(1));
    expect(slack.fight.treasure!.progressMs).toBe(0);
  });

  /** Plays a whole fight through the session with a fixed thumb pattern, returning every state and event. */
  function playSession(ctx: SessionContext, style: CatchStyle) {
    const rng = ctx.rng;
    void rng;
    let state: FishingState = step(biteState, { type: 'press' }, ctx).state;
    const trace: string[] = [];
    const events: GameEvent[] = [];
    for (let i = 0; i < 20_000 && state.kind === 'fighting'; i++) {
      const want = style === 'classic' ? (state.bar.fish > state.bar.zone) : decentLine(state);
      if (want !== state.bar.holding) state = step(state, { type: want ? 'press' : 'release' }, ctx).state;
      const r = step(state, { type: 'tick', dtMs: 16 }, ctx);
      state = r.state;
      events.push(...r.events);
      trace.push(JSON.stringify(state));
    }
    return { state, events, trace };
  }
  const decentLine = (s: Extract<FishingState, { kind: 'fighting' }>): boolean => !!s.line && s.line.phase !== 'warn' && s.line.phase !== 'run' && s.line.tension < (s.line.goldLo + s.line.goldHi) / 2;
  const mkCtx = (style: CatchStyle, treasure?: SessionContext['treasure']): SessionContext => ({ location: QUIET_LAKE, rod: RODS[0], barGear: STARTER_BAR_GEAR, rng: seededRng(11), timeOfDay: () => 'day', catchStyle: () => style, fishOverride: EASY, ...(treasure ? { treasure } : {}) });

  for (const style of ['classic', 'line'] as const) {
    it(`${style}: existing fights play byte-identically when no chest spawns`, () => {
      const plain = playSession(mkCtx(style), style);
      const never = playSession(mkCtx(style, { rng: () => 0.999 }), style);
      expect(never.trace).toEqual(plain.trace);
      expect(never.events).toEqual(plain.events);
      expect(plain.events.some((e) => e.type === 'chest' || e.type === 'chestWon')).toBe(false);
    });

    it(`${style}: a forced chest does not change how the fish moves or how the fight ends`, () => {
      const plain = playSession(mkCtx(style), style);
      const forced = playSession(mkCtx(style, { rng: seededRng(2), force: true }), style);
      expect(forced.state.kind).toBe(plain.state.kind);
      expect(forced.events.filter((e) => e.type === 'fishCaught' || e.type === 'fishLost')).toEqual(plain.events.filter((e) => e.type === 'fishCaught' || e.type === 'fishLost'));
      const strip = (s: string) => JSON.parse(s, (k, v) => (k === 'treasure' ? undefined : v));
      expect(forced.trace.slice(0, 50).map(strip)).toEqual(plain.trace.slice(0, 50).map(strip));
    });
  }

  it('a grabbed chest is reported as chestWon, even when the fish gets away', () => {
    const ctx: SessionContext = { ...mkCtx('classic'), fishOverride: { pattern: 'smooth', difficulty: 0.9 } };
    // Hand-built fight: the chest is already almost grabbed and the zone sits on it, the fish is lost on the next tick.
    const f = beginFight('classic', { pattern: 'smooth', difficulty: 0.9 }, STARTER_BAR_GEAR, seededRng(1), 10, 'perch', undefined, false, chest({ phase: 'shown', pos: 0.1, appearMs: 0, progressMs: 1495 }));
    const state: FishingState = { kind: 'fighting', distanceM: 10, zone: 'shallow', hooked: PERCH, fish: { pattern: 'smooth', difficulty: 0.9 }, ...f, bar: { ...f.bar, holding: false, progress: 0.001, fish: 0.9 } };
    const r = step(state, { type: 'tick', dtMs: 16 }, ctx);
    expect(r.events.map((e) => e.type)).toEqual(expect.arrayContaining(['fishLost', 'chest', 'chestWon']));
    expect(r.events.find((e) => e.type === 'chest')).toEqual({ type: 'chest', phase: 'grabbed' });
  });
});

describe('what is inside', () => {
  const rolls = (loc: typeof QUIET_LAKE, n: number, seed = 1) => {
    const rng = seededRng(seed);
    const out: Loot[] = [];
    for (let i = 0; i < n; i++) out.push(openChest(newPlayer(), rng, loc).loot);
    return out;
  };

  it('follows the weights', () => {
    const loot = rolls(QUIET_LAKE, 30000);
    const share = (f: (l: Loot) => boolean) => loot.filter(f).length / loot.length;
    const total = Object.values(LOOT_WEIGHTS).reduce((s, w) => s + w, 0);
    expect(share((l) => l.kind === 'coins' && !l.big)).toBeCloseTo(LOOT_WEIGHTS.coins / total, 1);
    expect(share((l) => l.kind === 'coins' && l.big === true)).toBeCloseTo(LOOT_WEIGHTS.jackpot / total, 1);
    expect(share((l) => l.kind === 'bait')).toBeCloseTo(LOOT_WEIGHTS.bait / total, 1);
    expect(share((l) => l.kind === 'treats')).toBeCloseTo(LOOT_WEIGHTS.treats / total, 1);
    expect(share((l) => l.kind === 'lucky')).toBeCloseTo(LOOT_WEIGHTS.lucky / total, 1);
  });

  it('coins are 20-80 at the lake (to 5), a little more at the river and quarry; the jackpot is 150-250', () => {
    for (const l of rolls(QUIET_LAKE, 3000)) {
      if (l.kind !== 'coins') continue;
      expect(l.coins % 5).toBe(0);
      if (l.big) expect(l.coins).toBeGreaterThanOrEqual(150), expect(l.coins).toBeLessThanOrEqual(250);
      else expect(l.coins).toBeGreaterThanOrEqual(20), expect(l.coins).toBeLessThanOrEqual(80);
    }
    const max = (loc: typeof QUIET_LAKE) => Math.max(...rolls(loc, 3000).flatMap((l) => (l.kind === 'coins' && !l.big ? [l.coins] : [])));
    expect(max(RIVER_BEND)).toBeGreaterThan(max(QUIET_LAKE));
    expect(max(OLD_QUARRY)).toBeGreaterThan(max(RIVER_BEND));
  });

  it('baits are 3-5 of a kind the shop here sells; treats are 3-5', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND, OLD_QUARRY]) {
      for (const l of rolls(loc, 2000)) {
        if (l.kind === 'bait') {
          expect(baitsHere(loc)).toContain(l.baitId);
          expect(l.n).toBeGreaterThanOrEqual(3);
          expect(l.n).toBeLessThanOrEqual(5);
        }
        if (l.kind === 'treats') expect(l.n).toBeGreaterThanOrEqual(3), expect(l.n).toBeLessThanOrEqual(5);
      }
    }
  });

  it('puts the loot in the player and counts the chest; never mutates', () => {
    const p = newPlayer();
    const before = JSON.stringify(p);
    const rng = seededRng(4);
    let cur = p;
    for (let i = 0; i < 200; i++) cur = openChest(cur, rng, QUIET_LAKE).player;
    expect(JSON.stringify(p)).toBe(before);
    expect(chestsOf(cur)).toBe(200);
    expect(cur.coins).toBeGreaterThan(p.coins);
    expect(cur.treats ?? 0).toBeGreaterThan(0);
    expect(Object.keys(cur.baits ?? {}).length).toBeGreaterThan(0);
    expect(cur.luckyStone).toBe(5);
  });

  it('the lucky stone becomes coins when she already has five charges', () => {
    const rng = seededRng(2);
    for (let i = 0; i < 2000; i++) expect(openChest({ ...newPlayer(), luckyStone: 5 }, rng, QUIET_LAKE).loot.kind).not.toBe('lucky');
  });

  it('the jackpot is a fossil at the quarry while one is missing, else a big pile', () => {
    const rng = seededRng(6);
    let fossilSeen = false;
    for (let i = 0; i < 4000; i++) {
      const o = openChest(newPlayer(), rng, OLD_QUARRY);
      if (o.loot.kind === 'fossil') {
        fossilSeen = true;
        expect(o.player.fossils).toContain(o.loot.fossilId);
      }
    }
    expect(fossilSeen).toBe(true);
    const all = { ...newPlayer(), fossils: FOSSILS.map((f) => f.id) };
    for (let i = 0; i < 4000; i++) expect(openChest(all, rng, OLD_QUARRY).loot.kind).not.toBe('fossil');
    for (let i = 0; i < 4000; i++) expect(openChest(newPlayer(), rng, QUIET_LAKE).loot.kind).not.toBe('fossil');
  });

  it('is deterministic for a seed', () => {
    expect(rolls(QUIET_LAKE, 50, 9)).toEqual(rolls(QUIET_LAKE, 50, 9));
  });
});

describe('saving', () => {
  it('the chest counter and the first-chest line round-trip through the save', () => {
    const p = { ...newPlayer(), chests: 7, seen: [TREASURE_SEEN_ID] };
    const back = normalizeSave(JSON.parse(JSON.stringify({ ...newSave(), player: p }))).player;
    expect(back.chests).toBe(7);
    expect(back.seen).toEqual(['chest']);
    expect(normalizeSeen(['chest', 'nonsense'])).toEqual(['chest']);
  });
  it('a missing, bad or negative counter is dropped; a huge one is capped', () => {
    for (const bad of [undefined, -3, 0, NaN, 'x', Infinity]) expect('chests' in normalizeSave({ player: { ...newPlayer(), chests: bad } }).player).toBe(false);
    expect(normalizeSave({ player: { ...newPlayer(), chests: 1e12 } }).player.chests).toBeLessThanOrEqual(999_999);
    expect(chestsOf(newPlayer())).toBe(0);
  });
});
