import { tx } from '../i18n';
import { LUCKY_TUNING } from '../core/luckyStone';
import type { PlayerState } from '../core/inventory';

/** The toast when a 5-skip gives the lucky stone (slice 33): two short lines so it fits the 360 px screen. */
export const LUCKY_TOAST = tx('Lucky stone!\nSteadier line for {0} fights', LUCKY_TUNING.charges);

/** Dev flag (slice 33, sandboxed): `?lucky=N` starts with N lucky stone charges (1 to 5). Anything else changes nothing. */
export function luckyDevFlag(p: PlayerState, params: URLSearchParams): PlayerState {
  if (!params.has('lucky')) return p;
  const n = Math.floor(Number(params.get('lucky')));
  return Number.isFinite(n) && n >= 1 ? { ...p, luckyStone: Math.min(LUCKY_TUNING.charges, n) } : p;
}
