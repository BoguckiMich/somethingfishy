import { describe, expect, it } from 'vitest';
import { distanceToY } from '../art/layout';
import { onQuarryWater } from '../art/quarryArt';
import { AIM_SNAP_PX, aimCastX, CHARGE_HALF_CYCLE_MS } from './casting';
import { STARTER_BAR_GEAR } from './data/barGear';
import { speciesById } from './data/fish';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { RODS } from './data/rods';
import type { GameEvent } from './events';
import { INITIAL_STATE, step, type FishingInput, type FishingState, type SessionContext } from './fishingSession';
import { seededRng } from './random';
import {
  forceShadows,
  lureShadow,
  newShadows,
  releaseShadow,
  shadowField,
  shadowSizePx,
  shadowsActive,
  shadowVisibility,
  sightAt,
  spawnShadow,
  spookShadow,
  takeShadow,
  tickShadows,
  weatherClarity,
  SHADOW_TUNING,
  SIGHT_TUNING,
  type ShadowEnv,
  type ShadowsState,
} from './shadows';

const carbon = RODS[2];
const field = (water = true) => shadowField(OLD_QUARRY, distanceToY, 30, 330, water ? (x, y) => onQuarryWater(x, y, 4) : undefined);
const env = (over: Partial<ShadowEnv> = {}): ShadowEnv => ({ field: field(), location: OLD_QUARRY, timeOfDay: 'day', minute: 12 * 60, weather: 'sunny', ...over });

// ---- Aim -----------------------------------------------------------------------------------------------

describe('aimCastX', () => {
  const aim = OLD_QUARRY.aim!;
  it('lands where the thumb pressed, clamped to the open water', () => {
    expect(aimCastX(120, aim)).toBe(120);
    expect(aimCastX(-40, aim)).toBe(aim.minX);
    expect(aimCastX(9999, aim)).toBe(aim.maxX);
  });
  it('snaps a press close to the home column to it', () => {
    expect(aimCastX(aim.homeX + AIM_SNAP_PX, aim)).toBe(aim.homeX);
    expect(aimCastX(aim.homeX - 3, aim)).toBe(aim.homeX);
    expect(aimCastX(aim.homeX + AIM_SNAP_PX + 2, aim)).toBe(aim.homeX + AIM_SNAP_PX + 2);
  });
  it('is open water at every distance across the whole aim range', () => {
    for (let m = 1; m <= OLD_QUARRY.maxDistanceM; m += 0.5) for (let x = aim.minX; x <= aim.maxX; x += 5) expect(onQuarryWater(x, distanceToY(m), 0), `${x},${m}`).toBe(true);
  });
  it('only the quarry has shadows (the lake and the river are aimed since slice 54, but see none)', () => {
    expect(QUIET_LAKE.aim).toBeDefined();
    expect(RIVER_BEND.aim).toBeDefined();
    expect(QUIET_LAKE.shadowBands).toBeUndefined();
    expect(RIVER_BEND.shadowBands).toBeUndefined();
  });
});

function ctxFor(loc = OLD_QUARRY, seed = 1, over: Partial<SessionContext> = {}): SessionContext {
  return { location: loc, rod: carbon, barGear: STARTER_BAR_GEAR, rng: seededRng(seed), timeOfDay: () => 'day', ...over };
}
const cast = (x: number | undefined, ctx: SessionContext, holdMs = CHARGE_HALF_CYCLE_MS): FishingState => {
  let s = step(INITIAL_STATE, { type: 'press', ...(x !== undefined ? { x } : {}) }, ctx).state;
  s = step(s, { type: 'tick', dtMs: holdMs }, ctx).state;
  return step(s, { type: 'release' }, ctx).state;
};

describe('the aimed cast', () => {
  it('carries the aimed x through casting, waiting, bite, fight, lost and the reel-in', () => {
    const ctx = ctxFor(OLD_QUARRY, 2, { catchStyle: () => 'line' });
    let s = cast(100, ctx);
    expect(s).toMatchObject({ kind: 'casting', aimX: 100 });
    s = step(s, { type: 'landed' }, ctx).state;
    expect(s).toMatchObject({ kind: 'waiting', aimX: 100 });
    for (let i = 0; i < 20_000 && s.kind === 'waiting'; i++) s = step(s, { type: 'tick', dtMs: 16 }, ctx).state;
    expect(s).toMatchObject({ kind: 'bite', aimX: 100 });
    const reel = step(s, { type: 'tick', dtMs: 5000 }, ctx).state; // too late: the reel-in
    expect(reel).toMatchObject({ kind: 'retrieving', aimX: 100 });
    const fight = step(s, { type: 'press' }, ctx).state;
    expect(fight).toMatchObject({ kind: 'fighting', aimX: 100 });
    let lost: FishingState = fight;
    for (let i = 0; i < 40_000 && lost.kind === 'fighting'; i++) lost = step(lost, { type: 'tick', dtMs: 16 }, ctx).state;
    if (lost.kind === 'lost') expect(lost.aimX).toBe(100);
  });
  it('a press without a position, or a lure cast, has no aim', () => {
    expect((cast(undefined, ctxFor()) as { aimX?: number }).aimX).toBeUndefined();
    const spin = ctxFor(OLD_QUARRY, 1, { rig: () => 'spin', lureId: () => 'spinner' });
    expect((cast(100, spin) as { aimX?: number }).aimX).toBeUndefined();
  });
  it('the hold still sets the distance', () => {
    const near = cast(100, ctxFor(), 250) as { distanceM: number };
    const far = cast(100, ctxFor(), CHARGE_HALF_CYCLE_MS) as { distanceM: number };
    expect(far.distanceM).toBeGreaterThan(near.distanceM);
  });
});

describe('Quiet Lake and the River bend play as before when the press is at the home column (slice 54 pin; slice 35c pinned "no aim" here)', () => {
  /** The same cast on the same seed; `before` is the place as it was before slice 54 (no aim, no features). */
  const play = (loc: typeof QUIET_LAKE, pressX: number | undefined, seed: number, before = false) => {
    const place = before ? { ...loc, aim: undefined, features: undefined } : loc;
    const ctx = ctxFor(place, seed, { sight: () => ({ id: 1, speciesId: 'perch', lengthCm: 20, spook: false }), flow: () => 1 });
    const out: unknown[] = [];
    let s: FishingState = INITIAL_STATE;
    const feed = (i: FishingInput) => {
      const r = step(s, i, ctx);
      s = r.state;
      out.push(s, r.events);
    };
    feed({ type: 'press', ...(pressX !== undefined ? { x: pressX } : {}) });
    feed({ type: 'tick', dtMs: 700 });
    feed({ type: 'release' });
    feed({ type: 'landed' });
    for (let i = 0; i < 6000 && s.kind === 'waiting'; i++) feed({ type: 'tick', dtMs: 16 });
    feed({ type: 'press' });
    return out;
  };
  /** The states with the new `aimX` (the home column, 256) and the 'pressX' bookkeeping left out. */
  const plain = (out: unknown[]): unknown => JSON.parse(JSON.stringify(out, (k, v) => (k === 'aimX' || k === 'pressX' ? undefined : v)));
  const home = QUIET_LAKE.aim!.homeX;
  for (const loc of [QUIET_LAKE, RIVER_BEND]) {
    it(`${loc.name}: a press at the home column (or none) is exactly the old cast, and nothing carries sight or shadows`, () => {
      for (const seed of [1, 2, 3, 4, 5]) {
        const old = plain(play(loc, undefined, seed, true));
        for (const x of [undefined, home, home - 9, home + 10]) {
          const now = play(loc, x, seed);
          expect(plain(now), `seed ${seed} x ${x}`).toEqual(old);
          const text = JSON.stringify(now);
          expect(text).not.toContain('sight');
          expect(text).not.toContain('shadow');
        }
      }
    });
    it(`${loc.name}: a press away from home now lands there (aimed)`, () => {
      expect(JSON.stringify(play(loc, 40, 1))).toContain('"aimX":40');
    });
  }
});

// ---- Shadows -------------------------------------------------------------------------------------------

function ticked(seconds: number, e: ShadowEnv = env(), seed = 7, st: ShadowsState = newShadows()): ShadowsState {
  const rng = seededRng(seed);
  for (let i = 0; i < seconds * 20; i++) tickShadows(st, 50, e, rng);
  return st;
}

describe('shadows: when and how many', () => {
  it('only from 07:00 to 19:00, never in rain or fog', () => {
    expect(shadowsActive(7 * 60, 'sunny')).toBe(true);
    expect(shadowsActive(7 * 60 - 1, 'sunny')).toBe(false);
    expect(shadowsActive(19 * 60 - 1, 'overcast')).toBe(true);
    expect(shadowsActive(19 * 60, 'sunny')).toBe(false);
    expect(shadowsActive(12 * 60, 'windy')).toBe(true);
    expect(shadowsActive(12 * 60, 'rain')).toBe(false);
    expect(shadowsActive(12 * 60, 'fog')).toBe(false);
    expect(shadowsActive(12 * 60, undefined)).toBe(true);
  });
  it('starts with one to three, and never more than three, over a long day', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const st = newShadows();
      const rng = seededRng(seed);
      tickShadows(st, 50, env(), rng);
      expect(st.shadows.length).toBeGreaterThanOrEqual(1);
      expect(st.shadows.length).toBeLessThanOrEqual(3);
      let max = 0;
      for (let i = 0; i < 20 * 600; i++) {
        tickShadows(st, 50, env(), rng);
        max = Math.max(max, st.shadows.length);
      }
      expect(max).toBeLessThanOrEqual(3);
    }
  });
  it('a new one appears every 20-40 s while there is room', () => {
    const st = newShadows();
    forceShadows(st, env(), seededRng(3), 1);
    const rng = seededRng(4);
    let first = -1;
    for (let i = 0; i < 20 * 60 && first < 0; i++) {
      tickShadows(st, 50, env(), rng);
      if (st.shadows.length > 1) first = (i * 50) / 1000;
    }
    expect(first).toBeGreaterThanOrEqual(19.9);
    expect(first).toBeLessThanOrEqual(40.1);
  });
  it('none at night, in rain or in fog: they all fade out and go', () => {
    for (const e of [env({ minute: 22 * 60, timeOfDay: 'night' }), env({ weather: 'rain' }), env({ weather: 'fog' })]) {
      const st = ticked(5);
      expect(st.shadows.length).toBeGreaterThan(0);
      ticked(3, e, 9, st);
      expect(st.shadows.length).toBe(0);
      ticked(60, e, 9, st);
      expect(st.shadows.length).toBe(0); // and none spawn
    }
  });
  it('starts a fresh day with new ones after the night', () => {
    const st = ticked(10);
    ticked(5, env({ minute: 22 * 60, timeOfDay: 'night' }), 3, st);
    expect(st.shadows.length).toBe(0);
    ticked(2, env({ minute: 8 * 60 }), 3, st);
    expect(st.shadows.length).toBeGreaterThan(0);
  });
});

describe('shadows: real fish over the right water', () => {
  it('swim only over the ledge and the drop-off (never the pit), on open water', () => {
    const f = field();
    expect(f.bands.map((b) => b.id)).toEqual(['ledge', 'dropoff']);
    const pitTop = distanceToY(26);
    for (let seed = 1; seed <= 8; seed++) {
      const st = newShadows();
      const rng = seededRng(seed);
      for (let i = 0; i < 20 * 120; i++) {
        tickShadows(st, 50, env(), rng);
        for (const s of st.shadows) {
          expect(s.y).toBeLessThan(distanceToY(0) + 1);
          expect(s.y).toBeGreaterThan(pitTop - 1 - 5); // the drop-off band's far edge is 26 m
          expect(onQuarryWater(s.x, s.y, 0)).toBe(true);
        }
      }
    }
  });
  it('each one is a fish from its own band pool, with a length in its range', () => {
    const ledge = new Set(Object.keys(OLD_QUARRY.zones[0].fishPool!));
    const drop = new Set(Object.keys(OLD_QUARRY.zones[1].fishPool!));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const st = newShadows();
      const s = spawnShadow(st, env(), seededRng(seed))!;
      const pool = s.band === 0 ? ledge : drop;
      expect(pool.has(s.speciesId), `${s.speciesId} in band ${s.band}`).toBe(true);
      const [lo, hi] = speciesById(s.speciesId)!.lengthCm;
      expect(s.lengthCm).toBeGreaterThanOrEqual(lo);
      expect(s.lengthCm).toBeLessThanOrEqual(hi);
      seen.add(s.speciesId);
    }
    expect(seen.size).toBeGreaterThan(4);
  });
  it('respect the time of day like a normal roll (no vendace at noon)', () => {
    for (let seed = 1; seed <= 80; seed++) expect(spawnShadow(newShadows(), env(), seededRng(seed))!.speciesId).not.toBe('vendace');
  });
  it('can be forced to a species (dev)', () => {
    const st = newShadows();
    forceShadows(st, env(), seededRng(1), 3, 'pike');
    expect(st.shadows.map((s) => s.speciesId)).toEqual(['pike', 'pike', 'pike']);
    expect(st.shadows.every((s) => s.life === 1)).toBe(true);
  });
  it('are drawn 10-24 px long by fish length', () => {
    expect(shadowSizePx(8)).toBe(10);
    expect(shadowSizePx(500)).toBe(24);
    for (let cm = 8; cm <= 110; cm += 2) {
      expect(shadowSizePx(cm)).toBeGreaterThanOrEqual(10);
      expect(shadowSizePx(cm)).toBeLessThanOrEqual(24);
    }
    expect(shadowSizePx(80)).toBeGreaterThan(shadowSizePx(15));
  });
});

describe('shadows: movement', () => {
  it('cruise slowly, turn, and pause now and then', () => {
    const st = newShadows();
    forceShadows(st, env(), seededRng(5), 1);
    const s = st.shadows[0];
    const rng = seededRng(6);
    let paused = 0;
    let turned = 0;
    let lastHeading = s.heading;
    let maxStep = 0;
    let px = s.x;
    let py = s.y;
    for (let i = 0; i < 20 * 300; i++) {
      tickShadows(st, 50, env(), rng);
      if (s.mode === 'pause') paused++;
      if (Math.abs(s.heading - lastHeading) > 0.0001) turned++;
      lastHeading = s.heading;
      maxStep = Math.max(maxStep, Math.hypot(s.x - px, s.y - py));
      px = s.x;
      py = s.y;
    }
    expect(paused).toBeGreaterThan(20);
    expect(turned).toBeGreaterThan(50);
    expect(maxStep).toBeLessThan(0.05 * SHADOW_TUNING.cruisePxS[1] + 0.01);
  });
  it('is deterministic for a seed', () => {
    const a = ticked(40, env(), 11);
    const b = ticked(40, env(), 11);
    expect(a).toEqual(b);
  });
});

describe('shadows: how well they are seen', () => {
  it('sunny is crisp, overcast faint, rain and fog nothing', () => {
    expect(weatherClarity('sunny', 0, 0)).toBe(1);
    expect(weatherClarity(undefined, 0, 0)).toBe(1);
    expect(weatherClarity('overcast', 0, 0)).toBe(SHADOW_TUNING.overcastClarity);
    expect(weatherClarity('rain', 0, 0)).toBe(0);
    expect(weatherClarity('fog', 0, 0)).toBe(0);
  });
  it('windy hides a shadow about half the time and fades in and out between', () => {
    let hidden = 0;
    let shown = 0;
    let mid = 0;
    const n = 9000;
    for (let t = 0; t < n; t++) {
      const c = weatherClarity('windy', t * 10, 0.2);
      if (c === 0) hidden++;
      else if (c === 1) shown++;
      else mid++;
    }
    expect(hidden / n).toBeGreaterThan(0.3);
    expect(hidden / n).toBeLessThan(0.55);
    expect(shown / n).toBeGreaterThan(0.2);
    expect(mid).toBeGreaterThan(0);
  });
  it('a shadow fades in and its visibility is life times clarity', () => {
    const st = newShadows();
    const rng = seededRng(2);
    tickShadows(st, 50, env({ weather: 'overcast' }), rng);
    const s = st.shadows[0];
    expect(shadowVisibility(st, s, 'overcast')).toBeLessThan(0.1);
    ticked(5, env({ weather: 'overcast' }), 2, st);
    expect(shadowVisibility(st, st.shadows[0], 'overcast')).toBeCloseTo(SHADOW_TUNING.overcastClarity, 5);
    expect(shadowVisibility(st, st.shadows[0], 'rain')).toBe(0);
  });
});

// ---- Casting at a shadow -------------------------------------------------------------------------------

function oneShadow(x: number, y: number, speciesId = 'pike'): ShadowsState {
  const st = newShadows();
  forceShadows(st, env(), seededRng(1), 1, speciesId);
  Object.assign(st.shadows[0], { x, y, lengthCm: 70 });
  return st;
}

describe('sightAt', () => {
  const st = oneShadow(120, distanceToY(18));
  const y = distanceToY(18);
  it('finds a shadow within 22 px, and spooks within 6', () => {
    expect(sightAt(st, 120 + 21, y)).toMatchObject({ speciesId: 'pike', spook: false });
    expect(sightAt(st, 120 + 23, y)).toBeUndefined();
    expect(sightAt(st, 120 + 5, y)).toMatchObject({ spook: true });
    expect(sightAt(st, 120, y)?.spook).toBe(true);
    expect(SIGHT_TUNING.lureRadiusPx).toBe(22);
    expect(SIGHT_TUNING.spookRadiusPx).toBe(6);
  });
  it('ignores one that is leaving, spooked or taken, or barely faded in', () => {
    for (const mode of ['leaving', 'spooked', 'taken'] as const) {
      const s = oneShadow(120, y);
      s.shadows[0].mode = mode;
      expect(sightAt(s, 120, y)).toBeUndefined();
    }
    const s = oneShadow(120, y);
    s.shadows[0].life = 0.2;
    expect(sightAt(s, 120, y)).toBeUndefined();
  });
  it('picks the nearest of two', () => {
    const s = oneShadow(100, y);
    spawnShadow(s, env(), seededRng(3), { fadeIn: false });
    Object.assign(s.shadows[1], { x: 112, y, speciesId: 'perch' });
    expect(sightAt(s, 110, y)?.speciesId).toBe('perch');
  });
});

describe('shadow reactions', () => {
  it('lured: it swims to the bobber and hovers; released: it cruises on', () => {
    const y = distanceToY(18);
    const st = oneShadow(100, y);
    const id = st.shadows[0].id;
    lureShadow(st, id, 118, y);
    ticked(10, env(), 5, st);
    expect(st.shadows[0].mode).toBe('lured');
    expect(Math.hypot(st.shadows[0].x - 118, st.shadows[0].y - y)).toBeLessThan(5);
    releaseShadow(st, id, seededRng(1));
    expect(st.shadows[0].mode).toBe('cruise');
  });
  it('spooked: it darts away from the splash and is gone within a second', () => {
    const y = distanceToY(18);
    const st = oneShadow(100, y);
    spookShadow(st, st.shadows[0].id, 96, y);
    const x0 = st.shadows[0].x;
    ticked(0.3, env(), 5, st);
    expect(st.shadows[0].x).toBeGreaterThan(x0 + 10);
    ticked(1, env(), 5, st);
    expect(st.shadows.find((s) => s.mode === 'spooked')).toBeUndefined();
  });
  it('taken: it disappears', () => {
    const st = oneShadow(100, distanceToY(18));
    takeShadow(st, st.shadows[0].id);
    ticked(1, env(), 5, st);
    expect(st.shadows.find((s) => s.mode === 'taken')).toBeUndefined();
  });
});

describe('the session: casting at a shadow', () => {
  const landAt = (hit: ReturnType<typeof sightAt>, seed: number, over: Partial<SessionContext> = {}) => {
    const ctx = ctxFor(OLD_QUARRY, seed, { sight: () => hit, ...over });
    const casting: FishingState = { kind: 'casting', power: 1, distanceM: 18, zone: 'deep', aimX: 140 };
    return { ctx, ...step(casting, { type: 'landed' }, ctx) };
  };
  const blind = (seed: number) => landAt(undefined, seed);
  const lureHit = { id: 7, speciesId: 'whitefish', lengthCm: 44, spook: false };

  it('a near landing: the first wait is x0.35 and it says so', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const b = blind(seed);
      const l = landAt(lureHit, seed);
      expect(l.events).toEqual([{ type: 'shadowLured', id: 7 }]);
      expect(l.state).toMatchObject({ kind: 'waiting', sight: 7, aimX: 140 });
      expect(b.state).not.toHaveProperty('sight');
    }
    // The same rng stream gives the same wait, scaled (the species roll used one extra draw, so compare the means).
    let blindMs = 0;
    let sightMs = 0;
    for (let seed = 1; seed <= 300; seed++) {
      blindMs += (blind(seed).state as { untilMs: number }).untilMs;
      sightMs += (landAt(lureHit, seed).state as { untilMs: number }).untilMs;
    }
    expect(sightMs / blindMs).toBeGreaterThan(0.3);
    expect(sightMs / blindMs).toBeLessThan(0.4);
  });
  it('the hooked fish is the shadow\'s species about 70 % of the time, with its length', () => {
    let same = 0;
    const n = 600;
    for (let seed = 1; seed <= n; seed++) {
      const l = landAt(lureHit, seed).state as { hooked: { speciesId: string; lengthCm: number } };
      if (l.hooked.speciesId === 'whitefish') {
        // A normal roll may also be whitefish; the shadow's length marks the sure ones.
        if (l.hooked.lengthCm === 44) same++;
      }
    }
    expect(same / n).toBeGreaterThan(0.64);
    expect(same / n).toBeLessThan(0.78);
  });
  it('a landing on its head spooks it and the wait is the normal one', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const l = landAt({ ...lureHit, spook: true }, seed);
      const b = blind(seed);
      expect(l.events).toEqual([{ type: 'shadowSpooked', id: 7 }]);
      expect(l.state).toEqual(b.state);
    }
  });
  it('a sight cast stays a sight cast: the shadow is taken at the bite, and the catch says so', () => {
    const l = landAt(lureHit, 3, { catchStyle: () => 'classic' });
    let s = l.state;
    const events: GameEvent[] = [];
    for (let i = 0; i < 20_000 && s.kind === 'waiting'; i++) {
      const r = step(s, { type: 'tick', dtMs: 16 }, l.ctx);
      s = r.state;
      events.push(...r.events);
    }
    expect(s).toMatchObject({ kind: 'bite', sight: 7 });
    expect(events).toContainEqual({ type: 'shadowTook', id: 7 });
    const f = step(s, { type: 'press' }, l.ctx).state;
    expect(f).toMatchObject({ kind: 'fighting', sight: 7 });
    // Make the fight end in a catch at once.
    const caught = step({ ...(f as object), bar: { ...(f as { bar: object }).bar, progress: 1 } } as FishingState, { type: 'tick', dtMs: 16 }, l.ctx);
    if (caught.state.kind === 'caught') {
      expect(caught.state.sight).toBe(7);
      expect(caught.events.find((e) => e.type === 'fishCaught')).toMatchObject({ sight: true });
    }
  });
  it('reeling in before the bite lets the shadow go', () => {
    const l = landAt(lureHit, 3);
    const r = step(l.state, { type: 'press' }, l.ctx);
    expect(r.events).toContainEqual({ type: 'shadowReleased', id: 7 });
  });
  it('a forced species (dev) wins over the shadow', () => {
    const l = landAt(lureHit, 3, { speciesOverride: 'perch' });
    expect((l.state as { hooked: { speciesId: string } }).hooked.speciesId).toBe('perch');
  });
});
