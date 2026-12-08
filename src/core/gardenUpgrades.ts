import { STARTER_BEDS } from './data/garden';
import { DECORATIONS, DECOR_IDS, GARDEN_UPGRADES, GARDEN_UPGRADE_IDS, decorById, gardenUpgradeById, type DecorId, type GardenUpgradeId } from './data/gardenUpgrades';
import { gardenOf, hasGlasshouse, withGarden, type Bed } from './garden';
import type { PlayerState } from './inventory';

/**
 * Glasshouse upgrades and decorations (slice 50). Pure: the player in, the player out. Upgrades are owned for good (`PlayerState.gardenUpgrades`);
 * the effects are read where the garden grows (`gardenMods` in core/garden.ts): the soil makes every stage 25 % shorter, the big can's watering also
 * covers the next stage, the sprinkler waters every bed by itself. The two extra plots are real corn beds added to the garden when bought.
 * Decorations are cosmetic: bought once (`gardenDecor.owned`), then switched on and off (`gardenDecor.on`).
 */
export type UpgradeError = 'notSold' | 'locked' | 'owned' | 'needFirst' | 'needCoins';

export type UpgradeResult = { ok: true; state: PlayerState } | { ok: false; state: PlayerState; error: UpgradeError; missing?: number };

const refuse = (state: PlayerState, error: UpgradeError, missing?: number): UpgradeResult => ({ ok: false, state, error, missing });

// ---- Upgrades --------------------------------------------------------------------------------------

export const hasUpgrade = (p: PlayerState, id: GardenUpgradeId): boolean => (p.gardenUpgrades ?? []).includes(id);

export type UpgradeStatus = 'owned' | 'available' | 'needsFirst';

/** Where one upgrade stands for her: owned, ready to buy, or waiting for the upgrade it needs. */
export function upgradeStatus(p: PlayerState, id: GardenUpgradeId): UpgradeStatus {
  if (hasUpgrade(p, id)) return 'owned';
  const need = gardenUpgradeById(id)?.needs;
  return need && !hasUpgrade(p, need) ? 'needsFirst' : 'available';
}

/** Where a new corn plot goes: after the five starter beds and any plot bought before, so the first bay stays as it was and the plots share the next one. */
function withPlot(p: PlayerState, now: number): PlayerState {
  const g = gardenOf(p, now);
  let at = STARTER_BEDS.length;
  g.beds.forEach((b, i) => {
    if (b.kind === 'corn' && i >= STARTER_BEDS.length) at = i + 1;
  });
  const bed: Bed = { kind: 'corn', prep: 0, stage: 0, progress: 0, watered: false, fed: false };
  return withGarden(p, { ...g, beds: [...g.beds.slice(0, at), bed, ...g.beds.slice(at)] });
}

/** Stores the garden brought up to date before an upgrade changes how it grows (the new speed or the sprinkler must not reach back in time). */
const settled = (p: PlayerState, now: number): PlayerState => withGarden(p, gardenOf(p, now));

/** Gives the upgrade without charging (the purchase and the dev flag share it). */
export function grantUpgrade(p: PlayerState, now: number, id: GardenUpgradeId): PlayerState {
  if (hasUpgrade(p, id)) return p;
  const up = gardenUpgradeById(id);
  if (!up) return p;
  let q = settled(p, now);
  if (up.plot) q = withPlot(q, now);
  return { ...q, gardenUpgrades: GARDEN_UPGRADE_IDS.filter((x) => x === id || hasUpgrade(q, x)) };
}

/** Buys one upgrade with coins. Needs the glasshouse and the upgrade it builds on (the second plot the first, the sprinkler the big can). */
export function buyUpgrade(p: PlayerState, now: number, id: string): UpgradeResult {
  const up = gardenUpgradeById(id);
  if (!up) return refuse(p, 'notSold');
  if (!hasGlasshouse(p)) return refuse(p, 'locked');
  if (hasUpgrade(p, up.id)) return refuse(p, 'owned');
  if (upgradeStatus(p, up.id) === 'needsFirst') return refuse(p, 'needFirst');
  if (p.coins < up.price) return refuse(p, 'needCoins', up.price - p.coins);
  return { ok: true, state: grantUpgrade({ ...p, coins: p.coins - up.price }, now, up.id) };
}

/** How many corn plots she has (4, plus the bought ones). */
export const plotCount = (p: PlayerState, now: number): number => gardenOf(p, now).beds.filter((b) => b.kind === 'corn').length;

// ---- Decorations -----------------------------------------------------------------------------------

export interface DecorState {
  owned: DecorId[];
  on: DecorId[];
}

export const decorOf = (p: PlayerState): DecorState => p.gardenDecor ?? { owned: [], on: [] };
export const hasDecor = (p: PlayerState, id: DecorId): boolean => decorOf(p).owned.includes(id);
/** Owned and switched on. */
export const decorOn = (p: PlayerState, id: DecorId): boolean => hasDecor(p, id) && decorOf(p).on.includes(id);
/** The decorations standing in the glasshouse now, in shop order. */
export const decorShown = (p: PlayerState): DecorId[] => DECOR_IDS.filter((id) => decorOn(p, id));

const order = (ids: readonly DecorId[]): DecorId[] => DECOR_IDS.filter((x) => ids.includes(x));

/** Gives a decoration (switched on) without charging. */
export function grantDecor(p: PlayerState, id: DecorId): PlayerState {
  if (hasDecor(p, id)) return p;
  const d = decorOf(p);
  return { ...p, gardenDecor: { owned: order([...d.owned, id]), on: order([...d.on, id]) } };
}

/** Buys a decoration with coins (it starts switched on). */
export function buyDecor(p: PlayerState, id: string): UpgradeResult {
  const d = decorById(id);
  if (!d) return refuse(p, 'notSold');
  if (!hasGlasshouse(p)) return refuse(p, 'locked');
  if (hasDecor(p, d.id)) return refuse(p, 'owned');
  if (p.coins < d.price) return refuse(p, 'needCoins', d.price - p.coins);
  return { ok: true, state: grantDecor({ ...p, coins: p.coins - d.price }, d.id) };
}

/** Switches an owned decoration on or off (a decoration she does not own is left alone). */
export function setDecor(p: PlayerState, id: DecorId, on: boolean): PlayerState {
  if (!hasDecor(p, id)) return p;
  const d = decorOf(p);
  return { ...p, gardenDecor: { owned: d.owned, on: order(on ? [...d.on, id] : d.on.filter((x) => x !== id)) } };
}

/** Hours of game time one nap (or one empty spell) of Bestia's on her cushion lasts. */
export const NAP_BLOCK_MINUTES = 90;
/** Is Bestia asleep on her cushion at this game minute? A pure scatter over 90 minute blocks: about two blocks in five, never in a pattern she could keep. */
export function bestiaNaps(now: number): boolean {
  const block = Math.floor(Math.max(0, now) / NAP_BLOCK_MINUTES);
  const h = Math.imul(block + 17, 2654435761) >>> 0;
  return (h >>> 8) % 5 < 2;
}

/** The dev flag `?gupgrades=all`: every upgrade and every decoration, no coins spent. */
export function grantAllUpgrades(p: PlayerState, now: number): PlayerState {
  let q = p;
  for (const u of GARDEN_UPGRADES) q = grantUpgrade(q, now, u.id);
  for (const d of DECORATIONS) q = grantDecor(q, d.id);
  return q;
}

// ---- Saving ----------------------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Anything saved -> the upgrades she owns (known ids once each, in shop order), or none. A sprinkler without its big can is dropped. */
export function normalizeUpgrades(v: unknown): GardenUpgradeId[] {
  const raw = Array.isArray(v) ? v : [];
  const has = (id: GardenUpgradeId) => raw.includes(id);
  return GARDEN_UPGRADES.filter((u) => has(u.id) && (!u.needs || has(u.needs))).map((u) => u.id);
}

export function normalizeDecor(v: unknown): DecorState | undefined {
  if (!isObj(v)) return undefined;
  const list = (x: unknown): DecorId[] => (Array.isArray(x) ? DECOR_IDS.filter((id) => x.includes(id)) : []);
  const owned = list(v.owned);
  if (owned.length === 0) return undefined;
  return { owned, on: list(v.on).filter((id) => owned.includes(id)) };
}

/** The keys the save keeps: each only when there is something to keep. */
export function normalizeUpgradeSave(p: Obj): Pick<PlayerState, 'gardenUpgrades' | 'gardenDecor'> {
  const up = normalizeUpgrades(p.gardenUpgrades);
  const decor = normalizeDecor(p.gardenDecor);
  return { ...(up.length > 0 ? { gardenUpgrades: up } : {}), ...(decor ? { gardenDecor: decor } : {}) };
}
