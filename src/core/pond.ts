import { inWinter } from './christmas/season';
import { allDone as checklistAllDone } from './checklist/checklist';
import { ICE_DRILL_COST, POND_ID } from './data/ice';
import type { PlayerState } from './inventory';

/** The Frozen pond (slice 60): when it is open, what the drill costs, and what happens when winter ends. `today` is the device's real date. */

export const pondSeason = (today: string): boolean => inWinter(today);

/** The River bend is open to her (the Quiet Lake checklist is done). */
const riverUnlocked = (p: PlayerState): boolean => p.place === 'river-bend' || checklistAllDone(p, 'quiet-lake');

/** She knows there is a pond: she has the drill, or has seen it on the map (`seen` id). */
export const POND_SEEN = 'frozenPond';
export const pondKnown = (p: PlayerState): boolean => p.iceDrill === true || p.place === POND_ID || (p.seen ?? []).includes(POND_SEEN);

export type PondStatus =
  /** Not on her map yet. */
  | 'hidden'
  /** Known, but it is not winter. */
  | 'thawed'
  /** Winter and unlocked, no drill yet. */
  | 'needDrill'
  | 'open';

export function pondStatus(p: PlayerState, today: string, unlockAll = false): PondStatus {
  if (!pondSeason(today)) return pondKnown(p) ? 'thawed' : 'hidden';
  if (p.iceDrill) return 'open';
  return unlockAll || riverUnlocked(p) || pondKnown(p) ? 'needDrill' : 'hidden';
}

export type BuyDrill = { ok: true; state: PlayerState } | { ok: false; state: PlayerState; error: 'owned' | 'coins' };

export function buyIceDrill(p: PlayerState): BuyDrill {
  if (p.iceDrill) return { ok: false, state: p, error: 'owned' };
  if (p.coins < ICE_DRILL_COST) return { ok: false, state: p, error: 'coins' };
  return { ok: true, state: { ...p, coins: p.coins - ICE_DRILL_COST, iceDrill: true } };
}

/** The season is over and she is (or was) at the pond: she wakes at Quiet Lake with everything she had. Null = nothing to do. */
export function wakeFromPond(p: PlayerState, today: string): PlayerState | null {
  if (p.place !== POND_ID || pondSeason(today)) return null;
  const { place: _gone, ...rest } = p;
  return { ...rest, seen: (p.seen ?? []).includes(POND_SEEN) ? p.seen : [...(p.seen ?? []), POND_SEEN] };
}

