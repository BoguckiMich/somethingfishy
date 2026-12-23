import type { FishPattern } from '../catchBar';

/**
 * Tunables of the "feel the line" fight (slice 28, core/lineFight.ts). Everything is data so it can be tuned with the bot sim
 * (src/sim/lineFight.sim.test.ts, docs/ECONOMY_SIM.md "Line fight"). Times are seconds, tension is 0..1.
 * A `Range` is [easy fish, hardest fish], blended by the fish's difficulty (raised to `difficultyCurve`).
 */
export type Range = [number, number];

export interface LinePattern {
  /** The fish's own steady pull on the line (0..1) while it is not surging. */
  pull: Range;
  /** Seconds of calm between the end of a surge and the next telegraph (randomised 0.7x..1.3x). */
  every: Range;
  /** How hard a surge pulls (0..1, added on top of the base pull). */
  strength: Range;
  /** How long a surge lasts. */
  run: Range;
  /** The telegraph: seconds between the splash and the pull. */
  warn: Range;
  /** Seconds between sideways cuts. */
  cutEvery: Range;
  /** How far a cut goes (0..1 of the lateral range). */
  cutReach: Range;
  /** How fast the fish swims sideways (lateral units per second). */
  cutSpeed: number;
  /** A sideways cut jerks the tension up by this much at once (see `kickFrom`, `kickReleased`). */
  cutKick: Range;
  /** Tension while the thumb is down climbs LINEARLY at this rate (1/s, plus `risePull` x the pull): a heavy fish climbs fast, so the thumb must come off after a pulse (feathering). */
  rise: Range;
  /** Tension falls at this steady rate (1/s) while the thumb is up, down to what the fish's pull holds it at. */
  fall: Range;
  /** Multiplies how hard a surge holds the needle up even with the thumb off (`surgeHold`): the pattern's weight. */
  holdMul: number;
  /** Multiplies the reel speed against this fish. */
  reel: number;
  /** Spread of surge strength (0 = always the same, 0.4 = erratic). */
  strengthSpread: number;
}

export const LINE_FIGHT_TUNING = {
  /** Fixed physics step (ms). */
  stepMs: 1000 / 120,
  startTension: 0.35,
  /** Tension below this counts as slack. */
  slackFloor: 0.12,
  /** The steady (gold) band, drawn on the gauge: centred on `goldCenter`, `goldWidth` wide for an easy fish and narrow for a hard one (difficulty^goldCurve); trophies at most `trophyGoldMax`. */
  goldCenter: 0.5,
  goldWidth: [0.24, 0.12] as [number, number],
  goldCurve: 0.7,
  /** The rod widens or narrows the band: + goldPerZone x (zoneSize - goldZoneRef) (bamboo about -0.03, fiberglass 0, carbon +0.03). */
  goldPerZone: 0.35,
  goldZoneRef: 0.34,
  trophyGoldMax: 0.15,
  /** Holding: tension climbs at `rise + risePull x pull` per second (no ceiling: hold on and the line goes red). */
  risePull: 0.15,
  /** The climb rate blends easy to hard with difficulty to this power (steeper than the other ranges: the hard fish really run away from the thumb). */
  riseCurve: 1.6,
  /** Released: tension falls at the fish's `fall` rate toward `release + releaseGain * pull`, and eases up to it at `releaseLag` (1/s) when below. */
  release: 0.02,
  releaseGain: 0.35,
  releaseLag: 3,
  /** ...plus this x the surge: a surge keeps the line taut even with the thumb up (a hard one pushes the needle out of the gold). */
  surgeHold: [0.45, 0.9] as Range,
  surgeHoldCurve: 2,
  /** Reel progress by tension: this share of the speed while slack, rising to full in the gold, then falling to nothing at the snap limit (the red). */
  slackReel: 0.2,
  /** The perfect catch: share of the fight time (after the first `perfectSkipMs`) the needle must spend inside the gold. */
  perfectGold: 0.9,
  perfectGoldHard: 0.62,
  perfectEaseFrom: 0.5,
  perfectEaseOver: 0.3,
  perfectSkipMs: 1000,
  /** A tiny tick of the phone when the needle enters or leaves the gold (ms), at most one per `tickGapMs`. */
  tickMs: 8,
  tickGapMs: 160,
  /** Slack for longer than this in one go and the hook slips (seconds). Trophies: `trophySlackS`. */
  slackS: 2.0,
  trophySlackS: 1.7,
  /** Slack time drains at this share of the rate it builds while the line is taut, so a player who lets go most of the time still loses it, but a short slack is forgiven. */
  slackRecovery: 0.5,
  /** ...and only once the tension is back above this (a jerk of a cut that lifts it just over the floor does not count). */
  slackClear: 0.15,
  /** Share of the rod's flex budget a trophy has (it snaps the line sooner). */
  trophyFlex: 1.15,
  /** Red time drains at this share of the rate it builds, so short mistakes are forgiven. */
  redRecovery: 0.02,
  /** ...but faster while the tension is back in the steady band, so one slip does not haunt the whole fight. */
  redRecoveryGold: 0.05,
  /** A sideways cut is telegraphed too: a side splash and an arrow this long before the jerk. */
  cutWarnS: 0.38,
  /** Thumb up this long (counting only the calm between surges) and the hook slips: the surges lift the tension, so slack alone would never end a passive fight. */
  releasedSlipS: 4,
  /** Thumb-up time during a run counts this much (a legit let-go through a surge must not slip the hook). */
  releasedRunShare: 0.2,
  /** The fish tires near the dock: surge strength is x(tireFloor + (1 - tireFloor) * distance / tireM) in the last tireM metres. */
  tireM: 3,
  tireFloor: 0.2,
  /** The line's snap limit (tension) is `snapBase + snapPerDrain * (1 - lineDrain)`: bamboo + plain line 0.76, braided 0.81, fluoro 0.86. */
  snapBase: 0.76,
  snapPerDrain: 0.35,
  /** The rod's flex budget in seconds in the red before the line snaps: `flexBase + flexPerZone * (zoneSize - 0.3)`: bamboo 0.95, fiberglass 1.35, carbon 1.75. */
  flexBase: 0.4,
  flexPerZone: 25,
  /** Reel speed, as a share of the starting distance per second: `reelBase * reelResponse * (1 - reelHeavy * difficulty) * pattern.reel`. */
  reelBase: 0.9,
  reelHeavy: 0.4,
  /** An easy fish is reeled in more slowly (x reelEasy at difficulty 0, full speed from `reelEasyTo`), so even the easiest fight lasts a few seconds. */
  reelTire: 0.8,
  reelTireFromS: 12,
  reelTireOverS: 12,
  reelEasy: 0.65,
  reelEasyTo: 0.35,
  /** Against a surge the reel keeps only `1 - surgeBrake * strength` of its speed. */
  surgeBrake: 0.85,
  /** A surge takes line: share of the starting distance per second at full strength. */
  surgeRun: 0.035,
  /** The fish never gets farther than this times the starting distance. */
  maxFarFactor: 1.3,
  /** A surge makes the tension climb faster: the rise rate is x(1 + this * surge). */
  surgeRise: 0.6,
  /** Surge strength ramps in over this long, and out over it. */
  surgeRamp: 0.18,
  /** Bait calm (0..1 on the gear) shrinks surge strength by `calmStrength * calm` and stretches the calm gaps by 1 / (1 - calmGap * calm). */
  calmStrength: 0.3,
  calmGap: 0.5,
  /** A perfect catch: at most this long in total in the red (ms); slack just counts against the gold share. */
  perfectRedGraceMs: 40,
  /** Fights over this long end with the fish slipping (a safety net against a never-ending fight). */
  maxFightMs: 60_000,
  /** The first surge comes this soon. */
  firstSurgeS: 1.6,
  /** Difficulty is raised to this power before it blends the ranges. */
  difficultyCurve: 0.75,
  /** A cut's jerk is not felt at all below this tension (a loose line can not be jerked); with the thumb up it is only this share of it. */
  kickFrom: 0.2,
  /** A cut's jerk is felt over this long (s), at a rate of `kickTotalRef` per `kickS`: a full 1.0 jerk takes kickS. */
  kickS: 0.5,
  kickTotalRef: 1,
  /** Cap on the climb of the needle outside a cut: this many gold-widths per second (10/3 = a third of the band per 100 ms), x(1 + riseCapSurge x surge) in a surge. */
  riseCapPerS: 10 / 3,
  riseCapSurge: 0.7,
  kickReleased: 0.25,
  /** The cut's jerk blends with the difficulty to this power (steeper than the other ranges: the hard darters really yank). */
  kickCurve: 2.5,
  /** The lateral wobble of the fish between cuts (lateral units). */
  lateralDrift: 0.08,
  patterns: {
    // Long steady pulls: a surge you can ride, gentle at first.
    smooth: { pull: [0.1, 0.4], every: [3.4, 1.4], strength: [0.35, 0.8], run: [2.0, 3.4], warn: [0.75, 0.38], cutEvery: [3.2, 2.2], cutReach: [0.3, 0.6], cutSpeed: 0.7, cutKick: [0, 1.3], rise: [0.22, 0.29], fall: [0.45, 0.6], holdMul: 1.22, reel: 1, strengthSpread: 0.1 },
    // Quick sideways cuts that jerk the line, and short sharp surges.
    darting: { pull: [0.12, 0.36], every: [2.2, 0.9], strength: [0.4, 1], run: [0.7, 1.3], warn: [0.6, 0.35], cutEvery: [1.5, 0.7], cutReach: [0.5, 1], cutSpeed: 3.2, cutKick: [0.3, 1.6], rise: [0.22, 0.29], fall: [0.5, 0.6], holdMul: 1.08, reel: 1, strengthSpread: 0.15 },
    // Heavy and deep: a high steady pull and slow tension, so reel in short patient pulls.
    sinker: { pull: [0.26, 0.5], every: [3.8, 1.8], strength: [0.45, 0.9], run: [1.8, 3.2], warn: [0.85, 0.4], cutEvery: [4.5, 3.5], cutReach: [0.15, 0.3], cutSpeed: 0.5, cutKick: [0, 0.5], rise: [0.22, 0.26], fall: [0.35, 0.5], holdMul: 0.78, reel: 0.95, strengthSpread: 0.1 },
    // Surges out of nowhere, uneven in length and weight.
    erratic: { pull: [0.1, 0.34], every: [1.7, 0.7], strength: [0.35, 0.85], run: [0.5, 1.5], warn: [0.5, 0.35], cutEvery: [1.2, 0.4], cutReach: [0.4, 0.9], cutSpeed: 2.2, cutKick: [0.03, 0.6], rise: [0.31, 0.31], fall: [0.5, 0.6], holdMul: 1, reel: 1, strengthSpread: 0.35 },
    // A rudd: mild, mostly at the surface.
    floater: { pull: [0.08, 0.28], every: [3.8, 2.4], strength: [0.3, 0.6], run: [1.0, 1.8], warn: [0.75, 0.5], cutEvery: [2.2, 1.4], cutReach: [0.4, 0.8], cutSpeed: 1.4, cutKick: [0.02, 0.06], rise: [0.2, 0.25], fall: [0.4, 0.45], holdMul: 1, reel: 0.85, strengthSpread: 0.1 },
    // The legend: a calm drift, then a sudden heavy dive.
    abyssal: { pull: [0.21, 0.29], every: [5, 3.5], strength: [0.9, 1], run: [2.6, 3.4], warn: [0.6, 0.45], cutEvery: [4, 3], cutReach: [0.3, 0.5], cutSpeed: 0.8, cutKick: [0, 1.3], rise: [0.2, 0.3], fall: [0.35, 0.5], holdMul: 0.768, reel: 0.8, strengthSpread: 0 },
  } satisfies Record<FishPattern, LinePattern>,
};

/**
 * Each trophy has one signature move on top of its pattern (core/lineFight.ts):
 * `flash` = two quick strong surges back to back; `feint` = the splash, then the fish goes limp (the line sags), then it bolts;
 * `dive` = a very long, very heavy pull with a long warning;
 * `plated` (the Ironjaw, slice 35e) = every surge is a heavy one with a long telegraph, the fish never cuts sideways, and it tires in waves (every third surge is a weak one);
 * `lantern` (the Other Angler, slice 51d) = long calm spells where the line goes almost slack (the lantern dims), then a sudden hard pull after a short 0.5 s telegraph (the lantern
 * flares); the fish never cuts sideways.
 */
export type SignatureMove = 'flash' | 'feint' | 'dive' | 'plated' | 'lantern';
export const SIGNATURE_MOVES: Record<string, SignatureMove> = {
  goldenTench: 'flash',
  silverGhost: 'feint',
  mossback: 'dive',
  // River bend (slice 25f): the Lantern flashes (two quick surges, like a lit window), the Barbel King dives like Old Mossback (the same heavy
  // bottom-feeder), the Ferry pike feints (it hangs limp under the rope, then bolts).
  lantern: 'flash',
  barbelKing: 'dive',
  ferryPike: 'feint',
  // Old quarry (slice 35e): the Ironjaw is armoured; the quarry's three trophies keep to the moves of the fish they are built on.
  oldCopper: 'dive',
  glassPike: 'feint',
  miner: 'dive',
  ironjaw: 'plated',
  // Sea pier (slice 51d): the Harbourmaster is a big cod (it dives like the Miner), the Silver King flashes (two quick surges, like a flash of silver), Old Flat plays dead on the
  // sand (it feints), the Other Angler waits with its lantern.
  harbourmaster: 'dive',
  silverKing: 'flash',
  oldFlat: 'feint',
  otherAngler: 'lantern',
};

export const SIGNATURE_TUNING = {
  /** The signature move replaces a normal surge one time in this many. */
  oneIn: 3,
  /** The second surge of a flash comes after this short warning. */
  flashWarnS: 0.35,
  /** A signature surge is never stronger than this (a normal surge's top strength is 1, but a trophy's feint pushed the tension to 0.98 and snapped the decent thumb). */
  feintMaxStrength: 0.85,
  /** How long a feint goes limp before the pull. */
  feintHushS: 1.2,
  /** A dive: strength, run time and warning. */
  diveStrength: 0.6,
  diveRunS: 2.2,
  diveWarnS: 0.9,
  /** The Ironjaw's plated surge: the strength floor and cap, the long telegraph, the run, and the weak surge of each wave (x strength). */
  platedStrength: 0.8,
  platedMaxStrength: 0.92,
  platedWarnS: 1.1,
  platedRunS: 2.4,
  platedWeakMul: 0.7,
  /** Every this many surges one is a weak one (the wave's lull). */
  platedWave: 3,
  /** The Other Angler's lantern surge (slice 51d): the strength floor and cap, the short telegraph (the lantern flares), the run. */
  lanternStrength: 0.85,
  lanternMaxStrength: 0.95,
  lanternWarnS: 0.5,
  lanternRunS: 3.0,
  /** In its long calm the steady pull is only this share of normal: the line goes almost slack (the lantern dims). */
  lanternCalmPull: 0.15,
};

/**
 * Per-species tuning on top of the pattern, so single cells of the bot sim (docs/ECONOMY_SIM.md "Line fight") can be matched to the Classic bar
 * without moving any other fish. Every field is optional (1 / 0 = no change).
 */
export interface SpeciesLineTune {
  /** x on every surge's strength (after the signature caps). */
  strengthMul?: number;
  /** x on the rod's flex budget (seconds in the red before the line snaps). */
  flexMul?: number;
  /** The rod matters more (> 0) or less (< 0): the flex budget is also x (flex / 1.4 s)^flexSlope, so bamboo suffers and carbon gains. */
  flexSlope?: number;
  /** x on the slack limit (how long the hook hangs slack before it slips). */
  slackMul?: number;
  /** x on `releasedSlipS` (how long the thumb may stay up in the calm before the hook slips). */
  releasedMul?: number;
  /** x on the surge holding the needle up with the thumb off (`holdMul`). */
  holdMul?: number;
  /** x on how fast the tension climbs under the thumb. */
  riseMul?: number;
  /** x on the calm gaps between surges (more = fewer surges). */
  everyMul?: number;
  /** x on how fast the reel gains line against this fish (the Ironjaw is a long fight). */
  reelMul?: number;
  /** The fish never cuts sideways (the Ironjaw). */
  noCuts?: boolean;
  /** A trophy or legendary with the lean and cover on (slice 56; never `?catch=line0`): x on the reel speed, the red budget and the surge strength. */
  bigReel?: number;
  bigFlex?: number;
  bigStrength?: number;
  /** Overrides `SIGNATURE_TUNING.oneIn` (the signature replaces a normal surge one time in this many). */
  oneIn?: number;
}

export const SPECIES_LINE_TUNING: Record<string, SpeciesLineTune> = {
  ferryPike: { reelMul: 1.03, flexMul: 0.85, flexSlope: 2.2, slackMul: 2, releasedMul: 2.5, strengthMul: 1.1, bigReel: 0.45, bigFlex: 0.6, bigStrength: 0.9 },
  goldenTench: { flexMul: 0.75, flexSlope: 0.3, reelMul: 0.9, bigReel: 0.55, bigFlex: 1.6 },
  barbelKing: { flexMul: 1.3, reelMul: 0.85, bigReel: 0.65, bigFlex: 0.75 },
  pale: { flexMul: 0.62, flexSlope: 1, reelMul: 0.45, strengthMul: 1.08, everyMul: 0.85, bigReel: 0.65, bigFlex: 1.6 },
  ferryman: { flexMul: 0.62, flexSlope: 1, reelMul: 0.45, strengthMul: 1.08, everyMul: 0.85, bigReel: 0.65, bigFlex: 1.6 },
  ironjaw: { oneIn: 1, noCuts: true, everyMul: 1.2, reelMul: 0.3, flexMul: 0.12, flexSlope: 1.5, strengthMul: 1.1, bigReel: 0.8, bigFlex: 0.6 },
  glassPike: { reelMul: 1.12, flexMul: 1, flexSlope: 1.2, slackMul: 2.2, releasedMul: 2.5, strengthMul: 1, bigReel: 0.4, bigFlex: 0.75, bigStrength: 0.9 },
  oldCopper: { strengthMul: 1.03, flexMul: 1, reelMul: 0.85, bigReel: 0.55, bigFlex: 1.4 },
  mossback: { flexMul: 0.93, reelMul: 0.8, strengthMul: 1.04, bigReel: 0.7, bigFlex: 0.9 },
  miner: { reelMul: 0.8, strengthMul: 1.05, bigReel: 0.65, bigFlex: 1.05 },
  // Sea pier (slice 51d): tuned with the sims of docs/CATCH_MATH_AUDIT.md "Slice 51d".
  harbourmaster: { reelMul: 0.8, strengthMul: 1.05, bigReel: 0.7, bigFlex: 0.9 },
  silverKing: { reelMul: 0.95, strengthMul: 1.3, bigReel: 0.6, bigFlex: 1.6 },
  oldFlat: { oneIn: 2, reelMul: 0.7, strengthMul: 1, flexMul: 0.7, flexSlope: 1.2, bigReel: 0.55, bigFlex: 0.9 },
  otherAngler: { oneIn: 1, noCuts: true, everyMul: 1.6, reelMul: 0.34, flexMul: 0.5, flexSlope: 1, strengthMul: 1.08, bigReel: 1, bigFlex: 0.6 },
  // The Frozen pond (slice 60): hooked close (12-18 m under the ice), so the reel is slow and the rod's flex small; tuned with SIM_ONLY=frostjaw in src/sim/lineFight.sim.test.ts (steep: strength 0.90 lands nearly all, 1.0 none).
  frostjaw: { flexMul: 0.62, flexSlope: 1, reelMul: 0.45, strengthMul: 0.92, everyMul: 0.85, bigReel: 0.72, bigFlex: 1.3 },
  // The Firstborn (slice 61): the thumb may barely rest and surges come in hard. Found by a random search over these knobs; re-measure after any shared change.
  // Lean and still were measured with src/sim/cave.sim.test.ts.
  firstborn: { releasedMul: 0.156, holdMul: 0.79, reelMul: 0.74, everyMul: 0.9, riseMul: 1.61, strengthMul: 1.04, flexMul: 0.97, flexSlope: 0.83, slackMul: 1.18, bigFlex: 1.3, bigReel: 0.65 },
  eel: { releasedMul: 1.35, slackMul: 1.4 },
  pike: { strengthMul: 1.03 },
  lantern: { reelMul: 0.92, strengthMul: 1.03, flexMul: 0.33, flexSlope: 0.9, bigReel: 0.55, bigFlex: 1.25, bigStrength: 0.9 },
  silverGhost: { reelMul: 0.92, flexMul: 0.55, flexSlope: 0.9, slackMul: 1.3, strengthMul: 1.1, bigReel: 0.55, bigFlex: 1.2 },
};

/**
 * Lean against the fish (slice 56, core/lineFight.ts). While the thumb is down, sliding it left or right leans the rod by -1..1. "Against" is the side
 * opposite the fish's sideways pull (a run, a telegraphed cut, or a swim for cover); "with" is the same side. No lean is exactly the old fight.
 */
export const LEAN_TUNING = {
  /** The thumb: no lean within this many px of where it went down, full lean at `fullPx` (the origin follows a thumb that slides farther). */
  deadPx: 12,
  fullPx: 50,
  /** Tension climbs this much slower against a run or cover swim, and faster with it (share, at full lean). */
  riseAgainst: 0.32,
  riseWith: 0.15,
  /** A cut's jerk is this much softer against, harder with. */
  kickAgainst: 0.7,
  kickWith: 0.2,
  /** The reel gains line this much faster against, slower with (only while the fish pulls sideways). */
  reelAgainst: 0.2,
  reelWith: 0.15,
  /** A run tires: its time runs out this much faster against (slower with). */
  tireAgainst: 0.3,
  tireWith: 0.15,
  /** A run takes less line when held against. */
  takeAgainst: 0.4,
  /** The rod flex budget (s) of the rod the species' `big*` numbers are tuned for (carbon); a weaker rod gets the square of its share of them. */
  bigRodFlexS: 1.75,
};

/**
 * The swim for cover (slice 56): trophies and legendaries only, twice a fight (the second is the last run near the dock). A telegraph first, then the
 * fish swims for the patch; leaning away turns it, reaching it costs a heavy jerk and some line, never the fish at once.
 */
export const COVER_TUNING = {
  /** The first run starts once the fish is this close (share of the hooked distance), the last one this close (share, at least `lastMinM`). */
  firstAt: 0.6,
  lastAt: 0.22,
  lastMinM: 1.6,
  /** No cover run in the first moments of a fight. */
  afterS: 3,
  warnS: 1,
  /** Seconds from the start of the swim to the patch when nobody steers (the swim starts at `startP` of the way). */
  swimS: 2.6,
  startP: 0.3,
  /** Full lean away turns the progress into -(steer - 1) of its speed; leaning toward the patch speeds it by `hurry`. */
  steer: 2.4,
  hurry: 0.3,
  /** The fish's extra pull while it swims for cover, and the share of the reel speed left. */
  pull: 0.12,
  reel: 0.3,
  /** Reaching cover: this much tension at once (spread like a cut), and this share of the hooked distance taken back. */
  kick: 0.35,
  take: 0.15,
  /** While the jerk is felt (`hitS`), it alone may add at most `redShare` of the rod's red budget and never fills it past `redCap`: never an instant loss. */
  hitS: 1,
  redShare: 0.3,
  redCap: 0.9,
  /** Calm after a cover run before the next surge (s). */
  restS: 1.4,
};
