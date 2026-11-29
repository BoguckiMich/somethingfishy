import type { PlayerState } from '../core/inventory';
import { WEEKLY_KINDS, rollWeeklyKind, weeklyOf, type WeeklyQuest } from '../core/quests/weekly';
import { weekStart } from '../core/daily/dates';

/**
 * Dev flags of the weekly quest (slice 33, dev server only, sandboxed so nothing is saved):
 * `?debug=weekly` opens the notice board on a weekly quest that is part way through; `&wkind=species|fish|gold|records|night|river|lure` picks the kind;
 * `&wprog=N` sets the progress (the quest finishes at its target); `&wdone=1` finishes it (the Claim button shows; `&wdone=claimed` shows it claimed).
 */
export function weeklyDevFlags(p: PlayerState, params: URLSearchParams, today: string): PlayerState {
  const dbg = params.get('debug') === 'weekly';
  if (!dbg && !params.has('wkind') && !params.has('wprog') && !params.has('wdone')) return p;
  const week = weeklyOf(p)?.week ?? weekStart(today);
  const kind = WEEKLY_KINDS.find((k) => k === params.get('wkind')) ?? weeklyOf(p)?.quest.kind ?? 'fish';
  let q: WeeklyQuest = weeklyOf(p)?.quest.kind === kind ? weeklyOf(p)!.quest : rollWeeklyKind(kind, week, p);
  const wprog = Number(params.get('wprog'));
  // A readable bar by default: about 60 % of the way.
  const progress = params.has('wprog') && Number.isFinite(wprog) ? Math.max(0, Math.floor(wprog)) : Math.floor(q.target * 0.6);
  const finish = params.get('wdone') === '1' || params.get('wdone') === 'claimed';
  const clamped = finish ? q.target : Math.min(q.target, progress);
  // The species quest counts its list: show real species so the numbers agree.
  const species = q.kind === 'species' ? ['perch', 'roach', 'rudd', 'bleak', 'crucian', 'eel', 'ide'].slice(0, clamped) : undefined;
  q = { ...q, progress: clamped, done: clamped >= q.target, claimed: finish && params.get('wdone') === 'claimed', ...(species ? { species } : {}) };
  return { ...p, weekly: { week, quest: q } };
}
