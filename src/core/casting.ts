import type { Rod } from './gear';

/** Time for the power meter to go 0 → 1 (it then falls back to 0 and repeats). */
export const CHARGE_HALF_CYCLE_MS = 900;

/** A release before this long is a tap, not a cast: it cancels the charge (a bare tap on the water used to cast a tiny cast). */
export const MIN_HOLD_MS = 180;

/** Cast power never drops below this, so a quick tap still drops the bobber in the water. */
export const MIN_POWER = 0.1;

/** The meter stays at full power for this long before it starts falling back (makes a max cast hittable). */
export const FULL_POWER_HOLD_MS = 250;

/**
 * Power (0..1) after holding for `heldMs`. Ping-pongs so releasing at the right moment is a skill:
 * 0 → 1 over one half cycle, HOLDS at 1 for `holdMs`, then back down to 0, and so on.
 */
export function chargePower(heldMs: number, halfCycleMs = CHARGE_HALF_CYCLE_MS, holdMs = FULL_POWER_HOLD_MS): number {
  const period = 2 * halfCycleMs + holdMs;
  const t = Math.max(0, heldMs) % period;
  if (t <= halfCycleMs) return t / halfCycleMs;
  if (t <= halfCycleMs + holdMs) return 1;
  return 1 - (t - halfCycleMs - holdMs) / halfCycleMs;
}

/** Distance in meters the bobber lands at for a given power. */
export function castDistance(power: number, rod: Rod): number {
  const p = Math.min(1, Math.max(MIN_POWER, power));
  return p * rod.maxCastM;
}

/** Where a place lets the cast be aimed sideways (slice 35c): the open-water span in screen x, and the column a plain cast lands in. */
export interface AimRange {
  minX: number;
  maxX: number;
  homeX: number;
}

/** A press this close to the home column (px) lands in it exactly, so a thumb that is "straight ahead" casts as ever. */
export const AIM_SNAP_PX = 10;

/**
 * The screen x a cast lands at when the thumb pressed at `pressX` (slice 35c, the quarry's aimed cast): the press x clamped to the open
 * water and rounded to a whole pixel, with a small dead zone round the home column. Pure; the hold still sets the distance.
 */
export function aimCastX(pressX: number, aim: AimRange): number {
  const x = Math.round(Math.min(aim.maxX, Math.max(aim.minX, pressX)));
  return Math.abs(x - aim.homeX) <= AIM_SNAP_PX ? aim.homeX : x;
}
