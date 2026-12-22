import type { TimeOfDay } from './clock';
import { daysBetween, isValidDate } from './daily/dates';
import { CHAT_LINES, SNOW_LINES, WELCOME_LINES } from './data/pajkelLines';
import type { WeatherId } from './data/weather';
import type { Rng } from './random';

/**
 * Pajkel's chat and welcome-back (slice 33). Pure: the scene hands in what is going on, this picks the line. No Phaser, no clock of its own
 * (all times are passed in), the random numbers come from the injected `rng`.
 */
export const CHAT_TUNING = {
  /** A tap inside this long after the last line does nothing at all. */
  cooldownMs: 3000,
  /** A line is not said again until this many other lines were said. */
  noRepeat: 4,
  /** "Just now" for a lost fish or a medal / gold catch, in game minutes. */
  recentGameMin: 2,
  /** A bag with this many free slots or fewer counts as nearly full. */
  bagFreeSlots: 1,
  /** Sunny and overcast weather, and "she has been fed today", are only talked about this often (the rest of the time the lower buckets get their turn). */
  calmWeatherChance: 1 / 3,
  fedChance: 1 / 2,
  /** The welcome comes this long after the scene has settled (real ms). */
  welcomeDelayMs: 3000,
  /** This many days away (or more) is "away"; fewer (but at least one) is "back". */
  awayDays: 3,
};

export type ChatBucket = 'season' | 'lost' | 'praise' | 'lucky' | 'bag' | 'weather' | 'dog' | 'time' | 'place' | 'generic';

/** What Bestia is up to (only the things worth a line). */
export type DogMood = 'asleep' | 'fed' | 'fetching';

export interface ChatContext {
  /** A fish got away within `recentGameMin` game minutes. */
  lostRecently: boolean;
  /** A medal or a gold-star catch within `recentGameMin` game minutes. */
  praiseRecently: boolean;
  /** The lucky stone has charges left. */
  lucky: boolean;
  /** Slots used and the bag's size. */
  bagCount: number;
  bagSlots: number;
  weather?: WeatherId;
  /** Asleep and mid-fetch beat fed-today. */
  dog: readonly DogMood[];
  tod: TimeOfDay;
  place: 'lake' | 'river' | 'quarry' | 'sea';
  /**
   * The season's lines: Christmas ones inside Dec 1 - Jan 6 (slice 48), plain winter ones for the rest of winter (slice 59). They take a share of
   * the time-of-day / place / generic turns.
   */
  seasonal?: readonly string[];
  /** Winter: rain falls as snow, so the rain lines are the snow ones. */
  snowing?: boolean;
}

/** What `tapChat` remembers between taps: the last lines said and when (scene ms), so it can cool down and not repeat. */
export interface ChatState {
  recent: readonly string[];
  lastAtMs: number | null;
}

export const newChatState = (): ChatState => ({ recent: [], lastAtMs: null });

/** Game minutes as one running number (day 1 starts at 0), so "within 2 game minutes" works across midnight. */
export const gameMinuteOf = (clock: { day: number; minute: number }): number => (clock.day - 1) * 1440 + clock.minute;

/** Was `at` (a game minute, or null for never) within the "just now" window of `now`? A clock that went backwards (a loaded save) is not recent. */
export const isRecent = (now: number, at: number | null): boolean => at !== null && now >= at && now - at <= CHAT_TUNING.recentGameMin;

const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

/** The lines of one bucket for this context (a bucket with sub-lists picks the sub-list). */
function linesOf(bucket: ChatBucket, ctx: ChatContext, dogMood?: DogMood): readonly string[] {
  switch (bucket) {
    case 'lost': return CHAT_LINES.lost;
    case 'praise': return CHAT_LINES.praise;
    case 'lucky': return CHAT_LINES.lucky;
    case 'bag': return CHAT_LINES.bag;
    case 'weather': return ctx.weather === 'rain' && ctx.snowing ? SNOW_LINES : ctx.weather ? CHAT_LINES.weather[ctx.weather] : [];
    case 'dog': return dogMood ? CHAT_LINES.dog[dogMood] : [];
    case 'time': return CHAT_LINES.time[ctx.tod];
    case 'place': return CHAT_LINES.place[ctx.place];
    case 'generic': return CHAT_LINES.generic;
    case 'season': return ctx.seasonal ?? [];
  }
}

/** The dog mood to talk about, if any: asleep, then mid-fetch, then (only some of the time) fed today. */
function dogMoodOf(ctx: ChatContext, rng: Rng): DogMood | undefined {
  if (ctx.dog.includes('asleep')) return 'asleep';
  if (ctx.dog.includes('fetching')) return 'fetching';
  if (ctx.dog.includes('fed') && rng() < CHAT_TUNING.fedChance) return 'fed';
  return undefined;
}

/**
 * The buckets that apply now, best first. The first five are events and always win; the weather and Bestia (when it is not a calm sunny or
 * overcast day, or he is merely fed) come next. Then the time of day, the place and anything else share the rest of the chances equally, so a
 * quiet afternoon at the lake does not say the same four time-of-day lines over and over.
 */
export function chatBuckets(ctx: ChatContext, rng: Rng): { bucket: ChatBucket; dogMood?: DogMood }[] {
  const out: { bucket: ChatBucket; dogMood?: DogMood }[] = [];
  if (ctx.lostRecently) out.push({ bucket: 'lost' });
  if (ctx.praiseRecently) out.push({ bucket: 'praise' });
  if (ctx.lucky) out.push({ bucket: 'lucky' });
  if (ctx.bagSlots > 0 && ctx.bagSlots - ctx.bagCount <= CHAT_TUNING.bagFreeSlots) out.push({ bucket: 'bag' });
  if (ctx.weather && (ctx.weather === 'rain' || ctx.weather === 'windy' || ctx.weather === 'fog' || rng() < CHAT_TUNING.calmWeatherChance)) out.push({ bucket: 'weather' });
  const mood = dogMoodOf(ctx, rng);
  if (mood) out.push({ bucket: 'dog', dogMood: mood });
  // The rest: the three kinds in a random order (each once), so each gets its turn and a bucket whose lines were all just used falls through to the next.
  const rest: ChatBucket[] = ctx.seasonal && ctx.seasonal.length > 0 ? ['season', 'time', 'place', 'generic'] : ['time', 'place', 'generic'];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  for (const b of rest) out.push({ bucket: b });
  return out;
}

/** One line for this context that is not among the `recent` ones, with the bucket it came from. Never empty (the generic bucket has more lines than `noRepeat`). */
export function pickChatLine(ctx: ChatContext, recent: readonly string[], rng: Rng): { bucket: ChatBucket; line: string } {
  for (const { bucket, dogMood } of chatBuckets(ctx, rng)) {
    const fresh = linesOf(bucket, ctx, dogMood).filter((l) => !recent.includes(l));
    if (fresh.length > 0) return { bucket, line: pick(fresh, rng) };
  }
  // Cannot happen (generic is longer than the memory), but never say nothing.
  return { bucket: 'generic', line: pick(CHAT_LINES.generic, rng) };
}

export interface ChatTap {
  state: ChatState;
  /** The line to say, or null while he is still cooling down (the tap then does nothing). */
  line: string | null;
  bucket?: ChatBucket;
}

/** A tap on Pajkel at scene time `nowMs`: a line (and the new memory), or nothing inside the 3 s cooldown. */
export function tapChat(state: ChatState, ctx: ChatContext, nowMs: number, rng: Rng): ChatTap {
  if (state.lastAtMs !== null && nowMs >= state.lastAtMs && nowMs - state.lastAtMs < CHAT_TUNING.cooldownMs) return { state, line: null };
  const { bucket, line } = pickChatLine(ctx, state.recent, rng);
  return { state: { recent: [...state.recent, line].slice(-CHAT_TUNING.noRepeat), lastAtMs: nowMs }, line, bucket };
}

/** Remembers a line said some other way (the welcome), so the chat does not repeat it right after. */
export const noteSaid = (state: ChatState, line: string, nowMs: number): ChatState => ({ recent: [...state.recent, line].slice(-CHAT_TUNING.noRepeat), lastAtMs: nowMs });

// ---- Welcome back ----------------------------------------------------------------------------

export type WelcomeKind = 'back' | 'away';

/**
 * Is it a welcome day? `welcomeDay` is the real date of the last welcome (saved), `today` the real date now. The same day or an earlier one
 * (the device date went back) = no welcome; 1-2 days = "back"; 3 or more = "away". A player who has never played (`played` false) gets no
 * welcome (the intro does the talking), only the date is recorded.
 */
export function welcomeKind(welcomeDay: string | undefined, today: string, played: boolean): WelcomeKind | null {
  if (!isValidDate(today)) return null;
  if (!isValidDate(welcomeDay)) return played ? 'back' : null;
  const gap = daysBetween(welcomeDay, today);
  if (gap <= 0) return null;
  return gap >= CHAT_TUNING.awayDays ? 'away' : 'back';
}

/** One welcome line for the kind and the time of day. */
export const welcomeLine = (kind: WelcomeKind, tod: TimeOfDay, rng: Rng): string => pick(WELCOME_LINES[kind][tod], rng);
