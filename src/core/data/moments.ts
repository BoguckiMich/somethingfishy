import type { TideState } from '../tide';
/**
 * Tunables and note texts of the lake moments (GAME_DESIGN section 3, slice 14). The rules live in
 * core/moments/; the pictures in art/momentArt.ts and scenes/MomentsView.ts.
 */

export const LAKE_KINDS = ['duck', 'frog', 'jump', 'star', 'bottle', 'bubbles', 'shape'] as const;
/** The River bend's moments (slice 25e, docs/STORY.md section 4): they never appear at the lake, and the lake's never at the river. */
export const RIVER_KINDS = ['kingfisher', 'otter', 'lantern', 'paperBoat', 'heron'] as const;
/** The Old quarry's moments (slice 35d, docs/STORY.md section 4): a falling pebble, a glint with a fossil in the wall, a bat swarm at dusk, warm steam, a glow far down. */
export const QUARRY_KINDS = ['pebbleFall', 'fossilGlint', 'bats', 'steam', 'deepGlow'] as const;
/**
 * The Sea pier's moments (slice 51c, docs/STORY.md section 4 and SEA_PIER.md section 8): a gull eyeing the bait tin, a seal that Bestia boofs at, the lighthouse beam that pauses a beat too long,
 * a glowing wave, a polite tentacle far off, and the rock-pool finds on the wet sand (low tide only).
 */
export const SEA_KINDS = ['gullHeist', 'seal', 'lighthouseSkip', 'glowWave', 'tentacle', 'rockPool'] as const;
/** The moments that only come once the story is told (slice 51f): the winking star at Quiet Lake. They are not in the pools above: `momentsAt` adds them when asked. */
export const POST_STORY_KINDS = ['wink'] as const;
export const MOMENT_KINDS = [...LAKE_KINDS, ...RIVER_KINDS, ...QUARRY_KINDS, ...SEA_KINDS, ...POST_STORY_KINDS] as const;
export type MomentKind = (typeof MOMENT_KINDS)[number];

/** Which moments a place plays (`Location.momentsId`). */
export const MOMENT_POOLS: Record<string, readonly MomentKind[]> = { lake: LAKE_KINDS, river: RIVER_KINDS, quarry: QUARRY_KINDS, sea: SEA_KINDS };
/** The post-story moments each pool gains after the finale (slice 51f). */
export const POST_STORY_POOLS: Record<string, readonly MomentKind[]> = { lake: POST_STORY_KINDS };

export interface MomentDef {
  /** Game-clock window in hours: from (inclusive) to (exclusive); `to` < `from` wraps past midnight. */
  fromHour: number;
  toHour: number;
  /** A second window of the day (the otter comes at dawn and at dusk). */
  alsoFromHour?: number;
  alsoToHour?: number;
  /** Relative chance among the moments whose window is open. */
  weight: number;
  /** Part of the eerie pair: only at night, quiets the crickets while on screen. */
  uncanny: boolean;
  /** How long it stays on screen if nobody taps it (real ms; the bottle lingers longer). */
  durationMs: number;
  /** Only while the Sea pier's tide is in one of these states (slice 51c: the rock-pool finds come at low tide only). Missing = any tide. */
  tide?: readonly TideState[];
}

export const MOMENTS: Record<MomentKind, MomentDef> = {
  duck: { fromHour: 6, toHour: 19, weight: 4, uncanny: false, durationMs: 24_000 },
  frog: { fromHour: 18, toHour: 23, weight: 3, uncanny: false, durationMs: 22_000 },
  jump: { fromHour: 0, toHour: 24, weight: 4, uncanny: false, durationMs: 2_000 },
  star: { fromHour: 21, toHour: 4, weight: 2, uncanny: false, durationMs: 2_600 },
  bottle: { fromHour: 0, toHour: 24, weight: 2, uncanny: false, durationMs: 62_000 },
  bubbles: { fromHour: 1, toHour: 5, weight: 2.5, uncanny: true, durationMs: 12_000 },
  shape: { fromHour: 1, toHour: 5, weight: 2, uncanny: true, durationMs: 11_000 },
  // River bend (slice 25e). The lantern is the river's one uncanny moment (22-04, like the lake's pair it quiets the crickets).
  kingfisher: { fromHour: 6, toHour: 18, weight: 4, uncanny: false, durationMs: 14_000 },
  otter: { fromHour: 5, toHour: 8, alsoFromHour: 18, alsoToHour: 21, weight: 3, uncanny: false, durationMs: 22_000 },
  lantern: { fromHour: 22, toHour: 4, weight: 3, uncanny: true, durationMs: 24_000 },
  paperBoat: { fromHour: 0, toHour: 24, weight: 3, uncanny: false, durationMs: 26_000 },
  heron: { fromHour: 5, toHour: 9, weight: 3, uncanny: false, durationMs: 26_000 },
  // Old quarry (slice 35d). The steam and the deep glow are the quarry's uncanny pair (01-05 and 22-04); the glint was raised 0.8 -> 2.5 on 2026-11-29 and again on 2026-12-08 (the user had played a lot and found one fossil): weight 6, 06-20, on screen 40 s.
  pebbleFall: { fromHour: 0, toHour: 24, weight: 4, uncanny: false, durationMs: 9_000 },
  fossilGlint: { fromHour: 6, toHour: 20, weight: 6, uncanny: false, durationMs: 40_000 },
  bats: { fromHour: 18, toHour: 21, weight: 4, uncanny: false, durationMs: 14_000 },
  steam: { fromHour: 1, toHour: 5, weight: 3, uncanny: true, durationMs: 20_000 },
  deepGlow: { fromHour: 22, toHour: 4, weight: 1.2, uncanny: true, durationMs: 22_000 },
  // Sea pier (slice 51c). The polite tentacle is the sea's one uncanny moment and rare (03-05 is a short window with the lighthouse skip beside it). The rock pool only comes at low tide, when the sand is wet:
  // its weight is high because the low state lasts only about 2.6 real minutes (see SEA_LOW_TIDE_NUDGE too).
  gullHeist: { fromHour: 6, toHour: 20, weight: 4, uncanny: false, durationMs: 16_000 },
  seal: { fromHour: 6, toHour: 20, weight: 3, uncanny: false, durationMs: 18_000 },
  lighthouseSkip: { fromHour: 20, toHour: 6, weight: 3, uncanny: false, durationMs: 11_000 },
  glowWave: { fromHour: 21, toHour: 3, weight: 3.5, uncanny: false, durationMs: 12_000 },
  tentacle: { fromHour: 3, toHour: 5, weight: 0.8, uncanny: true, durationMs: 18_000 },
  rockPool: { fromHour: 5, toHour: 22, weight: 7, uncanny: false, durationMs: 34_000, tide: ['low'] },
  // After the finale (slice 51f): the extra star in the lake winks, 21-04, as often as a shooting star. A tap: a sparkle and 5-15 coins.
  wink: { fromHour: 21, toHour: 4, weight: 2, uncanny: false, durationMs: 15_000 },
};

/** The rock-pool finds (slice 51c): what a low-tide moment puts on the wet sand, and what a tap gives. */
export const ROCK_POOL_TUNING = {
  /** The three finds of one moment, in the order they show. */
  finds: ['crab', 'starfish', 'shell'] as const,
  /** Coins a tapped find gives. */
  coins: { min: 3, max: 8 },
  /** When the tide turns to low, a moment is due within this long (real ms) at the latest: the low tide lasts only a couple of real minutes. */
  lowTideNudgeMs: 18_000,
} as const;
export type RockFind = (typeof ROCK_POOL_TUNING.finds)[number];

export const MOMENT_TUNING = {
  /** Real-time gap between moments: uniform in [minMs, maxMs] (mean 3 minutes). */
  gapMs: { min: 90_000, max: 270_000 },
  /** Coins a shooting star gives when tapped. */
  starCoins: { min: 5, max: 15 },
  /** A bottle holds worms with this chance (about 1 in 4), this many. */
  bottleWormChance: 0.25,
  bottleWorms: { min: 2, max: 5 },
  /** A tapped paper boat at the river holds worms with this chance (about 1 in 4), this many (STORY.md section 4). */
  boatWormChance: 0.25,
  boatWorms: { min: 2, max: 5 },
  /** Cricket gain factor while an uncanny moment is on screen (eased by the ambient bed). */
  cricketDip: 0.2,
  /** A chapter figure on screen when a fight starts fades out this fast (real ms); lake moments wait instead (see pausedAlpha). */
  fadeOutMs: 400,
  /** A moment on screen while a fish is hooked, fought or shown off waits, dimmed to this alpha factor. */
  pausedAlpha: 0.6,
  /** The dim eases in and out over this long (real ms). */
  dimEaseMs: 250,
  /** A tap area is at least this big (game px, square), whatever the sprite size. */
  minTapPx: 40,
} as const;

export interface NoteDef {
  id: string;
  text: string;
  /** Only comes in a bottle between 22:00 and 05:00. */
  eerie?: boolean;
}

/** The bottle notes. Order never matters (they are shuffled), but ids must stay stable: they are saved. */
export const NOTES: readonly NoteDef[] = [
  { id: 'return-to-lake', text: 'If found, please return to the lake. — The Lake' },
  { id: 'worm-thief', text: 'Whoever keeps stealing my worms: I know it\'s you, duck.' },
  { id: 'perch-pike', text: 'The perch here are honest. The pike are not.' },
  { id: 'recipe', text: 'Recipe: one bream, one lemon, one patient friend.' },
  { id: 'old-carp', text: 'The old carp in the reeds is forty years old. Be nice to him.' },
  { id: 'gone-fishing', text: 'Gone fishing. Back never.' },
  { id: 'hello-somebody', text: 'I threw this in so somebody would read it. Hello, somebody!' },
  { id: 'tench-tip', text: 'Tip: the tench bite best when you stop staring at the bobber.' },
  { id: 'lost-bobber', text: 'Lost: one red bobber. Sentimental value. Reward: a nod.' },
  { id: 'raft', text: 'Day 3 on the raft. It is still a lake. I am still lost.' },
  { id: 'golden-tench', text: 'They say a golden tench rises in the rain, when the light is low.' },
  { id: 'warm-water', text: 'The water was warm tonight. It shouldn\'t be.', eerie: true },
  { id: 'extra-star', text: 'I counted the stars in the lake. There was one more than in the sky.', eerie: true },
];

/**
 * The post-story bottle notes (slice 51f, STORY.md question 8): W. writes from the warm place she moved to, and the lake says thank you. They join the random pool only once the
 * finale (S5) is told. Short, warm, a little funny, never sad. `{dog}` and `{companion}` are filled with the player's own names when the card opens. Ids are saved: never rename.
 */
export const POST_STORY_NOTES: readonly NoteDef[] = [
  { id: 'w-weather', text: "Weather's lovely here. The fish are purple. I'm told that's normal. — W." },
  { id: 'w-duck', text: 'Tell the duck I said hello. Tell the duck I know about the worms. — W.' },
  { id: 'w-dog', text: 'Please give {dog} an extra belly rub from me. She will know why. — W.' },
  { id: 'w-eye', text: 'The sea has a very large friend. It remembers you fondly. Good taste, honestly. — W.' },
  { id: 'w-hammock', text: "I fish from a hammock now. Highly recommended. The fish don't mind. Neither do I. — W." },
  { id: 'w-lake', text: 'Thank you for visiting. Come again when the stars are out. — The Lake' },
  { id: 'w-lantern', text: "A lantern bobs out there some nights. Don't worry, it's only somebody else fishing. — W." },
  { id: 'w-post', text: 'I still throw bottles in. Somebody has to keep the postal service going. — W.' },
];

/** Eerie notes come only inside this window of the game clock (hours, wraps past midnight). */
export const EERIE_NOTE_WINDOW = { fromHour: 22, toHour: 5 } as const;
