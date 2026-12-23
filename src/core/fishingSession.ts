import { aimCastX, castDistance, chargePower, MIN_HOLD_MS } from './casting';
import type { CatchBarState, FishProfile } from './catchBar';
import type { TimeOfDay } from './clock';
import { isUnique, speciesById } from './data/fish';
import type { GameEvent } from './events';
import { beginFight, holdFight, leanFight, tickFight, type CatchStyle } from './fight';
import { QUARRY_GEAR, sinkerBiteMul, type QuarryGearOwned } from './quarryGear';
import { SEA_GEAR, leadBiteMul, lugwormBiteMul, type SeaGearOwned } from './seaGear';
import { advanceDrift, biteRate, driftGearMul, fightEveryMul, type RiverGearOwned } from './current';
import type { LineFightState } from './lineFight';
import { baitById } from './data/baits';
import type { WeatherEffects } from './daily/weather';
import { fightProfile, rollHookedFish, type HookedFish } from './fish';
import type { BarGear, Rod } from './gear';
import { ICE_HOLES } from './data/ice';
import { newJig, pressJig, releaseJig, rollIceSpecies, tickJig, type JigState } from './iceFishing';
import { zoneAt, type Location, type ZoneId } from './location';
import { tideBiteMul, tidePoolAt, tideSizeMul } from './seaTide';
import type { TideState } from './tide';
import { featureAt, snagTune, SNAG, type WaterFeature } from './features';
import type { Rng } from './random';
import { randInt, randRange } from './random';
import { SPIN_ROD } from './data/spinning';
import { SIGHT_TUNING, type SightHit } from './shadows';
import { weightG } from './fish';
import { planTreasure, type TreasureCtx, type TreasureState } from './treasure';
import { newSpin, pressSpin, releaseSpin, snapFate, tickSpin, type SpinEnv, type SpinState } from './spinning';

/**
 * The float-fishing state machine. Pure: the scene sends events in and renders whatever
 * state comes out. Animations (cast arc, reel-in) are owned by the scene, which reports
 * their end with `landed` / `retrieved`. Randomness comes from the injected `rng`.
 */
export type FishingState =
  | { kind: 'idle' }
  /** `pressX` (slice 35c, aimed casts only): the screen x the thumb pressed at. */
  | { kind: 'charging'; heldMs: number; pressX?: number }
  /** `lure` (slice 32): a spinning cast, the lure id; absent = the float rig. */
  /** `aimX` (slice 35c, clear water only): the screen x the bobber lands at; absent = the fixed line. */
  /** Ice fishing (slice 60, core/iceFishing.ts): the line is down a hole, waiting; `distanceM` is the hole's. */
  | { kind: 'jigging'; distanceM: number; zone: ZoneId; jig: JigState }
  | { kind: 'casting'; power: number; distanceM: number; zone: ZoneId; lure?: string; aimX?: number }
  /** Bobber in the water. `untilMs` counts down to the next nibble or the real bite. `drift` (slice 25c, moving water only: 0 landed .. 1 settled in the eddy) is carried through every state after, so the bobber stays where it is. */
  | { kind: 'waiting'; distanceM: number; zone: ZoneId; hooked: HookedFish; untilMs: number; nibblesLeft: number; hadNibble: boolean; drift?: number; aimX?: number; /** The shadow (id) this cast showed the bait to: a sight cast (slice 35c). */ sight?: number }
  /** The real bite: the bobber is under and the player must tap within `windowLeftMs`. */
  | { kind: 'bite'; distanceM: number; zone: ZoneId; hooked: HookedFish; windowLeftMs: number; drift?: number; aimX?: number; sight?: number }
  /** The fight. Classic: holding raises the catch-bar zone; `bar.holding` mirrors the player's thumb. Line style (slice 28): `line` carries the fight and `bar` is an inert placeholder (core/fight.ts). */
  | { kind: 'fighting'; distanceM: number; zone: ZoneId; hooked: HookedFish; fish: FishProfile; bar: CatchBarState; line?: LineFightState; lucky?: boolean; treasure?: TreasureState; drift?: number; aimX?: number; sight?: number; /** Hooked on this lure (slice 32). */ lure?: string }
  /** The show-off: the fish is held up. A press (after a short guard) or the timer ends it. */
  | { kind: 'caught'; distanceM: number; zone: ZoneId; hooked: HookedFish; fish: FishProfile; shownMs: number; sight?: number }
  /** The fish got away: the line hangs slack for a moment, then the normal reel-in follows. */
  | { kind: 'lost'; distanceM: number; ageMs: number; drift?: number; aimX?: number }
  | { kind: 'retrieving'; distanceM: number; drift?: number; aimX?: number }
  /** The spinning retrieve (slice 32, core/spinning.ts): the lure is in the water and the thumb reels (down) or pauses (up). `distanceM` and `zone` follow the lure. */
  | { kind: 'spinning'; distanceM: number; zone: ZoneId; spin: SpinState };

export type FishingInput =
  /** `x` (slice 35c): where the thumb pressed, in screen pixels; only an aimed place reads it. */
  /** `hole` (slice 60, ice only): which hole the thumb chose; a press on the ice without one does nothing. */
  | { type: 'press'; x?: number; hole?: number }
  /** Ice only: pull the line up out of the hole. */
  | { type: 'reel' }
  | { type: 'release' }
  /** The thumb slid left or right of where it went down (slice 56, Line fights): the rod leans, -1..1. */
  | { type: 'lean'; lean: number }
  /** The browser took the touch away (pointercancel, long-press menu, leaving the canvas on a phone): charging stops with no cast, a held fight press lets go. */
  | { type: 'cancel' }
  | { type: 'tick'; dtMs: number }
  | { type: 'landed' }
  | { type: 'retrieved' };

export interface SessionContext {
  location: Location;
  rod: Rod;
  /** What the equipped rod does to the catch bar. */
  barGear: BarGear;
  /** Asked before a cast starts charging (out of worms: no). Absent means always. */
  canCast?: () => boolean;
  rng: Rng;
  /** The bait on the hook (slice 15c): undefined or 'worm' is the plain worm. Absent means worms. */
  baitId?: () => string | undefined;
  /** Today's fish (slice 19): bites more. Absent means none. */
  fotdId?: () => string | undefined;
  /** How fast the river runs right now, 1 = normal weather (the scene's foam-streak speed: faster in rain, slower while the ferry rope creaks). Absent = 1. Only a place with a `current` reads it. */
  flow?: () => number;
  /** The river gear she owns (slice 25g: trotting float, heavy lead). Absent = none. Only a place with a `current` reads it. */
  riverGear?: () => RiverGearOwned;
  /** The quarry gear she owns (slice 35f: polarised glasses, deep sinker). Absent = none. Only the Old quarry reads it (the sinker here; the glasses act in the shadows). */
  quarryGear?: () => QuarryGearOwned;
  /** The sea gear she owns (slice 51e: grip lead, bait spade). Absent = none. Only the Sea pier reads it (the lead here; the spade acts in the scene). */
  seaGear?: () => SeaGearOwned;
  /** The sea's tide as the player sees it (slice 51b; the scene passes its own, which `?tide=` holds). Absent = none. Only the Sea pier reads it (see core/seaTide.ts). */
  tide?: () => TideState | undefined;
  /** Which rig she fishes with (slice 32): 'spin' casts a lure with the spinning rod (30 m, its own flex) and plays the retrieve; absent or 'float' = the float rig as ever. */
  rig?: () => 'float' | 'spin';
  /** The lure on the line (a lure id from data/spinning.ts); a spin cast needs one (no lure = a float cast). */
  lureId?: () => string | undefined;
  /** Today's weather and what it does to the bites right now (slice 23b). Absent means none. */
  weatherFx?: () => WeatherEffects | undefined;
  /** The current time of day, from the scene's clock (core stays free of the clock itself). */
  timeOfDay: () => TimeOfDay;
  /** The in-game minute of the day; the legendary's clock window needs it. Absent means no legendary. */
  minute?: () => number;
  /** The Firstborn has already risen tonight (slice 61, core/cave.ts). Absent = not. */
  firstbornSpent?: () => boolean;
  /** The lucky stone is on (slice 33): asked when a fish is hooked; yes = this fight is a little steadier and the scene spends a charge (the `hooked` event says `lucky`). Absent = no. */
  lucky?: () => boolean;
  /** Treasure chests (slice 53): their own rng (never the fight's) and the dev force flag. Absent = no chests, and every fight is exactly what it was. */
  treasure?: TreasureCtx;
  /** Which fight a hooked fish gets (asked when the fight starts, so switching mid-fight changes nothing). Absent means classic. */
  catchStyle?: () => CatchStyle;
  /** Dev flag `?catch=line0`: the Line fight as it was before the lean (slice 56). */
  plainLine?: () => boolean;
  /** Dev flag: forces the bar profile (pattern and difficulty) instead of the species' own. */
  fishOverride?: FishProfile;
  /** How long the show-off lasts (default FIGHT_TUNING.showOffMs); the scene lengthens it for a new species. */
  showOffMs?: number;
  /** How long taps are ignored at the start of the show-off (default FIGHT_TUNING.showOffGuardMs); longer for a catch worth savouring (slice 37). */
  showOffGuardMs?: number;
  /** Clear water (slice 35c): the shadow near where the bobber landed (screen x, distance in m), if any. Absent = none. Only a place with `aim` asks. */
  sight?: (x: number, distanceM: number) => SightHit | undefined;
  /** Dev flag: forces the species that bites. */
  speciesOverride?: string;
}

/** Bite timing. The number of nibbles comes from the species. */
export const BITE_TUNING = {
  /** Wait before the first nibble (or the bite, if there are no nibbles). */
  firstWaitMs: [2500, 8000] as [number, number],
  /** Gap between nibbles, and between the last nibble and the bite. */
  nibbleGapMs: [600, 1600] as [number, number],
  /** How long the player has to tap once the real bite happens. */
  hookWindowMs: 1000,
};

export const FIGHT_TUNING = {
  /** A press ends the show-off only after this long (so the finger still holding from the fight doesn't skip it). */
  showOffGuardMs: 400,
  /** The show-off ends by itself after this long. */
  showOffMs: 4000,
  /** How long the line hangs slack after a lost fish, before the reel-in. */
  slackMs: 1000,
};

export interface StepResult {
  state: FishingState;
  /** What happened during this step, for the scene (sounds, haptics) and later for quests. */
  events: GameEvent[];
}

/** Maggots (slice 15c) shorten the first wait, in shallow water only; every other case is x1. */
export function firstWaitFactor(baitId: string | undefined, zone: ZoneId): number {
  const w = baitById(baitId)?.waitFactor;
  return w && w.zone === zone ? w.factor : 1;
}

/** The rod's catch-bar values with the bait on the hook on top (balance A2: corn calms the fish, `Bait.calm`); worms or none change nothing. */
export function fightGear(gear: BarGear, baitId: string | undefined): BarGear {
  const calm = baitById(baitId)?.calm ?? 0;
  return calm > gear.baitCalm ? { ...gear, baitCalm: calm } : gear;
}

/** The drift of a state, as a spread for the next state (nothing at still water, so Quiet Lake's states are what they always were). */
const driftOf = (state: { drift?: number; aimX?: number }): { drift?: number; aimX?: number } => ({ ...(state.drift !== undefined ? { drift: state.drift } : {}), ...(state.aimX !== undefined ? { aimX: state.aimX } : {}) });

/** The sight cast of a state, as a spread for the next one (slice 35c; nothing at the lake and the river). */
const sightOf = (state: { sight?: number }): { sight?: number } => (state.sight !== undefined ? { sight: state.sight } : {});

/** The water feature (slice 54) a bobber landed in: the landing column (a press at home, or none, lands in the home column) and distance. Undefined at a place without features. */
const featureOfCast = (location: Location, aimX: number | undefined, distanceM: number): WaterFeature | undefined =>
  location.features ? featureAt(location, aimX ?? location.aim?.homeX ?? 0, distanceM) : undefined;

/** Is this a spin cast (slice 32)? The rig must be spin AND a lure chosen; the id of the lure, or undefined for a float cast. */
const spinLure = (ctx: SessionContext): string | undefined => (ctx.rig?.() === 'spin' ? ctx.lureId?.() : undefined);

/** The rod's catch-bar values on the spinning rod: its zone and core on top of the equipped line and reel (the rods share everything else). */
export function spinBarGear(gear: BarGear): BarGear {
  return { ...gear, zoneSize: SPIN_ROD.barGear.zoneSize, ...(SPIN_ROD.barGear.coreShare !== undefined ? { coreShare: SPIN_ROD.barGear.coreShare } : {}) };
}

/** The gear a running fight uses: the one it began with (spin gear for a lure fight, no bait calm; float gear plus the bait otherwise). */
export function gearOfFight(fight: { lure?: string }, gear: BarGear, baitId: string | undefined): BarGear {
  return fight.lure ? spinBarGear(gear) : fightGear(gear, baitId);
}

const spinEnv = (ctx: SessionContext): SpinEnv => ({ location: ctx.location, time: ctx.timeOfDay(), minute: ctx.minute?.(), fx: ctx.weatherFx?.(), fotdId: ctx.fotdId?.(), flow: ctx.flow?.() ?? 1, tide: ctx.tide?.() });

/** The session's view of a spin step: the state to continue with and the events, or the fight a hooked strike starts. */
function spinResult(state: Extract<FishingState, { kind: 'spinning' }>, r: ReturnType<typeof tickSpin>, ctx: SessionContext): StepResult {
  const { spin, events, outcome } = r;
  const zone = zoneAt(ctx.location, spin.distanceM).fishZone;
  if (outcome.kind === 'out') return { state: INITIAL_STATE, events };
  if (outcome.kind === 'snag') return { state: { kind: 'retrieving', distanceM: spin.distanceM, ...(spin.drift !== undefined ? { drift: spin.drift } : {}) }, events };
  if (outcome.kind === 'hooked') {
    const hooked = outcome.hooked;
    const fish = ctx.fishOverride ?? fightProfile(speciesById(hooked.speciesId)!, hooked.lengthCm, ctx.weatherFx?.()?.difficultyAdd);
    const lucky = ctx.lucky?.() ?? false;
    const style = ctx.catchStyle?.() ?? 'classic';
    const fight = beginFight(style, fish, spinBarGear(ctx.barGear), ctx.rng, spin.distanceM, hooked.speciesId, fightEveryMul(ctx.location.current, ctx.weatherFx?.()?.id === 'rain', fish.slipAfterMs !== undefined), lucky, planTreasure(ctx.treasure, hooked.speciesId, style), ctx.plainLine?.());
    return {
      state: { kind: 'fighting', distanceM: spin.distanceM, zone, hooked, fish, ...fight, lure: spin.lure, ...(spin.drift !== undefined ? { drift: spin.drift } : {}) },
      events: [...events, { type: 'hooked', zone, lure: spin.lure, ...(lucky ? { lucky: true } : {}) }],
    };
  }
  return { state: { ...state, distanceM: spin.distanceM, zone, spin }, events };
}

/** What happened to the fight's chest between two ticks, as events (nothing without a chest). */
function chestChange(before: TreasureState | undefined, after: TreasureState | undefined): GameEvent[] {
  if (!before || !after || before.phase === after.phase) return [];
  if (after.phase === 'shown') return [{ type: 'chest', phase: 'appeared' }];
  if (after.phase === 'grabbed') return [{ type: 'chest', phase: 'grabbed' }];
  if (after.phase === 'gone') return [{ type: 'chest', phase: 'gone' }];
  return [];
}

export const INITIAL_STATE: FishingState = { kind: 'idle' };

const same = (state: FishingState): StepResult => ({ state, events: [] });

export function step(state: FishingState, input: FishingInput, ctx: SessionContext): StepResult {
  switch (state.kind) {
    case 'idle':
      if (input.type !== 'press' || (ctx.canCast && !ctx.canCast())) return same(state);
      if (ctx.location.ice) {
        if (input.hole === undefined) return same(state);
        const jig = newJig(input.hole, ctx.rng);
        const { distanceM } = ICE_HOLES[jig.hole];
        const zone = zoneAt(ctx.location, distanceM).fishZone;
        // It is a cast like any other (a worm or the chosen bait goes on the hook).
        return { state: { kind: 'jigging', distanceM, zone, jig }, events: [{ type: 'cast', distanceM, zone, locationId: ctx.location.id }] };
      }
      return same({ kind: 'charging', heldMs: 0, ...(ctx.location.aim && input.x !== undefined ? { pressX: input.x } : {}) });

    case 'charging':
      if (input.type === 'tick') return same({ ...state, heldMs: state.heldMs + input.dtMs });
      if (input.type === 'cancel') return same(INITIAL_STATE);
      if (input.type === 'release') {
        // Too short a hold is a tap: back to idle, no cast and (the bait is used on the cast event) no bait spent.
        if (state.heldMs < MIN_HOLD_MS) return same(INITIAL_STATE);
        const power = chargePower(state.heldMs);
        const lure = spinLure(ctx);
        const distanceM = castDistance(power, lure ? SPIN_ROD : ctx.rod);
        const zone = zoneAt(ctx.location, distanceM).fishZone;
        // Clear water (slice 35c): a float cast lands toward where the thumb pressed.
        const aimX = !lure && ctx.location.aim && state.pressX !== undefined ? aimCastX(state.pressX, ctx.location.aim) : undefined;
        return {
          state: { kind: 'casting', power, distanceM, zone, ...(lure ? { lure } : {}), ...(aimX !== undefined ? { aimX } : {}) },
          events: [{ type: 'cast', distanceM, zone, locationId: ctx.location.id, ...(lure ? { lure } : {}), ...(!lure && featureOfCast(ctx.location, aimX, distanceM) ? { feature: featureOfCast(ctx.location, aimX, distanceM)!.id } : {}) }],
        };
      }
      return same(state);

    case 'jigging': {
      if (input.type === 'reel') return same({ kind: 'retrieving', distanceM: state.distanceM });
      if (input.type === 'press') return same({ ...state, jig: pressJig(state.jig) });
      if (input.type === 'release' || input.type === 'cancel') return same({ ...state, jig: releaseJig(state.jig, input.type === 'cancel') });
      if (input.type !== 'tick') return same(state);
      const t = tickJig(state.jig, input.dtMs);
      if (!t.bite) return { state: { ...state, jig: t.jig }, events: t.nibble ? [{ type: 'nibble' }] : [] };
      const id = ctx.speciesOverride ?? rollIceSpecies(t.jig, ctx.timeOfDay(), ctx.rng);
      const hooked = rollHookedFish(state.zone, ctx.timeOfDay(), ctx.rng, id);
      return { state: { kind: 'bite', distanceM: state.distanceM, zone: state.zone, hooked, windowLeftMs: BITE_TUNING.hookWindowMs }, events: [{ type: 'bite' }] };
    }

    case 'casting':
      if (input.type !== 'landed') return same(state);
      // A lure (slice 32): the retrieve begins, no fish is rolled until a predator follows.
      if (state.lure) return same({ kind: 'spinning', distanceM: state.distanceM, zone: state.zone, spin: newSpin(state.lure, state.distanceM, ctx.location) });
      // The fish is chosen as the bobber lands: its species shapes the wait (shy fish nibble more).
      const bait = ctx.baitId?.();
      const fx = ctx.weatherFx?.();
      // The Sea pier's tide (slice 51b): it reweights the band's pool and skews the length roll; absent (or any other place) = the plain pool, untouched.
      const tide = ctx.tide?.();
      // Clear water (slice 35c): a bobber that lands near a shadow shows it the bait (a bite sooner, and often that very fish); right on it, it spooks.
      const hit = ctx.location.shadowBands && ctx.sight ? ctx.sight(state.aimX ?? ctx.location.aim?.homeX ?? 0, state.distanceM) : undefined;
      // Water features (slice 54): the feature the bobber landed in reweighs the pool and may shorten the wait.
      const feature = featureOfCast(ctx.location, state.aimX, state.distanceM);
      const rolled = rollHookedFish(
        state.zone,
        ctx.timeOfDay(),
        ctx.rng,
        ctx.speciesOverride,
        ctx.minute ? { placeId: ctx.location.id, bandId: zoneAt(ctx.location, state.distanceM).id, distanceM: state.distanceM, minute: ctx.minute(), ...(hit && !hit.spook ? { sight: true } : {}), ...(tide ? { tide } : {}), ...(ctx.firstbornSpent?.() ? { firstbornSpent: true } : {}) } : undefined,
        bait,
        ctx.fotdId?.(),
        fx,
        tidePoolAt(ctx.location, state.distanceM, tide, feature),
        tideSizeMul(ctx.location, tide),
      );
      const lured = hit && !hit.spook ? hit : undefined;
      const events: GameEvent[] = hit ? [{ type: hit.spook ? 'shadowSpooked' : 'shadowLured', id: hit.id }] : [];
      const theSpecies = lured && !ctx.speciesOverride && !isUnique(speciesById(rolled.speciesId)) && ctx.rng() < SIGHT_TUNING.speciesChance ? speciesById(lured.speciesId) : undefined;
      const hooked: HookedFish = theSpecies && lured ? { speciesId: theSpecies.id, lengthCm: lured.lengthCm, weightG: weightG(theSpecies, lured.lengthCm) } : rolled;
      return {
        state: {
          kind: 'waiting',
          distanceM: state.distanceM,
          zone: state.zone,
          hooked,
          untilMs: randRange(ctx.rng, ...BITE_TUNING.firstWaitMs) * firstWaitFactor(bait, state.zone) * (fx?.waitFactor ?? 1) * (fx?.zoneWaitFactor[state.zone] ?? 1) * (lured ? SIGHT_TUNING.waitMul : 1) * (feature?.effect.waitMul ?? 1),
          nibblesLeft: randInt(ctx.rng, ...speciesById(hooked.speciesId)!.nibbles),
          hadNibble: false,
          ...(ctx.location.current ? { drift: 0 } : {}),
          ...(state.aimX !== undefined ? { aimX: state.aimX } : {}),
          ...(lured ? { sight: lured.id } : {}),
        },
        events,
      };

    case 'waiting': {
      if (input.type === 'press') {
        // Reeling in before the bite. If a fish was already nibbling, it gets scared off.
        return {
          state: { kind: 'retrieving', distanceM: state.distanceM, ...driftOf(state) },
          events: [...(state.hadNibble ? [{ type: 'fishEscaped', reason: 'tooEarly' } as const] : []), ...(state.sight !== undefined ? [{ type: 'shadowReleased', id: state.sight } as const] : [])],
        };
      }
      if (input.type !== 'tick') return same(state);
      // Moving water (slice 25c): the bobber drifts and the countdown runs at the river's rate; nothing is re-rolled.
      const cur = ctx.location.current;
      const bandId = cur ? zoneAt(ctx.location, state.distanceM).id : '';
      const gear = cur ? ctx.riverGear?.() : undefined;
      // A boulder's eddy (slice 54) slows the run: the feature is the one the bobber landed in.
      const driftMul = cur ? featureOfCast(ctx.location, state.aimX, state.distanceM)?.effect.driftMul ?? 1 : 1;
      const drift = cur && state.drift !== undefined ? advanceDrift(state.drift, input.dtMs, ctx.flow?.() ?? 1, cur, driftGearMul(gear, bandId) * driftMul) : state.drift;
      // The deep sinker (slice 35f): the quarry's pit bites x1.3 sooner; 1 (no change at all) anywhere else.
      const sinker = ctx.location.id === QUARRY_GEAR.placeId ? sinkerBiteMul(ctx.quarryGear?.(), ctx.location.id, zoneAt(ctx.location, state.distanceM).id) : 1;
      // The tide (slice 51b): the sea's bites come sooner while it rises and slower in the surf at low water; 1 anywhere else.
      // The sea gear (slice 51e): the grip lead (open sea x1.3) and a lugworm on the hook (x1.4 anywhere at the sea); 1 (no change at all) anywhere else.
      const sea = ctx.location.id === SEA_GEAR.placeId ? leadBiteMul(ctx.seaGear?.(), ctx.location.id, zoneAt(ctx.location, state.distanceM).id) * lugwormBiteMul(ctx.baitId?.(), ctx.location.id) : 1;
      const rate = (cur ? biteRate(cur, bandId, state.drift, gear) : 1) * sinker * sea * tideBiteMul(ctx.location, state.distanceM, ctx.tide?.());
      const untilMs = state.untilMs - input.dtMs * rate;
      const settled = drift === 1 && state.drift !== undefined && state.drift < 1;
      const drifted = drift !== undefined ? { drift } : {};
      if (untilMs > 0) return { state: { ...state, untilMs, ...drifted }, events: settled ? [{ type: 'driftSettled' }] : [] };
      if (state.nibblesLeft > 0) {
        return {
          state: {
            ...state,
            untilMs: randRange(ctx.rng, ...BITE_TUNING.nibbleGapMs),
            nibblesLeft: state.nibblesLeft - 1,
            hadNibble: true,
            ...drifted,
          },
          events: settled ? [{ type: 'nibble' }, { type: 'driftSettled' }] : [{ type: 'nibble' }],
        };
      }
      return {
        state: { kind: 'bite', distanceM: state.distanceM, zone: state.zone, hooked: state.hooked, windowLeftMs: BITE_TUNING.hookWindowMs, ...drifted, ...(state.aimX !== undefined ? { aimX: state.aimX } : {}), ...sightOf(state) },
        events: [{ type: 'bite' }, ...(state.sight !== undefined ? [{ type: 'shadowTook', id: state.sight } as const] : []), ...(settled ? [{ type: 'driftSettled' } as const] : [])],
      };
    }

    case 'bite': {
      if (input.type === 'press') {
        const base = ctx.fishOverride ?? fightProfile(speciesById(state.hooked.speciesId)!, state.hooked.lengthCm, ctx.weatherFx?.()?.difficultyAdd);
        const lucky = ctx.lucky?.() ?? false;
        const style = ctx.catchStyle?.() ?? 'classic';
        // A snag (slice 54, the sunken log): the fish slips the hook sooner. Classic: a short patience outside the green; Line: less slack allowed. No gear is lost.
        const snagChance = featureOfCast(ctx.location, state.aimX, state.distanceM)?.effect.snag;
        const snagged = snagChance !== undefined && ctx.rng() < snagChance;
        const fish = snagged && style === 'classic' ? { ...base, slipAfterMs: Math.min(base.slipAfterMs ?? SNAG.slipMs, SNAG.slipMs) } : base;
        const started = beginFight(style, fish, fightGear(ctx.barGear, ctx.baitId?.()), ctx.rng, state.distanceM, state.hooked.speciesId, fightEveryMul(ctx.location.current, ctx.weatherFx?.()?.id === 'rain', fish.slipAfterMs !== undefined), lucky, planTreasure(ctx.treasure, state.hooked.speciesId, style), ctx.plainLine?.());
        const fight = snagged && started.line ? { ...started, line: { ...started.line, tune: snagTune(started.line.tune) } } : started;
        return {
          state: { kind: 'fighting', distanceM: state.distanceM, zone: state.zone, hooked: state.hooked, fish, ...fight, ...driftOf(state), ...sightOf(state) },
          events: [{ type: 'hooked', zone: state.zone, ...(lucky ? { lucky: true } : {}), ...(snagged ? { snag: true } : {}) }],
        };
      }
      if (input.type !== 'tick') return same(state);
      const windowLeftMs = state.windowLeftMs - input.dtMs;
      if (windowLeftMs > 0) return same({ ...state, windowLeftMs });
      return {
        state: { kind: 'retrieving', distanceM: state.distanceM, ...driftOf(state) },
        events: [{ type: 'fishEscaped', reason: 'tooLate' }],
      };
    }

    case 'fighting': {
      if (input.type === 'press' || input.type === 'release' || input.type === 'cancel') {
        return same({ ...state, ...holdFight(state, input.type === 'press') });
      }
      if (input.type === 'lean') return same({ ...state, ...leanFight(state, input.lean) });
      if (input.type !== 'tick') return same(state);
      const { fight, outcome } = tickFight(state, input.dtMs, state.fish, gearOfFight(state, ctx.barGear, ctx.baitId?.()), ctx.rng);
      const { zone, fish, distanceM, hooked } = state;
      // The chest (slice 53): what happened to it this tick, and whether it is hers when the fight ends (caught or not).
      const chestEvents: GameEvent[] = chestChange(state.treasure, fight.treasure);
      const chestWon: GameEvent[] = fight.treasure?.phase === 'grabbed' ? [{ type: 'chestWon' }] : [];
      if (outcome.kind === 'caught') {
        return {
          state: { kind: 'caught', distanceM, zone, hooked, fish, shownMs: 0, ...sightOf(state) },
          events: [
            {
              type: 'fishCaught',
              zone,
              pattern: fish.pattern,
              difficulty: fish.difficulty,
              fightMs: outcome.fightMs,
              speciesId: hooked.speciesId,
              lengthCm: hooked.lengthCm,
              weightG: hooked.weightG,
              ...(outcome.perfect ? { perfect: true } : {}),
              ...(state.lure ? { lure: state.lure } : {}),
              ...(state.sight !== undefined ? { sight: true } : {}),
            },
            ...chestEvents,
            ...chestWon,
          ],
        };
      }
      if (outcome.kind === 'lost') {
        return {
          state: { kind: 'lost', distanceM, ageMs: 0, ...driftOf(state) },
          events: [
            {
              type: 'fishLost',
              zone,
              pattern: fish.pattern,
              difficulty: fish.difficulty,
              speciesId: hooked.speciesId,
              ...(outcome.slipped ? { slipped: true } : {}),
              ...(outcome.snapped ? { snapped: true } : {}),
              ...(state.lure ? { lure: state.lure } : {}),
            },
            // A snapped line may take the lure with it (slice 32); a slip or any other escape keeps it.
            ...(state.lure && outcome.snapped ? [snapFate(state.lure, ctx.rng)] : []),
            ...chestEvents,
            ...chestWon,
          ],
        };
      }
      return { state: { ...state, ...fight }, events: chestEvents };
    }

    case 'caught': {
      if (input.type === 'press' && state.shownMs >= (ctx.showOffGuardMs ?? FIGHT_TUNING.showOffGuardMs)) return same(INITIAL_STATE);
      if (input.type !== 'tick') return same(state);
      const shownMs = state.shownMs + input.dtMs;
      return same(shownMs >= (ctx.showOffMs ?? FIGHT_TUNING.showOffMs) ? INITIAL_STATE : { ...state, shownMs });
    }

    case 'lost': {
      if (input.type !== 'tick') return same(state); // presses are ignored while the line hangs slack
      const ageMs = state.ageMs + input.dtMs;
      return same(ageMs >= FIGHT_TUNING.slackMs ? { kind: 'retrieving', distanceM: state.distanceM, ...driftOf(state) } : { ...state, ageMs });
    }

    case 'spinning': {
      const env = spinEnv(ctx);
      if (input.type === 'press') return spinResult(state, pressSpin(state.spin, env, ctx.rng), ctx);
      if (input.type === 'release' || input.type === 'cancel') return same({ ...state, spin: releaseSpin(state.spin) });
      if (input.type !== 'tick') return same(state);
      return spinResult(state, tickSpin(state.spin, input.dtMs, env, ctx.rng), ctx);
    }

    case 'retrieving':
      return input.type === 'retrieved' ? same(INITIAL_STATE) : same(state);
  }
}
