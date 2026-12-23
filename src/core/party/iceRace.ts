import { randRange, type Rng } from '../random';

/**
 * One turn of the table contest (slice 65). Pure: a hook under a hole in the ice, one finger. Holding lowers it, letting go brings it up.
 * What the hook touches hangs on it (three at most), and it counts only once it is up through the hole; two fish at once pay half as much
 * again, three pay double. A pike steals the whole catch, but on an empty hook it is a catch itself.
 */
export const TURN_MS = 45_000;
export const DEPTH_MAX = 400;
export const SLOTS = 3;
export const GIFT_MS = 5_000;
/** The hook's column, and the world's half width (creatures swim in from beyond it). Pixels. */
export const HOOK_X = 180;
const EDGE = 226;
const SINK = 215;
const RISE = 235;
/** Each fish on the hook makes the way up this much slower. */
const DRAG = 0.14;
/** How fast the hook changes its speed: about a sixth of a second to turn round. */
const TURN_RATE = 1700;
export const TRIP_BONUS = [1, 1, 1.5, 2] as const;

export type CreatureKind = 'bleak' | 'roach' | 'perch' | 'bream' | 'zander' | 'catfish' | 'carp' | 'pike' | 'boot' | 'gift';
interface KindDef {
  points: number;
  /** Depth range, speed range (px/s), half size of the box the hook touches. */
  depth: readonly [number, number];
  speed: readonly [number, number];
  hw: number;
  hh: number;
  /** How often it is picked when something new swims in; 0 = only by the timetable. */
  weight: number;
}
export const KINDS: Record<CreatureKind, KindDef> = {
  bleak: { points: 5, depth: [35, 110], speed: [50, 80], hw: 12, hh: 7, weight: 5 },
  roach: { points: 10, depth: [80, 180], speed: [45, 70], hw: 16, hh: 9, weight: 5 },
  perch: { points: 15, depth: [150, 245], speed: [45, 75], hw: 18, hh: 11, weight: 4 },
  bream: { points: 25, depth: [215, 310], speed: [35, 55], hw: 22, hh: 15, weight: 3 },
  zander: { points: 40, depth: [290, 365], speed: [55, 85], hw: 24, hh: 11, weight: 2.2 },
  catfish: { points: 60, depth: [360, 396], speed: [28, 45], hw: 35, hh: 12, weight: 1.3 },
  carp: { points: 100, depth: [310, 385], speed: [85, 100], hw: 24, hh: 15, weight: 0 },
  pike: { points: 50, depth: [120, 340], speed: [105, 135], hw: 32, hh: 11, weight: 0 },
  boot: { points: 1, depth: [140, 390], speed: [16, 26], hw: 11, hh: 11, weight: 1.1 },
  gift: { points: 0, depth: [170, 330], speed: [30, 40], hw: 12, hh: 12, weight: 0 },
};
const COMMON = (Object.keys(KINDS) as CreatureKind[]).filter((k) => KINDS[k].weight > 0);
/** The golden carp, the presents and the pikes come at the same moments for everybody, so every turn is worth about the same. */
const TIMETABLE: readonly { at: number; kind: CreatureKind }[] = [
  { at: 7_000, kind: 'pike' }, { at: 12_000, kind: 'gift' }, { at: 16_000, kind: 'pike' }, { at: 22_000, kind: 'carp' },
  { at: 26_000, kind: 'pike' }, { at: 30_000, kind: 'gift' }, { at: 35_000, kind: 'pike' }, { at: 40_000, kind: 'carp' }, { at: 46_000, kind: 'pike' },
];
const SPAWN_MS = 520;
const START_COUNT = 9;

export interface Creature {
  id: number;
  kind: CreatureKind;
  x: number;
  depth: number;
  /** px/s, the sign is the way it swims. */
  vx: number;
}

export interface Turn {
  leftMs: number;
  ageMs: number;
  depth: number;
  v: number;
  score: number;
  /** What hangs on the hook, first caught first. */
  load: CreatureKind[];
  creatures: Creature[];
  /** Everything brought up, for the card after the turn. */
  caught: Partial<Record<CreatureKind, number>>;
  bestTrip: number;
  stolen: number;
  spawnInMs: number;
  nextId: number;
  done: boolean;
}

export type TurnEvent =
  | { type: 'hooked'; kind: CreatureKind; depth: number }
  | { type: 'gift'; depth: number }
  | { type: 'stolen'; count: number; depth: number }
  | { type: 'banked'; points: number; fish: number }
  | { type: 'pikeNear'; depth: number; fromLeft: boolean }
  | { type: 'last10' }
  | { type: 'over' };

const isFish = (k: CreatureKind): boolean => k !== 'boot' && k !== 'gift';

/** What a full hook pays: the points of all, times the bonus for the number of fish (a boot is no fish). */
export function tripPoints(load: readonly CreatureKind[]): number {
  const sum = load.reduce((n, k) => n + KINDS[k].points, 0);
  return Math.round(sum * TRIP_BONUS[Math.min(SLOTS, load.filter(isFish).length)]);
}

function spawn(t: Turn, kind: CreatureKind, rng: Rng, x?: number): Creature {
  const d = KINDS[kind];
  const right = rng() < 0.5;
  const c: Creature = { id: t.nextId++, kind, x: x ?? HOOK_X + (right ? -EDGE : EDGE), depth: randRange(rng, ...d.depth), vx: randRange(rng, ...d.speed) * (right ? 1 : -1) };
  t.creatures.push(c);
  return c;
}

function pickCommon(rng: Rng): CreatureKind {
  let r = rng() * COMMON.reduce((n, k) => n + KINDS[k].weight, 0);
  for (const k of COMMON) if ((r -= KINDS[k].weight) < 0) return k;
  return COMMON[0];
}

export function newTurn(rng: Rng): Turn {
  const t: Turn = { leftMs: TURN_MS, ageMs: 0, depth: 0, v: 0, score: 0, load: [], creatures: [], caught: {}, bestTrip: 0, stolen: 0, spawnInMs: SPAWN_MS, nextId: 1, done: false };
  for (let i = 0; i < START_COUNT; i++) spawn(t, pickCommon(rng), rng, HOOK_X + randRange(rng, 30, 180) * (rng() < 0.5 ? 1 : -1));
  return t;
}

/** Moves the turn on by `dtMs` (50 ms at most) with the finger down or up. Changes `t` and returns what happened. */
export function stepTurn(t: Turn, dtMs: number, hold: boolean, rng: Rng): TurnEvent[] {
  if (t.done) return [];
  const dt = Math.min(50, Math.max(0, dtMs));
  const s = dt / 1000;
  const out: TurnEvent[] = [];
  const before = t.ageMs;
  t.ageMs += dt;
  if (t.leftMs > 10_000 && t.leftMs - dt <= 10_000) out.push({ type: 'last10' });
  t.leftMs -= dt;

  for (const e of TIMETABLE) if (before < e.at && t.ageMs >= e.at) {
    const c = spawn(t, e.kind, rng);
    if (e.kind === 'pike') out.push({ type: 'pikeNear', depth: c.depth, fromLeft: c.vx > 0 });
  }
  t.spawnInMs -= dt;
  if (t.spawnInMs <= 0) {
    t.spawnInMs += SPAWN_MS;
    spawn(t, pickCommon(rng), rng);
  }

  const want = hold ? SINK : -RISE * (1 - DRAG * t.load.length);
  t.v += Math.sign(want - t.v) * Math.min(Math.abs(want - t.v), TURN_RATE * s);
  t.depth += t.v * s;
  if (t.depth >= DEPTH_MAX) {
    t.depth = DEPTH_MAX;
    t.v = Math.min(0, t.v);
  }
  if (t.depth <= 0) {
    t.depth = 0;
    t.v = Math.max(0, t.v);
    if (t.load.length > 0) {
      const points = tripPoints(t.load);
      t.score += points;
      t.bestTrip = Math.max(t.bestTrip, points);
      for (const k of t.load) t.caught[k] = (t.caught[k] ?? 0) + 1;
      out.push({ type: 'banked', points, fish: t.load.filter(isFish).length });
      t.load = [];
    }
  }

  for (const c of t.creatures) c.x += c.vx * s;
  t.creatures = t.creatures.filter((c) => {
    if (Math.abs(c.x - HOOK_X) > EDGE + 4) return false;
    const d = KINDS[c.kind];
    if (t.depth < 12 || Math.abs(c.x - HOOK_X) > d.hw || Math.abs(c.depth - t.depth) > d.hh + 5) return true;
    if (c.kind === 'gift') {
      t.leftMs += GIFT_MS;
      out.push({ type: 'gift', depth: c.depth });
      return false;
    }
    if (c.kind === 'pike' && t.load.length > 0) {
      out.push({ type: 'stolen', count: t.load.length, depth: c.depth });
      t.stolen += t.load.length;
      t.load = [];
      return true; // it swims on with its dinner
    }
    if (t.load.length >= SLOTS) return true;
    t.load.push(c.kind);
    out.push({ type: 'hooked', kind: c.kind, depth: c.depth });
    return false;
  });

  if (t.leftMs <= 0) {
    t.leftMs = 0;
    t.done = true;
    out.push({ type: 'over' });
  }
  return out;
}

/** The finger of the unexpected guest: goes for a depth, turns up with two or three, and flinches (sometimes) at a pike. `skill` 0..1. */
export function guestTurn(rng: Rng, skill = 0.5): Turn {
  const t = newTurn(rng);
  let goal = 200;
  let hold = true;
  let wantFish = 2;
  let thinkMs = 0;
  let rested = false;
  while (!t.done) {
    thinkMs -= 50;
    if (t.depth <= 1 && !hold && t.load.length === 0 && thinkMs <= 0 && !rested) {
      rested = true; // a sip of tea between two trips
      thinkMs = 3600 * (1 - skill);
    }
    if (thinkMs <= 0) {
      thinkMs = 260 - 160 * skill;
      if (t.depth <= 1 && t.load.length === 0) {
        goal = randRange(rng, 90, 230 + 170 * skill);
        wantFish = rng() < skill ? 3 : 2;
        hold = true;
        rested = false;
      } else if (t.load.length >= wantFish || (t.load.length > 0 && t.leftMs < 2500)) hold = false;
      else {
        const danger = t.load.length > 0 && t.creatures.some((c) => c.kind === 'pike' && Math.abs(c.depth - t.depth) < 40 && Math.sign(HOOK_X - c.x) === Math.sign(c.vx));
        hold = danger && rng() < skill ? false : t.depth < goal;
      }
    }
    stepTurn(t, 50, hold, rng);
  }
  return t;
}
