import type { FishProfile } from './catchBar';
import { COVER_TUNING, LEAN_TUNING, LINE_FIGHT_TUNING, SIGNATURE_MOVES, SIGNATURE_TUNING, SPECIES_LINE_TUNING, type LinePattern, type Range, type SignatureMove, type SpeciesLineTune } from './data/lineFight';
import type { BarGear } from './gear';
import { LUCKY_TUNING } from './luckyStone';
import type { Rng } from './random';
import { randRange } from './random';

/**
 * The "feel the line" fight (slice 28, GAME_DESIGN "Catch mechanic v2"). Pure and deterministic like the catch bar: all randomness
 * comes from the injected `rng`, physics runs in fixed substeps. The fish is at the end of a taut line on the water: holding reels it in
 * (and the line tightens), a surge makes the rod bend and the line go red, so let go and let it run; hold off too long and the line
 * goes slack. It ends when the fish reaches the dock (caught), the hook slips (slack too long) or the line snaps (red too long).
 */

const T = LINE_FIGHT_TUNING;
const L = LEAN_TUNING;
const C = COVER_TUNING;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (r: Range, d: number) => r[0] + (r[1] - r[0]) * Math.pow(d, T.difficultyCurve);

/** What the line fight needs from the gear (derived from the catch-bar gear: the same rod, line, reel and bait). */
export interface LineGear {
  /** The rod's flex budget: seconds in the red before the line snaps. */
  flexS: number;
  /** The line's snap limit: tension at or above it is red. */
  snapLimit: number;
  /** The reel's speed (1 = the starter reel). */
  reel: number;
  /** The bait's calm, 0..1. */
  calm: number;
}

/** Gear mapping: rod zone size → flex, line drain → snap limit, reel response → reel speed, bait calm → calmer surges. */
export function lineGearOf(g: BarGear): LineGear {
  return {
    flexS: Math.max(0.6, T.flexBase + T.flexPerZone * (g.zoneSize - 0.3)),
    snapLimit: clamp(T.snapBase + T.snapPerDrain * (1 - g.lineDrain), 0.5, 0.97),
    reel: g.reelResponse,
    calm: clamp(g.baitCalm, 0, 1),
  };
}

export type SurgePhase = 'calm' | 'warn' | 'hush' | 'run';
export type LineResult = 'fighting' | 'caught' | 'slipped' | 'snapped' | 'escaped';

/** A swim for cover (slice 56): the patch is on `side`, `atM` metres out; `p` 0..1 is how far the fish has got toward it. */
export interface CoverRun {
  side: -1 | 1;
  atM: number;
  stage: 'warn' | 'swim';
  /** Seconds left of the telegraph. */
  warnLeft: number;
  p: number;
}

export interface LineFightState {
  /** The rod's lean, -1..1 (slice 56). Only a held thumb leans. */
  lean: number;
  /** The old fight (dev `?catch=line0`): no lean, no cover. */
  plain?: boolean;
  /** The running swim for cover, if any (trophies and legendaries). */
  cover?: CoverRun;
  /** Cover runs started so far: 0, 1 or 2 (2 = the last run near the dock is spent). */
  covers: number;
  /** Seconds left of the jerk after reaching cover (0 = none), and the red seconds it may still reach. */
  coverHit: number;
  coverRedMax: number;
  /** Where the fish was hooked, in metres from the dock. */
  startM: number;
  /** Where it is now (0 = at the dock: caught). */
  distanceM: number;
  /** Line tension 0..1: below `slackFloor` is slack, the gold band is steady, at or above the snap limit is red. */
  tension: number;
  /** Sideways position of the fish, -1..1. */
  lateral: number;
  lateralTarget: number;
  /** Seconds to the next sideways cut. */
  cutTimer: number;
  /** A cut is telegraphed: seconds left before the jerk (0 = none), and where it is going. */
  cutWarn: number;
  cutTarget: number;
  /** Seconds the thumb has been up in one go. */
  releasedS: number;
  /** calm → warn (the telegraph) → [hush: a feint goes limp] → run (the pull) → calm. */
  phase: SurgePhase;
  /** Seconds left in the phase. */
  phaseT: number;
  /** Length of the phase, for ramps and the view. */
  phaseTotal: number;
  /** How long the coming surge runs, in seconds (picked at the telegraph). */
  runT: number;
  /** Strength of the surge being telegraphed or run, 0..1. */
  strength: number;
  /** Where the surge makes the fish run sideways: -1 or 1. */
  runDir: number;
  /** Surges still to chain right after this one (a flash). */
  chain: number;
  /** This one is a feint: it goes limp after the splash. */
  feint: boolean;
  /** The signature move of the trophy (none for other fish). */
  signature?: SignatureMove;
  /** This species' own tuning on top of its pattern (data/lineFight.ts SPECIES_LINE_TUNING). */
  tune?: SpeciesLineTune;
  /** Scale on the calm gaps between surges (slice 25c: the river's current, below 1 = more often). Absent = 1. */
  calmMul?: number;
  surgeCount: number;
  /** The wobble phase of the steady pull. */
  wobble: number;
  /** Seconds the line has been slack in one go (forgives: drains when it is not). */
  slackS: number;
  /** Seconds of red against the rod's flex budget (drains slower than it builds). */
  redS: number;
  /** All the time in the red / in slack this fight, ms (the perfect catch forgives a short total of each). */
  redTotalMs: number;
  slackTotalMs: number;
  /** Fight time after the first second, and how much of it the needle spent inside the gold (ms): a perfect catch needs `perfectGold` of it. */
  /** The part of a cut's jerk still to be felt (it is spread over `kickS`). */
  kickLeft: number;
  timedMs: number;
  goldMs: number;
  /** The gold band of this fish (tension): narrower the harder the fish. The rules and the gauge both read it. */
  goldLo: number;
  goldHi: number;
  /** The lucky stone is on for this fight (slice 33): the gold band is x1.10 wider. */
  lucky?: boolean;
  /** Share of the fight time the needle must spend in the gold for a perfect catch: `perfectGold`, lower for the hardest fish. */
  perfectNeed: number;
  /** The fastest the fish could be reeled in (metres per second), to tell when a perfect catch is out of reach. */
  fullReelMps: number;
  holding: boolean;
  elapsedMs: number;
  accMs: number;
  result: LineResult;
}

/** The gold band of a fish: wide for an easy one, narrow for a hard one, narrower still for a trophy. */
export function goldBandOf(fish: Pick<FishProfile, 'difficulty' | 'slipAfterMs'>, gear?: Pick<BarGear, 'zoneSize'>, lucky = false): [number, number] {
  const d = clamp(fish.difficulty, 0, 1);
  let w = T.goldWidth[0] + (T.goldWidth[1] - T.goldWidth[0]) * Math.pow(d, T.goldCurve);
  if (fish.slipAfterMs !== undefined) w = Math.min(w, T.trophyGoldMax);
  // A better rod is more forgiving: a touch wider band (carbon) or narrower (bamboo).
  if (gear) w = clamp(w + T.goldPerZone * (gear.zoneSize - T.goldZoneRef), 0.08, 0.4);
  // The lucky stone (slice 33): x1.10 around the centre, after the cap and the rod, so trophies get it too.
  if (lucky) w *= LUCKY_TUNING.widen;
  return [T.goldCenter - w / 2, T.goldCenter + w / 2];
}

/** The gold share a perfect catch needs: 80 % for most fish, down to `perfectGoldHard` for the hardest (from difficulty `perfectEaseFrom` over `perfectEaseOver`). */
export const perfectNeedOf = (difficulty: number): number => T.perfectGold - (T.perfectGold - T.perfectGoldHard) * clamp((difficulty - T.perfectEaseFrom) / T.perfectEaseOver, 0, 1);

export function newLineFight(rng: Rng, startM: number, speciesId?: string, fish?: FishProfile, gear?: BarGear, calmMul?: number, lucky = false, plain = false): LineFightState {
  const start = Math.max(1, startM);
  const [goldLo, goldHi] = goldBandOf(fish ?? { difficulty: 0 }, gear, lucky);
  return {
    startM: start,
    distanceM: start,
    tension: T.startTension,
    lateral: 0,
    lateralTarget: 0,
    cutTimer: randRange(rng, 0.8, 1.6),
    cutWarn: 0,
    cutTarget: 0,
    releasedS: 0,
    phase: 'calm',
    phaseT: T.firstSurgeS * randRange(rng, 0.8, 1.2),
    phaseTotal: T.firstSurgeS,
    runT: 1,
    strength: 0,
    runDir: 1,
    chain: 0,
    feint: false,
    signature: speciesId ? SIGNATURE_MOVES[speciesId] : undefined,
    tune: speciesId ? SPECIES_LINE_TUNING[speciesId] : undefined,
    ...(calmMul !== undefined && calmMul !== 1 ? { calmMul } : {}),
    ...(lucky ? { lucky: true } : {}),
    ...(plain ? { plain: true } : {}),
    lean: 0,
    covers: 0,
    coverHit: 0,
    coverRedMax: 0,
    surgeCount: 0,
    wobble: rng() * Math.PI * 2,
    slackS: 0,
    redS: 0,
    redTotalMs: 0,
    slackTotalMs: 0,
    kickLeft: 0,
    timedMs: 0,
    goldMs: 0,
    goldLo,
    goldHi,
    perfectNeed: perfectNeedOf(fish?.difficulty ?? 0),
    fullReelMps: start * T.reelBase,
    holding: true, // the hooking press is still down
    elapsedMs: 0,
    accMs: 0,
    result: 'fighting',
  };
}

export const lineResult = (s: LineFightState): LineResult => s.result;

/** Share of the fight (after the first second) the needle has been inside the gold, 0..1 (1 before it counts). */
export const goldShare = (s: LineFightState): number => (s.timedMs > 0 ? s.goldMs / s.timedMs : 1);

/** A perfect catch: won, with no more than a tiny time in the red and the needle in the gold for `perfectGold` of the fight time after the first second. */
export const isPerfectLine = (s: LineFightState): boolean => s.result === 'caught' && s.redTotalMs <= T.perfectRedGraceMs && goldShare(s) >= s.perfectNeed;

/**
 * Live view of the perfect catch for the star: `alive` is false once it can no longer be reached (red beyond its grace, or the gold share could not
 * climb back to the limit even with the needle in the gold for the fastest possible rest of the fight); `glow` is 1 while the share is comfortably above
 * the limit and falls to 0 at it.
 */
export function perfectOutlook(s: LineFightState): { alive: boolean; glow: number; share: number } {
  const share = goldShare(s);
  const restMs = (s.distanceM / Math.max(0.01, s.fullReelMps)) * 1000;
  const best = (s.goldMs + restMs) / (s.timedMs + restMs);
  const alive = s.redTotalMs <= T.perfectRedGraceMs && best >= s.perfectNeed;
  return { alive, share, glow: alive ? clamp((share - s.perfectNeed) / 0.08, 0, 1) : 0 };
}

/** Is the needle inside the gold band? */
export const inGold = (s: LineFightState): boolean => s.tension >= s.goldLo && s.tension < s.goldHi;

/** How well the reel works at this tension, 0..1: slow while slack, full in the gold, falling to nothing at the snap limit (the red). */
export function reelFactor(s: LineFightState, snapLimit: number): number {
  const t = s.tension;
  if (t >= snapLimit) return 0;
  if (t >= s.goldHi) return clamp(1 - (t - s.goldHi) / Math.max(0.01, snapLimit - s.goldHi), 0, 1);
  if (t >= s.goldLo) return 1;
  if (t <= T.slackFloor) return T.slackReel;
  const k = (t - T.slackFloor) / Math.max(0.01, s.goldLo - T.slackFloor);
  return T.slackReel + (1 - T.slackReel) * k * k * (3 - 2 * k);
}

/** How much of the fish's surge pulls on the line right now, 0..1 (the ramps in and out included). */
export function surgeLevel(s: LineFightState): number {
  if (s.phase !== 'run') return 0;
  const into = s.phaseTotal - s.phaseT;
  return s.strength * tire(s.distanceM) * clamp(Math.min(into / T.surgeRamp, s.phaseT / T.surgeRamp + 0.2), 0, 1);
}

/** The fish tires near the dock: its surges weaken over the last metres. */
const tire = (distanceM: number): number => (distanceM >= T.tireM ? 1 : T.tireFloor + (1 - T.tireFloor) * (distanceM / T.tireM));

/** Share of the line reeled in, 0..1. */
export const lineProgress = (s: LineFightState): number => clamp(1 - s.distanceM / s.startM, 0, 1);

/** Is the line in the red right now? */
export const inRed = (s: LineFightState, gear: BarGear): boolean => s.tension >= lineGearOf(gear).snapLimit;
export const isSlack = (s: LineFightState): boolean => s.tension < T.slackFloor;

/** The telegraph, 0..1 (rises over the warning): the view's splash and the haptic pulse follow it. */
export const warnLevel = (s: LineFightState): number => (s.phase === 'warn' && s.phaseTotal > 0 ? 1 - s.phaseT / s.phaseTotal : 0);

const calmFactor = (gear: LineGear) => 1 - T.calmGap * gear.calm;

/** The next calm gap, in seconds. */
function calmGap(cfg: LinePattern, d: number, gear: LineGear, rng: Rng, wide: boolean, mul = 1): number {
  return (lerp(cfg.every, d) * (wide ? randRange(rng, 0.5, 1.5) : randRange(rng, 0.7, 1.3)) * mul) / calmFactor(gear);
}

/** The fish gets ready to surge: the telegraph starts. */
function startSurge(s: LineFightState, fish: FishProfile, cfg: LinePattern, gear: LineGear, rng: Rng, strengthMul: number): void {
  const d = clamp(fish.difficulty, 0, 1);
  const spread = cfg.strengthSpread;
  let strength = lerp(cfg.strength, d) * (1 + spread * (rng() * 2 - 1)) * (1 - T.calmStrength * gear.calm);
  let warn = lerp(cfg.warn, d);
  let run = lerp(cfg.run, d) * randRange(rng, 0.8, 1.2);
  s.feint = false;
  s.chain = 0;
  s.surgeCount++;
  if (s.signature && rng() < 1 / (s.tune?.oneIn ?? SIGNATURE_TUNING.oneIn)) {
    if (s.signature === 'flash') {
      strength = Math.min(Math.max(strength, 0.75), SIGNATURE_TUNING.feintMaxStrength);
      s.chain = 1;
    } else if (s.signature === 'feint') {
      s.feint = true;
      strength = Math.min(Math.max(strength * 1.25, 0.7), SIGNATURE_TUNING.feintMaxStrength);
    } else if (s.signature === 'lantern') {
      strength = Math.min(Math.max(strength, SIGNATURE_TUNING.lanternStrength), SIGNATURE_TUNING.lanternMaxStrength);
      warn = SIGNATURE_TUNING.lanternWarnS;
      run = SIGNATURE_TUNING.lanternRunS;
    } else if (s.signature === 'plated') {
      const weak = s.surgeCount % SIGNATURE_TUNING.platedWave === 0 ? SIGNATURE_TUNING.platedWeakMul : 1;
      strength = Math.min(Math.max(strength, SIGNATURE_TUNING.platedStrength), SIGNATURE_TUNING.platedMaxStrength) * weak;
      warn = SIGNATURE_TUNING.platedWarnS;
      run = SIGNATURE_TUNING.platedRunS;
    } else {
      strength = SIGNATURE_TUNING.diveStrength;
      warn = SIGNATURE_TUNING.diveWarnS;
      run = SIGNATURE_TUNING.diveRunS;
    }
  }
  s.strength = clamp(strength * (s.tune?.strengthMul ?? 1) * strengthMul, 0.15, 1);
  s.phase = 'warn';
  s.phaseT = s.phaseTotal = warn;
  s.runDir = rng() < 0.5 ? -1 : 1;
  s.runT = run;
}

/** The side the fish is pulling to right now (-1 / 1, 0 = none): a swim for cover, else a telegraphed cut, else a run. Leaning the other way is "against". */
export function pullDir(s: LineFightState): number {
  if (s.cover) return s.cover.side;
  if (s.cutWarn > 0) return Math.sign(s.cutTarget - s.lateral);
  return s.phase === 'run' ? Math.sign(s.runDir) : 0;
}

/** The side to show the player: `pullDir`, plus the run that is only being telegraphed (so the thumb can get there in time). */
export function hintDir(s: LineFightState): number {
  return pullDir(s) || (s.phase === 'warn' || s.phase === 'hush' ? Math.sign(s.runDir) : 0);
}

/** A thumb's lean (slice 56): where it is measured from and how far it leans, -1..1. */
export interface ThumbLean {
  origin: number;
  lean: number;
}

/**
 * Lean from the thumb's x, given the origin it is measured from: a dead zone, full lean at `fullPx`, and an origin that follows a thumb that slides farther (so
 * turning back answers at once). Near a screen edge the two distances shrink to the room left on that side, so a press there can still lean both ways.
 */
export function leanOfThumb(origin: number, x: number, width: number): ThumbLean {
  const dx = x - origin;
  const side = Math.sign(dx);
  if (side === 0) return { origin, lean: 0 };
  const room = side > 0 ? width - origin : origin;
  const full = clamp(room - 2, 6, L.fullPx);
  const dead = (full * L.deadPx) / L.fullPx;
  const d = Math.abs(dx);
  return { origin: d > full ? x - side * full : origin, lean: d <= dead ? 0 : side * Math.min(1, (d - dead) / (full - dead)) };
}

/** Starts a swim for cover when its moment has come (trophies and legendaries). Only these fish ever draw from the rng here. */
function maybeStartCover(s: LineFightState, rng: Rng): void {
  if (s.cover || s.covers >= 2 || s.elapsedMs < C.afterS * 1000) return;
  const last = s.distanceM <= Math.max(C.lastMinM, s.startM * C.lastAt);
  if (!last && (s.covers > 0 || s.distanceM > s.startM * C.firstAt)) return;
  // A telegraphed cut always lands first. The first run waits for a quiet moment; the last one cuts into a surge.
  if (s.cutWarn > 0 || (!last && s.phase !== 'calm')) return;
  s.covers = last ? 2 : 1;
  s.phase = 'calm';
  s.phaseT = s.phaseTotal = C.restS;
  s.chain = 0;
  s.cover = { side: rng() < 0.5 ? -1 : 1, atM: s.distanceM, stage: 'warn', warnLeft: C.warnS, p: C.startP };
}

/** One step of a swim for cover: `against` / `withIt` are the lean's two sides. */
function stepCover(s: LineFightState, h: number, against: number, withIt: number): void {
  const c = { ...s.cover! };
  s.cover = c;
  if (c.stage === 'warn') {
    c.warnLeft -= h;
    if (c.warnLeft <= 0) c.stage = 'swim';
    return;
  }
  c.p += ((1 - C.steer * against + C.hurry * withIt) * h) / C.swimS;
  if (c.p >= 1) {
    s.cover = undefined;
    s.kickLeft += C.kick;
    s.coverHit = C.hitS;
    s.coverRedMax = -1; // set from the rod's budget on the next step
    s.distanceM = Math.min(s.distanceM + s.startM * C.take, s.startM * T.maxFarFactor);
  } else if (c.p <= 0) {
    s.cover = undefined;
  }
}

/**
 * Advances the fight by `dtMs`. `holding` is whether the thumb is down for the whole tick. Returns a new state;
 * once the fight is decided it stops changing. `lean` (-1..1) is the rod's lean (slice 56); it only counts while the thumb is down.
 */
export function tickLineFight(
  prev: LineFightState,
  dtMs: number,
  holding: boolean,
  fish: FishProfile,
  barGear: BarGear,
  rng: Rng,
  lean: number = prev.lean,
): LineFightState {
  if (prev.result !== 'fighting') return prev;
  const s: LineFightState = { ...prev, holding, lean: holding && !prev.plain ? clamp(lean, -1, 1) : 0 };
  s.accMs += dtMs;
  const h = T.stepMs / 1000;
  const cfg: LinePattern = T.patterns[fish.pattern];
  const d = clamp(fish.difficulty, 0, 1);
  const gear = lineGearOf(barGear);
  const trophy = fish.slipAfterMs !== undefined;
  const tune = s.tune;
  // Trophies and legendaries (slice 56): they swim for cover, and are tuned for a player who leans.
  const big = !prev.plain && (trophy || fish.pattern === 'abyssal');
  // The species' big-fish numbers are meant for the rod that goes after it (carbon); a weaker rod gets only part of them, so it is not punished twice.
  const share = big ? Math.pow(clamp(gear.flexS / L.bigRodFlexS, 0, 1), 2) : 0;
  const bigMul = (x: number | undefined) => 1 + ((x ?? 1) - 1) * share;
  const flexS = gear.flexS * bigMul(tune?.bigFlex) * (trophy ? T.trophyFlex : 1) * (tune?.flexMul ?? 1) * (tune?.flexSlope ? Math.pow(gear.flexS / 1.4, tune.flexSlope) : 1);
  const slackLimit = (trophy ? T.trophySlackS : T.slackS) * (tune?.slackMul ?? 1);
  [s.goldLo, s.goldHi] = goldBandOf(fish, barGear, s.lucky);
  s.perfectNeed = perfectNeedOf(d);
  const reelRate = s.startM * T.reelBase * gear.reel * (1 - T.reelHeavy * d) * (T.reelEasy + (1 - T.reelEasy) * Math.min(1, d / T.reelEasyTo)) * cfg.reel * (tune?.reelMul ?? 1) * bigMul(tune?.bigReel);

  s.fullReelMps = reelRate;
  while (s.accMs >= T.stepMs) {
    s.accMs -= T.stepMs;
    s.elapsedMs += T.stepMs;

    if (big) maybeStartCover(s, rng);
    // ---- The lean (slice 56): how far the thumb leans against, or with, the side the fish pulls to.
    const dir = s.lean === 0 ? 0 : pullDir(s);
    const against = Math.max(0, -s.lean * dir);
    const withIt = Math.max(0, s.lean * dir);
    const inCover = s.cover !== undefined;

    // ---- The surge cycle. A swim for cover holds it still.
    if (s.phase === 'run') s.phaseT -= h * (L.tireAgainst * against - L.tireWith * withIt);
    if (!inCover) s.phaseT -= h;
    if (s.phaseT <= 0 && !inCover) {
      if (s.phase === 'calm') {
        startSurge(s, fish, cfg, gear, rng, bigMul(tune?.bigStrength));
      } else if (s.phase === 'warn') {
        if (s.feint) {
          s.phase = 'hush';
          s.phaseT = s.phaseTotal = SIGNATURE_TUNING.feintHushS;
        } else {
          beginRun(s);
        }
      } else if (s.phase === 'hush') {
        beginRun(s);
      } else if (s.chain > 0) {
        s.chain--;
        s.phase = 'warn';
        s.phaseT = s.phaseTotal = SIGNATURE_TUNING.flashWarnS;
        s.strength = Math.max(0.6, s.strength * 0.9);
        s.runDir = -s.runDir;
        s.runT = Math.max(0.5, s.runT * 0.7);
      } else {
        s.phase = 'calm';
        s.phaseT = s.phaseTotal = calmGap(cfg, d, gear, rng, fish.pattern === 'erratic', (s.calmMul ?? 1) * (tune?.everyMul ?? 1));
      }
    }
    const surge = surgeLevel(s);

    // ---- Sideways: cuts, drift, and the run's own direction.
    if (s.cutWarn > 0) {
      s.cutWarn -= h;
      if (s.cutWarn <= 0) {
        s.cutWarn = 0;
        s.lateralTarget = s.cutTarget;
        // A cut jerks the line: at once, and hard if it is taut (a loose line can not be jerked).
      s.kickLeft += (cfg.cutKick[0] + (cfg.cutKick[1] - cfg.cutKick[0]) * Math.pow(d, T.kickCurve)) * (s.tension < T.kickFrom ? 0 : holding ? 1 : T.kickReleased) * (1 - L.kickAgainst * against + L.kickWith * withIt);
      }
    } else if (!inCover) {
      s.cutTimer -= h;
      if (s.cutTimer <= 0 && s.phase === 'calm' && !tune?.noCuts) {
        const reach = lerp(cfg.cutReach, d);
        s.cutTarget = clamp(s.lateral + (rng() < 0.5 ? -1 : 1) * randRange(rng, 0.4, 1) * reach * 1.4, -1, 1);
        s.cutWarn = T.cutWarnS;
        s.cutTimer = lerp(cfg.cutEvery, d) * randRange(rng, 0.7, 1.3);
      }
    }
    if (s.phase === 'run') s.lateralTarget = clamp(s.runDir * (0.5 + (s.feint ? 0.35 : 0.5) * s.strength), -1, 1);
    if (s.cover) s.lateralTarget = s.cover.side * (0.35 + 0.65 * s.cover.p);
    const swim = (s.cover ? 2.5 : cfg.cutSpeed * (s.phase === 'run' ? 1.5 : 1)) * h;
    s.lateral = clamp(s.lateral + clamp(s.lateralTarget - s.lateral, -swim, swim), -1, 1);

    // ---- Pull and tension.
    const wobble = 1 + 0.15 * Math.sin(s.elapsedMs / 1000 * 1.3 + s.wobble);
    const base = s.phase === 'hush' ? 0.02 : lerp(cfg.pull, d) * wobble * (s.signature === 'lantern' && s.phase === 'calm' ? SIGNATURE_TUNING.lanternCalmPull : 1);
    const pull = base + surge + (s.cover?.stage === 'swim' ? C.pull : 0);
    const tensionBefore = s.tension;
    if (holding) {
      // Feathering: the tension climbs steadily while the thumb is down, the faster the heavier the fish and the pull.
      s.tension = s.tension + (cfg.rise[0] + (cfg.rise[1] - cfg.rise[0]) * Math.pow(d, T.riseCurve) + T.risePull * pull) * (tune?.riseMul ?? 1) * (1 + T.surgeRise * surge) * (1 - L.riseAgainst * against + L.riseWith * withIt) * h;
    } else {
      const target = T.release + T.releaseGain * base + (T.surgeHold[0] + (T.surgeHold[1] - T.surgeHold[0]) * Math.pow(d, T.surgeHoldCurve)) * cfg.holdMul * (tune?.holdMul ?? 1) * surge;
      s.tension = s.tension > target ? Math.max(target, s.tension - lerp(cfg.fall, d) * h) : s.tension + (target - s.tension) * Math.min(1, T.releaseLag * h);
    }
    // Nothing but a telegraphed cut may lift the needle fast: the climb is capped at a third of the gold's width per 100 ms (a little more in a surge).
    s.tension = Math.min(s.tension, tensionBefore + (s.goldHi - s.goldLo) * T.riseCapPerS * (1 + T.riseCapSurge * surge) * h);
    // A cut's jerk is not instant: it is spread over `kickS` so the needle climbs where the player can see it and let go.
    if (s.kickLeft > 0) {
      const part = Math.min(s.kickLeft, (T.kickTotalRef / T.kickS) * h);
      s.kickLeft -= part;
      s.tension += part;
    }
    s.tension = clamp(s.tension, 0, 1);

    // ---- Reeling: only the gold reels at full speed, the red not at all; the reel is slower against a surge, and a surging fish takes line.
    // A long fight speeds the reel up a little (the fish tires): + reelTire x how far past `reelTireFromS` it is, over `reelTireOverS`.
    const tireUp = 1 + T.reelTire * clamp((s.elapsedMs / 1000 - T.reelTireFromS) / T.reelTireOverS, 0, 1);
    if (holding) s.distanceM -= reelRate * tireUp * reelFactor(s, gear.snapLimit) * (1 - T.surgeBrake * surge) * (1 + L.reelAgainst * against - L.reelWith * withIt) * (s.cover ? C.reel : 1) * h;
    s.distanceM += s.startM * T.surgeRun * surge * (holding ? 0.35 : 1) * (1 - L.takeAgainst * against) * h;
    s.distanceM = clamp(s.distanceM, 0, s.startM * T.maxFarFactor);
    if (s.cover) stepCover(s, h, against, withIt);

    // ---- Slack: the hook slips when it hangs slack too long.
    if (s.tension < T.slackFloor) {
      s.slackS += h;
      s.slackTotalMs += T.stepMs;
    } else if (holding && s.tension >= T.slackClear) {
      s.slackS = Math.max(0, s.slackS - T.slackRecovery * h);
    }

    // ---- The gold: the perfect catch counts the share of the time (after the first second) the needle is inside it.
    if (s.elapsedMs > T.perfectSkipMs) {
      s.timedMs += T.stepMs;
      if (s.tension >= s.goldLo && s.tension < s.goldHi) s.goldMs += T.stepMs;
    }

    // ---- Red: it builds past the limit and drains slower than it builds, so a short mistake is forgiven.
    if (s.coverHit > 0 && s.coverRedMax < 0) s.coverRedMax = Math.max(s.redS, Math.min(s.redS + flexS * C.redShare, flexS * C.redCap));
    if (s.tension >= gear.snapLimit) {
      s.redS = s.coverHit > 0 ? Math.min(s.redS + h, s.coverRedMax) : s.redS + h;
      s.redTotalMs += T.stepMs;
    } else {
      s.redS = Math.max(0, s.redS - (s.tension >= s.goldLo ? T.redRecoveryGold : T.redRecovery) * h);
    }
    if (s.coverHit > 0) s.coverHit = Math.max(0, s.coverHit - h);

    if (s.distanceM <= 0) {
      s.distanceM = 0;
      s.result = 'caught';
      break;
    }
    if (s.redS > flexS) {
      s.result = 'snapped';
      break;
    }
    // The thumb-up time in the calm between surges (a surge lifts the tension, so only the quiet counts); any holding starts it over.
    s.releasedS = holding ? 0 : s.releasedS + (s.phase === 'run' ? T.releasedRunShare : s.phase === 'warn' ? 0.6 : 1) * (s.tension < s.goldLo ? 1 : 0.3) * h;
    if (s.slackS > slackLimit || s.releasedS > T.releasedSlipS * (tune?.releasedMul ?? 1)) {
      s.result = 'slipped';
      break;
    }
    if (s.elapsedMs > T.maxFightMs) {
      s.result = 'escaped';
      break;
    }
  }
  return s;
}

function beginRun(s: LineFightState): void {
  s.phase = 'run';
  s.phaseT = s.phaseTotal = s.runT;
}
