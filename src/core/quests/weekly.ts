import type { TimeOfDay } from '../clock';
import { isValidDate, weekStart, weekdayIndex } from '../daily/dates';
import { SHOP_BAITS } from '../data/baits';
import { QUEST_TUNING, WEEKLY_TUNING as T } from '../data/quests';
import { allDone as checklistAllDone } from '../checklist/checklist';
import { baitCount, type PlayerState } from '../inventory';
import { randInt, seededRng, type Rng } from '../random';
import { speciesCaught } from '../fishLog';
import { hashString, payReward, type QuestReward } from './quests';

/**
 * The weekly quest (slice 33). Pure, like the dailies: "today" is injected, the roll is seeded from the week, the quest is stored in the save.
 * One quest per Monday-to-Sunday week (the Monday's date is the week's key, from the local real date). On a later week a finished but unclaimed
 * quest is paid first, so a week's reward is never lost and never paid twice (the `claimed` flag, and a week key that only moves forward).
 */
export type WeeklyKind = 'species' | 'fish' | 'gold' | 'records' | 'night' | 'river' | 'lure';
export const WEEKLY_KINDS: readonly WeeklyKind[] = ['species', 'fish', 'gold', 'records', 'night', 'river', 'lure'];

export interface WeeklyQuest {
  kind: WeeklyKind;
  /** How much is asked (different species, fish, gold stars, records, night fish, river fish, lure fish). */
  target: number;
  progress: number;
  done: boolean;
  claimed: boolean;
  reward: QuestReward;
  /** `species` only: the different species counted so far this week. */
  species?: string[];
}

export interface WeeklyState {
  /** The Monday (YYYY-MM-DD) of the week it was rolled for. */
  week: string;
  quest: WeeklyQuest;
}

export const weeklyOf = (p: Pick<PlayerState, 'weekly'>): WeeklyState | null => p.weekly ?? null;

/** What a catch means for the weekly quest. */
export interface WeeklyCatch {
  speciesId: string;
  timeOfDay: TimeOfDay;
  /** A strictly longer fish of a species already in the log. */
  isRecord: boolean;
  /** Gold star or a medal. */
  gold: boolean;
  /** The place id the fish came from ('quiet-lake', 'river-bend'). */
  placeId: string;
  lure?: boolean;
}

// ---- What is possible ------------------------------------------------------------------------

/** The River bend is open: the Quiet Lake checklist is done (the road is fixed), or she is standing there. */
export const riverOpen = (p: PlayerState): boolean => p.place === 'river-bend' || checklistAllDone(p, 'quiet-lake');

/** The kinds that make sense for her now: records need a few species in the log, the river needs the road, the lure needs the spinning rod. */
export function availableWeeklyKinds(p: PlayerState): WeeklyKind[] {
  return WEEKLY_KINDS.filter((k) => {
    if (k === 'records') return speciesCaught(p.log) >= QUEST_TUNING.beatRecordMinSpecies;
    if (k === 'river') return riverOpen(p);
    if (k === 'lure') return p.spinRod === true;
    return true;
  });
}

// ---- Rolling ---------------------------------------------------------------------------------

type Range = readonly [number, number];
const lerp = (r: Range, s: number): number => Math.round(r[0] + (r[1] - r[0]) * s);
const shareOf = (target: number, r: Range): number => (r[1] === r[0] ? 0.5 : (target - r[0]) / (r[1] - r[0]));

/** The bait bundle: 2 glow bait, or 5 of the shop bait she has the least of (ties go to the seeded pick). */
function baitBundle(p: PlayerState, rng: Rng): { id: string; n: number } {
  if (rng() < T.glowChance) return { id: 'glow', n: T.glowN };
  const least = Math.min(...SHOP_BAITS.map((b) => baitCount(p, b.id)));
  const pool = SHOP_BAITS.filter((b) => baitCount(p, b.id) === least);
  return { id: pool[randInt(rng, 0, pool.length - 1)].id, n: T.shopN };
}

/** Rolls the quest of `kind` for a week: the target and the reward, from the week's own seed. */
export function rollWeeklyKind(kind: WeeklyKind, week: string, p: PlayerState): WeeklyQuest {
  const rng = seededRng(hashString(`${week}weekly${kind}`));
  const range: Range = T.targets[kind];
  const target = randInt(rng, range[0], range[1]);
  const coins = lerp(T.coins[kind], shareOf(target, range));
  return { kind, target, progress: 0, done: false, claimed: false, reward: { coins, worms: 0, bait: baitBundle(p, rng) }, ...(kind === 'species' ? { species: [] } : {}) };
}

/** The quest of a week: a kind picked from what she can reach (seeded by the week, not the same kind as last week's when there is a choice), then rolled. */
export function rollWeekly(week: string, p: PlayerState, previous?: WeeklyKind): WeeklyQuest {
  let kinds = availableWeeklyKinds(p);
  if (T.avoidRepeat && previous && kinds.length > 1) kinds = kinds.filter((k) => k !== previous);
  const rng = seededRng(hashString(`${week}weekly`));
  return rollWeeklyKind(kinds[randInt(rng, 0, kinds.length - 1)], week, p);
}

// ---- Week change -----------------------------------------------------------------------------

/**
 * Makes sure the stored weekly quest is this week's. On a later week a finished, unclaimed quest is paid into the purse first, then a new one is
 * rolled. On the same week, an earlier one (the device clock was set back) or an invalid `today`, nothing changes. A save without one rolls now.
 */
export function syncWeekly(player: PlayerState, today: string): { player: PlayerState; paid: QuestReward | null; rolled: boolean } {
  if (!isValidDate(today)) return { player, paid: null, rolled: false };
  const week = weekStart(today);
  const cur = weeklyOf(player);
  if (cur && isValidDate(cur.week) && week <= cur.week) return { player, paid: null, rolled: false };
  const owed = cur && cur.quest.done && !cur.quest.claimed ? cur.quest.reward : null;
  const paidPlayer = owed ? payReward(player, owed) : player;
  return { player: { ...paidPlayer, weekly: { week, quest: rollWeekly(week, paidPlayer, cur?.quest.kind) } }, paid: owed, rolled: true };
}

// ---- Progress --------------------------------------------------------------------------------

/** One catch counted: the new quest and whether it just became done (a finished quest never changes). */
export function weeklyOnCatch(q: WeeklyQuest, c: WeeklyCatch): { quest: WeeklyQuest; completed: boolean } {
  if (q.done) return { quest: q, completed: false };
  let progress = q.progress;
  let species = q.species;
  switch (q.kind) {
    case 'species':
      if (!(species ?? []).includes(c.speciesId)) {
        species = [...(species ?? []), c.speciesId];
        progress = species.length;
      }
      break;
    case 'fish': progress++; break;
    case 'gold': if (c.gold) progress++; break;
    case 'records': if (c.isRecord) progress++; break;
    case 'night': if (c.timeOfDay === 'night') progress++; break;
    case 'river': if (c.placeId === 'river-bend') progress++; break;
    case 'lure': if (c.lure) progress++; break;
  }
  if (progress === q.progress) return { quest: q, completed: false };
  progress = Math.min(q.target, progress);
  const done = progress >= q.target;
  return { quest: { ...q, progress, done, ...(species ? { species } : {}) }, completed: done };
}

/** The player with a catch applied to the weekly quest (a no-op without one). */
export function applyWeeklyCatch(p: PlayerState, c: WeeklyCatch): { player: PlayerState; completed: boolean } {
  const w = weeklyOf(p);
  if (!w) return { player: p, completed: false };
  const r = weeklyOnCatch(w.quest, c);
  return r.quest === w.quest ? { player: p, completed: false } : { player: { ...p, weekly: { ...w, quest: r.quest } }, completed: r.completed };
}

// ---- Claiming --------------------------------------------------------------------------------

/** Pays the finished quest once. Does nothing when it is not done or already claimed. */
export function claimWeekly(player: PlayerState): { player: PlayerState; paid: QuestReward | null } {
  const w = weeklyOf(player);
  if (!w || !w.quest.done || w.quest.claimed) return { player, paid: null };
  return { paid: w.quest.reward, player: { ...payReward(player, w.quest.reward), weekly: { ...w, quest: { ...w.quest, claimed: true } } } };
}

/** Days left of the week of `today`, counting today: 7 on Monday, 1 on Sunday. */
export const weekDaysLeft = (today: string): number => (isValidDate(today) ? 7 - weekdayIndex(today) : 7);

/** The weekly quest is done and waits for its Claim (the "!" badge). */
export const weeklyClaimable = (p: PlayerState): boolean => {
  const w = weeklyOf(p);
  return w !== null && w.quest.done && !w.quest.claimed;
};

// ---- Words -----------------------------------------------------------------------------------

/** "Catch 6 different species", "Catch 35 fish", "Catch 3 gold-star fish"... */
export function weeklyText(q: WeeklyQuest): string {
  const n = q.target;
  switch (q.kind) {
    case 'species': return `Catch ${n} different species`;
    case 'fish': return `Catch ${n} fish`;
    case 'gold': return n === 1 ? 'Catch a gold-star fish' : `Catch ${n} gold-star fish`;
    case 'records': return n === 1 ? 'Beat a personal best' : `Beat ${n} personal bests`;
    case 'night': return `Catch ${n} fish at night`;
    case 'river': return `Catch ${n} fish at the River bend`;
    case 'lure': return `Catch ${n} fish on a lure`;
  }
}
