import { isValidDate } from '../daily/dates';
import { WAKE_MINUTE } from '../bedtime';
import { timeOfDay } from '../clock';
import {
  BLINK_DAY_LINES,
  BLINK_NIGHT_LINES,
  CHAPTERS,
  EYE_DAY_LINES,
  EYE_NIGHT_LINES,
  FERRYMAN_BEAT,
  IRONJAW_BEAT,
  OTHER_ANGLER_BEAT,
  JOURNAL,
  JOURNAL_BLINK_DAY,
  JOURNAL_BLINK_NIGHT,
  JOURNAL_EYE_DAY,
  JOURNAL_EYE_NIGHT,
  JOURNAL_E1,
  JOURNAL_FERRYMAN,
  JOURNAL_IRONJAW,
  JOURNAL_OTHER_ANGLER,
  JOURNAL_PALE,
  JOURNAL_Q7_LATE,
  PALE_BEAT,
  STORY_FACTS,
  STORY_FACT_REPLACES,
  STORY_LINES,
  STORY_TUNING,
  type ChapterDef,
  type JournalDef,
  type JournalIcon,
  type Thinker,
} from '../data/story';
import type { PlayerState } from '../inventory';
import { speciesById } from '../data/fish';
import { allDone as bundlesAllDone, doneCount as bundlesDone } from '../checklist/checklist';
import { questsOf } from '../quests/quests';
import { speciesCaught } from '../fishLog';

/**
 * Story chapters (slice 21), pure. "Today" is injected (the device's real local date, as for the bait
 * box); nothing here reads a clock. The save keeps the date each chapter was *seen* on, so a chapter
 * the player never saw is offered again. Chapters follow PROGRESS (milestones), strictly in order, and at
 * most `STORY_TUNING.perDay` are seen per real date.
 */
export interface StoryState {
  /** Chapter id -> the date it was seen on. */
  done: Record<string, string>;
  /** Pajkel lines waiting to be said (ids of STORY_LINES), oldest first. */
  queue: string[];
  /** The Pale One bonus card was shown. */
  pale: boolean;
  /** The date the Pale One card was shown (the journal's order); older saves have none. */
  paleOn?: string;
  /** The Ferryman bonus card was shown (slice 25f), and the date (the journal's order). */
  ferryman?: true;
  ferrymanOn?: string;
  /** The Ironjaw bonus card was shown (slice 35e), and the date. */
  ironjaw?: true;
  ironjawOn?: string;
  /** The Other Angler bonus card was shown (slice 51d), and the date. */
  otherAngler?: true;
  otherAnglerOn?: string;
  /**
   * The finale (slice 51f): the game minute (day x 1440 + minute) at which the sea checklist was first seen done. The finale is due at the first dawn after it (`finaleMode`).
   * Stored once; missing = not armed yet.
   */
  finaleArmed?: number;
  /** The epilogue card (E1, slice 51f) was shown, the real date, and the game minute it was shown at (Pajkel's morning line comes at the first 06:00 after it). */
  epilogue?: true;
  epilogueOn?: string;
  epilogueAt?: number;
  /** Pajkel's morning line after the epilogue ("Old friend of yours?") was queued. */
  morningSaid?: true;
  /** Q4 was told as the night blink (the journal's version); missing = the day bottle. */
  blinkNight?: boolean;
  /** The night blink was shown later, as a bonus, after Q4 was told by day (blinkNight is then true too). */
  blinkLater?: true;
  /** Q7 was told after the road was already fixed (the journal's alternative thought). */
  q7Late?: boolean;
  /** O5 was told as the night eye (the journal's version); missing = the day bottle. */
  eyeNight?: boolean;
  /** The date Pajkel last said "enough for today" (slice 42), so it is said once per real date. */
  capSaid?: string;
  /** How many journal pages she had seen when she last opened the Story tab (the dot). */
  looked?: number;
}

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

const QUIET_PLACE = 'quiet-lake';
export const newStory = (): StoryState => ({ done: {}, queue: [], pale: false });
export const storyOf = (p: PlayerState): StoryState => normalizeStory(p.story);

const ALL: readonly ChapterDef[] = Object.values(CHAPTERS).flat();
export const chapterById = (id: string): ChapterDef | undefined => ALL.find((c) => c.id === id);
export const chaptersOf = (place: string): readonly ChapterDef[] => (has(CHAPTERS, place) ? CHAPTERS[place] : []);
export const lineText = (id: string): string | undefined => (has(STORY_LINES, id) ? STORY_LINES[id] : undefined);

/** The latest date a chapter was seen on, or null. */
export function lastSeenDate(s: StoryState): string | null {
  let last: string | null = null;
  for (const d of Object.values(s.done)) if (last === null || d > last) last = d;
  return last;
}

/** Progress flags recorded once (stored only when true; older saves have none, see storyMilestones for what is derived). */
export interface MilestoneFlags {
  /** A daily quest was claimed. */
  quest?: true;
  /** A fish was caught in deep water. */
  deep?: true;
  /** She played at 21:00 or later on the game clock. */
  night?: true;
  /** River bend (slice 25e): she has been there (R1), a fish was caught at the river (R2), in the seam band (R3). */
  arrived?: true;
  river?: true;
  seam?: true;
  /** She was at the river at dusk (R4), or at night, when the dusk was missed (R4's fallback). */
  riverDusk?: true;
  riverNight?: true;
  /** River catches made after R3 was told, counted up to `STORY_TUNING.r4FallbackCatches` (R4's other fallback). */
  lateCatches?: number;
  /** Old quarry (slice 35d): she has been there (O1), a fish was caught there (O2), a fossil glint came up (O3), she was there at noon (O4). */
  quarry?: true;
  qCatch?: true;
  glint?: true;
  qNoon?: true;
  /** Quarry catches made after O2 until O3 was told (O3's fallback), and after O3 until O4 was told (O4's fallback), each counted up to `STORY_TUNING.quarryFallbackCatches`. */
  glintCatches?: number;
  noonCatches?: number;
  /** Sea pier (slice 51c): she has been there (S1), the real date of her latest visit (S2 wants a date after S1's, S3 one after S2's), and the sea catches made after S1 / after S2 (the two catch fallbacks, each counted up to `STORY_TUNING.seaFallbackCatches`). */
  sea?: true;
  seaLast?: string;
  s2Catches?: number;
  s3Catches?: number;
}

/** The flags that are plain yes/no (the others carry a count or a date). */
export type FlagName = Exclude<keyof MilestoneFlags, 'lateCatches' | 'glintCatches' | 'noonCatches' | 's2Catches' | 's3Catches' | 'seaLast'>;

export function normalizeMilestones(v: unknown): MilestoneFlags {
  const o = typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const out: MilestoneFlags = {};
  if (o.quest === true) out.quest = true;
  if (o.deep === true) out.deep = true;
  if (o.night === true) out.night = true;
  if (o.arrived === true) out.arrived = true;
  if (o.river === true) out.river = true;
  if (o.seam === true) out.seam = true;
  if (o.riverDusk === true) out.riverDusk = true;
  if (o.riverNight === true) out.riverNight = true;
  if (typeof o.lateCatches === 'number' && Number.isFinite(o.lateCatches) && o.lateCatches >= 1) out.lateCatches = Math.min(Math.floor(o.lateCatches), STORY_TUNING.r4FallbackCatches);
  if (o.quarry === true) out.quarry = true;
  if (o.qCatch === true) out.qCatch = true;
  if (o.glint === true) out.glint = true;
  if (o.qNoon === true) out.qNoon = true;
  for (const k of ['glintCatches', 'noonCatches'] as const) {
    const n = o[k];
    if (typeof n === 'number' && Number.isFinite(n) && n >= 1) out[k] = Math.min(Math.floor(n), STORY_TUNING.quarryFallbackCatches);
  }
  if (o.sea === true) out.sea = true;
  if (isValidDate(o.seaLast)) out.seaLast = o.seaLast;
  for (const k of ['s2Catches', 's3Catches'] as const) {
    const n = o[k];
    if (typeof n === 'number' && Number.isFinite(n) && n >= 1) out[k] = Math.min(Math.floor(n), STORY_TUNING.seaFallbackCatches);
  }
  return out;
}

/** A flag was reached: the new player (the same object when nothing changes). */
export function withFlag(p: PlayerState, flag: FlagName): PlayerState {
  const m = normalizeMilestones(p.milestones);
  return m[flag] ? p : { ...p, milestones: { ...m, [flag]: true } };
}

/** The minute of the game clock counts as a night visit (21:00 up to, not including, 05:00). */
export const isNightVisit = (minute: number): boolean => minute >= STORY_TUNING.nightFromMinute || minute < WAKE_MINUTE;

/** Flags that can be read off the rest of the save (a claimed quest today, a deep species in the log), merged with the stored ones. */
export function recordMilestones(p: PlayerState): PlayerState {
  let out = p;
  if (questsOf(p).list.some((q) => q.claimed)) out = withFlag(out, 'quest');
  if (Object.keys(p.log).some((id) => speciesById(id)?.zone === 'deep')) out = withFlag(out, 'deep');
  return out;
}

/** Which chapter's milestone is met, by chapter id; pure, derived from the player (old saves included). */
export function storyMilestones(p: PlayerState): Record<string, boolean> {
  const m = normalizeMilestones(recordMilestones(p).milestones);
  const bundles = bundlesDone(p);
  return {
    Q1: speciesCaught(p.log) > 0,
    Q2: m.quest === true,
    Q3: m.deep === true,
    Q4: m.night === true || bundles >= STORY_TUNING.q4FallbackBundles,
    Q5: bundles >= 1,
    Q6: p.rodId === 'carbon',
    Q7: bundles >= STORY_TUNING.q7Bundles,
    // River bend (RIVER_BEND.md decision 6): R1 the first arrival (the list only counts while she is there), R2 the first river catch, R3 the first catch
    // in the seam, R4 the first dusk (or, so it never stalls: night came without one, or the third river catch after R3), R5 the first river bundle,
    // R6 the river checklist done.
    R1: m.arrived === true,
    R2: m.river === true,
    R3: m.seam === true,
    R4: m.riverDusk === true || m.riverNight === true || (m.lateCatches ?? 0) >= STORY_TUNING.r4FallbackCatches,
    R5: bundlesDone(p, 'river-bend') >= 1,
    R6: bundlesAllDone(p, 'river-bend'),
    // Old quarry (OLD_QUARRY.md section 8): O1 the first arrival, O2 the first catch, O3 the first fossil glint (forced on the third catch after O2), O4 the first noon
    // there (fallback: the third catch after O3), O5 the first quarry bundle, O6 the second, O7 the checklist done.
    O1: m.quarry === true,
    O2: m.qCatch === true,
    O3: m.glint === true || (m.glintCatches ?? 0) >= STORY_TUNING.quarryFallbackCatches,
    O4: m.qNoon === true || (m.noonCatches ?? 0) >= STORY_TUNING.quarryFallbackCatches,
    O5: bundlesDone(p, 'old-quarry') >= 1,
    O6: bundlesDone(p, 'old-quarry') >= 2,
    O7: bundlesAllDone(p, 'old-quarry'),
    // Sea pier (SEA_PIER.md section 8): S1 the first arrival, S2 a visit on a later real day than S1's (fallback: the third sea catch after S1), S3 a visit on a later day than S2's
    // (fallback: the third catch after S2), S4 the first sea bundle. S5 and E1 are slice 51f.
    S1: m.sea === true,
    S2: dayAfter(m.seaLast, storyOf(p).done.S1) || (m.s2Catches ?? 0) >= STORY_TUNING.seaFallbackCatches,
    S3: dayAfter(m.seaLast, storyOf(p).done.S2) || (m.s3Catches ?? 0) >= STORY_TUNING.seaFallbackCatches,
    S4: bundlesDone(p, 'sea-pier') >= 1,
  };
}

/** Is the latest visit date strictly later than the date a chapter was seen on (false when either is missing)? */
const dayAfter = (visit: string | undefined, seen: string | undefined): boolean => visit !== undefined && seen !== undefined && visit > seen;

/** "In Waves" is done: every sea checklist bundle is finished. The hook for the finale (slice 51f: S5 comes at the next dawn after this). */
export const seaChecklistDone = (p: PlayerState): boolean => bundlesAllDone(p, 'sea-pier');

/** She is at the Sea pier on this real date: the arrival (S1) and the date of the latest visit (S2 and S3 want a later day than the chapter before). The same player comes back when nothing changes. */
export function recordSeaVisit(p: PlayerState, today: string): PlayerState {
  const here = withFlag(p, 'sea');
  if (!isValidDate(today)) return here;
  const m = normalizeMilestones(here.milestones);
  return m.seaLast !== undefined && m.seaLast >= today ? here : { ...here, milestones: { ...m, seaLast: today } };
}

/** A fish was caught at the sea: the catches after S1 (S2's fallback) and after S2 (S3's fallback), each counted up to `STORY_TUNING.seaFallbackCatches`. */
export function recordSeaCatch(p: PlayerState): PlayerState {
  const s = storyOf(p);
  const m = normalizeMilestones(p.milestones);
  const cap = STORY_TUNING.seaFallbackCatches;
  if (has(s.done, 'S1') && !has(s.done, 'S2') && (m.s2Catches ?? 0) < cap) return { ...p, milestones: { ...m, s2Catches: (m.s2Catches ?? 0) + 1 } };
  if (has(s.done, 'S2') && !has(s.done, 'S3') && (m.s3Catches ?? 0) < cap) return { ...p, milestones: { ...m, s3Catches: (m.s3Catches ?? 0) + 1 } };
  return p;
}

/** A fish was caught at the Old quarry: the first one (O2), and the catches after O2 (O3's fallback) and after O3 (O4's fallback). */
export function recordQuarryCatch(p: PlayerState): PlayerState {
  const s = storyOf(p);
  const out = withFlag(p, 'qCatch');
  const m = normalizeMilestones(out.milestones);
  const cap = STORY_TUNING.quarryFallbackCatches;
  if (has(s.done, 'O2') && !has(s.done, 'O3') && (m.glintCatches ?? 0) < cap) return { ...out, milestones: { ...m, glintCatches: (m.glintCatches ?? 0) + 1 } };
  if (has(s.done, 'O3') && !has(s.done, 'O4') && (m.noonCatches ?? 0) < cap) return { ...out, milestones: { ...m, noonCatches: (m.noonCatches ?? 0) + 1 } };
  return out;
}

/** She is at the quarry at this game minute: the visit itself (O1), and the noon hours (O4). The same player comes back when nothing changes. */
export function recordQuarryVisit(p: PlayerState, minute: number): PlayerState {
  const here = withFlag(p, 'quarry');
  const n = STORY_TUNING.quarryNoon;
  return minute >= n.fromHour * 60 && minute < n.toHour * 60 ? withFlag(here, 'qNoon') : here;
}

/**
 * The moment scheduler came due at the quarry: while O2 is told and O3 is not, a daytime moment is (by `glintRollChance`) the glint that opens O3. Returns the player
 * with the flag, or null when this roll is an ordinary moment. The rng is only drawn when the glint can come.
 */
export function rollQuarryGlint(p: PlayerState, daytime: boolean, rng: () => number): PlayerState | null {
  const s = storyOf(p);
  if (!daytime || !has(s.done, 'O2') || has(s.done, 'O3') || normalizeMilestones(p.milestones).glint) return null;
  return rng() < STORY_TUNING.glintRollChance ? withFlag(p, 'glint') : null;
}

/** The random "fossil glint" moment only comes once O3 was told: the first fossil is always O3's. */
export const glintMomentLocked = (s: StoryState): boolean => !has(s.done, 'O3');

/** Lines the log adds to a species' page, for the chapters she has been told (slice 35d). */
export function storyFactsFor(s: StoryState, speciesId: string): string[] {
  return (has(STORY_FACTS, speciesId) ? STORY_FACTS[speciesId] : []).filter((f) => factTold(s, f.chapter) && STORY_FACT_REPLACES[speciesId] !== f.chapter).map((f) => f.text);
}

/** A chapter's fact is unlocked: the chapter was told (E1 is the epilogue card, not a chapter of the list). */
const factTold = (s: StoryState, chapter: string): boolean => (chapter === 'E1' ? s.epilogue === true : has(s.done, chapter));

/** The fact that replaces a species' own fact on its log page for good (the Pale One after E1: "Alex caught it twice."), or undefined. */
export function storyFactReplacement(s: StoryState, speciesId: string): string | undefined {
  const chapter = has(STORY_FACT_REPLACES, speciesId) ? STORY_FACT_REPLACES[speciesId] : undefined;
  if (chapter === undefined || !factTold(s, chapter)) return undefined;
  return STORY_FACTS[speciesId]?.find((f) => f.chapter === chapter)?.text;
}

// ---- The finale and the epilogue (slice 51f) ----------------------------------------------------------

/** The game's whole minutes since day 0 (the clock's day and the minute of the day): one number for "when". */
export const absMinute = (day: number, minute: number): number => day * 1440 + minute;

/** The dawn the finale waits for: 05:00 up to, not including, 07:00 on the game clock. */
export const FINALE_DAWN = { from: 5 * 60, to: 7 * 60 } as const;
export const inFinaleDawn = (minute: number): boolean => minute >= FINALE_DAWN.from && minute < FINALE_DAWN.to;

/** The finale (S5) was told. */
export const finaleSeen = (s: StoryState): boolean => has(s.done, 'S5');

/** The sea checklist is done and the finale not told: remember when it was first seen done (stored once; the same state comes back when nothing changes). */
export function armFinale(s: StoryState, p: PlayerState, nowAbs: number): StoryState {
  if (s.finaleArmed !== undefined || finaleSeen(s) || !seaChecklistDone(p) || !Number.isFinite(nowAbs)) return s;
  return { ...s, finaleArmed: Math.max(0, Math.floor(nowAbs)) };
}

/** The start (absolute minute) of the first dawn that begins strictly after `armed`. */
export function firstDawnAfter(armed: number): number {
  const day = Math.floor(armed / 1440);
  const same = day * 1440 + FINALE_DAWN.from;
  return same > armed ? same : same + 1440;
}

/**
 * Is the finale due now, and how: 'dawn' while the clock is in the dawn window of a dawn after the checklist was done (the normal case), 'late' when that first dawn is past and she is
 * at the sea at another hour (it plays at the start of her next visit, with a dawn tint). Null when not armed, already told, or the first dawn has not come yet.
 */
export function finaleMode(s: StoryState, nowAbs: number, minute: number): 'dawn' | 'late' | null {
  if (s.finaleArmed === undefined || finaleSeen(s) || nowAbs < firstDawnAfter(s.finaleArmed)) return null;
  return inFinaleDawn(minute) ? 'dawn' : 'late';
}

/** The epilogue card is due: the finale was told and the Pale One is caught again (the scene asks on a Pale One catch at the lake). */
export const epilogueDue = (s: StoryState): boolean => finaleSeen(s) && s.epilogue !== true;

/** The epilogue card was shown on this real date at this game minute (`nowAbs`); Pajkel's morning line is then waiting for 06:00. Twice changes nothing. */
export function markEpilogueSeen(s: StoryState, today: string, nowAbs: number): StoryState {
  if (s.epilogue) return s;
  return { ...s, epilogue: true, ...(isValidDate(today) ? { epilogueOn: today } : {}), ...(Number.isFinite(nowAbs) ? { epilogueAt: Math.max(0, Math.floor(nowAbs)) } : {}) };
}

/** Pajkel's "Old friend of yours?" is due: the first 06:00 after the epilogue card has come, and it was not said yet. */
export function morningLineDue(s: StoryState, nowAbs: number): boolean {
  if (!s.epilogue || s.morningSaid || s.epilogueAt === undefined) return false;
  const day = Math.floor(s.epilogueAt / 1440);
  const same = day * 1440 + STORY_TUNING.e1MorningMinute;
  return nowAbs >= (same > s.epilogueAt ? same : same + 1440);
}

/** The morning line is queued for Pajkel (he says it when he can speak); remembered, so it comes once. */
export function markMorningSaid(s: StoryState): StoryState {
  return s.morningSaid ? s : queueLines({ ...s, morningSaid: true }, ['e1']);
}

/** A fish was caught at the river (`band` is the id of the water band it bit in): the first catch (R2), the first in the seam (R3), and the catches after R3 (R4's fallback). */
export function recordRiverCatch(p: PlayerState, band: string): PlayerState {
  const s = storyOf(p);
  let out = withFlag(p, 'river');
  if (band === 'seam') out = withFlag(out, 'seam');
  const m = normalizeMilestones(out.milestones);
  if (has(s.done, 'R3') && !has(s.done, 'R4') && (m.lateCatches ?? 0) < STORY_TUNING.r4FallbackCatches) {
    out = { ...out, milestones: { ...m, lateCatches: (m.lateCatches ?? 0) + 1 } };
  }
  return out;
}

/** She is at the river at this game minute: dusk counts as R4's dusk visit; the night coming without one (she was there as it fell) lets R4 through too. */
export function recordRiverVisit(p: PlayerState, minute: number): PlayerState {
  const t = timeOfDay(minute);
  const here = withFlag(p, 'arrived');
  if (t === 'dusk') return withFlag(here, 'riverDusk');
  if (t === 'night') return withFlag(here, 'riverNight');
  return here;
}

/** How many chapters were seen on this real date (a clock set back counts later dates too). */
export function seenToday(s: StoryState, today: string): number {
  return Object.values(s.done).filter((d) => d >= today).length;
}

/** True when another chapter may be told on this date: fewer than `STORY_TUNING.perDay` were seen today. */
export function slotFree(s: StoryState, today: string, catchUp = false): boolean {
  return isValidDate(today) && seenToday(s, today) < (catchUp ? STORY_TUNING.catchUpPerDay : STORY_TUNING.perDay);
}

/**
 * Today's chapter at this place: the next unseen one (strict order, never skipping), when its milestone is met
 * (`milestones`, by chapter id; see storyMilestones) and the day's cap is not reached; else null. `catchUp` raises
 * the day's cap to `STORY_TUNING.catchUpPerDay` (the road is fixed, so the rest of the story should not trail behind); order and milestones still apply.
 */
export function todaysChapter(s: StoryState, today: string, place: string, milestones: Readonly<Record<string, boolean>>, catchUp = false): ChapterDef | null {
  const next = chaptersOf(place).find((c) => !has(s.done, c.id)) ?? null;
  // The finale ignores the day's cap (slice 51f): it is the ending, not one more daily chapter.
  if (!next || (next.ignoresCap !== true && !slotFree(s, today, catchUp)) || !isValidDate(today)) return null;
  return milestones[next.id] === true ? next : null;
}

/** Appends lines to the queue (unknown ids dropped, the oldest dropped past the cap). */
export function queueLines(s: StoryState, ids: readonly string[]): StoryState {
  const queue = [...s.queue, ...ids.filter((id) => has(STORY_LINES, id))].slice(-STORY_TUNING.queueMax);
  return { ...s, queue };
}

/**
 * The next waiting line, taken off the queue, when Pajkel can speak (`canSpeak`); null (nothing
 * changes) when he cannot or nothing waits.
 */
export function nextLine(s: StoryState, canSpeak: boolean): { story: StoryState; id: string; text: string } | null {
  if (!canSpeak || s.queue.length === 0) return null;
  const [id, ...rest] = s.queue;
  return { story: { ...s, queue: rest }, id, text: STORY_LINES[id] };
}

/**
 * She has seen a chapter: it is recorded with today's date and its Pajkel lines are queued
 * (`lines` overrides the chapter's own, for the two versions of Q4). Seeing it twice changes nothing.
 */
export function markSeen(s: StoryState, id: string, today: string, lines?: readonly string[], night?: boolean, late?: boolean): StoryState {
  const chapter = chapterById(id);
  if (!chapter || !isValidDate(today) || has(s.done, id)) return s;
  const next: StoryState = { ...s, done: { ...s.done, [id]: today }, ...(id === 'Q4' && night ? { blinkNight: true } : {}), ...(id === 'O5' && night ? { eyeNight: true } : {}), ...(id === 'Q7' && late ? { q7Late: true } : {}) };
  return queueLines(next, lines ?? chapter.after);
}

/** The lines Q4 queues, by version. */
export const blinkLines = (night: boolean): readonly string[] => (night ? BLINK_NIGHT_LINES : BLINK_DAY_LINES);

/** The lines O5 queues, by version (the night eye makes Pajkel wonder why the water is warm; the day bottle says nothing). */
export const eyeLines = (night: boolean): readonly string[] => (night ? EYE_NIGHT_LINES : EYE_DAY_LINES);

/** Which version of Q4 plays: the night blink needs Pajkel asleep in the car and a dark sky. */
export const blinkIsNight = (pajkelAsleepInCar: boolean, nightSky: boolean): boolean => pajkelAsleepInCar && nightSky;

/**
 * A chapter that should wait: the night blink before midnight while Pajkel is not yet asleep in the car
 * (it would fall back to the day bottle). Midnight sends him to the car, then it can play.
 */
export function chapterWaits(chapter: ChapterDef, minute: number, pajkelInCar: boolean): boolean {
  return chapter.kind === 'blink' && timeOfDay(minute) === 'night' && minute >= 12 * 60 && !pajkelInCar;
}

/** Q4 was told by day: the first night Pajkel sleeps in the car under a night sky, the blink plays once more as a bonus beat. */
export const secondBlinkDue = (s: StoryState, nightSky: boolean, pajkelInCar: boolean): boolean =>
  has(s.done, 'Q4') && s.blinkNight !== true && s.blinkLater !== true && nightSky && pajkelInCar;

/** The bonus blink was seen: the journal page becomes the night version and Pajkel's night lines queue. Twice changes nothing. */
export function markSecondBlink(s: StoryState): StoryState {
  if (!has(s.done, 'Q4') || s.blinkNight === true || s.blinkLater === true) return s;
  return queueLines({ ...s, blinkNight: true, blinkLater: true }, BLINK_NIGHT_LINES);
}

/** The lines Q7 queues: the usual, or the alternative when the road was already fixed. */
export const q7Lines = (roadFixed: boolean): readonly string[] => (roadFixed ? ['q7Road'] : ['q7']);

/** The Pale One bonus beat has not been shown yet. */
export const paleBeatDue = (s: StoryState): boolean => !s.pale;

/** The card was shown: remembered once, and Pajkel's line queued. */
export function markPaleSeen(s: StoryState, today?: string): StoryState {
  if (s.pale) return s;
  return queueLines({ ...s, pale: true, ...(today !== undefined && isValidDate(today) ? { paleOn: today } : {}) }, PALE_BEAT.after);
}

/** The Ferryman bonus beat has not been shown yet. */
export const ferrymanBeatDue = (s: StoryState): boolean => s.ferryman !== true;

/** The card was shown: remembered once, and Pajkel's line queued. */
export function markFerrymanSeen(s: StoryState, today?: string): StoryState {
  if (s.ferryman) return s;
  return queueLines({ ...s, ferryman: true, ...(today !== undefined && isValidDate(today) ? { ferrymanOn: today } : {}) }, FERRYMAN_BEAT.after);
}

/** The Ironjaw bonus beat has not been shown yet. */
export const ironjawBeatDue = (s: StoryState): boolean => s.ironjaw !== true;

/** The card was shown: remembered once, and Pajkel's line queued. */
export function markIronjawSeen(s: StoryState, today?: string): StoryState {
  if (s.ironjaw) return s;
  return queueLines({ ...s, ironjaw: true, ...(today !== undefined && isValidDate(today) ? { ironjawOn: today } : {}) }, IRONJAW_BEAT.after);
}

/** The Other Angler bonus beat has not been shown yet. */
export const otherAnglerBeatDue = (s: StoryState): boolean => s.otherAngler !== true;

/** The card was shown: remembered once, and Pajkel's line queued. */
export function markOtherAnglerSeen(s: StoryState, today?: string): StoryState {
  if (s.otherAngler) return s;
  return queueLines({ ...s, otherAngler: true, ...(today !== undefined && isValidDate(today) ? { otherAnglerOn: today } : {}) }, OTHER_ANGLER_BEAT.after);
}

/** Anything saved -> a valid StoryState (never throws): unknown chapters, bad dates and unknown lines are dropped. */
export function normalizeStory(v: unknown): StoryState {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return newStory();
  const o = v as Record<string, unknown>;
  const done: Record<string, string> = {};
  if (typeof o.done === 'object' && o.done !== null && !Array.isArray(o.done)) {
    for (const [id, date] of Object.entries(o.done)) if (chapterById(id) && isValidDate(date)) done[id] = date;
  }
  const queue = Array.isArray(o.queue) ? o.queue.filter((id): id is string => typeof id === 'string' && has(STORY_LINES, id)) : [];
  const out: StoryState = { done, queue: queue.slice(-STORY_TUNING.queueMax), pale: o.pale === true };
  if (o.pale === true && isValidDate(o.paleOn)) out.paleOn = o.paleOn;
  if (o.ferryman === true) {
    out.ferryman = true;
    if (isValidDate(o.ferrymanOn)) out.ferrymanOn = o.ferrymanOn;
  }
  if (o.ironjaw === true) {
    out.ironjaw = true;
    if (isValidDate(o.ironjawOn)) out.ironjawOn = o.ironjawOn;
  }
  if (o.otherAngler === true) {
    out.otherAngler = true;
    if (isValidDate(o.otherAnglerOn)) out.otherAnglerOn = o.otherAnglerOn;
  }
  if (o.blinkNight === true && has(done, 'Q4')) out.blinkNight = true;
  if (o.blinkLater === true && has(done, 'Q4')) out.blinkLater = true;
  if (o.q7Late === true && has(done, 'Q7')) out.q7Late = true;
  if (o.eyeNight === true && has(done, 'O5')) out.eyeNight = true;
  if (typeof o.finaleArmed === 'number' && Number.isFinite(o.finaleArmed) && o.finaleArmed >= 0) out.finaleArmed = Math.floor(o.finaleArmed);
  if (o.epilogue === true && has(done, 'S5')) {
    out.epilogue = true;
    if (isValidDate(o.epilogueOn)) out.epilogueOn = o.epilogueOn;
    if (typeof o.epilogueAt === 'number' && Number.isFinite(o.epilogueAt) && o.epilogueAt >= 0) out.epilogueAt = Math.floor(o.epilogueAt);
    if (o.morningSaid === true) out.morningSaid = true;
  }
  if (isValidDate(o.capSaid)) out.capSaid = o.capSaid;
  if (typeof o.looked === 'number' && Number.isFinite(o.looked) && o.looked >= 1) out.looked = Math.min(Math.floor(o.looked), maxJournalPages());
  return out;
}

/** The most pages the journal can ever hold (every chapter with a page, the three bonus pages and the road card): `looked` never needs to count past it. */
export function maxJournalPages(): number {
  const done: Record<string, string> = {};
  for (const c of ALL) done[c.id] = '2000-01-01';
  return journalEntries({ done, queue: [], pale: true, ferryman: true, ironjaw: true, otherAngler: true, epilogue: true }, true).length;
}

/** One page of the story journal (slice 22d). */
export interface JournalEntry {
  /** The place the page belongs to (the journal tags the River bend's pages). */
  place: string;
  /** The chapter id, or 'pale' for the bonus page. */
  id: string;
  icon: JournalIcon;
  /** The bottle's note, or the one-line description of the moment. */
  text: string;
  by: Thinker;
  thought: string;
}

/**
 * The pages she has seen, oldest first (by the date each was seen on; chapter order inside a day; a page with no date,
 * the Pale One of an older save, goes after the others; Q8 is last). Unseen chapters never show. `roadFixed` is the
 * Q8 card: it is not a daily chapter, so it is not in the story state.
 */
export function journalEntries(s: StoryState, roadFixed = false): JournalEntry[] {
  const page = (id: string, def: JournalDef, text: string, place = QUIET_PLACE): JournalEntry => ({ id, place, icon: def.icon, text, by: def.by, thought: def.thought });
  const rows: { entry: JournalEntry; date: string | null; rank: number }[] = [];
  ALL.forEach((chapter, rank) => {
    if (!has(s.done, chapter.id)) return;
    const def = chapter.id === 'Q4' ? (s.blinkNight ? JOURNAL_BLINK_NIGHT : JOURNAL_BLINK_DAY) : chapter.id === 'O5' ? (s.eyeNight ? JOURNAL_EYE_NIGHT : JOURNAL_EYE_DAY) : chapter.id === 'Q7' && s.q7Late ? JOURNAL_Q7_LATE : has(JOURNAL, chapter.id) ? JOURNAL[chapter.id] : undefined;
    if (def) rows.push({ entry: page(chapter.id, def, def.text ?? chapter.text ?? '', chapter.place), date: s.done[chapter.id], rank });
  });
  if (s.pale) rows.push({ entry: page('pale', JOURNAL_PALE, JOURNAL_PALE.text ?? ''), date: s.paleOn ?? null, rank: ALL.length });
  if (s.ferryman) rows.push({ entry: page('ferryman', JOURNAL_FERRYMAN, JOURNAL_FERRYMAN.text ?? '', 'river-bend'), date: s.ferrymanOn ?? null, rank: ALL.length + 1 });
  if (s.ironjaw) rows.push({ entry: page('ironjaw', JOURNAL_IRONJAW, JOURNAL_IRONJAW.text ?? '', 'old-quarry'), date: s.ironjawOn ?? null, rank: ALL.length + 2 });
  if (s.epilogue) rows.push({ entry: page('E1', JOURNAL_E1, JOURNAL_E1.text ?? ''), date: s.epilogueOn ?? null, rank: ALL.length + 4 });
  if (s.otherAngler) rows.push({ entry: page('otherAngler', JOURNAL_OTHER_ANGLER, JOURNAL_OTHER_ANGLER.text ?? '', 'sea-pier'), date: s.otherAnglerOn ?? null, rank: ALL.length + 3 });
  rows.sort((a, b) => {
    if (a.date === null || b.date === null) return a.date === b.date ? a.rank - b.rank : a.date === null ? 1 : -1;
    return a.date < b.date ? -1 : a.date > b.date ? 1 : a.rank - b.rank;
  });
  const out = rows.map((r) => r.entry);
  if (roadFixed) {
    // The road page ends the lake's pages: before the river's, which come after the drive.
    const firstRiver = out.findIndex((e) => e.place !== QUIET_PLACE);
    out.splice(firstRiver < 0 ? out.length : firstRiver, 0, page('Q8', JOURNAL.Q8, JOURNAL.Q8.text ?? ''));
  }
  return out;
}

/** The pages grouped by place, the place she is at first (each keeps its own order); places without pages are left out. */
export function journalGroups(entries: readonly JournalEntry[], current: string): { place: string; entries: JournalEntry[] }[] {
  const places = [current, ...[...new Set(entries.map((e) => e.place))].filter((p) => p !== current)];
  return places.map((place) => ({ place, entries: entries.filter((e) => e.place === place) })).filter((g) => g.entries.length > 0);
}

/** "Chapter n of 7": the chapters seen (the Pale One and the road-fixed pages are bonuses and do not count). */
export const journalChapterCount = (s: StoryState, roadFixed = false, place = QUIET_PLACE): number => journalEntries(s, roadFixed).filter((e) => e.id !== 'pale' && e.id !== 'ferryman' && e.id !== 'ironjaw' && e.id !== 'otherAngler' && e.id !== 'E1' && e.id !== 'Q8' && e.place === place).length;

/** How many chapters a place tells (the "of 7" and "of 6" of the journal). */
export const journalTotal = (place: string): number => chaptersOf(place).length;

/** A page was added since she last opened the Story tab. */
export const journalHasNew = (s: StoryState, roadFixed = false): boolean => journalEntries(s, roadFixed).length > (s.looked ?? 0);

/** She opened the Story tab: everything so far is read. */
export function markJournalLooked(s: StoryState, roadFixed = false): StoryState {
  const n = journalEntries(s, roadFixed).length;
  return n === (s.looked ?? 0) ? s : { ...s, looked: n };
}

/** Nothing worth saving (a fresh game stores no key). */
export const storyIsEmpty = (s: StoryState): boolean => Object.keys(s.done).length === 0 && s.queue.length === 0 && !s.pale && !s.ferryman && !s.ironjaw && !s.otherAngler && s.finaleArmed === undefined;
