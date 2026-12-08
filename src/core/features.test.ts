import { describe, expect, it } from 'vitest';
import { aimCastX, CHARGE_HALF_CYCLE_MS } from './casting';
import { STARTER_BAR_GEAR } from './data/barGear';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { RODS } from './data/rods';
import { candidates, spawnWeight } from './fish';
import { speciesById } from './data/fish';
import { featureAt, inFeature, likedFeatures, poolWithFeature, SNAG, snagTune } from './features';
import { INITIAL_STATE, step, BITE_TUNING, type FishingState, type SessionContext } from './fishingSession';
import { poolAt, type Location } from './location';
import { seededRng } from './random';

const carbon = RODS[2];
const ctxFor = (loc: Location, seed = 1, over: Partial<SessionContext> = {}): SessionContext => ({ location: loc, rod: carbon, barGear: STARTER_BAR_GEAR, rng: seededRng(seed), timeOfDay: () => 'day', ...over });
const feat = (loc: Location, id: string) => loc.features!.find((f) => f.id === id)!;
const mid = (f: { x0: number; x1: number; fromM: number; toM: number }) => ({ x: (f.x0 + f.x1) / 2, m: (f.fromM + f.toM) / 2 });

describe('feature lookup', () => {
  it('a box holds its corners, an ellipse only its inscribed oval', () => {
    const box = feat(QUIET_LAKE, 'sunkenLog');
    expect(inFeature(box, box.x0, box.fromM)).toBe(true);
    expect(inFeature(box, box.x1, box.toM)).toBe(true);
    expect(inFeature(box, box.x1 + 1, box.toM)).toBe(false);
    const oval = feat(QUIET_LAKE, 'lilyPads');
    const c = mid(oval);
    expect(inFeature(oval, c.x, c.m)).toBe(true);
    expect(inFeature(oval, oval.x0, oval.fromM)).toBe(false); // the box's corner is outside the oval
    expect(inFeature(oval, oval.x0, c.m)).toBe(true);
  });
  it('finds the feature a landing point is in, and none in open water', () => {
    expect(featureAt(QUIET_LAKE, 60, 10)?.id).toBe('lilyPads');
    expect(featureAt(QUIET_LAKE, 310, 8)?.id).toBe('reedBed');
    expect(featureAt(QUIET_LAKE, 170, 22)?.id).toBe('sunkenLog');
    expect(featureAt(QUIET_LAKE, 60, 30)).toBeUndefined();
    expect(featureAt(RIVER_BEND, 300, 18)?.id).toBe('boulderEddy');
    expect(featureAt(RIVER_BEND, 50, 9)?.id).toBe('willow');
    expect(featureAt(RIVER_BEND, 170, 25)?.id).toBe('gravelRun');
    expect(featureAt(OLD_QUARRY, 100, 10)).toBeUndefined();
  });
  it('the home column (plus the aim dead zone) is open water at every distance, at the lake and the river', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND]) for (let m = 0; m <= loc.maxDistanceM; m += 0.25) for (let x = 244; x <= 268; x++) expect(featureAt(loc, x, m), `${loc.id} ${x},${m}`).toBeUndefined();
  });
  it('the features of a place do not overlap and sit inside the aim range', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND]) {
      const fs = loc.features!;
      for (const f of fs) {
        expect(f.x0).toBeGreaterThanOrEqual(loc.aim!.minX - 20);
        expect(f.x1).toBeLessThanOrEqual(loc.aim!.maxX + 4);
        expect(f.toM).toBeLessThanOrEqual(loc.maxDistanceM);
        expect(fs.filter((g) => g !== f && g.x0 < f.x1 && g.x1 > f.x0 && g.fromM < f.toM && g.toM > f.fromM)).toEqual([]);
      }
    }
  });
  it('the quarry has no features and keeps its aim', () => {
    expect(OLD_QUARRY.features).toBeUndefined();
    expect(OLD_QUARRY.aim).toEqual({ minX: 30, maxX: 330, homeX: 256 });
  });
});

describe('feature pools', () => {
  it('multiplies the named species and leaves the rest alone', () => {
    const lily = feat(QUIET_LAKE, 'lilyPads');
    const base = poolAt(QUIET_LAKE, 10);
    const pool = poolAt(QUIET_LAKE, 10, lily);
    expect(pool.species.rudd).toBe(base.species.rudd * 2);
    expect(pool.species.crucian).toBe(base.species.crucian * 2);
    expect(pool.species.roach).toBe(base.species.roach);
    expect(spawnWeight(speciesById('rudd')!, undefined, undefined, undefined, pool)).toBe(2 * spawnWeight(speciesById('rudd')!, undefined, undefined, undefined, base));
  });
  it("a favourite may bite in the other depth class (the tench in the shallow lily pads), but only inside the feature", () => {
    const lily = feat(QUIET_LAKE, 'lilyPads');
    const ids = (pool = poolAt(QUIET_LAKE, 10, lily)) => candidates('shallow', 'dawn', undefined, pool).map((s) => s.id);
    expect(ids()).toContain('tench');
    expect(ids(poolAt(QUIET_LAKE, 10))).not.toContain('tench');
    const reed = feat(QUIET_LAKE, 'reedBed');
    expect(candidates('shallow', 'day', undefined, poolAt(QUIET_LAKE, 8, reed)).map((s) => s.id)).toContain('pike');
  });
  it("the gravel run brings grayling and trout into the seam and the pool, at the riffle's weights", () => {
    const run = feat(RIVER_BEND, 'gravelRun');
    const seam = poolAt(RIVER_BEND, 24, run);
    expect(poolAt(RIVER_BEND, 24).species.grayling).toBeUndefined();
    expect(seam.species.grayling).toBeCloseTo(1 * 1.8);
    expect(seam.species.trout).toBeCloseTo(1.2 * 1.8);
    expect(candidates('shallow', 'day', undefined, seam).map((s) => s.id)).toContain('grayling');
    expect(poolAt(RIVER_BEND, 28, run).species.grayling).toBeDefined(); // the pool band too
  });
  it('a species the band lacks and the feature does not bring stays out', () => {
    const eddy = feat(RIVER_BEND, 'boulderEddy');
    const pool = poolWithFeature(poolAt(RIVER_BEND, 18), eddy);
    expect(pool.species.chub).toBe(1);
    expect(pool.species.barbel).toBe(2);
    expect(pool.species.trout).toBeUndefined();
  });
  it('every favourite of a feature lives at its place', () => {
    for (const loc of [QUIET_LAKE, RIVER_BEND]) for (const f of loc.features!) for (const id of Object.keys(f.effect.weights)) expect(loc.fishPool.species[id], `${f.id} ${id}`).toBeDefined();
  });
  it('the log lists the features a species likes', () => {
    expect(likedFeatures([QUIET_LAKE, RIVER_BEND], 'tench').map((l) => l.feature.id)).toEqual(['lilyPads']);
    expect(likedFeatures([QUIET_LAKE, RIVER_BEND], 'trout').map((l) => l.feature.id)).toEqual(['willow', 'gravelRun']);
    expect(likedFeatures([QUIET_LAKE, RIVER_BEND], 'roach')).toEqual([]);
  });
});

describe('aimed casts at the lake and the river', () => {
  const cast = (loc: Location, x: number, seed = 1, over: Partial<SessionContext> = {}) => {
    const ctx = ctxFor(loc, seed, over);
    let s: FishingState = step(INITIAL_STATE, { type: 'press', x }, ctx).state;
    s = step(s, { type: 'tick', dtMs: CHARGE_HALF_CYCLE_MS }, ctx).state;
    const released = step(s, { type: 'release' }, ctx);
    return { ctx, released, landed: step(released.state, { type: 'landed' }, ctx) };
  };
  it('lands where the thumb pressed, clamped, with the home column dead zone', () => {
    const aim = QUIET_LAKE.aim!;
    expect(cast(QUIET_LAKE, 60).released.state).toMatchObject({ kind: 'casting', aimX: 60 });
    expect(cast(RIVER_BEND, 9999).released.state).toMatchObject({ aimX: aim.maxX });
    expect(cast(QUIET_LAKE, 250).released.state).toMatchObject({ aimX: aim.homeX });
    expect(aimCastX(60, RIVER_BEND.aim!)).toBe(60);
  });
  it('the cast event names the feature it lands in (only then)', () => {
    // A full charge is 40 m for the carbon rod: far from every feature; a short hold lands near.
    const ctx = ctxFor(QUIET_LAKE);
    const press = step(INITIAL_STATE, { type: 'press', x: 60 }, ctx).state;
    const held = step(press, { type: 'tick', dtMs: 330 }, ctx).state;
    const ev = step(held, { type: 'release' }, ctx).events[0] as { distanceM: number; feature?: string };
    expect(ev.feature).toBe(featureAt(QUIET_LAKE, 60, ev.distanceM)?.id);
    expect(cast(QUIET_LAKE, 256).released.events[0]).not.toHaveProperty('feature');
  });
  it('a bobber in the lily pads bites sooner (x0.85) than the same cast in open water', () => {
    const lily = feat(QUIET_LAKE, 'lilyPads');
    const c = mid(lily);
    const wait = (x: number, m: number) => {
      const ctx = ctxFor(QUIET_LAKE, 5);
      const landing: FishingState = { kind: 'casting', power: 0.3, distanceM: m, zone: 'shallow', aimX: x };
      const w = step(landing, { type: 'landed' }, ctx).state as { untilMs: number };
      return w.untilMs;
    };
    const inside = wait(c.x, c.m);
    const outside = wait(256, c.m);
    expect(inside / outside).toBeCloseTo(0.85, 5);
    expect(inside).toBeGreaterThan(BITE_TUNING.firstWaitMs[0] * 0.85 * 0.99);
  });
});

describe('the boulder eddy slows the drift', () => {
  const driftAfter = (x: number, m: number, ms: number) => {
    const ctx = ctxFor(RIVER_BEND, 3, { flow: () => 1 });
    let s: FishingState = step({ kind: 'casting', power: 0.5, distanceM: m, zone: 'shallow', aimX: x }, { type: 'landed' }, ctx).state;
    for (let t = 0; t < ms && s.kind === 'waiting'; t += 50) s = step(s, { type: 'tick', dtMs: 50 }, ctx).state;
    return (s as { drift: number }).drift;
  };
  it('runs at half speed behind the boulder, from where it landed', () => {
    const open = driftAfter(256, 18, 2000);
    const eddy = driftAfter(300, 18, 2000);
    expect(eddy / open).toBeCloseTo(0.5, 5);
    expect(open).toBeGreaterThan(0);
  });
});

describe('the sunken log snags (and only makes the fish slip sooner)', () => {
  const log = feat(QUIET_LAKE, 'sunkenLog');
  const c = mid(log);
  const bitten = (seed: number, style: 'classic' | 'line', x = c.x): { state: FishingState; events: unknown[] } => {
    const ctx = ctxFor(QUIET_LAKE, seed, { catchStyle: () => style });
    let s: FishingState = step({ kind: 'casting', power: 0.5, distanceM: c.m, zone: 'deep', aimX: x }, { type: 'landed' }, ctx).state;
    for (let i = 0; i < 20_000 && s.kind === 'waiting'; i++) s = step(s, { type: 'tick', dtMs: 16 }, ctx).state;
    return step(s, { type: 'press' }, ctx);
  };
  it('about 5 % of hooks in the log are snagged, none in open water', () => {
    let snags = 0;
    const n = 600;
    for (let seed = 1; seed <= n; seed++) if ((bitten(seed, 'classic').events[0] as { snag?: boolean }).snag) snags++;
    expect(snags / n).toBeGreaterThan(0.025);
    expect(snags / n).toBeLessThan(0.08);
    for (let seed = 1; seed <= 100; seed++) expect((bitten(seed, 'classic', 256).events[0] as { snag?: boolean }).snag).toBeUndefined();
  });
  it('Classic: a snagged fish gets a short patience outside the green; Line: less slack allowed', () => {
    let classic: FishingState | undefined;
    let line: FishingState | undefined;
    for (let seed = 1; seed <= 400 && !(classic && line); seed++) {
      const a = bitten(seed, 'classic');
      if ((a.events[0] as { snag?: boolean }).snag) classic = a.state;
      const b = bitten(seed, 'line');
      if ((b.events[0] as { snag?: boolean }).snag) line = b.state;
    }
    expect(classic).toMatchObject({ kind: 'fighting', fish: { slipAfterMs: SNAG.slipMs } });
    expect((line as { line: { tune: { slackMul: number; releasedMul: number } } }).line.tune).toMatchObject({ slackMul: SNAG.slackMul, releasedMul: SNAG.releasedMul });
    expect(snagTune({ slackMul: 2, releasedMul: 2.5 })).toEqual({ slackMul: 1, releasedMul: 1.25 });
  });
});
