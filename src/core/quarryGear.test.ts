import { describe, expect, it } from 'vitest';
import { distanceToY } from '../art/layout';
import { onQuarryWater } from '../art/quarryArt';
import { STARTER_BAR_GEAR } from './data/barGear';
import { GEAR_GATES } from './data/gearGates';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { QUARRY_GEAR_ITEMS } from './data/quarryGear';
import { RODS } from './data/rods';
import { OLD_QUARRY_STOCK, QUIET_LAKE_STOCK, RIVER_BEND_STOCK, sold } from './data/shopStock';
import { step, type FishingState, type SessionContext } from './fishingSession';
import { gateText, gearOpenedBy, gearUnlocked } from './gearGates';
import { buyQuarryGear, newPlayer, ownedQuarryGear, quarryGearOf, type PlayerState } from './inventory';
import { glassesOn, NO_QUARRY_GEAR, QUARRY_GEAR, sinkerBiteMul, type QuarryGearOwned } from './quarryGear';
import { seededRng } from './random';
import { normalizeSave } from './save';
import { forceShadows, lureRadius, newShadows, shadowField, shadowsActive, shadowVisibility, sightAt, tickShadows, weatherClarity, SIGHT_TUNING, type ShadowEnv } from './shadows';
import { isSeen, normalizeSeen } from './tips';
import { bundlesOf, withBundlesDone } from './checklist/checklist';

const carbon = RODS[2];
const quarryDone = (ids: string[], p: PlayerState = newPlayer()): PlayerState => ({
  ...p,
  checklist: Object.fromEntries(bundlesOf('old-quarry').map((b) => [b.id, b.slots.map(() => ids.includes(b.id))])),
});

describe('quarry gear: data, gates and the shop (slice 35f)', () => {
  it('the prices and the gates: glasses 1000 after 1 quarry bundle, sinker 1200 after 2', () => {
    expect(QUARRY_GEAR_ITEMS.map((g) => [g.id, g.price])).toEqual([['glasses', 1000], ['sinker', 1200]]);
    expect(GEAR_GATES.glasses).toMatchObject({ count: 1, place: 'old-quarry' });
    expect(GEAR_GATES.sinker).toMatchObject({ count: 2, place: 'old-quarry' });
    expect(gearUnlocked('glasses', newPlayer())).toBe(false);
    expect(gearUnlocked('glasses', quarryDone(['clear-water']))).toBe(true);
    expect(gearUnlocked('sinker', quarryDone(['clear-water']))).toBe(false);
    expect(gearUnlocked('sinker', quarryDone(['clear-water', 'living-fossils']))).toBe(true);
  });
  it('the coin-only Gate Key Fund never counts', () => {
    expect(gearUnlocked('glasses', quarryDone(['gate-key-fund']))).toBe(false);
    expect(gearUnlocked('sinker', quarryDone(['gate-key-fund', 'clear-water']))).toBe(false);
    expect(gearUnlocked('sinker', quarryDone(['gate-key-fund', 'clear-water', 'warm-spring']))).toBe(true);
  });
  it('counts the quarry checklist only: lake and river bundles open nothing here, quarry bundles open nothing there', () => {
    const lake: PlayerState = { ...newPlayer(), checklist: { 'dawn-chorus': [true], 'night-shift': [true], 'bottom-of-things': [true], 'shiny-ones': [true] } as never };
    expect(gearUnlocked('glasses', lake)).toBe(false);
    expect(gearUnlocked('braided', quarryDone(['clear-water', 'living-fossils']))).toBe(false);
    expect(gearUnlocked('float', quarryDone(['clear-water', 'living-fossils']))).toBe(false);
  });
  it('the dev flag ?bundles=N at the quarry opens them (1 = glasses, 2 = sinker)', () => {
    expect(gearUnlocked('glasses', withBundlesDone(newPlayer(), 1, 'old-quarry'))).toBe(true);
    expect(gearUnlocked('sinker', withBundlesDone(newPlayer(), 1, 'old-quarry'))).toBe(false);
    expect(gearUnlocked('sinker', withBundlesDone(newPlayer(), 2, 'old-quarry'))).toBe(true);
  });
  it('the lock line names the quarry checklist', () => {
    expect(gateText('glasses', newPlayer())).toBe('Unlocks after 1 quarry checklist bundle (0/1)');
    expect(gateText('sinker', quarryDone(['clear-water']))).toBe('Unlocks after 2 quarry checklist bundles (1/2)');
    expect(gateText('float', newPlayer())).toBe('Unlocks after 1 river checklist bundle (0/1)');
  });
  it('finishing a quarry bundle announces the gear it opened (the cue), the Gate Key Fund does not', () => {
    expect(gearOpenedBy('clear-water', quarryDone(['clear-water']))).toEqual(['glasses']);
    expect(gearOpenedBy('living-fossils', quarryDone(['clear-water', 'living-fossils']))).toEqual(['sinker']);
    expect(gearOpenedBy('gate-key-fund', quarryDone(['gate-key-fund']))).toEqual([]);
  });
  it('only the quarry sells it', () => {
    for (const g of QUARRY_GEAR_ITEMS) {
      expect(sold(OLD_QUARRY_STOCK, g.id)).toBe(true);
      expect(sold(QUIET_LAKE_STOCK, g.id)).toBe(false);
      expect(sold(RIVER_BEND_STOCK, g.id)).toBe(false);
    }
    expect(OLD_QUARRY_STOCK.gearTitle).toBe('Quarry tackle');
  });
  it('buying: locked, then needs coins, then once, owned forever', () => {
    const open = withBundlesDone({ ...newPlayer(), coins: 5000 }, 2, 'old-quarry');
    expect(buyQuarryGear({ ...newPlayer(), coins: 5000 }, 'glasses', OLD_QUARRY_STOCK)).toMatchObject({ ok: false, error: 'locked' });
    expect(buyQuarryGear({ ...open, coins: 10 }, 'glasses', OLD_QUARRY_STOCK)).toMatchObject({ ok: false, error: 'needCoins' });
    const bought = buyQuarryGear(open, 'glasses', OLD_QUARRY_STOCK);
    if (!bought.ok) throw new Error('glasses should be buyable');
    expect(bought.state.coins).toBe(4000);
    expect(bought.state.glasses).toBe(true);
    expect(buyQuarryGear(bought.state, 'glasses', OLD_QUARRY_STOCK)).toMatchObject({ ok: false, error: 'owned' });
    expect(buyQuarryGear(open, 'glasses', QUIET_LAKE_STOCK)).toMatchObject({ ok: false, error: 'notSoldHere' });
    const both = buyQuarryGear(bought.state, 'sinker', OLD_QUARRY_STOCK);
    if (!both.ok) throw new Error('sinker should be buyable');
    expect(both.state.coins).toBe(2800);
    expect(ownedQuarryGear(both.state).map((g) => g.id)).toEqual(['glasses', 'sinker']);
    expect(quarryGearOf(both.state)).toEqual({ glasses: true, sinker: true });
  });
});

describe('quarry gear: save keys and first-use lines', () => {
  const gear = (player: unknown) => normalizeSave({ version: 1, player }).player;
  it('the keys are kept only when true; an old save and a new player have none', () => {
    const p = gear({ glasses: true, sinker: true });
    expect(p.glasses).toBe(true);
    expect(p.sinker).toBe(true);
    const half = gear({ glasses: true, sinker: 'yes' });
    expect(half.glasses).toBe(true);
    expect('sinker' in half).toBe(false);
    for (const key of ['glasses', 'sinker']) expect(key in gear({})).toBe(false);
    expect('glasses' in newPlayer()).toBe(false);
  });
  it("Pajkel's two lines are saved ids in `seen`", () => {
    const seen = normalizeSeen(['sinkerLine', 'glassesLine', 'nonsense']);
    expect(isSeen(seen, 'glassesLine')).toBe(true);
    expect(isSeen(seen, 'sinkerLine')).toBe(true);
    expect(seen).not.toContain('nonsense');
  });
});

describe('the polarised glasses (shadows)', () => {
  const field = shadowField(OLD_QUARRY, distanceToY, 30, 330, (x, y) => onQuarryWater(x, y, 4));
  const env = (over: Partial<ShadowEnv> = {}): ShadowEnv => ({ field, location: OLD_QUARRY, timeOfDay: 'day', minute: 12 * 60, weather: 'sunny', ...over });

  it('dawn and dusk windows open only with the glasses; the day window is as ever', () => {
    for (const minute of [5 * 60, 6 * 60 + 59, 19 * 60, 20 * 60 + 59]) {
      expect(shadowsActive(minute, 'sunny'), `${minute} blind`).toBe(false);
      expect(shadowsActive(minute, 'sunny', true), `${minute} glasses`).toBe(true);
    }
    for (const minute of [4 * 60 + 59, 21 * 60, 23 * 60, 2 * 60]) expect(shadowsActive(minute, 'sunny', true), `${minute}`).toBe(false);
    for (const minute of [7 * 60, 12 * 60, 19 * 60 - 1]) expect(shadowsActive(minute, 'sunny', true) && shadowsActive(minute, 'sunny')).toBe(true);
  });
  it('rain and fog still hide them, glasses or not', () => {
    for (const w of ['rain', 'fog'] as const) {
      expect(shadowsActive(6 * 60, w, true)).toBe(false);
      expect(shadowsActive(12 * 60, w, true)).toBe(false);
      expect(weatherClarity(w, 0, 0, true)).toBe(0);
    }
  });
  it('wind never hides them: clarity as if calm', () => {
    for (let t = 0; t < 20; t++) expect(weatherClarity('windy', t * 1000, 0.3, true)).toBe(1);
    let low = 1;
    for (let t = 0; t < 20; t++) low = Math.min(low, weatherClarity('windy', t * 1000, 0.3));
    expect(low).toBeLessThan(0.2);
    expect(weatherClarity('overcast', 0, 0, true)).toBe(weatherClarity('overcast', 0, 0));
    expect(weatherClarity('sunny', 0, 0, true)).toBe(1);
  });
  it('shadowVisibility passes the glasses through', () => {
    const st = newShadows();
    forceShadows(st, env(), seededRng(1), 1);
    st.shadows[0].phase = 0.5;
    expect(shadowVisibility(st, st.shadows[0], 'windy', true)).toBe(1);
  });
  it('at dawn shadows grow only with the glasses on', () => {
    const run = (glasses: boolean) => {
      const st = newShadows();
      const rng = seededRng(4);
      for (let i = 0; i < 20 * 30; i++) tickShadows(st, 50, env({ minute: 6 * 60, timeOfDay: 'dawn', glasses }), rng);
      return st.shadows.length;
    };
    expect(run(false)).toBe(0);
    expect(run(true)).toBeGreaterThan(0);
  });
  it('the lure radius grows 22 -> 30; the spook radius stays 6', () => {
    expect(lureRadius(false)).toBe(22);
    expect(lureRadius(true)).toBe(30);
    expect(QUARRY_GEAR.glassesLureRadiusPx).toBe(30);
    expect(SIGHT_TUNING.spookRadiusPx).toBe(6);
    const st = newShadows();
    forceShadows(st, env(), seededRng(2), 1, 'pike');
    const s = st.shadows[0];
    expect(sightAt(st, s.x + 26, s.y)).toBeUndefined();
    expect(sightAt(st, s.x + 26, s.y, lureRadius(true))).toMatchObject({ speciesId: 'pike', spook: false });
    expect(sightAt(st, s.x + 31, s.y, lureRadius(true))).toBeUndefined();
    expect(sightAt(st, s.x + 5, s.y, lureRadius(true))?.spook).toBe(true);
    expect(sightAt(st, s.x + 7, s.y, lureRadius(true))?.spook).toBe(false);
  });
  it('glassesOn: only owned and only at the quarry', () => {
    const own: QuarryGearOwned = { glasses: true, sinker: false };
    expect(glassesOn(own, 'old-quarry')).toBe(true);
    expect(glassesOn(own, 'quiet-lake')).toBe(false);
    expect(glassesOn(own, 'river-bend')).toBe(false);
    expect(glassesOn(NO_QUARRY_GEAR, 'old-quarry')).toBe(false);
    expect(glassesOn(undefined, 'old-quarry')).toBe(false);
  });
});

describe('the deep sinker (bite countdown)', () => {
  const owned: QuarryGearOwned = { glasses: true, sinker: true };
  const ctxFor = (loc: typeof OLD_QUARRY, gear?: QuarryGearOwned): SessionContext => ({
    location: loc,
    rod: carbon,
    barGear: STARTER_BAR_GEAR,
    rng: seededRng(11),
    timeOfDay: () => 'day',
    ...(gear ? { quarryGear: () => gear } : {}),
  });
  const waitingAt = (loc: typeof OLD_QUARRY, distanceM: number, gear?: QuarryGearOwned) => {
    const ctx = ctxFor(loc, gear);
    const casting: FishingState = { kind: 'casting', power: 1, distanceM, zone: 'deep' };
    const landed = step(casting, { type: 'landed' }, ctx).state as { untilMs: number };
    const after = step(landed as unknown as FishingState, { type: 'tick', dtMs: 1000 }, ctx).state as { untilMs: number };
    return { spent: landed.untilMs - after.untilMs };
  };
  it('in the pit the countdown runs x1.3', () => {
    expect(waitingAt(OLD_QUARRY, 30).spent).toBeCloseTo(1000, 5);
    expect(waitingAt(OLD_QUARRY, 30, owned).spent).toBeCloseTo(1300, 5);
  });
  it('the ledge and the drop-off are as ever, and so are lake and river', () => {
    expect(waitingAt(OLD_QUARRY, 6, owned).spent).toBeCloseTo(1000, 5);
    expect(waitingAt(OLD_QUARRY, 18, owned).spent).toBeCloseTo(1000, 5);
    expect(sinkerBiteMul(owned, 'quiet-lake', 'pit')).toBe(1);
    expect(sinkerBiteMul(owned, 'river-bend', 'pit')).toBe(1);
    expect(sinkerBiteMul({ glasses: true, sinker: false }, 'old-quarry', 'pit')).toBe(1);
  });
  it('lake and river play byte-identically with the quarry gear owned', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND]) {
      const run = (gear?: QuarryGearOwned) => {
        const ctx = ctxFor(loc, gear);
        let s = { kind: 'casting', power: 1, distanceM: 20, zone: 'deep', ...(loc.current ? { drift: 0 } : {}) } as FishingState;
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
      expect(run(owned)).toBe(run());
    }
  });
});
