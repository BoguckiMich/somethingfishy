import { describe, expect, it } from 'vitest';
import { QUIET_LAKE } from '../../core/data/locations';
import { seededRng } from '../../core/random';
import {
  chairEmpty,
  companionPress,
  createCompanions,
  feedRequest,
  inDockBed,
  isCurled,
  pebbleRequest,
  startBedtime,
  startPlayNow,
  tickCompanions,
  type CompanionContext,
  type Companions,
} from './behaviour';

const ctx = (grill: boolean, extra: Partial<CompanionContext> = {}): CompanionContext => ({ fishing: 'idle', night: false, grill, ...extra });
const G = QUIET_LAKE.spots.companions.grill;

function fresh(seed = 4): { s: Companions; rng: () => number } {
  const rng = seededRng(seed);
  return { s: createCompanions(rng), rng };
}

function runUntil(s: Companions, rng: () => number, c: CompanionContext, until: () => boolean, maxMs = 60_000): number {
  for (let t = 0; t < maxMs; t += 50) {
    if (until()) return t;
    tickCompanions(s, 50, c, rng);
  }
  return until() ? maxMs : -1;
}

describe("Pajkel at the grill (slice 40)", () => {
  it('leaves his chair for the grill while a dish cooks, stands beside it and Bestia sits by him', () => {
    const { s, rng } = fresh();
    expect(chairEmpty(s)).toBe(false);
    tickCompanions(s, 50, ctx(true), rng);
    expect(s.mode).toBe('grill');
    expect(chairEmpty(s)).toBe(true);
    expect(runUntil(s, rng, ctx(true), () => s.grill.phase === 'tend' && s.dog.path.length === 0)).toBeGreaterThan(0);
    expect(s.paj).toMatchObject({ x: G.stand.x, y: G.stand.y, shape: 'stand' });
    expect(s.dog).toMatchObject({ x: G.dogSit.x, y: G.dogSit.y, shape: 'sit' });
    expect(s.dog.face).toBe(1);
    // He keeps standing there as long as it cooks.
    for (let i = 0; i < 400; i++) tickCompanions(s, 50, ctx(true), rng);
    expect(s.mode).toBe('grill');
    expect(s.paj.x).toBe(G.stand.x);
  });

  it('walks back to his chair when the dish is done, and does not go again', () => {
    const { s, rng } = fresh();
    runUntil(s, rng, ctx(true), () => s.grill.phase === 'tend');
    tickCompanions(s, 50, ctx(false), rng);
    expect(s.mode).toBe('returning');
    expect(runUntil(s, rng, ctx(false), () => s.mode === 'dock')).toBeGreaterThan(0);
    expect(chairEmpty(s)).toBe(false);
    for (let i = 0; i < 100; i++) tickCompanions(s, 50, ctx(false), rng);
    expect(s.mode).not.toBe('grill');
  });

  it('keeps the grill free of a cast and a pebble tap (his hands are busy), and does not go while a meal is on', () => {
    const { s, rng } = fresh();
    runUntil(s, rng, ctx(true), () => s.grill.phase === 'tend');
    companionPress(s, 'casting');
    expect(s.mode).toBe('grill');
    expect(pebbleRequest(s, { skips: 3, side: 0, big: false }, 'idle')).toBe('no');
    const b = fresh(5);
    expect(feedRequest(b.s, { night: false })).toBe('started');
    tickCompanions(b.s, 50, ctx(true), b.rng);
    expect(b.s.mode).toBe('dock'); // the treat first
  });

  it('queues a treat for later while he is at the grill', () => {
    const { s, rng } = fresh();
    runUntil(s, rng, ctx(true), () => s.grill.phase === 'tend');
    expect(feedRequest(s, { night: false })).toBe('queued');
    expect(runUntil(s, rng, ctx(false), () => s.feed !== null || s.feedWant === false)).toBeGreaterThanOrEqual(0);
  });

  it('leaves Bestia where she is when she is curled in her bed', () => {
    const { s, rng } = fresh();
    s.bedOwned = true;
    s.nap = { phase: 'curl', phaseMs: 0, napMs: 1e9, wakeMs: 1000 };
    s.dog.shape = 'curl';
    const at = { x: s.dog.x, y: s.dog.y };
    tickCompanions(s, 50, ctx(true, { bed: true }), rng);
    expect(s.mode).toBe('grill');
    expect(s.grill.dogGoes).toBe(false);
    for (let i = 0; i < 200; i++) tickCompanions(s, 50, ctx(true, { bed: true }), rng);
    expect(s.dog.x).toBe(at.x);
    expect(s.dog.shape).toBe('curl');
    expect(isCurled(s)).toBe(true);
    expect(inDockBed(s)).toBe(true); // the bed's front rim is still drawn over her
  });

  it('starts from the lawn between rounds (not mid-round) and walks straight over', () => {
    const { s, rng } = fresh();
    startPlayNow(s);
    s.play.phase = 'rest';
    tickCompanions(s, 50, ctx(true), rng);
    expect(s.mode).toBe('grill');
    expect(runUntil(s, rng, ctx(true), () => s.grill.phase === 'tend')).toBeGreaterThan(0);
    const mid = fresh(7);
    startPlayNow(mid.s);
    mid.s.play.phase = 'bring';
    tickCompanions(mid.s, 50, ctx(true), mid.rng);
    expect(mid.s.mode).toBe('play');
  });

  it('never keeps him at the grill through bedtime', () => {
    const { s, rng } = fresh();
    runUntil(s, rng, ctx(true), () => s.grill.phase === 'tend');
    startBedtime(s, 'Time for bed');
    expect(s.mode).toBe('bed');
    tickCompanions(s, 50, ctx(true), rng);
    expect(s.mode).toBe('bed'); // asleep in the car, the grill cooks on its own
  });
});
