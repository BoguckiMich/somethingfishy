import { FIGHT_TUNING } from './fishingSession';
import { isGoldOrBetter, type Tier } from './data/stars';

/** A longer guard for a catch worth savouring (slice 37), so an excited thumb does not skip it. */
export const SPECIAL_SHOW_OFF_GUARD_MS = 1200;

export interface ShowOffGuardInput {
  /** The fish log's verdict for this catch. */
  outcome: 'newSpecies' | 'newRecord' | 'normal';
  /** The tier of the catch (gold star or medal count as special). */
  tier: Tier;
  /** A trophy or the legendary (also the Pale One). */
  unique: boolean;
}

/** How long a won fight's show-off ignores taps: 400 ms normally, 1200 ms for a new species, record, gold, medal, trophy or legendary. */
export function showOffGuardMs(c: ShowOffGuardInput): number {
  const special = c.outcome !== 'normal' || isGoldOrBetter(c.tier) || c.unique;
  return special ? SPECIAL_SHOW_OFF_GUARD_MS : FIGHT_TUNING.showOffGuardMs;
}
