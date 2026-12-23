/**
 * Pajkel and the dog: a pure behaviour state machine (no Phaser). The scene feeds it
 * `tickCompanions(dt)`, game events and player presses, then draws whatever it reports.
 * Positions are screen coordinates; sprites are anchored at their feet (bottom centre).
 */
import { DOG_GALLOP_FRAMES, DOG_TROT_FRAMES } from '../../art/dogArt';
import { GIVE_BACK_LINE, GIVE_UP_LINES, NEXT_ONE_LINE, ONE_SEC_LINE, SKIP_FIVE_LINES, SKIP_LOW_LINES, SKIP_MID_LINES } from '../../core/data/pajkelLines';
import type { Rng } from '../../core/random';
import { QUIET_LAKE } from '../../core/data/locations';
import type { CompanionSpots, Spots } from '../../core/location';
import type { GameEvent } from '../../core/events';
import { BOWL_SIZE } from '../../art/bowlArt';

/** Every core event type; the companions react to the float rig's (the spinning events of slice 32 do nothing here until part B decides). */
export type GameEventKind = GameEvent['type'];

export interface Point {
  x: number;
  y: number;
}

/**
 * Everything place-bound (M2 groundwork B) lives in `core/data/locations.ts` and is read from `Companions.spots`. The names below are the
 * QUIET LAKE values, kept as the defaults and for the tests and dev sheets; a test keeps them equal to the place data.
 */
const QL = QUIET_LAKE.spots;
/** Where they sit on the dock (feet positions). */
export const PAJ_SPOT: Point = QL.companions.paj;
export const DOG_SPOT: Point = QL.companions.dog;
export const PLAY_PAJ: Point = QL.companions.playPaj;

/** The place's companion data (waypoints down the dock are kept clear of the bobber and the hint text). */
const cs = (s: Companions): CompanionSpots => s.spots.companions;
const pajDown = (s: Companions): Point[] => s.spots.companions.pajDown;
const dogDown = (s: Companions): Point[] => s.spots.companions.dogDown;
/** The dog bed's hollow, where her feet stand when she lies in it: slice 31 puts the bed on the dock under her lying spot (art/campLayout.ts BED_POS + half the bed's 28 x 12, a hair down). */
const bedSpot = (sp: Spots): Point => ({ x: sp.camp.bed.x + 14, y: sp.camp.bed.y + 9 });

export const IDLE_BEFORE_PLAY_MS = 25_000;
/** The happy spin after the last fetch: the dog flips to face the other way this many times over this long. */
export const SPIN_MS = 1000;
export const SPIN_FLIPS = 4;
const SPIN_HOP = 4;
/** Where the stick sits when carried: this far in front of the dog's feet and this high (before the bounce). */
export const DOG_MOUTH = { x: 15, y: 14 };
/** The same in the play-bow, where her head is low. */
export const DOG_MOUTH_BOW = { x: 14, y: 4 };
/** Pajkel's walk cycle advances one frame per this many pixels travelled. */
export const PAJ_STRIDE_PX = 6;
const PAJ_WALK_SPEED = 46;
const PAJ_RUN_SPEED = 90;
const DOG_RUN_SPEED = 120;
/** Slower than this (px/s) she trots. */
const DOG_TROT_BELOW = 100;
/** Pajkel claps for a catch this long, flipping between two frames this often. */
export const CLAP_MS = 2000;
const CLAP_FLIP_MS = 150;
/** Bestia hops for a catch this long. */
export const HOP_MS = 1500;
/** A new species or a record: a longer clap and a longer, higher hop. */
export const CLAP_BIG_MS = 3600;
export const HOP_BIG_MS = 2800;
/** Bestia's happy spin when a fish is hooked, and her long one at the first catch of a rare fish (slice 23d). */
export const REACT_SPIN_MS = 2200;
export const REACT_SPIN_TROPHY_MS = 6000;

/**
 * The sip (slice 22a): lift the cup, drink, lower it. Every 4th sip starts with a pour: he reaches for
 * the thermos, tips it over the cup in his lap, and puts it back down.
 */
export const SIP_FRAMES: readonly { shape: PajShape; ms: number }[] = [
  { shape: 'sipLift', ms: 200 },
  { shape: 'sipDrink', ms: 900 },
  { shape: 'sipLift', ms: 200 },
];
export const POUR_FRAMES: readonly { shape: PajShape; ms: number }[] = [
  { shape: 'pourReach', ms: 300 },
  { shape: 'pour', ms: 800 },
  { shape: 'pourReach', ms: 300 },
];
/** Every this-many-th sip starts with a pour. */
export const POUR_EVERY = 4;
const frameSum = (f: readonly { ms: number }[]) => f.reduce((a, b) => a + b.ms, 0);
/** How long one sip lasts, with or without the pour in front. */
export const sipTotalMs = (pour: boolean): number => frameSum(SIP_FRAMES) + (pour ? frameSum(POUR_FRAMES) : 0);

/** The frame at `ms` into a sip (null once it is over). */
export function sipFrameAt(ms: number, pour: boolean): PajShape | null {
  let t = ms;
  for (const f of pour ? [...POUR_FRAMES, ...SIP_FRAMES] : SIP_FRAMES) {
    if (t < f.ms) return f.shape;
    t -= f.ms;
  }
  return null;
}

/** Part of a sip or a pour. */
export const isSipShape = (shape: PajShape): boolean => shape === 'sipLift' || shape === 'sipDrink' || shape === 'pourReach' || shape === 'pour';
/** Sitting in the chair, whatever he is doing there. */
export const isSeatedShape = (shape: PajShape): boolean => shape === 'sit' || shape === 'cheer' || shape === 'look' || isSipShape(shape);
/** Is the cup at his chest or mouth (so it steams on a cool morning or evening)? */
export const holdsCup = (shape: PajShape): boolean => shape === 'sit' || shape === 'sipLift' || shape === 'sipDrink';
/** The steam shows at dawn, dusk and night; by day the cup is just a cup. */
export const steamShows = (period: 'dawn' | 'day' | 'dusk' | 'night'): boolean => period !== 'day';

/** Pajkel's speech bubble stays this long (the last FADE ms fade out). */
export const BUBBLE_MS = 3000;
export const BUBBLE_FADE_MS = 300;

export interface Bubble {
  text: string;
  /** Ms since it appeared. */
  ageMs: number;
}

export type DogShape = 'lie' | 'sleep' | 'sit' | 'stand' | 'run' | 'bow' | 'curl' | 'eat';
export type PajShape = 'sit' | 'sipLift' | 'sipDrink' | 'pourReach' | 'pour' | 'cheer' | 'look' | 'stand' | 'walk' | 'throw' | 'carry' | 'stretch' | 'bend' | 'pick' | 'pickUp' | 'windup' | 'flick' | 'rejoice';
export type Mode = 'dock' | 'leaving' | 'play' | 'returning' | 'bed' | 'shore' | 'grill';
/**
 * One round of "no take, only throw" (slice 17): he throws, she fetches (`throw`), trots back (`bring`)
 * and stops out of reach, he steps in (`tease`), she dodges (`dodge`) and runs off with it (`keepAway`),
 * he gives up (`giveUp`), walks to a spare stick (`toStick`), picks it up (`bend`) and throws again.
 * Rarely she gives it back instead (`drop`). After a few rounds: the happy `spin`, then `rest`.
 * With her bed owned (slice 27, moved onto the dock in slice 31) the spin may end the session instead: both walk back to the dock and she
 * settles into her bed there (`DockNap`: circles once, lies curled for a good while, gets up; a pet wakes her).
 */
type PlayPhase = 'throw' | 'bring' | 'tease' | 'dodge' | 'keepAway' | 'giveUp' | 'toStick' | 'bend' | 'drop' | 'spin' | 'rest';

interface Actor extends Point {
  /** The speed of the latest move (px/s): picks the dog's gait. */
  pace?: number;
  /** 1 = facing right, -1 = left. */
  face: 1 | -1;
  path: Point[];
}

export interface Stick extends Point {
  state: 'hidden' | 'flying' | 'ground' | 'carried';
  /** Which of the three shapes it is (it keeps its shape when she drops it). */
  variant: number;
}

/**
 * A stick lying on the grass: an `old` one she dropped, or the `spare` he is about to pick up.
 * `fadeMs` counts down once the oldest is pushed out by the cap (null = not fading).
 */
export interface GroundStick extends Point {
  kind: 'old' | 'spare';
  /** Which of the three stick shapes (0..2). */
  variant: number;
  ageMs: number;
  fadeMs: number | null;
}

export const STICK_TUNING = {
  /** Old sticks lying on the grass at once; the oldest fades out when a third would land. */
  maxOld: 2,
  fadeInMs: 300,
  /** An old stick lies this long, then fades out over fadeOutMs. */
  oldLifeMs: 30_000,
  fadeOutMs: 2000,
};

/** Which of the three stick shapes lies where: seeded by the spot, so it is the same every time. */
export const stickVariantAt = (p: Point): number => Math.abs(Math.round(p.x) * 7 + Math.round(p.y) * 13) % 3;

/** Where the companions play: the grass between the car (left), the dock (top), the right bushes and the hint line (bottom). */
export const PLAY_AREA = QL.playArea;

export const PLAY_TUNING = {
  /** A round ends with her bringing it back and dropping it at his feet this often. */
  giveBackChance: 1 / 6,
  /** She stops this far from him with the stick (out of reach); he has her when he is this close. */
  keepDist: 52,
  reachDist: 28,
  /** In the rare round she brings it back she stops this close (well within his reach). */
  giveBackDist: 20,
  /** Closest he gets while chasing: she is never caught. The sprites are ~26 px wide, so their centres stay this far apart. */
  minGap: 28,
  /** Within this far of an edge (x, y) she turns back towards the middle of the lawn instead of running on along it. */
  edgeMarginX: 24,
  edgeMarginY: 10,
  teaseMaxMs: 2500,
  pajTeaseSpeed: 40,
  dodgeBowMs: 420,
  dodgeHopMs: 260,
  dodgeHopHeight: 9,
  /** The hop sideways: this far straight away from him and this far to the side. */
  dodgeAway: 26,
  dodgeSide: 22,
  /** How long the chase lasts (random in this range). */
  chaseMs: [7000, 11000] as [number, number],
  dogSpeed: 98,
  /** Now and then she slows for a moment so he nearly catches her. */
  dogSlowSpeed: 38,
  nearMissMs: 800,
  nearMissEveryMs: [2200, 3600] as [number, number],
  pajBaseSpeed: 82,
  /** He speeds up by this much per px of gap beyond 40, up to pajMaxSpeed, so she stays only a little ahead. */
  pajCatchUp: 1.5,
  pajMaxSpeed: 125,
  giveUpMs: 1700,
  /** She trots off to this far from him while he gives up. */
  giveUpDist: 60,
  /** He walks to the spare stick at this speed and stops this far short of it. */
  pajToStickSpeed: 62,
  stickStop: 8,
  bendMs: 800,
  /** The stick leaves the grass at this moment of the bend. */
  bendTakeMs: 400,
  dropMs: 1700,
  /** The spare stick lies this far from him (min, max), and sticks keep this far apart. */
  spareDist: [44, 90] as [number, number],
  stickGap: 18,
  /** A spare stick keeps this far from Bestia. */
  dogGap: 14,
  /** A throw lands this far from him (min, max). */
  throwDist: [80, 200] as [number, number],
};

/** Where Bestia's feet are when she lies in her bed on the dock: the middle of the hollow, which is her dock lying spot (`companions.dog`). */
export const DOG_BED_SPOT: Point = bedSpot(QL);

/** Bestia's nap in her bed on the dock (slice 27, moved in slice 31). */
export const NAP_TUNING = {
  /** The chance a finished play session ends with a nap by day (at night it is always). */
  chanceDay: 0.5,
  circleMs: 1400,
  /** How long she stays curled (random in this range). */
  curlMs: [20_000, 34_000] as [number, number],
  /** Getting up: on her own, or woken by a pet (she wags for longer). */
  wakeMs: 900,
  wakePetMs: 1500,
  /** One breath (rise and fall) takes this long. */
  breathMs: 2200,
};

/** Does this play session end with a nap in the bed? Never without the bed; always at night; else by chance. */
export function napDue(ctx: Pick<CompanionContext, 'bed' | 'night'>, rng: Rng): boolean {
  if (!ctx.bed) return false;
  return ctx.night || rng() < NAP_TUNING.chanceDay;
}

/** The two frames of the curled dog: 0 = down, 1 = the chest 1 px up. */
export const napBreath = (elapsedMs: number): 0 | 1 => (Math.floor(elapsedMs / (NAP_TUNING.breathMs / 2)) % 2 === 0 ? 0 : 1);

/** Her settling into the bed on the dock: one turn on the spot (`circle`), then curled for `napMs` (0: just lies down, no nap), then getting up (`wake`). */
export interface DockNap {
  phase: 'circle' | 'curl' | 'wake';
  phaseMs: number;
  napMs: number;
  wakeMs: number;
}

/** Is she settling, curled or getting up in her bed on the dock? */
export const isNapping = (s: Companions): boolean => s.nap !== null;
/** Lying curled in the bed, asleep: a nap by day, or the night's sleep. */
export const isCurled = (s: Companions): boolean => dogAtHome(s) && s.dog.shape === 'curl';

/** Is she on her dock spot: the dock mode, or Pajkel at the grill while she stays in her bed (slice 40)? */
const dogAtHome = (s: Companions): boolean => s.mode === 'dock' || (s.mode === 'grill' && !s.grill.dogGoes);

/** Is she lying (or curled) in her bed on the dock right now: the bed is owned, she is at its hollow and not up and about? The view draws the front rim over her then. */
export function inDockBed(s: Companions): boolean {
  if (!s.bedOwned || !dogAtHome(s) || s.feed) return false;
  const b = bedSpot(s.spots);
  return Math.abs(s.dog.x - b.x) < 1 && Math.abs(s.dog.y - b.y) < 1 && (s.dog.shape === 'lie' || s.dog.shape === 'curl' || s.dog.shape === 'sleep');
}

// ---- Bedtime, naps and the car (slice 16) ---------------------------------------------------

/** Where Pajkel stands to get in and out of the car (feet), and where Bestia waits beside him. */
export const CAR_STAND: Point = QL.companions.carStand;
export const CAR_DOG: Point = QL.companions.carDog;
/** Phase lengths in ms and speeds in px/s of the bedtime choreography. */
export const BED_TUNING = {
  sayMs: 2400,
  callMs: 800,
  catchMs: 700,
  doorMs: 500,
  enterMs: 700,
  shutMs: 450,
  lightMs: { night: 3500, nap: 1800 },
  exitOpenMs: 700,
  stretchMs: 1700,
  /** Gives up the chase and calls it caught after this long, whatever the dog does. */
  chaseGiveUpMs: 14_000,
  /** Close enough to scoop her up. */
  catchDist: 18,
  dogRunSpeed: 105,
  pajChaseSpeed: 72,
  pajCarrySpeed: 50,
  pajHomeSpeed: 60,
  dogTrotSpeed: 75,
  /** Stretch: arms out first, then up, then out again. */
  stretchUpFromMs: 500,
  stretchUpToMs: 1200,
};

export type BedKind = 'night' | 'nap';
export type BedPhase =
  | 'say' | 'call' | 'chase' | 'catch' | 'carry' // the 02:00 sequence up to the car
  | 'walk' // a nap: both walk to the car, no chase
  | 'doorOpen' | 'enter' | 'doorShut' | 'light' | 'asleep'
  | 'exitOpen' | 'exitShut' | 'return' | 'stretch';

export interface BedState {
  kind: BedKind;
  phase: BedPhase;
  phaseMs: number;
  /** Bestia is in Pajkel's arms (drawn in his carry frames, not on her own). */
  carried: boolean;
  /** How visible each is, 0..1: they fade into the car and out of it. */
  pajA: number;
  dogA: number;
  /** The car's door is open / the interior light is on. */
  door: boolean;
  light: boolean;
}

export interface Companions {
  /** The place's ground (M2 groundwork B): chair, paths, lawn, car, fire, bed, stones. Set at creation; `setCompanionSpots` changes it. */
  spots: Spots;
  mode: Mode;
  /** The bedtime / nap sequence (mode 'bed'); null otherwise. */
  bed: BedState | null;
  /** Her own bed is on the dock (set from the context every tick, slice 31). */
  bedOwned: boolean;
  /** Settling into the bed on the dock (see `DockNap`), else null. */
  nap: DockNap | null;
  /** The session ended with a nap due: when they are back on the dock she curls up in the bed for a good while. */
  napWant: boolean;
  /** Ms since the player last did something (only counts while idle/waiting). */
  idleMs: number;
  elapsed: number;
  dog: Actor & {
    shape: DogShape;
    /** Time in the current reaction, and which one. */
    reaction: 'none' | 'perk' | 'stand' | 'spin' | 'sit' | 'hop';
    reactMs: number;
    /** Time since the last tail wag started; wagMs > 0 means wagging. */
    wagMs: number;
    nextWagIn: number;
    petMs: number;
    hop: number;
    /** How long and how high the current 'hop' reaction goes. */
    hopTotalMs: number;
    /** How long the 'spin' reaction lasts (the hooked cheer is short, the first-trophy zoomies long). */
    spinTotalMs: number;
    hopHeight: number;
    /** Dock rest time since last reaction (to lie back down). */
    restMs: number;
    sleeping: boolean;
  };
  paj: Actor & {
    shape: PajShape;
    reactMs: number;
    nextSipIn: number;
    /** How many sips he has started (every POUR_EVERY-th starts with a pour), and whether the one under way pours. */
    sips: number;
    sipPour: boolean;
    /** How much longer he stays in the walk frame after he last moved (ms): a standing man never walks in place. */
    walkHoldMs: number;
    /** Where he was WALK_WINDOW_MS ago at most (and for how long): the yardstick for "is he really walking". */
    walkAnchor: Point & { ms: number };
    /** Distance walked, in pixels: drives the walk cycle so his feet match his speed. */
    walkDist: number;
    /** Time left clapping (alternating the cheer and sit frames). */
    clapMs: number;
    /** How long this clap started with (a big moment claps longer). */
    clapTotalMs: number;
  };
  stick: Stick;
  /** What Pajkel is saying right now, or null. Only one at a time: a new line replaces the old. */
  bubble: Bubble | null;
  /** Sticks lying on the grass (old ones and the spare), drawn by the view; cleared when they go back to the dock. */
  sticks: GroundStick[];
  /** Chance that a round ends with her giving the stick back (a dev flag raises it). */
  giveBackChance: number;
  /** Fetch rounds finished since the game started (slice 26: the scene counts the rises for the Stick Museum). */
  roundsDone: number;
  play: PlayState;
  /** The pebble outing (mode 'shore', slice 26b). */
  shore: ShoreState;
  /** Tending the grill (mode 'grill', slice 40). */
  grill: GrillState;
  /** A pebble throw asked for while he is busy walking or fetching: he comes over as soon as he can. */
  pebbleWant: PebbleThrow | null;
  /** The pebble has left his hand: the scene takes it once (`takePebbleRelease`) and flies it over the water. */
  release: PebbleRelease | null;
  /** He cheers where he stands (ms left; the standing cheer frames). */
  rejoiceMs: number;
  /** Bestia's one "Woof!" (ms left). */
  woofMs: number;
  /** Feeding Bestia (slice 30): a treat was put in the bowl and she is on her way (or eating); null = not feeding. */
  feed: FeedState | null;
  /** A treat is in the bowl but this is not a calm moment for her yet: she goes as soon as it is (the end of the round, the throw, the walk). */
  feedWant: boolean;
  /** Treats she has finished eating since the game started (the scene counts the rises: the heart, the day's count, the cozy bonus). */
  fedCount: number;
  /** Lures she has dropped by Alex since the game started (slice 32; the scene counts the rises and gives the lure back). */
  lureBrought: number;
  /** Morning finds she has set down (slice 62a; the scene counts the rises). */
  findBrought: number;
}

/** One throw of a pebble, as the stones were tapped or swiped (see core/skipping.ts `throwFor`). */
export interface PebbleThrow {
  skips: number;
  /** Sideways drift of the flight, -1..1. */
  side: number;
  /** A fast swipe: a longer crouch. */
  big: boolean;
}

export interface PebbleRelease extends PebbleThrow {
  /** Where the pebble leaves his hand (screen px). */
  from: Point;
}

/**
 * The pebble outing (slice 26b): he walks to the stones (`walk`), picks one up (`pick`), turns to the water and winds up (`windUp`, longer when
 * `big`), flicks it sideways (`flick`, the pebble leaves his hand), watches it skip (`watch`, until the scene says where it sank), reacts
 * (`react`) and waits for another tap (`idle`); after `idleBackMs` of nothing he walks back to his chair.
 */
export type ShorePhase = 'walk' | 'pick' | 'windUp' | 'flick' | 'watch' | 'react' | 'idle';

export interface ShoreState {
  phase: ShorePhase;
  phaseMs: number;
  /** The throw in hand (or about to be), and the next one asked for while his hands were busy. */
  cur: PebbleThrow | null;
  next: PebbleThrow | null;
  /** Ms at the stones with nothing to do. */
  idleMs: number;
  /** She cast (or hooked): once the throw in hand is done he walks back. */
  leave: boolean;
  /** How long this reaction lasts. */
  reactTotalMs: number;
}

/**
 * Pajkel tends the grill while a dish cooks on it (slice 40, mode 'grill'): he walks over (`walk`) and stands beside it (`tend`) until the scene says
 * it is done (`CompanionContext.grill` goes false), then walks back to his chair. Bestia trots over and sits beside him when she is free (`dogGoes`);
 * asleep or curled in her bed she stays where she is.
 */
export interface GrillState {
  phase: 'walk' | 'tend';
  phaseMs: number;
  dogGoes: boolean;
}

function newGrill(): GrillState {
  return { phase: 'walk', phaseMs: 0, dogGoes: false };
}

export const GRILL_TUNING = {
  walkSpeed: 62,
  /** How long he looks at the grill before he turns a little to the water, and back (a calm to-and-fro while he waits). */
  turnEveryMs: 2600,
};

function newShore(): ShoreState {
  return { phase: 'walk', phaseMs: 0, cur: null, next: null, idleMs: 0, leave: false, reactTotalMs: 0 };
}

export const SHORE_TUNING = {
  /** His feet at the stones and Bestia beside him: the Quiet Lake values (the place's own are `spots.companions.shore`). */
  stand: QL.companions.shore!.stand,
  dogSit: QL.companions.shore!.dogSit,
  walkSpeed: 62,
  /** The pick-up: a bend to the stones. */
  pickMs: 700,
  /** Wind-up of an ordinary throw, and of a big one (a long crouch, then the arm back). */
  windUpMs: 380,
  windUpBigMs: 1100,
  /** The crouch part of a big wind-up. */
  crouchMs: 600,
  flickMs: 240,
  /** The pebble leaves his hand this far into the flick, from this far in front of his feet and this high. */
  releaseMs: 90,
  hand: { dx: 13, dy: -22 },
  /** If the scene never says where the pebble sank he looks away after this long. */
  watchMaxMs: 4500,
  reactMs: 900,
  reactFiveMs: 2400,
  /** With nothing to do he walks back to his chair after this long. */
  idleBackMs: 5000,
  woofMs: 800,
  /** Odds that a lesser throw gets a small word. */
  lowLineOdds: 0.35,
  midLineOdds: 0.5,
};

export interface PlayState {
  phase: PlayPhase;
  phaseMs: number;
  /** Rounds played since the last spin. */
  fetches: number;
  target: Point;
  /** Which way the dog faced when the spin began. */
  spinFace: 1 | -1;
  /** Throw phase: the target is picked / the stick has left his hand. */
  targeted: boolean;
  thrown: boolean;
  /** This round she brings it back (decided when she picks the stick up). */
  giveBack: boolean;
  /** This round is the last before the happy spin. */
  finalRound: boolean;
  /** The chase: how long it lasts, ms of slow-down left (a near miss) and until the next one. */
  chaseMs: number;
  nearMs: number;
  nearIn: number;
  /** The dodge hop. */
  hopFrom: Point;
  hopTo: Point;
  /** Which side of the spare stick he stands on (-1 left, 1 right), so his reach lands on it. */
  stickSide: 1 | -1;
  /** A stick she tapped mid-round (slice 26): he throws it as soon as the round is over. */
  queued: GroundStick | null;
  /** Where they go once the round in progress is over (slice 26b): back to the dock after a cast, or over to the stones after a tap on them. */
  after: 'none' | 'dock' | 'stones';
  /** The chase: which way round him she slides while he blocks her way (0 = not blocked). */
  slide: 1 | -1 | 0;
}

function newPlay(): PlayState {
  return {
    phase: 'throw',
    phaseMs: 0,
    fetches: 0,
    target: { x: 250, y: 540 },
    spinFace: 1,
    targeted: false,
    thrown: false,
    giveBack: false,
    finalRound: false,
    chaseMs: 0,
    nearMs: 0,
    nearIn: 0,
    hopFrom: { x: 0, y: 0 },
    hopTo: { x: 0, y: 0 },
    stickSide: 1,
    queued: null,
    after: 'none',
    slide: 0,
  };
}

export interface CompanionContext {
  /** FishingState['kind'] */
  fishing: string;
  night: boolean;
  /** Bestia's camp bed is owned (slice 27): she may nap in it after a play session. */
  bed?: boolean;
  /** The campfire is owned: Pajkel keeps off its spot so his head never covers the flames. */
  fire?: boolean;
  /** A dish is cooking on the grill (slice 40): Pajkel goes and stands by it until it is done. */
  grill?: boolean;
}

/** The campfire's feet (art/campLayout.ts FIRE_FEET) and the zone below it where his head would cover the flames, and where he is nudged to (Quiet Lake). */
export const FIRE_SPOT: Point = QL.camp.fire;
export const FIRE_KEEP_OFF = QL.companions.fireKeepOff;

/** Is `p` (feet) where Pajkel's head would hide the fire (at this place; Quiet Lake by default)? */
export const coversFire = (p: Point, spots: Spots = QL): boolean => {
  const fire = spots.camp.fire;
  const k = spots.companions.fireKeepOff;
  return Math.abs(p.x - fire.x) < k.halfW && p.y > fire.y - 4 && p.y < fire.y + k.below;
};

/** Moves him sideways (at most `stepPx`) towards the clear spot right of the fire while he stands where he would cover it. */
export function nudgeOffFire(p: Point, stepPx: number, spots: Spots = QL): void {
  if (!coversFire(p, spots)) return;
  p.x = Math.min(spots.companions.fireKeepOff.standX, p.x + stepPx);
}

const rand = (rng: Rng, a: number, b: number) => a + rng() * (b - a);

export function createCompanions(rng: Rng = Math.random, spots: Spots = QL): Companions {
  const home = spots.companions;
  return {
    spots,
    mode: 'dock',
    bed: null,
    bedOwned: false,
    nap: null,
    napWant: false,
    idleMs: 0,
    elapsed: 0,
    dog: {
      ...home.dog,
      face: 1,
      path: [],
      shape: 'lie',
      reaction: 'none',
      reactMs: 0,
      wagMs: 0,
      nextWagIn: rand(rng, 2000, 4500),
      petMs: 0,
      hop: 0,
      hopTotalMs: HOP_MS,
      spinTotalMs: REACT_SPIN_MS,
      hopHeight: 7,
      restMs: 0,
      sleeping: false,
    },
    paj: { ...home.paj, face: 1, path: [], shape: 'sit', reactMs: 0, nextSipIn: rand(rng, 6000, 11000), sips: 0, sipPour: false, walkHoldMs: 0, walkAnchor: { x: home.paj.x, y: home.paj.y, ms: 0 }, walkDist: 0, clapMs: 0, clapTotalMs: CLAP_MS },
    stick: { x: 0, y: 0, state: 'hidden', variant: 0 },
    bubble: null,
    sticks: [],
    giveBackChance: PLAY_TUNING.giveBackChance,
    roundsDone: 0,
    play: newPlay(),
    shore: newShore(),
    grill: newGrill(),
    pebbleWant: null,
    release: null,
    rejoiceMs: 0,
    woofMs: 0,
    feed: null,
    feedWant: false,
    fedCount: 0,
    lureBrought: 0,
    findBrought: 0,
  };
}

/**
 * A place change: the family takes the new ground and starts over on its landing (chair, no sticks, no bedtime or outing in progress).
 * The scene normally restarts on a place change and builds fresh companions; this is the same thing for a live one.
 */
export function setCompanionSpots(s: Companions, spots: Spots): void {
  s.spots = spots;
  s.mode = 'dock';
  s.bed = null;
  s.nap = null;
  s.napWant = false;
  s.sticks = [];
  s.stick.state = 'hidden';
  s.play = newPlay();
  s.shore = newShore();
  s.grill = newGrill();
  s.pebbleWant = null;
  s.release = null;
  s.feed = null;
  s.feedWant = false;
  s.play.after = 'none';
  const home = spots.companions;
  Object.assign(s.paj, home.paj, { shape: 'sit', face: 1, path: [] });
  Object.assign(s.dog, home.dog, { shape: 'lie', face: 1, path: [], reaction: 'none', hop: 0, wagMs: 0 });
}

// ---- Player-facing hooks ----------------------------------------------------------------

/** Phases of a fetch round in progress: the throw, her bringing it, the tease, the dodge and the chase. The round is over once it is counted (`giveUp`, `drop`). */
const ROUND_PHASES: readonly PlayPhase[] = ['throw', 'bring', 'tease', 'dodge', 'keepAway'];
/** How long he shrugs / says thanks at the end of a round before the family moves on (slice 26b). */
const ROUND_END_MS = 600;

/**
 * A player press (a cast, a hook): the family heads back to the dock (slice 26b: without breaking things up).
 * A fetch round in progress is played to its end first (she brings the stick back or keeps it), then they walk back; between rounds they go at once.
 * At the stones he finishes the throw in hand and then walks back; with nothing in hand he goes at once.
 */
export function companionPress(s: Companions, fishing = 'idle'): void {
  s.idleMs = 0;
  // Mid-meal (slice 30) she finishes first, then the family goes back as this press asks.
  if (s.feed) {
    s.feed.press = fishing;
    return;
  }
  // The hook press (and any press in the fight or on the catch card) does not send him back from the stones: he stays, cheers, and goes when it is over.
  if (s.mode === 'shore' && (fishing === 'bite' || fishing === 'fighting' || fishing === 'caught')) return;
  s.pebbleWant = null;
  if (s.mode === 'leaving') beginReturn(s);
  else if (s.mode === 'play') {
    if (ROUND_PHASES.includes(s.play.phase)) s.play.after = 'dock';
    else beginReturn(s);
  } else if (s.mode === 'shore') {
    const sh = s.shore;
    sh.next = null;
    if (sh.phase === 'walk' || sh.phase === 'idle') beginReturn(s);
    else sh.leave = true;
  }
}

/** What the stones do for a tap while fishing is in `fishing`: only while she is idle, casting, waiting or has a bite (never in a fight or the show-off). */
export const pebblesAllowed = (fishing: string): boolean => fishing === 'idle' || fishing === 'waiting' || fishing === 'casting' || fishing === 'bite';

/**
 * A tap or swipe on the stones (slice 26b). Pajkel does the throwing:
 *  - in his chair: he gets up and walks over ('started');
 *  - at the stones: another throw ('started' when his hands are free, 'queued' when he is mid-throw);
 *  - fetching or walking: he finishes that first and comes over, with "One sec!" ('queued');
 *  - asleep, in the car, walking to bed, or the fishing is mid-cast / fight: nothing ('no').
 */
export function pebbleRequest(s: Companions, t: PebbleThrow, fishing: string): 'started' | 'queued' | 'no' {
  if (!pebblesAllowed(fishing) || !cs(s).shore) return 'no'; // no stones at this place: nothing to throw
  if (s.mode === 'bed' || s.mode === 'grill' || s.feed) return 'no'; // at the grill (slice 40) his hands are busy
  s.idleMs = 0;
  if (s.mode === 'dock') {
    beginShore(s, t);
    return 'started';
  }
  if (s.mode === 'shore') {
    const sh = s.shore;
    sh.leave = false;
    sh.idleMs = 0;
    if (sh.phase === 'walk') {
      sh.cur = t;
      return 'started';
    }
    if (sh.phase === 'idle') {
      startThrow(s, t);
      return 'started';
    }
    sh.next = t;
    return 'queued';
  }
  // Busy elsewhere: remember the throw, say so, come as soon as this is done.
  if (s.pebbleWant === null) pajSay(s, ONE_SEC_LINE);
  s.pebbleWant = t;
  if (s.mode === 'play') s.play.after = 'stones';
  return 'queued';
}

/** The scene takes the pebble that has just left his hand (once). */
export function takePebbleRelease(s: Companions): PebbleRelease | null {
  const r = s.release;
  s.release = null;
  return r;
}

/**
 * The pebble sank (the scene counts the skips): he reacts. 5 skips: he cheers, "Five! Did you see that?", Bestia barks once. Returns whether it was a five
 * (the scene makes Alex glance over). Only while he is at the stones watching it does it change anything on his side.
 */
export function pebbleLanded(s: Companions, skips: number, rng: Rng = Math.random): { five: boolean } {
  const five = skips >= 5;
  const sh = s.shore;
  if (s.mode !== 'shore' || sh.phase !== 'watch') return { five };
  const T = SHORE_TUNING;
  sh.phase = 'react';
  sh.phaseMs = 0;
  sh.reactTotalMs = five ? T.reactFiveMs : T.reactMs;
  if (five) {
    s.rejoiceMs = T.reactFiveMs;
    pajSay(s, pickLine(SKIP_FIVE_LINES, rng));
    s.woofMs = T.woofMs;
  } else if (skips >= 3) {
    s.rejoiceMs = 700;
    if (rng() < T.midLineOdds) pajSay(s, pickLine(SKIP_MID_LINES, rng));
  } else if (rng() < T.lowLineOdds) pajSay(s, pickLine(SKIP_LOW_LINES, rng));
  return { five };
}

/** `big` (a new species or record) makes the catch reaction longer and bigger. */
export function companionEvent(s: Companions, e: GameEventKind, big = false): void {
  const d = s.dog;
  s.idleMs = 0;
  if (s.mode !== 'dock') {
    // Away from the chair (fetching, at the stones): a hook or a catch is cheered from where he stands (slice 26b).
    if (e === 'hooked') s.rejoiceMs = Math.max(s.rejoiceMs, 1800);
    else if (e === 'fishCaught') s.rejoiceMs = Math.max(s.rejoiceMs, big ? 3000 : 2000);
    // Nothing more is thrown at the stones once the fish is on.
    if (e === 'hooked') {
      s.pebbleWant = null;
      if (s.mode === 'shore') s.shore.next = null;
    }
    return;
  }
  d.sleeping = false;
  d.restMs = 0;
  s.nap = null;
  if (e === 'nibble') {
    if (d.reaction === 'none') setReaction(s, 'perk');
  } else if (e === 'bite') {
    setReaction(s, 'stand');
    s.paj.shape = 'look';
    s.paj.reactMs = 0;
  } else if (e === 'hooked') {
    setReaction(s, 'spin');
    d.spinTotalMs = REACT_SPIN_MS;
    s.paj.shape = 'cheer';
    s.paj.reactMs = 0;
  } else if (e === 'fishEscaped') {
    setReaction(s, 'sit');
    if (s.paj.shape === 'look' || s.paj.shape === 'cheer') s.paj.shape = 'sit';
  } else if (e === 'fishCaught') {
    setReaction(s, 'hop');
    d.hopTotalMs = big ? HOP_BIG_MS : HOP_MS;
    d.hopHeight = big ? 12 : 7;
    s.paj.clapTotalMs = big ? CLAP_BIG_MS : CLAP_MS;
    s.paj.clapMs = s.paj.clapTotalMs;
    s.paj.shape = 'cheer';
    s.paj.reactMs = 0;
  } else if (e === 'fishLost') {
    setReaction(s, 'sit');
    s.paj.clapMs = 0;
    s.paj.shape = 'look';
    s.paj.reactMs = 0;
  }
}

/** The first catch of a rare trophy fish (slice 23d): after the catch reaction, Bestia does her happy spin for a long time and Pajkel keeps cheering. */
export function trophyCheer(s: Companions): void {
  if (s.mode !== 'dock') return;
  const d = s.dog;
  d.sleeping = false;
  d.restMs = 0;
  s.nap = null;
  setReaction(s, 'spin');
  d.spinTotalMs = REACT_SPIN_TROPHY_MS;
  s.paj.clapTotalMs = Math.max(s.paj.clapTotalMs, CLAP_BIG_MS);
  s.paj.clapMs = s.paj.clapTotalMs;
  s.paj.shape = 'cheer';
  s.paj.reactMs = 0;
}

/** Pajkel says something: a bubble over his head for BUBBLE_MS. A new line replaces the one showing. */
export function pajSay(s: Companions, text: string): void {
  s.bubble = { text, ageMs: 0 };
}

/** The bubble's opacity: 1, fading to 0 over its last BUBBLE_FADE_MS; 0 when there is none. */
export function bubbleAlpha(b: Bubble | null): number {
  if (!b) return 0;
  return Math.max(0, Math.min(1, (BUBBLE_MS - b.ageMs) / BUBBLE_FADE_MS));
}

/** The last lines said from each pool (by the list itself), so the same joke is not told twice in a row. */
const RECENT_LINES = new WeakMap<readonly string[], string[]>();
/** A pool longer than this avoids its last `LINE_MEMORY` lines. */
const LINE_MEMORY = 2;

/** Forgets what was said (tests, and a fresh session). */
export function resetLineMemory(lines?: readonly string[]): void {
  if (lines) RECENT_LINES.delete(lines);
}

/**
 * A random line from a list (a list of one gives that line; an empty list gives ''). A pool of more than 2 lines never gives either of the
 * last 2 lines it gave (the memory is per list, so the same `readonly string[]` constant must be passed each time); the rng stays the only source of chance.
 */
export function pickLine(lines: readonly string[], rng: Rng = Math.random): string {
  if (lines.length === 0) return '';
  const recent = lines.length > LINE_MEMORY ? RECENT_LINES.get(lines) ?? [] : [];
  const pool = recent.length > 0 ? lines.filter((l) => !recent.includes(l)) : lines;
  const choices = pool.length > 0 ? pool : lines;
  const line = choices[Math.min(choices.length - 1, Math.floor(rng() * choices.length))];
  if (lines.length > LINE_MEMORY) RECENT_LINES.set(lines, [...recent, line].slice(-LINE_MEMORY));
  return line;
}

/** Pet the dog. Returns true when it happened (the scene shows the heart). */
export function petDog(s: Companions): boolean {
  // A pet wakes her from her nap in the bed: she lifts her head and wags, then lies in it again.
  if (s.nap && s.nap.phase !== 'wake') {
    s.nap = { ...s.nap, phase: 'wake', phaseMs: 0, wakeMs: NAP_TUNING.wakePetMs };
    s.dog.shape = 'lie';
  }
  s.dog.petMs = 1600;
  s.dog.wagMs = 1;
  s.dog.sleeping = false;
  s.idleMs = 0;
  if (s.mode === 'dock' && (s.dog.shape === 'sleep' || s.dog.shape === 'curl') && !s.nap) s.dog.shape = 'lie';
  return true;
}

/** Dev helper: jump straight into the play-on-the-grass state. */
export function startPlayNow(s: Companions): void {
  s.mode = 'play';
  Object.assign(s.paj, cs(s).playPaj, { shape: 'stand', path: [], face: 1 });
  Object.assign(s.dog, cs(s).playDog, { shape: 'sit', path: [], face: 1, reaction: 'none' });
  s.play = newPlay();
  s.sticks = [];
  s.stick.state = 'hidden';
  s.feed = null;
}

function beginBed(s: Companions, kind: BedKind, phase: BedPhase): BedState {
  s.mode = 'bed';
  s.nap = null;
  s.napWant = false;
  s.stick.state = 'hidden';
  s.sticks = [];
  s.dog.reaction = 'none';
  s.dog.hop = 0;
  s.dog.wagMs = 0;
  s.dog.sleeping = false;
  s.dog.path = [];
  s.paj.path = [];
  s.idleMs = 0;
  s.pebbleWant = null;
  s.release = null;
  s.rejoiceMs = 0;
  s.woofMs = 0;
  s.feed = null;
  s.feedWant = false;
  s.shore = newShore();
  s.grill = newGrill();
  s.bed = { kind, phase, phaseMs: 0, carried: false, pajA: 1, dogA: 1, door: false, light: false };
  return s.bed;
}

/** Still on the planks (not yet on the grass)? */
const onDock = (s: Companions, a: Point) => a.y < cs(s).grassY;

/**
 * 02:00: Pajkel says `line`, calls Bestia, she runs off, he chases and carries her to the car. It
 * starts from wherever they are (on the dock, walking back, or playing on the grass).
 */
export function startBedtime(s: Companions, line: string): void {
  const fromDock = (s.mode === 'dock' || s.mode === 'returning') && onDock(s, s.paj);
  beginBed(s, 'night', 'say');
  s.paj.shape = fromDock ? 'sit' : 'stand';
  s.dog.shape = fromDock ? 'lie' : 'sit';
  pajSay(s, line);
}

/** A nap: Pajkel and Bestia walk to the car (no chase). Only from the dock. */
export function startNap(s: Companions): boolean {
  if (s.mode !== 'dock') return false;
  beginBed(s, 'nap', 'walk');
  s.paj.shape = 'walk';
  s.dog.shape = 'run';
  s.paj.path = [...pajDown(s), cs(s).carStand].map((p) => ({ ...p }));
  s.dog.path = [...dogDown(s), cs(s).carDog].map((p) => ({ ...p }));
  return true;
}

/** Start the game with them already asleep in the car. */
export function startInCar(s: Companions): void {
  const b = beginBed(s, 'night', 'asleep');
  b.pajA = 0;
  b.dogA = 0;
  s.paj.shape = 'stand';
  s.dog.shape = 'sit';
}

/** They are inside the car, asleep (a tap on the car then makes a "Zzz..."). */
export const isInCar = (s: Companions): boolean => s.mode === 'bed' && s.bed?.phase === 'asleep';

/** Wake them: they step out of the car and walk back to the dock. Does nothing unless they are asleep. */
export function wakeUp(s: Companions): void {
  const b = s.bed;
  if (s.mode !== 'bed' || !b || b.phase !== 'asleep') return;
  b.phase = 'exitOpen';
  b.phaseMs = 0;
  b.carried = false;
  b.door = true;
  b.pajA = 0;
  b.dogA = 0;
  Object.assign(s.paj, cs(s).carStand, { shape: 'stand', face: 1, path: [] });
  Object.assign(s.dog, cs(s).carDog, { shape: 'sit', face: 1, path: [], reaction: 'none' });
}

/** Which picture of the car to draw. */
export function carVariant(s: Companions): 'closed' | 'open' | 'light' {
  const b = s.bed;
  if (s.mode !== 'bed' || !b) return 'closed';
  return b.door ? 'open' : b.light ? 'light' : 'closed';
}

/** Whether each can be seen on the grass or dock (and so tapped). */
export const pajVisible = (s: Companions): boolean => s.mode !== 'bed' || (s.bed?.pajA ?? 1) > 0.01;
export const dogVisible = (s: Companions): boolean => s.mode !== 'bed' || (!s.bed?.carried && (s.bed?.dogA ?? 1) > 0.01);

/** The camp chair stands empty (the thermos beside it) whenever he is not sitting in it: away, or in the car. */
export const chairEmpty = (s: Companions): boolean => !(isSeatedShape(s.paj.shape) && (s.mode === 'dock' || (s.mode === 'bed' && s.bed?.phase === 'say')));

/** True while Pajkel's arms are up high in the stretch (else out). */
export function pajStretchHigh(s: Companions): boolean {
  const t = s.bed?.phaseMs ?? 0;
  return t >= BED_TUNING.stretchUpFromMs && t < BED_TUNING.stretchUpToMs;
}

function setReaction(s: Companions, r: Companions['dog']['reaction']): void {
  s.dog.reaction = r;
  s.dog.reactMs = 0;
}

/** Leaving the grass: every stick on it fades out over fadeOutMs instead of popping away; the one in her mouth is dropped. */
function clearGrass(s: Companions): void {
  if (s.stick.state === 'carried') dropCarried(s);
  else if (s.stick.state === 'ground') layStick(s, clampArea(s, s.stick), 'old', s.stick.variant);
  s.stick.state = 'hidden';
  for (const g of s.sticks) if (g.fadeMs === null) g.fadeMs = STICK_TUNING.fadeOutMs;
  s.play.after = 'none';
  s.pebbleWant = null;
}

function beginReturn(s: Companions): void {
  s.mode = 'returning';
  clearGrass(s);
  s.paj.path = [{ x: pajDown(s)[1].x, y: pajDown(s)[1].y }, pajDown(s)[0], cs(s).paj];
  s.dog.path = [dogDown(s)[1], dogDown(s)[0], cs(s).dog];
  s.dog.reaction = 'none';
  s.dog.hop = 0;
  s.dog.wagMs = 0;
  s.paj.shape = 'walk';
  s.dog.shape = 'run';
}

/** Goes to the stones with `t` as the throw to make (from the chair, or from the grass), Bestia trotting after him. */
function beginShore(s: Companions, t: PebbleThrow | null): void {
  const sp = cs(s).shore;
  if (!sp) return; // a place without stones never gets here (pebbleRequest says no); never walk to nowhere
  const fromDock = s.mode === 'dock';
  s.mode = 'shore';
  s.nap = null;
  s.napWant = false;
  clearGrass(s);
  s.shore = { ...newShore(), cur: t };
  const p = s.paj;
  const d = s.dog;
  // From the chair: down the planks, then along the front of the dock; from the grass: up to the same line first (clear of the campfire).
  p.path = fromDock ? [pajDown(s)[0], { ...sp.pajDockVia }, { ...sp.stand }] : [...(p.y > sp.pajLane.belowY ? [{ x: Math.max(p.x, sp.pajLane.minX), y: sp.pajLane.y }] : []), { ...sp.stand }];
  d.path = fromDock ? [dogDown(s)[0], { ...sp.dogDockVia }, { ...sp.dogSit }] : [{ ...sp.dogVia }, { ...sp.dogSit }];
  p.shape = 'walk';
  d.shape = 'run';
  d.reaction = 'none';
  d.hop = 0;
  d.wagMs = 0;
  d.sleeping = false;
  d.restMs = 0;
}

/** At the stones with free hands: he bends for a pebble. */
function startThrow(s: Companions, t: PebbleThrow): void {
  const sh = s.shore;
  sh.cur = t;
  sh.next = null;
  sh.idleMs = 0;
  sh.phase = 'pick';
  sh.phaseMs = 0;
  s.paj.face = 1;
}

function beginLeave(s: Companions): void {
  s.mode = 'leaving';
  s.nap = null;
  s.napWant = false;
  s.paj.shape = 'walk';
  s.dog.shape = 'run';
  s.dog.reaction = 'none';
  s.paj.path = [...pajDown(s), cs(s).playPaj].map((p) => ({ ...p }));
  s.dog.path = [...dogDown(s), cs(s).playDog].map((p) => ({ ...p }));
}

// ---- Movement -----------------------------------------------------------------------------

/** Moves `a` along its path; returns true when the path is finished. */
function follow(a: Actor, speed: number, dtMs: number): boolean {
  a.pace = speed;
  let budget = (speed * dtMs) / 1000;
  while (a.path.length > 0 && budget > 0) {
    const t = a.path[0];
    const dx = t.x - a.x;
    const dy = t.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.6) a.face = dx > 0 ? 1 : -1;
    if (dist <= budget) {
      a.x = t.x;
      a.y = t.y;
      budget -= dist;
      a.path.shift();
    } else {
      a.x += (dx / dist) * budget;
      a.y += (dy / dist) * budget;
      budget = 0;
    }
  }
  return a.path.length === 0;
}

/** Walks `a` straight at `target`, stopping `stopAt` px short; returns true when it is there. */
function pursue(a: Actor, target: Point, speed: number, dtMs: number, stopAt: number): boolean {
  a.pace = speed;
  const dx = target.x - a.x;
  const dy = target.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (Math.abs(dx) > 0.6) a.face = dx > 0 ? 1 : -1;
  if (dist <= stopAt) return true;
  const step = Math.min(dist - stopAt, (speed * dtMs) / 1000);
  a.x += (dx / dist) * step;
  a.y += (dy / dist) * step;
  return dist - step <= stopAt;
}

/** A playful run on the grass: right, left, right, then in towards the car. */
function zigzag(s: Companions, from: Point, rng: Rng): Point[] {
  const pts: Point[] = [];
  const z = cs(s).zigzag;
  let right = from.x < z.midX;
  for (let i = 0; i < 3; i++) {
    pts.push({ x: right ? rand(rng, z.rightX[0], z.rightX[1]) : rand(rng, z.leftX[0], z.leftX[1]), y: rand(rng, z.y[0], z.y[1]) });
    right = !right;
  }
  pts.push({ x: rand(rng, z.homeX[0], z.homeX[1]), y: rand(rng, z.homeY[0], z.homeY[1]) });
  return pts;
}

// ---- Tick ----------------------------------------------------------------------------------

export function tickCompanions(s: Companions, dtMs: number, ctx: CompanionContext, rng: Rng = Math.random): void {
  s.elapsed += dtMs;
  s.bedOwned = ctx.bed === true;
  const pajFrom = { x: s.paj.x, y: s.paj.y };
  const waiting = ctx.fishing === 'idle' || ctx.fishing === 'waiting';
  if (!waiting) s.idleMs = 0;
  else s.idleMs += dtMs;

  if (s.dog.petMs > 0) s.dog.petMs = Math.max(0, s.dog.petMs - dtMs);
  tickSticks(s, dtMs);
  if (s.bubble) s.bubble = s.bubble.ageMs + dtMs >= BUBBLE_MS ? null : { ...s.bubble, ageMs: s.bubble.ageMs + dtMs };

  if (s.mode === 'dock') {
    tickDock(s, dtMs, ctx, rng);
    if (ctx.grill && grillStartable(s)) beginGrill(s);
    else if (s.idleMs >= IDLE_BEFORE_PLAY_MS && waiting && !s.feed && !s.feedWant) beginLeave(s);
  } else if (s.mode === 'leaving') {
    const pDone = follow(s.paj, PAJ_WALK_SPEED, dtMs);
    const dDone = follow(s.dog, DOG_RUN_SPEED * 0.55, dtMs);
    s.dog.shape = s.dog.path.length > 0 ? 'run' : 'sit';
    if (pDone) s.paj.shape = 'stand';
    if (pDone && dDone) {
      s.mode = 'play';
      s.play = newPlay();
      s.sticks = [];
      // The stones were tapped on the way: he does not even start a round.
      if (s.pebbleWant) beginShore(s, s.pebbleWant);
    }
  } else if (s.mode === 'play') {
    if (!s.feed) tickPlay(s, dtMs, ctx, rng); // mid-meal he waits where he stands (slice 30)
    if (s.mode === 'play' && ctx.grill && !s.feed && FEED_PLAY_PHASES.includes(s.play.phase) && grillStartable(s)) beginGrill(s);
  } else if (s.mode === 'shore') {
    if (!s.feed) tickShore(s, dtMs, ctx, rng);
  } else if (s.mode === 'grill') {
    tickGrill(s, dtMs, ctx);
  } else if (s.mode === 'bed') {
    tickBed(s, dtMs, rng);
  } else {
    const pDone = follow(s.paj, PAJ_RUN_SPEED, dtMs);
    const dDone = follow(s.dog, DOG_RUN_SPEED, dtMs);
    s.paj.shape = pDone ? 'sit' : 'walk';
    s.dog.shape = dDone ? 'sit' : 'run';
    if (pDone) {
      s.paj.face = 1;
      s.paj.x = cs(s).paj.x;
      s.paj.y = cs(s).paj.y;
    }
    if (dDone) s.dog.face = 1;
    if (pDone && dDone) {
      s.mode = 'dock';
      s.dog.restMs = 0;
      s.dog.reaction = 'sit';
      s.dog.reactMs = 0;
      s.idleMs = 0;
      if (s.bedOwned) settleInBed(s, rng, s.napWant && !ctx.night);
      s.napWant = false;
      // The stones were tapped on the way back: straight off again, no sitting down in between.
      if (s.pebbleWant) beginShore(s, s.pebbleWant);
    }
  }
  if (s.feed) tickFeed(s, dtMs);
  else if (s.feedWant && feedStartable(s, ctx)) startFeed(s);
  if (s.woofMs > 0) s.woofMs = Math.max(0, s.woofMs - dtMs);
  if (s.rejoiceMs > 0) {
    s.rejoiceMs = Math.max(0, s.rejoiceMs - dtMs);
    // Standing still (fetch, the stones): the arms go up. Walking, throwing and bending are left alone.
    if (s.paj.shape === 'stand' && (s.mode === 'play' || s.mode === 'shore' || s.mode === 'leaving')) s.paj.shape = 'rejoice';
  }
  s.paj.walkDist += Math.hypot(s.paj.x - pajFrom.x, s.paj.y - pajFrom.y);
}

/** Can he go to the grill now: nothing is going on in his hands (a meal, a pebble throw, a fetch round, bedtime)? */
function grillStartable(s: Companions): boolean {
  return (s.mode === 'dock' || s.mode === 'play') && !s.feed && !s.feedWant && s.pebbleWant === null;
}

/** He walks to the grill, from the chair (down the planks) or from the lawn; Bestia comes along when she is free. */
function beginGrill(s: Companions): void {
  const g = cs(s).grill;
  const fromDock = s.mode === 'dock';
  const dogGoes = !(s.nap !== null || s.dog.sleeping || s.dog.shape === 'sleep' || s.dog.shape === 'curl');
  s.mode = 'grill';
  s.nap = dogGoes ? null : s.nap;
  s.napWant = false;
  clearGrass(s);
  s.grill = { phase: 'walk', phaseMs: 0, dogGoes };
  const p = s.paj;
  const d = s.dog;
  p.path = fromDock ? [{ ...pajDown(s)[0] }, { ...pajDown(s)[1] }, { ...g.stand }] : [{ ...g.stand }];
  p.shape = 'walk';
  if (dogGoes) {
    d.path = fromDock ? [{ ...dogDown(s)[0] }, { ...dogDown(s)[1] }, { ...g.dogSit }] : [{ ...g.dogSit }];
    d.shape = 'run';
    d.reaction = 'none';
    d.hop = 0;
    d.wagMs = 0;
    d.sleeping = false;
    d.restMs = 0;
  }
}

/** At the grill: walk over, stand beside it looking at the food, and go back when the dish is done. */
function tickGrill(s: Companions, dtMs: number, ctx: CompanionContext): void {
  const gs = s.grill;
  const p = s.paj;
  const d = s.dog;
  const g = cs(s).grill;
  gs.phaseMs += dtMs;
  if (gs.dogGoes) {
    const dDone = follow(d, DOG_RUN_SPEED * 0.7, dtMs);
    d.hop = 0;
    d.shape = !dDone ? 'run' : 'sit';
    if (dDone) d.face = 1; // she sits looking up at him and the grill, which is to her right
  }
  if (gs.phase === 'walk') {
    const done = follow(p, GRILL_TUNING.walkSpeed, dtMs);
    p.shape = done ? 'stand' : 'walk';
    if (done) {
      p.x = g.stand.x;
      p.y = g.stand.y;
      gs.phase = 'tend';
      gs.phaseMs = 0;
    }
  } else {
    // He faces the grill (right) and now and then glances left at the water.
    p.shape = 'stand';
    p.face = Math.floor(gs.phaseMs / GRILL_TUNING.turnEveryMs) % 4 === 3 ? -1 : 1;
  }
  if (!ctx.grill) beginReturn(s);
}

/** The pebble outing (slice 26b): see `ShorePhase`. */
function tickShore(s: Companions, dtMs: number, ctx: CompanionContext, rng: Rng): void {
  const sh = s.shore;
  const p = s.paj;
  const d = s.dog;
  const T = SHORE_TUNING;
  sh.phaseMs += dtMs;
  const fighting = ctx.fishing === 'fighting' || ctx.fishing === 'caught';
  // Bestia trots over and sits beside him, looking at the water; a woof is a small hop.
  const dDone = follow(d, DOG_RUN_SPEED * 0.7, dtMs);
  d.hop = s.woofMs > 0 ? Math.abs(Math.sin(s.woofMs / 90)) * 2 : 0;
  d.shape = !dDone ? 'run' : s.woofMs > 0 ? 'stand' : 'sit';
  if (dDone) d.face = -1; // sits turned left, toward him and the pebbles
  const go = (phase: ShorePhase) => {
    sh.phase = phase;
    sh.phaseMs = 0;
  };
  switch (sh.phase) {
    case 'walk': {
      const done = follow(p, T.walkSpeed, dtMs);
      p.shape = done ? 'stand' : 'walk';
      if (done) {
        if (sh.cur) startThrow(s, sh.cur);
        else {
          p.face = -1;
          go('idle');
        }
      }
      break;
    }
    case 'pick': {
      // A short crouch to the stones at his left: hand down, then a stone up.
      p.shape = sh.phaseMs < T.pickMs * 0.55 ? 'pick' : 'pickUp';
      p.face = -1;
      if (sh.phaseMs >= T.pickMs) {
        p.shape = sh.cur?.big ? 'pickUp' : 'windup';
        go('windUp');
      }
      break;
    }
    case 'windUp': {
      const big = sh.cur?.big === true;
      const total = big ? T.windUpBigMs : T.windUpMs;
      p.face = -1;
      p.shape = big && sh.phaseMs < T.crouchMs ? 'pickUp' : 'windup';
      if (sh.phaseMs >= total) {
        p.shape = 'flick';
        go('flick');
      }
      break;
    }
    case 'flick': {
      p.face = -1;
      p.shape = 'flick';
      if (sh.cur && sh.phaseMs - dtMs < T.releaseMs && sh.phaseMs >= T.releaseMs) {
        s.release = { ...sh.cur, from: { x: p.x + p.face * T.hand.dx, y: p.y + T.hand.dy } };
      }
      if (sh.phaseMs >= T.flickMs) {
        p.shape = 'stand';
        go('watch');
      }
      break;
    }
    case 'watch': {
      // Until the scene says where it sank (pebbleLanded); if it never does he gives up looking.
      p.shape = 'stand';
      if (sh.phaseMs >= T.watchMaxMs) pebbleLanded(s, sh.cur?.skips ?? 1, rng);
      break;
    }
    case 'react': {
      p.shape = 'stand';
      if (sh.phaseMs >= sh.reactTotalMs && !fighting) {
        sh.cur = null;
        if (sh.leave) {
          beginReturn(s);
        } else if (sh.next && pebblesAllowed(ctx.fishing)) {
          startThrow(s, sh.next);
        } else {
          sh.next = null;
          sh.idleMs = 0;
          go('idle');
        }
      }
      break;
    }
    case 'idle': {
      p.shape = 'stand';
      p.face = -1;
      if (!fighting) sh.idleMs += dtMs; // the walk-back timer stands still during a fight and the catch card
      if (sh.idleMs >= T.idleBackMs) beginReturn(s);
      break;
    }
  }
}

/** Back on the dock with the bed owned: she steps into it, turns round once and lies down (curled for a good while when a nap is due). */
function settleInBed(s: Companions, rng: Rng, nap: boolean): void {
  s.dog.reaction = 'none';
  s.dog.reactMs = 0;
  s.nap = { phase: 'circle', phaseMs: 0, napMs: nap ? rand(rng, NAP_TUNING.curlMs[0], NAP_TUNING.curlMs[1]) : 0, wakeMs: NAP_TUNING.wakeMs };
}

/** One tick of her bed time on the dock (dog already at the spot): turn once, curl for `napMs`, get up (lying; sleeping at night takes over by itself). */
function tickDockNap(s: Companions, dtMs: number): void {
  const n = s.nap;
  if (!n) return;
  const d = s.dog;
  n.phaseMs += dtMs;
  d.hop = 0;
  switch (n.phase) {
    case 'circle': {
      // One turn on the spot, a little hop on each flip, then down she goes.
      const slot = NAP_TUNING.circleMs / 3;
      d.shape = 'stand';
      d.face = Math.floor(n.phaseMs / slot) % 2 === 0 ? -1 : 1;
      d.hop = Math.abs(Math.sin((Math.PI * (n.phaseMs % slot)) / slot)) * 2;
      if (n.phaseMs >= NAP_TUNING.circleMs) {
        d.hop = 0;
        d.face = 1;
        d.restMs = 0;
        if (n.napMs > 0) {
          d.shape = 'curl';
          n.phase = 'curl';
          n.phaseMs = 0;
        } else {
          d.shape = 'lie'; // no nap: she just lies in it (asleep at night, by the dock rule)
          s.nap = null;
        }
      }
      break;
    }
    case 'curl':
      d.shape = 'curl';
      d.face = 1;
      d.wagMs = 0;
      if (n.phaseMs >= n.napMs) {
        n.phase = 'wake';
        n.phaseMs = 0;
        n.wakeMs = NAP_TUNING.wakeMs;
        d.shape = 'lie';
      }
      break;
    case 'wake':
      // Head up (wagging when she was petted), then she lies in the bed as before.
      d.shape = 'lie';
      d.face = 1;
      if (d.petMs > 0) d.wagMs = 1 + n.phaseMs;
      if (n.phaseMs >= n.wakeMs) {
        d.wagMs = 0;
        d.restMs = 0;
        s.nap = null;
      }
      break;
  }
}

function tickDock(s: Companions, dtMs: number, ctx: CompanionContext, rng: Rng): void {
  const d = s.dog;
  const p = s.paj;
  d.x = cs(s).dog.x;
  d.y = cs(s).dog.y;
  d.face = 1;
  p.x = cs(s).paj.x;
  p.y = cs(s).paj.y;
  p.face = 1;
  d.reactMs += dtMs;
  d.hop = 0;

  switch (d.reaction) {
    case 'perk':
      d.shape = 'lie';
      if (d.reactMs > 1500) setReaction(s, 'none');
      break;
    case 'stand':
      d.shape = 'stand';
      break;
    case 'spin':
      d.shape = 'stand';
      d.hop = Math.abs(Math.sin(d.reactMs / 130)) * 6;
      d.face = Math.floor(d.reactMs / 220) % 2 === 0 ? 1 : -1;
      if (d.reactMs > d.spinTotalMs) setReaction(s, 'sit');
      break;
    case 'hop':
      d.shape = 'stand';
      d.hop = Math.abs(Math.sin(d.reactMs / 110)) * d.hopHeight;
      if (d.reactMs > d.hopTotalMs) setReaction(s, 'sit');
      break;
    case 'sit':
      d.shape = 'sit';
      if (d.reactMs > 4000) setReaction(s, 'none');
      break;
    default:
      if (s.nap && s.bedOwned) {
        tickDockNap(s, dtMs);
        break;
      }
      s.nap = null;
      if (ctx.night && d.petMs === 0) {
        d.restMs += dtMs;
        d.sleeping = d.restMs > 1200;
      } else {
        d.restMs = 0;
        d.sleeping = false;
      }
      // In her bed she curls up for the night; on the bare deck she sleeps stretched out.
      d.shape = d.sleeping ? (s.bedOwned ? 'curl' : 'sleep') : 'lie';
  }
  // 'stand' (bite) ends when the fish is gone or hooked; the scene's events set the next reaction,
  // and a stalled bite falls back to sitting after a while.
  if (d.reaction === 'stand' && d.reactMs > 3500) setReaction(s, 'sit');

  // Tail wag.
  if (d.wagMs > 0) {
    d.wagMs += dtMs;
    if (d.wagMs > 1300 && d.petMs === 0) {
      d.wagMs = 0;
      d.nextWagIn = rand(rng, 2500, 6000);
    }
  } else if (!d.sleeping && !(s.nap && s.nap.phase === 'curl')) {
    d.nextWagIn -= dtMs;
    if (d.nextWagIn <= 0) d.wagMs = 1;
  }

  // Pajkel: breathing is the scene's job; here only reactions and the occasional sip.
  p.reactMs += dtMs;
  if (p.clapMs > 0) {
    // Clapping: the cheer and sit frames alternate quickly.
    const elapsed = p.clapTotalMs - p.clapMs;
    p.clapMs = Math.max(0, p.clapMs - dtMs);
    if (p.clapMs === 0) {
      p.shape = 'sit';
      p.reactMs = 0;
    } else {
      p.shape = Math.floor(elapsed / CLAP_FLIP_MS) % 2 === 0 ? 'cheer' : 'sit';
    }
    return;
  }
  if (p.shape === 'look' && p.reactMs > 1600) p.shape = 'sit';
  if (p.shape === 'cheer' && p.reactMs > 1900) p.shape = 'sit';
  if (isSipShape(p.shape)) {
    // A reaction (look / cheer) has already replaced the shape and ends the sip; here it just runs on.
    const f = sipFrameAt(p.reactMs, p.sipPour);
    if (f) p.shape = f;
    else {
      p.shape = 'sit';
      p.reactMs = 0;
    }
  } else if (p.shape === 'sit') {
    p.nextSipIn -= dtMs;
    if (p.nextSipIn <= 0) {
      p.sips++;
      p.sipPour = p.sips % POUR_EVERY === 0;
      p.nextSipIn = rand(rng, 8000, 14000);
      p.shape = sipFrameAt(0, p.sipPour) ?? 'sit';
      p.reactMs = 0;
    }
  }
}

function tickBed(s: Companions, dtMs: number, rng: Rng): void {
  const b = s.bed;
  if (!b) {
    s.mode = 'dock';
    return;
  }
  const p = s.paj;
  const d = s.dog;
  const T = BED_TUNING;
  b.phaseMs += dtMs;
  const go = (phase: BedPhase) => {
    b.phase = phase;
    b.phaseMs = 0;
  };
  switch (b.phase) {
    case 'say':
      if (b.phaseMs >= T.sayMs) {
        go('call');
        p.shape = 'stand';
        p.face = 1;
        d.shape = 'stand';
        d.reaction = 'stand';
      }
      break;
    case 'call':
      d.shape = 'stand';
      if (b.phaseMs >= T.callMs) {
        const dockStart = onDock(s, d);
        go('chase');
        d.reaction = 'none';
        p.path = onDock(s, p) ? pajDown(s).map((q) => ({ ...q })) : [];
        d.path = [...(dockStart ? dogDown(s) : []), ...zigzag(s, dockStart ? dogDown(s)[1] : d, rng)].map((q) => ({ ...q }));
      }
      break;
    case 'chase': {
      follow(d, T.dogRunSpeed, dtMs);
      d.shape = d.path.length > 0 ? 'run' : 'sit';
      // A playful bounce while she runs.
      d.hop = d.path.length > 0 ? Math.abs(Math.sin((s.elapsed / 90) * (Math.PI / 2))) * 2 : 0;
      const walkingDown = p.path.length > 0;
      if (walkingDown) follow(p, PAJ_RUN_SPEED * 0.8, dtMs);
      else pursue(p, d, T.pajChaseSpeed, dtMs, 10);
      p.shape = 'walk';
      const close = Math.hypot(p.x - d.x, p.y - d.y) <= T.catchDist;
      if ((d.path.length === 0 && !walkingDown && close) || b.phaseMs > T.chaseGiveUpMs) {
        d.path = [];
        d.hop = 0;
        go('catch');
        p.shape = 'stand';
        p.path = [];
        if (!close) {
          // He gave up chasing: she is simply scooped up where she stopped.
          p.x = d.x - 12;
          p.y = d.y;
        }
        p.face = d.x >= p.x ? 1 : -1;
        d.shape = 'sit';
      }
      break;
    }
    case 'catch':
      d.hop = Math.abs(Math.sin(b.phaseMs / 110)) * 2;
      if (b.phaseMs >= T.catchMs) {
        d.hop = 0;
        b.carried = true;
        p.shape = 'carry';
        p.path = [{ ...cs(s).carStand }];
        go('carry');
      }
      break;
    case 'carry':
      p.shape = 'carry';
      if (follow(p, T.pajCarrySpeed, dtMs)) {
        p.face = -1;
        go('doorOpen');
        b.door = true;
      }
      break;
    case 'walk': {
      const pDone = follow(p, PAJ_WALK_SPEED, dtMs);
      const dDone = follow(d, DOG_RUN_SPEED * 0.55, dtMs);
      p.shape = pDone ? 'stand' : 'walk';
      d.shape = dDone ? 'sit' : 'run';
      if (pDone && dDone) {
        p.face = -1;
        d.face = -1;
        go('doorOpen');
        b.door = true;
      }
      break;
    }
    case 'doorOpen':
      if (b.phaseMs >= T.doorMs) go('enter');
      break;
    case 'enter': {
      const t = Math.min(1, b.phaseMs / T.enterMs);
      b.pajA = 1 - t;
      b.dogA = 1 - t;
      p.x = cs(s).carStand.x - 6 * t;
      p.y = cs(s).carStand.y - 4 * t;
      if (!b.carried) {
        d.x = cs(s).carDog.x - 12 * t;
        d.y = cs(s).carDog.y - 4 * t;
      }
      if (t >= 1) {
        b.door = false;
        go('doorShut');
      }
      break;
    }
    case 'doorShut':
      if (b.phaseMs >= T.shutMs) {
        b.light = true;
        go('light');
      }
      break;
    case 'light':
      if (b.phaseMs >= T.lightMs[b.kind]) {
        b.light = false;
        go('asleep');
      }
      break;
    case 'asleep':
      break;
    case 'exitOpen': {
      const t = Math.min(1, b.phaseMs / T.exitOpenMs);
      b.pajA = t;
      b.dogA = t;
      p.x = cs(s).carStand.x - 6 * (1 - t);
      p.y = cs(s).carStand.y - 4 * (1 - t);
      d.x = cs(s).carDog.x - 12 * (1 - t);
      d.y = cs(s).carDog.y - 4 * (1 - t);
      if (t >= 1) {
        b.door = false;
        go('exitShut');
      }
      break;
    }
    case 'exitShut':
      if (b.phaseMs >= T.shutMs) {
        go('return');
        p.shape = 'walk';
        d.shape = 'run';
        p.path = [...pajDown(s)].reverse().concat(cs(s).paj).map((q) => ({ ...q }));
        d.path = [...dogDown(s)].reverse().concat(cs(s).dog).map((q) => ({ ...q }));
      }
      break;
    case 'return': {
      const pDone = follow(p, T.pajHomeSpeed, dtMs);
      const dDone = follow(d, T.dogTrotSpeed, dtMs);
      p.shape = pDone ? 'stand' : 'walk';
      d.shape = dDone ? 'sit' : 'run';
      if (pDone && dDone) {
        Object.assign(p, cs(s).paj, { face: 1 });
        Object.assign(d, cs(s).dog, { face: 1 });
        go('stretch');
        p.shape = 'stretch';
      }
      break;
    }
    case 'stretch':
      p.shape = 'stretch';
      if (b.phaseMs >= T.stretchMs) {
        s.mode = 'dock';
        s.bed = null;
        p.shape = 'sit';
        d.restMs = 0;
        d.reaction = 'sit';
        d.reactMs = 0;
        s.idleMs = 0;
      }
      break;
  }
}

// ---- The fetch game: "no take, only throw" (slice 17) ----------------------------------------

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const inArea = (s: Companions, p: Point) => p.x >= s.spots.playArea.x0 && p.x <= s.spots.playArea.x1 && p.y >= s.spots.playArea.y0 && p.y <= s.spots.playArea.y1;
const clampArea = (s: Companions, p: Point): Point => ({ x: clamp(p.x, s.spots.playArea.x0, s.spots.playArea.x1), y: clamp(p.y, s.spots.playArea.y0, s.spots.playArea.y1) });

/** A stick's opacity: it fades in when it appears and out when the cap pushes it off the grass. */
export function groundStickAlpha(g: GroundStick): number {
  const fadeIn = clamp(g.ageMs / STICK_TUNING.fadeInMs, 0, 1);
  const fadeOut = g.fadeMs === null ? 1 : clamp(g.fadeMs / STICK_TUNING.fadeOutMs, 0, 1);
  return fadeIn * fadeOut;
}

function tickSticks(s: Companions, dtMs: number): void {
  if (s.sticks.length === 0) return;
  for (const g of s.sticks) {
    g.ageMs += dtMs;
    if (g.fadeMs !== null) g.fadeMs -= dtMs;
    else if (g.kind === 'old' && g.ageMs >= STICK_TUNING.oldLifeMs) g.fadeMs = STICK_TUNING.fadeOutMs; // it has lain long enough
  }
  s.sticks = s.sticks.filter((g) => g.fadeMs === null || g.fadeMs > 0);
}

/** Old sticks still lying on the grass (not fading out). */
export const oldSticks = (s: Companions): GroundStick[] => s.sticks.filter((g) => g.kind === 'old' && g.fadeMs === null);

/** Puts a stick on the grass; more than the cap of old ones makes the oldest start fading. */
function layStick(s: Companions, at: Point, kind: GroundStick['kind'], variant: number = stickVariantAt(at)): GroundStick {
  const g: GroundStick = { x: at.x, y: at.y, kind, variant, ageMs: 0, fadeMs: null };
  s.sticks.push(g);
  const old = oldSticks(s);
  for (let i = 0; i < old.length - STICK_TUNING.maxOld; i++) old[i].fadeMs = STICK_TUNING.fadeOutMs;
  return g;
}

/** The stick lying under this point (a generous finger-sized box), not fading out; the nearest wins. */
export function stickAt(s: Companions, x: number, y: number, any = false): GroundStick | null {
  let best: GroundStick | null = null;
  let bestD = Infinity;
  for (const g of s.sticks) {
    if (!any && (g.fadeMs !== null || groundStickAlpha(g) < 0.5)) continue;
    if (Math.abs(x - g.x) > 17 || y < g.y - 14 || y > g.y + 11) continue;
    const d = Math.hypot(x - g.x, (y - g.y) * 1.5);
    if (d < bestD) {
      best = g;
      bestD = d;
    }
  }
  return best;
}

/** Phases between two rounds, where a tap on a stick starts the next one at once. */
const FETCH_ON_TAP_PHASES: readonly PlayPhase[] = ['rest', 'giveUp', 'toStick'];
/** Phases where Pajkel holds or throws a stick: a stick tap is swallowed and does nothing. */
const FETCH_BUSY_PHASES: readonly PlayPhase[] = ['throw', 'bend'];

/** Makes `g` the spare he goes for next (any other spare lies down as an old one); in the rest the next round starts from it. */
function promoteStick(s: Companions, g: GroundStick): void {
  for (const o of s.sticks) if (o !== g && o.kind === 'spare') o.kind = 'old';
  g.kind = 'spare';
  const old = oldSticks(s);
  for (let i = 0; i < old.length - STICK_TUNING.maxOld; i++) old[i].fadeMs = STICK_TUNING.fadeOutMs;
  const pl = s.play;
  pl.finalRound = false;
  pl.stickSide = g.x < s.paj.x ? -1 : 1;
  if (pl.phase === 'rest') {
    pl.fetches = 0;
    s.dog.hop = 0;
    s.dog.path = [];
    s.stick.state = 'hidden';
    go(pl, 'toStick');
  }
}

/**
 * A tap on a stick lying on the grass (slice 26): Pajkel takes THAT stick as his next one and throws it as soon as he is there. While they play on
 * the grass: between two rounds it starts at once; in the middle of a round (the chase, the drop, the spin) it is queued and he says "Next one!";
 * while he holds or throws a stick, or when nothing is on the grass, it does nothing. Returns whether it was taken (started or queued).
 */
export function fetchStickNow(s: Companions, g: GroundStick): boolean {
  if (s.mode !== 'play' || !s.sticks.includes(g) || g.fadeMs !== null) return false;
  const pl = s.play;
  if (FETCH_BUSY_PHASES.includes(pl.phase)) return false;
  if (FETCH_ON_TAP_PHASES.includes(pl.phase)) {
    promoteStick(s, g);
    return true;
  }
  if (pl.queued !== g) pajSay(s, NEXT_ONE_LINE);
  pl.queued = g;
  return true;
}

/** Takes a queued stick when a gap between rounds comes (the stick may be gone by then). */
function takeQueued(s: Companions): void {
  const pl = s.play;
  const g = pl.queued;
  if (!g || !FETCH_ON_TAP_PHASES.includes(pl.phase)) return;
  pl.queued = null;
  if (s.sticks.includes(g) && g.fadeMs === null) promoteStick(s, g);
}

/** The oldest old stick still lying there starts to fade (nothing fitted, so the lawn makes room). */
function fadeOldest(s: Companions): void {
  const oldest = oldSticks(s)[0];
  if (oldest) oldest.fadeMs = STICK_TUNING.fadeOutMs;
}

/** A spare stick he has not picked up yet becomes an old one (the game moves on without it). */
function settleSpares(s: Companions): void {
  for (const g of [...s.sticks]) {
    if (g.kind !== 'spare') continue;
    s.sticks = s.sticks.filter((k) => k !== g);
    layStick(s, g, 'old', g.variant);
  }
}

/** Where the carried stick sits: at the snout of whatever pose she is in. */
function holdStick(s: Companions): void {
  const d = s.dog;
  const m = d.shape === 'bow' ? DOG_MOUTH_BOW : DOG_MOUTH;
  s.stick.state = 'carried';
  s.stick.x = d.x + d.face * m.x;
  s.stick.y = d.y - d.hop - m.y;
}

/** She lets go of the stick she carries: it lies on the grass as an old one. */
function dropCarried(s: Companions): void {
  if (s.stick.state !== 'carried') return;
  layStick(s, clampArea(s, { x: s.dog.x + s.dog.face * 10, y: s.dog.y }), 'old', s.stick.variant);
  s.stick.state = 'hidden';
}

/** A spot for a stick: `lo`..`hi` px from `from`, on the grass and clear of the other sticks and Bestia. */
function pickSpot(s: Companions, from: Point, range: [number, number], rng: Rng): Point {
  let spot: Point = from;
  for (let i = 0; i < 10; i++) {
    const ang = rng() * Math.PI * 2;
    const r = rand(rng, range[0], range[1]);
    spot = { x: from.x + Math.cos(ang) * r, y: from.y + Math.sin(ang) * r * 0.55 };
    if (inArea(s, spot) && s.sticks.every((g) => dist(g, spot) >= PLAY_TUNING.stickGap) && dist(s.dog, spot) >= PLAY_TUNING.dogGap) return spot;
  }
  // Nothing fitted (a cramped lawn): it lies where it would, and the oldest old stick fades to make room.
  fadeOldest(s);
  return clampArea(s, spot);
}

/**
 * Where a throw lands: `throwDist` from him, on the grass, as clear of the sticks already lying
 * there (and of Bestia, who drops hers) as the best of a few tries allows.
 */
function pickTarget(s: Companions, rng: Rng): Point {
  const p = s.paj;
  const [lo, hi] = PLAY_TUNING.throwDist;
  let best: Point | null = null;
  let bestClear = -1;
  let farthest: Point = p;
  for (let i = 0; i < 40; i++) {
    const t = { x: rand(rng, s.spots.playArea.x0, s.spots.playArea.x1), y: rand(rng, s.spots.playArea.y0, s.spots.playArea.y1) };
    const dd = dist(t, p);
    if (dist(t, p) > dist(farthest, p)) farthest = t;
    if (dd < lo || dd > hi) continue;
    const clear = Math.min(dist(t, s.dog) / 2, ...s.sticks.map((g) => dist(g, t)));
    if (clear >= PLAY_TUNING.stickGap) return t;
    if (clear > bestClear) {
      bestClear = clear;
      best = t;
    }
  }
  fadeOldest(s); // nothing landed clear of the others: the oldest old stick fades to make room
  return best ?? farthest;
}

/** Shortest distance from `p` to the segment a-b. */
function segDist(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

/**
 * Where she runs next: a far point on the grass, away from him, on a line that does not run past
 * his nose (she is never caught). Several are tried and the best-scoring one is taken.
 */
function chaseWaypoint(s: Companions, from: Point, chaser: Point, heading: Point, rng: Rng): Point {
  let best: Point = from;
  let bestScore = -Infinity;
  const T = PLAY_TUNING;
  // Near an edge (above all the car's side) she must head back into the lawn, not along the wall.
  const ex = from.x < s.spots.playArea.x0 + T.edgeMarginX ? 1 : from.x > s.spots.playArea.x1 - T.edgeMarginX ? -1 : 0;
  const ey = from.y < s.spots.playArea.y0 + T.edgeMarginY ? 1 : from.y > s.spots.playArea.y1 - T.edgeMarginY ? -1 : 0;
  const cornered = ex !== 0 || ey !== 0;
  for (let i = 0; i < 12; i++) {
    const wp = { x: rand(rng, s.spots.playArea.x0, s.spots.playArea.x1), y: rand(rng, s.spots.playArea.y0, s.spots.playArea.y1) };
    // No sharp reversals: she turns, she does not run back past him (but at an edge turning back is the point).
    const reverses = !cornered && (wp.x - from.x) * heading.x + (wp.y - from.y) * heading.y < 0;
    const inwards = (ex === 0 || (wp.x - from.x) * ex >= 40) && (ey === 0 || (wp.y - from.y) * ey >= 12);
    const score =
      dist(wp, chaser) + 0.6 * dist(wp, from) - (segDist(chaser, from, wp) < T.minGap + 8 ? 200 : 0) - (reverses ? 300 : 0) - (cornered && !inwards ? 500 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = wp;
    }
  }
  return best;
}

function go(pl: PlayState, phase: PlayPhase): void {
  pl.phase = phase;
  pl.phaseMs = 0;
}

/** Starts a throw: he winds up; the target and the stick follow. */
function enterThrow(pl: PlayState): void {
  go(pl, 'throw');
  pl.targeted = false;
  pl.thrown = false;
}

/** A round is over: count it, and say whether it was the last before the happy spin. */
function endRound(s: Companions, rng: Rng): void {
  const pl = s.play;
  pl.fetches++;
  s.roundsDone++;
  pl.finalRound = pl.fetches >= 2 + Math.floor(rng() * 2);
}

/**
 * He walks only while he really goes somewhere: the walk frame follows his feet, not the phase he is in.
 * Every WALK_WINDOW_MS he must have got WALK_MIN_PX away from where he was (a creep or a shuffle does not
 * count), and the walk frame stays WALK_HOLD_MS after that, so a real stride never flickers.
 */
const WALK_HOLD_MS = 150;
const WALK_WINDOW_MS = 300;
const WALK_MIN_PX = 5;

function tickPlay(s: Companions, dtMs: number, ctx: CompanionContext, rng: Rng): void {
  tickPlayPhase(s, dtMs, ctx, rng);
  const p = s.paj;
  if (ctx.fire) nudgeOffFire(p, (60 * dtMs) / 1000, s.spots);
  const a = p.walkAnchor;
  a.ms += dtMs;
  if (dist(a, p) >= WALK_MIN_PX) {
    p.walkHoldMs = WALK_HOLD_MS;
    Object.assign(a, { x: p.x, y: p.y, ms: 0 });
  } else {
    p.walkHoldMs = Math.max(0, p.walkHoldMs - dtMs);
    if (a.ms >= WALK_WINDOW_MS) Object.assign(a, { x: p.x, y: p.y, ms: 0 });
  }
  if (p.shape === 'walk' && p.walkHoldMs === 0) p.shape = 'stand';
}

/** The family leaves the grass for where `pl.after` says (slice 26b): the stones, or the dock. */
function leaveGrass(s: Companions): void {
  const to = s.play.after;
  if (to === 'stones' && s.pebbleWant) beginShore(s, s.pebbleWant);
  else beginReturn(s);
}

function tickPlayPhase(s: Companions, dtMs: number, ctx: CompanionContext, rng: Rng): void {
  // A cast or a tap on the stones came in during a round: once it is over (or between two rounds) they go.
  const wait = s.play.after;
  if (wait !== 'none' && !ROUND_PHASES.includes(s.play.phase) && ((s.play.phase !== 'giveUp' && s.play.phase !== 'drop') || s.play.phaseMs >= ROUND_END_MS)) {
    leaveGrass(s);
    return;
  }
  takeQueued(s);
  const pl = s.play;
  const p = s.paj;
  const d = s.dog;
  const T = PLAY_TUNING;
  pl.phaseMs += dtMs;
  switch (pl.phase) {
    case 'throw': {
      p.shape = 'throw';
      if (!pl.targeted) {
        pl.targeted = true;
        pl.target = pickTarget(s, rng);
        p.face = pl.target.x >= p.x ? 1 : -1;
      }
      // The moment the new stick leaves his hand she lets the old one go and races for it.
      if (!pl.thrown && pl.phaseMs > 350) {
        pl.thrown = true;
        dropCarried(s);
        d.hop = 0;
        s.stick.state = 'flying';
        s.stick.variant = stickVariantAt(pl.target);
        s.stick.x = p.x + p.face * 6;
        s.stick.y = p.y - 44;
      }
      if (s.stick.state === 'flying') {
        const t = Math.min(1, (pl.phaseMs - 350) / 900);
        const x0 = p.x + p.face * 6;
        s.stick.x = x0 + (pl.target.x - x0) * t;
        s.stick.y = p.y - 44 + (pl.target.y - (p.y - 44)) * t - Math.sin(Math.PI * t) * 46;
        if (t >= 1) {
          s.stick.state = 'ground';
          s.stick.x = pl.target.x;
          s.stick.y = pl.target.y;
        }
        if (pl.phaseMs > 500 && d.path.length === 0) d.path = [{ ...pl.target }];
      }
      if (pl.phaseMs > 700) p.shape = 'stand';
      follow(d, DOG_RUN_SPEED, dtMs);
      if (s.stick.state === 'carried') {
        d.shape = 'stand'; // still holding the old one until the new one leaves his hand
        holdStick(s);
      } else d.shape = d.path.length > 0 ? 'run' : 'sit';
      if (s.stick.state === 'ground' && d.path.length === 0 && dist(d, pl.target) < 4) {
        go(pl, 'bring');
        pl.giveBack = rng() < s.giveBackChance;
        holdStick(s);
      }
      break;
    }
    case 'bring': {
      // A proud trot, a slight bounce in time with the strides, the stick held at the snout. She
      // stops just out of his reach (or right at his feet in the rare round she gives it back).
      const done = pursue(d, p, DOG_RUN_SPEED, dtMs, pl.giveBack ? T.giveBackDist : T.keepDist);
      d.shape = done ? 'stand' : 'run';
      d.hop = done ? 0 : Math.abs(Math.sin(s.elapsed / 90 * (Math.PI / 2))) * 2;
      p.shape = 'stand';
      p.face = d.x >= p.x ? 1 : -1;
      holdStick(s);
      if (done) {
        if (pl.giveBack) {
          // She drops it at his feet; he is so surprised he says thank you.
          layStick(s, { x: p.x + p.face * T.stickStop, y: p.y }, 'spare', s.stick.variant);
          s.stick.state = 'hidden';
          endRound(s, rng);
          pajSay(s, GIVE_BACK_LINE);
          d.shape = 'sit';
          go(pl, 'drop');
        } else {
          go(pl, 'tease');
        }
      }
      break;
    }
    case 'tease': {
      // She stands there with the stick, tail going; he steps up to her.
      d.shape = 'stand';
      d.wagMs = 1 + pl.phaseMs;
      holdStick(s);
      const close = pursue(p, d, T.pajTeaseSpeed, dtMs, T.reachDist);
      p.shape = close ? 'stand' : 'walk';
      if (close || pl.phaseMs > T.teaseMaxMs) {
        // She dodges to the side, away from him: first the bow, then the hop.
        const vx = d.x - p.x;
        const vy = d.y - p.y;
        const len = Math.hypot(vx, vy) || 1;
        const px = -vy / len;
        const py = vx / len;
        const sign = rng() < 0.5 ? 1 : -1;
        const make = (sg: number): Point => ({ x: d.x + (vx / len) * T.dodgeAway + px * sg * T.dodgeSide, y: d.y + ((vy / len) * T.dodgeAway + py * sg * T.dodgeSide) * 0.6 });
        // The side with more room: a hop into the edge would be clamped short and leave her cornered.
        const room = (q: Point) => Math.min(q.x - s.spots.playArea.x0, s.spots.playArea.x1 - q.x, (q.y - s.spots.playArea.y0) * 2.5, (s.spots.playArea.y1 - q.y) * 2.5);
        let to = make(sign);
        const other = make(-sign);
        if (!inArea(s, to) || (room(to) < 12 && room(other) > room(to))) to = other;
        pl.hopFrom = { x: d.x, y: d.y };
        pl.hopTo = clampArea(s, to);
        pl.chaseMs = rand(rng, T.chaseMs[0], T.chaseMs[1]);
        d.wagMs = 0;
        go(pl, 'dodge');
      }
      break;
    }
    case 'dodge': {
      // Play-bow (front down, rump up), then a hop sideways with the stick; he lunges at where she was.
      const bow = T.dodgeBowMs;
      if (pl.phaseMs >= bow) {
        pursue(p, pl.hopFrom, 70, dtMs, 6); // he lunges at where she was
        // ...but never into her (a hop the edge cut short leaves her close).
        const gd = dist(p, d);
        if (gd < T.minGap && gd > 0) {
          p.x = d.x + ((p.x - d.x) / gd) * T.minGap;
          p.y = d.y + ((p.y - d.y) / gd) * T.minGap;
          Object.assign(p, clampArea(s, p));
        }
        p.shape = 'walk';
      } else p.shape = 'stand';
      if (pl.phaseMs < bow) {
        d.shape = 'bow';
        d.wagMs = 1 + pl.phaseMs;
        d.hop = 0;
        holdStick(s);
      } else {
        const t = Math.min(1, (pl.phaseMs - bow) / T.dodgeHopMs);
        d.wagMs = 0;
        d.shape = 'run';
        d.face = pl.hopTo.x >= pl.hopFrom.x ? 1 : -1;
        d.x = pl.hopFrom.x + (pl.hopTo.x - pl.hopFrom.x) * t;
        d.y = pl.hopFrom.y + (pl.hopTo.y - pl.hopFrom.y) * t;
        d.hop = Math.sin(Math.PI * t) * T.dodgeHopHeight;
        holdStick(s);
        if (t >= 1) {
          d.hop = 0;
          d.path = [chaseWaypoint(s, d, p, { x: d.x - p.x, y: d.y - p.y }, rng)];
          pl.nearMs = 0;
          pl.nearIn = rand(rng, T.nearMissEveryMs[0], T.nearMissEveryMs[1]);
          go(pl, 'keepAway');
        }
      }
      break;
    }
    case 'keepAway': {
      // She trots around the grass with the stick, a little ahead of him; now and then she slows and he nearly has her.
      if (pl.nearMs > 0) pl.nearMs = Math.max(0, pl.nearMs - dtMs);
      else {
        pl.nearIn -= dtMs;
        if (pl.nearIn <= 0) {
          pl.nearMs = T.nearMissMs;
          pl.nearIn = rand(rng, T.nearMissEveryMs[0], T.nearMissEveryMs[1]);
        }
      }
      // A waypoint he has walked up to would pin her against him: forget it and choose another.
      while (d.path.length > 0 && dist(d.path[0], p) < T.minGap + 8) d.path.shift();
      // The next turn is chosen before she gets to the corner, so she curves instead of stopping.
      if (d.path.length === 0) d.path = [chaseWaypoint(s, d, p, { x: d.x - p.x, y: d.y - p.y }, rng)];
      else if (d.path.length === 1 && dist(d, d.path[0]) < 45) d.path.push(chaseWaypoint(s, d.path[0], p, { x: d.path[0].x - d.x, y: d.path[0].y - d.y }, rng));
      const dFrom = { x: d.x, y: d.y };
      // While she hugs him and slides round, her waypoint is not followed until it points away from him:
      // otherwise the step towards it and the slide (the other way, round the side with room) undo each
      // other every other frame and she freezes (seen at 8 ms frames).
      const gapNow = dist(p, d);
      const aim0 = d.path[0];
      const awayFromHim = !aim0 || (aim0.x - d.x) * (d.x - p.x) + (aim0.y - d.y) * (d.y - p.y) > 0.3 * dist(aim0, d) * gapNow;
      const sliding = pl.slide !== 0 && gapNow < T.minGap + 0.5 && !awayFromHim;
      if (!sliding) follow(d, pl.nearMs > 0 ? T.dogSlowSpeed : T.dogSpeed, dtMs);
      d.shape = 'run';
      d.hop = Math.abs(Math.sin(s.elapsed / 90 * (Math.PI / 2))) * 2;
      holdStick(s);
      const gap = dist(p, d);
      const speed = Math.min(T.pajMaxSpeed, T.pajBaseSpeed + Math.max(0, gap - 40) * T.pajCatchUp);
      pursue(p, d, speed, dtMs, T.minGap);
      p.shape = 'walk';
      // She is never caught: when he blocks her way she slides round him at the edge of his reach (the side
      // her waypoint is on, or the one with more room) instead of being pinned against him.
      const g2 = dist(p, d);
      if ((g2 < T.minGap - 0.05 || sliding) && g2 > 0) {
        // Where she was, not where she tried to go: sliding replaces that step instead of fighting it.
        const bl = dist(dFrom, p) || 1;
        const rx = (dFrom.x - p.x) / bl;
        const ry = (dFrom.y - p.y) / bl;
        const aim = d.path[0] ?? d;
        const arc = ((pl.nearMs > 0 ? T.dogSlowSpeed : T.dogSpeed) * dtMs) / 1000 / T.minGap;
        // The point `a` radians round him (sign = which way) at the edge of his reach.
        const around = (a: number): Point => {
          const ux = rx * Math.cos(a) - ry * Math.sin(a);
          const uy = rx * Math.sin(a) + ry * Math.cos(a);
          return { x: p.x + ux * T.minGap, y: p.y + uy * T.minGap };
        };
        /** How far a spot is off the lawn. */
        const off = (q: Point) => Math.hypot(q.x - clamp(q.x, s.spots.playArea.x0, s.spots.playArea.x1), q.y - clamp(q.y, s.spots.playArea.y0, s.spots.playArea.y1));
        // Which way round: the side with room to get past him (a quarter turn on), else the way her waypoint lies.
        const pass = (sg: number) => off(around(sg * 1.75));
        if (pl.slide === 0 || off(around(pl.slide * arc)) > 3) {
          const want: 1 | -1 = -ry * (aim.x - d.x) + rx * (aim.y - d.y) >= 0 ? 1 : -1;
          const [pw, po] = [pass(want), pass(-want)];
          pl.slide = po + 2 < pw ? (-want as 1 | -1) : want;
          if (Math.min(pw, po) > 8) d.path = []; // boxed in against the edge: a new way out is chosen
        }
        const at = (sg: number): Point => around(sg * arc);
        const away = clampArea(s, at(pl.slide));
        d.x = away.x;
        d.y = away.y;
        const g3 = dist(p, d);
        if (g3 < T.minGap && g3 > 0) {
          // She is cornered at the edge: he gives way a step.
          p.x = d.x + ((p.x - d.x) / g3) * T.minGap;
          p.y = d.y + ((p.y - d.y) / g3) * T.minGap;
          Object.assign(p, clampArea(s, p));
        }
      } else pl.slide = 0;
      if (pl.phaseMs >= pl.chaseMs) {
        // She trots off a few steps, pleased with herself.
        const gap = dist(p, d) || 1;
        d.path = [clampArea(s, { x: p.x + ((d.x - p.x) / gap) * T.giveUpDist, y: p.y + ((d.y - p.y) / gap) * T.giveUpDist })];
        d.hop = 0;
        p.shape = 'stand';
        endRound(s, rng);
        pajSay(s, pickLine(GIVE_UP_LINES, rng));
        // Another round: a spare stick lies on the grass for him to pick up.
        if (!pl.finalRound) layStick(s, pickSpot(s, p, T.spareDist, rng), 'spare');
        go(pl, 'giveUp');
      }
      break;
    }
    case 'giveUp': {
      // He stops, shrugs and speaks; she stands off, looking pleased with herself.
      p.shape = 'stand';
      p.face = d.x >= p.x ? 1 : -1;
      const trotting = !follow(d, DOG_RUN_SPEED * 0.6, dtMs);
      d.shape = trotting ? 'run' : 'stand';
      d.hop = trotting ? Math.abs(Math.sin(s.elapsed / 90 * (Math.PI / 2))) * 2 : 0;
      if (!trotting) {
        d.face = p.x >= d.x ? 1 : -1;
        d.wagMs = 1 + pl.phaseMs;
      }
      holdStick(s);
      if (pl.phaseMs >= T.giveUpMs) {
        d.wagMs = 0;
        if (pl.finalRound) {
          dropCarried(s);
          go(pl, 'spin');
        } else if (s.feedWant) {
          // A treat is waiting in her bowl (slice 30): this game ends here, she goes to eat.
          dropCarried(s);
          settleSpares(s);
          go(pl, 'rest');
        } else {
          const spare = s.sticks.find((g) => g.kind === 'spare');
          pl.stickSide = spare && spare.x < p.x ? -1 : 1;
          go(pl, 'toStick');
        }
      }
      break;
    }
    case 'toStick': {
      const spare = s.sticks.find((g) => g.kind === 'spare');
      d.shape = 'stand';
      holdStick(s);
      if (!spare) {
        go(pl, 'bend');
        break;
      }
      const there = pursue(p, { x: spare.x - pl.stickSide * T.stickStop, y: spare.y }, T.pajToStickSpeed, dtMs, 0);
      p.shape = there ? 'stand' : 'walk';
      if (there) {
        p.face = pl.stickSide;
        go(pl, 'bend');
      }
      break;
    }
    case 'bend': {
      // A short bend to the grass; the stick is in his hand at the end.
      p.shape = 'bend';
      if (s.stick.state === 'carried') {
        d.shape = 'stand';
        holdStick(s);
      } else d.shape = 'sit';
      if (pl.phaseMs - dtMs < T.bendTakeMs && pl.phaseMs >= T.bendTakeMs) {
        const spare = s.sticks.filter((g) => g.kind === 'spare').sort((a, b) => dist(a, p) - dist(b, p))[0];
        if (spare) s.sticks = s.sticks.filter((g) => g !== spare);
      }
      if (pl.phaseMs >= T.bendMs) enterThrow(pl);
      break;
    }
    case 'drop': {
      // She sits at his feet; the stick lies between them; he says thank you.
      d.shape = 'sit';
      p.shape = 'stand';
      p.face = d.x >= p.x ? 1 : -1;
      if (pl.phaseMs >= T.dropMs) {
        if (pl.finalRound) go(pl, 'spin');
        else go(pl, 'bend');
      }
      break;
    }
    case 'spin': {
      // Happy spin on the spot: the dog flips to face the other way SPIN_FLIPS times (two turns
      // around), hopping a little on each, tail wagging.
      p.shape = 'stand';
      if (pl.phaseMs <= dtMs) {
        pl.spinFace = d.face; // (first tick of the phase)
        settleSpares(s);
      }
      const slot = SPIN_MS / SPIN_FLIPS;
      const flips = Math.min(SPIN_FLIPS, Math.floor(pl.phaseMs / slot) + 1); // the first flip is immediate
      d.face = (flips % 2 === 0 ? pl.spinFace : -pl.spinFace) as 1 | -1;
      d.shape = 'stand';
      d.reaction = 'spin';
      d.hop = Math.abs(Math.sin((Math.PI * (pl.phaseMs % slot)) / slot)) * SPIN_HOP;
      d.wagMs = 1 + pl.phaseMs;
      if (pl.phaseMs >= SPIN_MS) {
        d.face = pl.spinFace;
        d.hop = 0;
        d.wagMs = 0;
        d.reaction = 'none';
        if (napDue(ctx, rng)) {
          // Time for a nap: the game is over, they walk back and she curls up in her bed on the dock.
          s.napWant = true;
          beginReturn(s);
        } else {
          go(pl, 'rest');
          d.path = [{ x: p.x + 30, y: clamp(p.y + 4, s.spots.playArea.y0, s.spots.playArea.y1) }];
        }
      }
      break;
    }
    case 'rest': {
      p.shape = 'stand';
      const done = follow(d, DOG_RUN_SPEED * 0.6, dtMs);
      d.shape = done ? 'sit' : 'run';
      if (pl.phaseMs > 4200) {
        // A fresh game: he finds a stick on the grass, bends, throws.
        pl.fetches = 0;
        pl.finalRound = false;
        s.stick.state = 'hidden';
        const spot = pickSpot(s, p, T.spareDist, rng);
        layStick(s, spot, 'spare');
        pl.stickSide = spot.x < p.x ? -1 : 1;
        go(pl, 'toStick');
      }
      break;
    }
  }
}

// ---- Feeding Bestia (slice 30) ----------------------------------------------------------------

/** The meal: she trots to the bowl, eats (a 2-frame munch), wags with a heart, and trots back. */
export const FEED_ANIM = {
  trotSpeed: 84,
  eatMs: 2000,
  /** One munch frame (the head dips and rises) lasts this long. */
  munchMs: 240,
  wagMs: 1300,
  /** Her feet when she eats: this far right of the bowl's middle (she faces left, the head over the bowl) and on its bottom row. */
  standDx: 17,
  /** The lane along the bottom of the lawn she crosses to reach the bowl, clear of the camp things. */
  laneX: 126,
  laneY: 576,
};

/** `eat` at the water edge is the dip for the lure and `bring` the trot back with it in her mouth (slice 32); the meal has neither `bring` nor a dip. */
export type FeedPhase = 'go' | 'eat' | 'bring' | 'wag' | 'back';

export interface FeedState {
  phase: FeedPhase;
  phaseMs: number;
  /** Where she came from, so she goes back there. */
  from: 'dock' | 'play' | 'shore';
  /** Her own position, facing and way (the dock and the lawn both reset hers every tick, so the meal keeps its own). */
  x: number;
  y: number;
  face: 1 | -1;
  path: Point[];
  /** She was napping in her bed on the dock: she goes back and curls up again. */
  nap: boolean;
  /** A cast came mid-meal: the family goes back as this press asks once she is done (the fishing state at that press). */
  press: string | null;
  /** Not a meal but a bring-back (slice 32): she fetches a washed-up lure from the water edge and drops it by Alex. */
  lure: boolean;
  /** The errand's walk, but what she brings is her morning find (slice 62a). */
  find?: true;
}

/** Bestia brings a lure back (slice 32, reusing the meal's walk): where she dips for it at the water edge (left of the dock), where she drops it (on the planks by Alex), how long the dip and the drop take. */
export const BRING_ANIM = {
  edge: { x: 104, y: 456 },
  /** A waypoint on the grass below the dock's left corner, so she walks round the planks to the shore and back. */
  corner: { x: 108, y: 486 },
  drop: { x: 202, y: 402 },
  dipMs: 1600,
  dropMs: 1200,
};

/** Where her feet stand to eat from the bowl of this place. */
export const bowlStand = (sp: Spots): Point => ({ x: sp.bowl.x + BOWL_SIZE.w / 2 + FEED_ANIM.standDx, y: sp.bowl.y + BOWL_SIZE.h - 1 });

/** A treat is in the bowl, waiting or being eaten (a second tap is not needed). */
export const feedBusy = (s: Companions): boolean => s.feed !== null || s.feedWant;

/** A treat is in the bowl (waiting, or being eaten): a lure errand (slice 32) does not count. */
export const treatInBowl = (s: Companions): boolean => s.feedWant || (s.feed !== null && !s.feed.lure);

/** The bowl shows its kibble from the moment the treat goes in until she has eaten it. */
export const bowlHasFood = (s: Companions): boolean => s.feedWant || (s.feed !== null && !s.feed.lure && (s.feed.phase === 'go' || s.feed.phase === 'eat'));

/** The play phases where she is free (no stick in her mouth, no round going): she can be called to the bowl. */
const FEED_PLAY_PHASES: readonly PlayPhase[] = ['rest', 'spin', 'drop'];

/** Is this a calm moment for her to go: at the dock, free on the lawn (between rounds, napping) or sitting by the stones. */
function feedStartable(s: Companions, ctx: Pick<CompanionContext, 'night'>): boolean {
  if (s.mode === 'dock') return !(ctx.night && s.dog.sleeping);
  if (s.mode === 'play') return FEED_PLAY_PHASES.includes(s.play.phase);
  if (s.mode === 'shore') return (s.shore.phase === 'idle' || s.shore.phase === 'react') && s.dog.path.length === 0;
  return false;
}

/**
 * A treat goes in the bowl (the scene has checked the rules). She goes to it at once when it is a calm moment ('started'), else as soon as
 * it is ('queued': she finishes the round or the throw first, or the walk). Never from the car or while she is asleep at night, nor in
 * bedtime ('no': nothing changes).
 */
export function feedRequest(s: Companions, ctx: Pick<CompanionContext, 'night'>): 'started' | 'queued' | 'no' {
  if (s.mode === 'bed') return 'no';
  if (ctx.night && (s.dog.sleeping || isCurled(s))) return 'no';
  // A lure errand (slice 32) is not a treat in the bowl: the treat waits for her to be back.
  if (feedBusy(s) && !(s.feed?.lure && !s.feedWant)) return 'queued';
  s.idleMs = 0;
  s.feedWant = true;
  if (!s.feed && feedStartable(s, ctx)) {
    startFeed(s);
    return 'started';
  }
  return 'queued';
}

/**
 * A lure washed up and she may fetch it (slice 32): she trots to the water edge, comes back with it in her mouth and drops it by Alex. Asked by the
 * scene now and then while lures are waiting; only from the dock (not asleep or curled in her bed, not in the middle of a meal or a nap, a fetch round or bedtime).
 * Returns whether she went.
 */
export function bringRequest(s: Companions): 'started' | 'no' {
  if (s.mode !== 'dock' || feedBusy(s) || s.nap !== null || s.dog.sleeping || s.dog.shape === 'sleep' || isCurled(s)) return 'no';
  s.idleMs = 0;
  startFeed(s, true);
  return 'started';
}

/** Her morning find (slice 62a): the lure's errand, from the water edge to the planks, under the same rules. */
export function findRequest(s: Companions): 'started' | 'no' {
  if (bringRequest(s) !== 'started' || !s.feed) return 'no';
  s.feed.find = true;
  return 'started';
}

/** The way from where she is to the bowl (and the same way back, reversed by `feedBack`). */
function feedRoute(s: Companions, from: Point, fromDock: boolean, lure = false): Point[] {
  if (lure) return [...dogDown(s).map((p) => ({ ...p })), { ...BRING_ANIM.corner }, { ...BRING_ANIM.edge }];
  const stand = bowlStand(s.spots);
  const lane = { x: FEED_ANIM.laneX, y: FEED_ANIM.laneY };
  return [...(fromDock ? dogDown(s).map((p) => ({ ...p })) : []), ...(from.x > lane.x ? [lane] : []), stand];
}

/** The way back from the bowl to where she was. */
function feedBack(s: Companions, f: FeedState): Point[] {
  const lane = { x: FEED_ANIM.laneX, y: FEED_ANIM.laneY };
  if (f.from === 'dock') return [lane, ...[...dogDown(s)].reverse().map((p) => ({ ...p })), { ...cs(s).dog }];
  if (f.from === 'shore') return [lane, { ...(cs(s).shore?.dogVia ?? lane) }, { ...(cs(s).shore?.dogSit ?? cs(s).dog) }];
  return [lane, clampArea(s, { x: s.paj.x + 30, y: s.paj.y + 4 })];
}

function startFeed(s: Companions, lure = false): void {
  const d = s.dog;
  const from = s.mode === 'dock' ? 'dock' : s.mode === 'shore' ? 'shore' : 'play';
  s.feedWant = false;
  s.idleMs = 0;
  if (s.stick.state === 'carried') dropCarried(s);
  d.reaction = 'none';
  d.hop = 0;
  d.wagMs = 0;
  d.sleeping = false;
  d.restMs = 0;
  d.path = [];
  const napping = (s.nap?.napMs ?? 0) > 0;
  s.nap = null;
  s.feed = { phase: 'go', phaseMs: 0, from, x: d.x, y: d.y, face: d.face, path: feedRoute(s, d, from === 'dock', lure), nap: napping, press: null, lure };
  d.shape = 'run';
}

/** The meal, one tick: the dog is driven from the meal's own position (whatever the mode did to her this tick is put right). */
function tickFeed(s: Companions, dtMs: number): void {
  const f = s.feed;
  if (!f) return;
  const d = s.dog;
  f.phaseMs += dtMs;
  d.x = f.x;
  d.y = f.y;
  d.face = f.face;
  d.path = f.path;
  d.hop = 0;
  const stand = f.lure ? BRING_ANIM.edge : bowlStand(s.spots);
  const next = (phase: FeedPhase) => {
    f.phase = phase;
    f.phaseMs = 0;
  };
  switch (f.phase) {
    case 'go': {
      const done = follow(d, FEED_ANIM.trotSpeed, dtMs);
      d.shape = done ? 'stand' : 'run';
      if (done) {
        d.x = stand.x;
        d.y = stand.y;
        d.face = -1; // the bowl (and the water) is on her left
        d.shape = f.lure ? 'bow' : 'eat';
        next('eat');
      }
      break;
    }
    case 'eat': {
      if (f.lure) {
        // The dip: her nose in the shallows, tail going, then she turns for the dock with the lure in her mouth.
        d.shape = 'bow';
        d.face = -1;
        d.wagMs = 1 + f.phaseMs;
        if (f.phaseMs >= BRING_ANIM.dipMs) {
          d.wagMs = 0;
          d.path = [{ ...BRING_ANIM.corner }, ...[...dogDown(s)].reverse().map((p) => ({ ...p })), { ...BRING_ANIM.drop }];
          next('bring');
        }
        break;
      }
      d.shape = 'eat';
      d.face = -1;
      d.wagMs = 1 + f.phaseMs;
      if (f.phaseMs >= FEED_ANIM.eatMs) {
        s.fedCount++;
        next('wag');
      }
      break;
    }
    case 'bring': {
      const done = follow(d, FEED_ANIM.trotSpeed, dtMs);
      d.shape = done ? 'stand' : 'run';
      if (done) {
        if (f.find) s.findBrought++;
        else s.lureBrought++; // she drops it by Alex: the scene gives it back
        d.face = 1;
        next('wag');
      }
      break;
    }
    case 'wag': {
      // Done: she stands up, looks pleased and wags (the scene floats the heart as the count rises).
      d.shape = 'stand';
      d.face = f.lure ? 1 : -1;
      d.wagMs = 1 + f.phaseMs;
      d.hop = Math.abs(Math.sin(f.phaseMs / 110)) * 2;
      if (f.phaseMs >= (f.lure ? BRING_ANIM.dropMs : FEED_ANIM.wagMs)) {
        d.wagMs = 0;
        d.hop = 0;
        d.path = f.lure ? [{ ...cs(s).dog }] : feedBack(s, f);
        next('back');
      }
      break;
    }
    case 'back': {
      const done = follow(d, FEED_ANIM.trotSpeed, dtMs);
      d.shape = done ? 'sit' : 'run';
      if (done) finishFeed(s);
      break;
    }
  }
  if (s.feed) {
    f.x = d.x;
    f.y = d.y;
    f.face = d.face;
    f.path = d.path;
  }
}

/** She is back where she was: the mode takes over again. */
function finishFeed(s: Companions): void {
  const f = s.feed;
  if (!f) return;
  const d = s.dog;
  s.feed = null;
  d.wagMs = 0;
  d.hop = 0;
  d.path = [];
  d.shape = 'sit';
  if (f.from === 'dock') {
    d.face = 1;
    d.reaction = 'sit';
    d.reactMs = 0;
    // Back at her bed: one turn on the spot and she settles again (curled again when she was napping).
    if (s.bedOwned && s.mode === 'dock') settleInBed(s, () => 0.5, f.nap);
  } else if (f.from === 'shore') d.face = -1;
  if (f.press !== null) companionPress(s, f.press);
}

// ---- Views for the renderer --------------------------------------------------------------

export interface DogView {
  shape: DogShape;
  tail: number;
  perked: boolean;
  step: number;
  /** Carrying the stick in its mouth. */
  carry: boolean;
  /** Curled in her bed: 0 = down, 1 = chest up 1 px. */
  breath: 0 | 1;
  /** Eating from the bowl (slice 30): the munch frame, 0 or 1. */
  munch: 0 | 1;
  /** A lure in her mouth, or lying where she dropped it (slice 32); null = none. */
  lure: 'mouth' | 'drop' | null;
}

/** Which running frame: a gallop at full speed, a trot when she keeps to somebody's pace (the frames are in `art/dogArt.ts`). */
export function runStep(elapsedMs: number, pace: number): number {
  if (pace < DOG_TROT_BELOW) return DOG_GALLOP_FRAMES + (Math.floor(elapsedMs / 105) % DOG_TROT_FRAMES);
  return Math.floor(elapsedMs / 62) % DOG_GALLOP_FRAMES;
}

export function dogView(s: Companions): DogView {
  const d = s.dog;
  const wagging = d.wagMs > 0 && d.shape !== 'sleep';
  const wagFrame = wagging ? Math.floor(d.wagMs / 140) % 3 : 0;
  const tail = d.shape === 'lie' ? (wagging ? wagFrame : 0) : wagging ? wagFrame % 2 : 0;
  return {
    shape: d.shape,
    tail,
    perked: d.reaction === 'perk' || d.reaction === 'stand' || d.reaction === 'spin' || d.reaction === 'hop' || d.petMs > 0,
    step: runStep(s.elapsed, d.pace ?? DOG_RUN_SPEED),
    carry: s.stick.state === 'carried',
    breath: napBreath(s.elapsed),
    munch: s.feed?.phase === 'eat' && !s.feed.lure ? ((Math.floor(s.feed.phaseMs / FEED_ANIM.munchMs) % 2) as 0 | 1) : 0,
    lure: s.feed?.lure && !s.feed.find ? (s.feed.phase === 'bring' ? 'mouth' : s.feed.phase === 'wag' ? 'drop' : null) : null,
  };
}

/** 0..3 walk frame for Pajkel. */
export function pajWalkFrame(s: Companions): number {
  return Math.floor(s.paj.walkDist / PAJ_STRIDE_PX) % 4;
}

/** Dev helper (?debug=bedrest): Bestia already curled up asleep in her bed on the dock. */
export function startNapNow(s: Companions): void {
  s.bedOwned = true;
  Object.assign(s.dog, bedSpot(s.spots), { shape: 'curl', face: 1, path: [], reaction: 'none' });
  s.nap = { phase: 'curl', phaseMs: 0, napMs: NAP_TUNING.curlMs[1], wakeMs: NAP_TUNING.wakeMs };
}
