import { isUnique, speciesById } from './data/fish';
import { SHOP_BAITS } from './data/baits';
import { LOOT_TUNING, LOOT_WEIGHTS, PLACE_COIN_MUL, TREASURE_TUNING, type LootKind } from './data/treasure';
import { addTreats } from './feeding';
import { findFossil, nextFossil } from './fossils';
import { addBait, type PlayerState } from './inventory';
import type { Location } from './location';
import { gainLucky, luckyChargesOf, LUCKY_TUNING } from './luckyStone';
import { randInt, randRange, type Rng } from './random';

/**
 * Treasure in the fight (slice 53). A chest turns up in about one fight in eight; keeping the catch zone over it (Classic) or the line's needle in the gold
 * (Line) for long enough grabs it. Missing it costs nothing, and a grabbed chest is hers even if the fish gets away (cozy: a chest is never wasted).
 * Pure: the roll takes its own rng, so a fight with no chest plays exactly as it did before, and `tickTreasure` never touches the fight's rng.
 */

export type ChestStyle = 'classic' | 'line';
/** hidden: not up yet; shown: on the bar / the water; grabbed: hers; gone: the Line glint sank (Classic's chest stays to the end). */
export type ChestPhase = 'hidden' | 'shown' | 'grabbed' | 'gone';

export interface TreasureState {
  style: ChestStyle;
  /** Fight time (ms) the chest appears at. */
  appearMs: number;
  /** Classic: where it sits on the bar, 0 (bottom) .. 1. Line: unused (0). */
  pos: number;
  /** A phase 0..1 for the view (where the Line glint drifts, how the chest wobbles). */
  drift: number;
  /** Time (ms) of overlap that grabs it. */
  needMs: number;
  /** Line only: how long it shows. */
  windowMs?: number;
  progressMs: number;
  phase: ChestPhase;
}

/** What the session needs to decide: its own rng (never the fight's) and the dev force flag. Absent from the context = no chests at all. */
export interface TreasureCtx {
  rng: Rng;
  force?: boolean;
}

/** Rolls a chest for a fight that is starting. Draws only from `tc.rng`, and nothing at all for a trophy or a legendary. */
export function planTreasure(tc: TreasureCtx | undefined, speciesId: string, style: ChestStyle): TreasureState | undefined {
  if (!tc || isUnique(speciesById(speciesId))) return undefined;
  if (!tc.force && tc.rng() >= TREASURE_TUNING.chance) return undefined;
  const t = TREASURE_TUNING;
  const appearMs = Math.round(randRange(tc.rng, ...(style === 'line' ? t.line.appearS : t.appearS)) * 1000);
  const pos = style === 'classic' ? randRange(tc.rng, t.classic.posMin, t.classic.posMax) : 0;
  const drift = tc.rng();
  return {
    style,
    appearMs,
    pos,
    drift,
    needMs: style === 'classic' ? t.classic.needMs : t.line.needMs,
    ...(t[style].windowMs !== undefined ? { windowMs: t[style].windowMs } : {}),
    progressMs: 0,
    phase: 'hidden',
  };
}

/**
 * Advances the chest. `elapsedMs` is the fight's clock after this tick, `dtMs` how much of it passed, `overlap` whether the zone covers the chest (Classic)
 * or the needle is in the gold (Line) at the end of the tick. Counts only while the chest is showing.
 */
export function tickTreasure(t: TreasureState, dtMs: number, elapsedMs: number, overlap: boolean): TreasureState {
  if (t.phase === 'grabbed' || t.phase === 'gone') return t;
  if (t.phase === 'hidden') return elapsedMs >= t.appearMs ? { ...t, phase: 'shown' } : t;
  if (t.windowMs !== undefined && elapsedMs >= t.appearMs + t.windowMs) return { ...t, phase: 'gone' };
  if (!overlap) return t;
  const progressMs = Math.min(t.needMs, t.progressMs + dtMs);
  return { ...t, progressMs, phase: progressMs >= t.needMs ? 'grabbed' : 'shown' };
}

/** Share grabbed so far, 0..1 (the ring). */
export const treasureProgress = (t: TreasureState): number => (t.phase === 'grabbed' ? 1 : Math.min(1, t.progressMs / t.needMs));
/** Is there a chest to draw (showing, or just grabbed)? */
export const treasureVisible = (t: TreasureState | undefined): t is TreasureState => t !== undefined && (t.phase === 'shown' || t.phase === 'grabbed');

/** How long the chest still has (ms), or Infinity when it stays to the end of the fight. */
export const chestLeftMs = (t: TreasureState, elapsedMs: number): number => (t.windowMs === undefined ? Infinity : Math.max(0, t.appearMs + t.windowMs - elapsedMs));

/** The view blinks the chest (hides it on every other beat) in its last second, so a sinking chest is no surprise. Never once grabbed. */
export const chestBlinkHidden = (t: TreasureState, elapsedMs: number): boolean => t.phase === 'shown' && chestLeftMs(t, elapsedMs) < 1000 && Math.floor(elapsedMs / 100) % 2 === 1;

// ---- What is inside -------------------------------------------------------------------------------

export type Loot =
  | { kind: 'coins'; coins: number; /** The big pile (3 %). */ big?: true }
  | { kind: 'bait'; baitId: string; n: number }
  | { kind: 'treats'; n: number }
  | { kind: 'lucky'; charges: number }
  | { kind: 'fossil'; fossilId: string };

const roundTo = (n: number, step: number): number => Math.max(step, Math.round(n / step) * step);

function pickKind(rng: Rng): LootKind {
  const kinds = Object.keys(LOOT_WEIGHTS) as LootKind[];
  const total = kinds.reduce((s, k) => s + LOOT_WEIGHTS[k], 0);
  let r = rng() * total;
  for (const k of kinds) {
    r -= LOOT_WEIGHTS[k];
    if (r < 0) return k;
  }
  return 'coins';
}

/** The special baits her shop here sells (a chest never holds a bait she cannot buy at this place). */
export function baitsHere(loc: Pick<Location, 'shop'>): string[] {
  return SHOP_BAITS.map((b) => b.id).filter((id) => loc.shop.bait.includes(id));
}

export interface ChestOpened {
  player: PlayerState;
  loot: Loot;
}

/** Opens a chest at `loc`: rolls what is inside and puts it in the player. Counts the chest. Never mutates. */
export function openChest(p: PlayerState, rng: Rng, loc: Pick<Location, 'id' | 'shop'>): ChestOpened {
  const kind = pickKind(rng);
  const mul = PLACE_COIN_MUL[loc.id] ?? 1;
  const coinLoot = (min: number, max: number, big?: true): Loot => ({ kind: 'coins', coins: roundTo(randInt(rng, min, max) * mul, LOOT_TUNING.round), ...(big ? { big } : {}) });
  let loot: Loot;
  switch (kind) {
    case 'bait': {
      const here = baitsHere(loc);
      loot = here.length > 0 ? { kind: 'bait', baitId: here[randInt(rng, 0, here.length - 1)], n: randInt(rng, LOOT_TUNING.bait.min, LOOT_TUNING.bait.max) } : coinLoot(LOOT_TUNING.coins.min, LOOT_TUNING.coins.max);
      break;
    }
    case 'treats':
      loot = { kind: 'treats', n: randInt(rng, LOOT_TUNING.treats.min, LOOT_TUNING.treats.max) };
      break;
    case 'lucky':
      // Already full of charges: coins instead (the stone would add nothing).
      loot = luckyChargesOf(p) >= LUCKY_TUNING.charges ? coinLoot(LOOT_TUNING.coins.min, LOOT_TUNING.coins.max) : { kind: 'lucky', charges: LUCKY_TUNING.charges };
      break;
    case 'jackpot': {
      // The quarry's jackpot is a fossil she still lacks; otherwise (and anywhere else) a big pile of coins.
      const fossil = loc.id === 'old-quarry' ? nextFossil(p) : null;
      loot = fossil ? { kind: 'fossil', fossilId: fossil.id } : coinLoot(LOOT_TUNING.jackpotCoins.min, LOOT_TUNING.jackpotCoins.max, true);
      break;
    }
    default:
      loot = coinLoot(LOOT_TUNING.coins.min, LOOT_TUNING.coins.max);
  }
  return { player: { ...applyLoot(p, loot, rng), chests: chestsOf(p) + 1 }, loot };
}

/** Puts a loot in the player (the fossil goes through the fossil rules). Never mutates. */
export function applyLoot(p: PlayerState, loot: Loot, rng: Rng): PlayerState {
  switch (loot.kind) {
    case 'coins':
      return { ...p, coins: p.coins + loot.coins };
    case 'bait':
      return addBait(p, loot.baitId, loot.n);
    case 'treats':
      return addTreats(p, loot.n);
    case 'lucky':
      return gainLucky(p);
    case 'fossil':
      return findFossil(p, rng, loot.fossilId).player;
  }
}

// ---- The counter ------------------------------------------------------------------------------------

/** "Chests found" (lifetime); anything odd reads as 0. */
export const chestsOf = (p: Pick<PlayerState, 'chests'>): number => (typeof p.chests === 'number' && Number.isFinite(p.chests) && p.chests >= 1 ? Math.min(999_999, Math.floor(p.chests)) : 0);
