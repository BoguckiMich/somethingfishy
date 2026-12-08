import { QUIET_LAKE_STOCK, sold, type ShopStock } from './data/shopStock';
import {
  BED_KINDS,
  EXTRA_BEDS,
  GARDEN_ITEM_IDS,
  GARDEN_STOCK_MAX,
  SCRAPS_PER_DISH,
  TANK_FISH,
  TANK_START_FISH,
  STARTER_BEDS,
  bedKindById,
  gardenItemById,
  type BedKind,
  type BedKindId,
  type GardenItemId,
  type GardenTool,
} from './data/garden';
import { SOIL_STAGE_MULT, type GardenUpgradeId } from './data/gardenUpgrades';
import { addBait, type Outcome, type PlayerState } from './inventory';
import { randInt, type Rng } from './random';

/**
 * The glasshouse's rules (slice 47). Pure: every function takes the player and the game minute (`gameMinute(clock)`) and returns the new
 * state. Growth runs on the GAME clock, so a nap helps; it is computed lazily from the minute the garden was last brought up to date, so the
 * scene never has to tick it. A bed that is dry just waits: nothing ever dies (cozy).
 *
 * A bed:  prep step done (0..n)  ->  growing stage (0..stages-1, each needs one watering, then `minutes` of game time)  ->  ripe  ->  harvest.
 */
export interface Bed {
  kind: BedKindId;
  /** Prep steps done (the kind's `prep` list). */
  prep: number;
  /** The growing stage; `stages.length` = ripe. */
  stage: number;
  /** Game minutes grown in this stage. */
  progress: number;
  /** This stage has had its watering. */
  watered: boolean;
  /** Fertilised this crop. */
  fed: boolean;
  /** Watered with the big can (slice 50): the watering also covers the next stage. Absent otherwise. */
  soak?: boolean;
  /** The tank's fish (species ids, `TANK_START_FISH` of them); they stay for good. Absent on every other bed. */
  fish?: string[];
}

export interface GardenState {
  /** The game minute the beds were last brought up to date for. */
  at: number;
  beds: Bed[];
}

/** What a bed is doing: waiting for a prep step, waiting for water, growing, or ripe. */
export type BedStatus = 'prep' | 'dry' | 'growing' | 'ripe';

export type GardenError = 'noBed' | 'wrongTool' | 'needStock' | 'notSold' | 'notSoldHere' | 'needCoins' | 'locked' | 'needFish';

export interface Harvest {
  index: number;
  bait: string;
  n: number;
}

const freshBed = (kind: BedKindId): Bed => ({ kind, prep: 0, stage: 0, progress: 0, watered: false, fed: false });

/** A bed after its harvest: bare again, or (the tank) back at the kind's `restart` prep step with its fish. */
const restartBed = (bed: Bed): Bed => {
  const kind = bedKindById(bed.kind);
  if (kind?.restart === undefined || !bed.fish) return freshBed(bed.kind);
  return { ...freshBed(bed.kind), prep: kind.restart, fish: bed.fish };
};

const kindOf = (bed: Bed): BedKind => bedKindById(bed.kind) ?? BED_KINDS[0];

/** What the upgrades change about growing (slice 50): the share of a stage's minutes it takes, the sprinkler, the big can. */
export interface GardenMods {
  speed: number;
  auto: boolean;
  bigCan: boolean;
}
export const NO_MODS: GardenMods = { speed: 1, auto: false, bigCan: false };

export const upgradesOf = (p: PlayerState): readonly GardenUpgradeId[] => p.gardenUpgrades ?? [];
export function gardenMods(p: PlayerState): GardenMods {
  const has = (id: GardenUpgradeId) => upgradesOf(p).includes(id);
  return { speed: has('soil') ? SOIL_STAGE_MULT : 1, auto: has('sprinkler'), bigCan: has('bigCan') };
}

export const newGarden = (now: number): GardenState => ({ at: Math.max(0, now), beds: STARTER_BEDS.map(freshBed) });

// ---- Bed rules ------------------------------------------------------------------------------------

export const prepDone = (bed: Bed): boolean => bed.prep >= kindOf(bed).prep.length;
export const isRipe = (bed: Bed): boolean => prepDone(bed) && bed.stage >= kindOf(bed).stages.length;

export function bedStatus(bed: Bed): BedStatus {
  if (!prepDone(bed)) return 'prep';
  if (isRipe(bed)) return 'ripe';
  return bed.watered ? 'growing' : 'dry';
}

/** The tool the bed needs next (what a tap on it does), or null while it just grows. */
export function bedNeed(bed: Bed): GardenTool | null {
  const kind = kindOf(bed);
  if (!prepDone(bed)) return kind.prep[bed.prep].tool;
  if (isRipe(bed)) return 'harvest';
  return bed.watered ? null : 'can';
}

/** How far the crop is, 0..1 over all its growing stages (0 before the prep is done, 1 when ripe). `speed` is the soil's share of a stage's minutes. */
export function bedProgress(bed: Bed, speed = 1): number {
  const kind = kindOf(bed);
  if (!prepDone(bed)) return 0;
  const total = kind.stages.reduce((s, st) => s + st.minutes * speed, 0);
  const done = kind.stages.slice(0, Math.min(bed.stage, kind.stages.length)).reduce((s, st) => s + st.minutes * speed, 0) + (isRipe(bed) ? 0 : bed.progress);
  return Math.min(1, done / total);
}

/** Game minutes of growing a bed still needs (it only counts while watered; a dry bed also waits for its watering). */
export function bedMinutesLeft(bed: Bed, speed = 1): number {
  const kind = kindOf(bed);
  if (!prepDone(bed)) return kind.stages.reduce((s, st) => s + st.minutes * speed, 0);
  if (isRipe(bed)) return 0;
  return kind.stages.slice(bed.stage).reduce((s, st) => s + st.minutes * speed, 0) - bed.progress;
}

/**
 * Grows one bed by `dt` game minutes. A watered bed grows; a finished stage is dry again and needs its next watering, and the time left over is
 * not kept. Unless the next stage is already wet (the big can's soak, or the sprinkler): then the leftover carries on into it. The sprinkler also
 * waters a dry bed at once.
 */
function growBed(bed: Bed, dt: number, m: GardenMods): Bed {
  const kind = kindOf(bed);
  let b = bed;
  if (m.auto && prepDone(b) && !isRipe(b) && !b.watered) b = { ...b, watered: true };
  let left = dt;
  while (left > 0 && prepDone(b) && !isRipe(b) && b.watered) {
    const room = kind.stages[b.stage].minutes * m.speed - b.progress;
    if (left < room) return { ...b, progress: b.progress + left };
    left -= room;
    const { soak, ...rest } = b;
    const stage = b.stage + 1;
    b = { ...rest, stage, progress: 0, watered: stage < kind.stages.length && (soak === true || m.auto) };
  }
  return b;
}

/** Brings the garden up to the game minute `now`. A clock that went back (a dev flag) only moves the stamp. */
export function advanceGarden(g: GardenState, now: number, m: GardenMods = NO_MODS): GardenState {
  if (now === g.at && !m.auto) return g;
  if (now < g.at) return { ...g, at: now };
  const dt = now - g.at;
  const beds = g.beds.map((b) => growBed(b, dt, m));
  if (dt === 0 && beds.every((b, i) => b === g.beds[i])) return g;
  return { at: now, beds };
}

// ---- The player's garden ---------------------------------------------------------------------------

/** The garden brought up to date (the player's own, or a fresh one before the first visit). Does not store anything. */
export const gardenOf = (p: PlayerState, now: number): GardenState => advanceGarden(p.garden ?? newGarden(now), now, gardenMods(p));

export const withGarden = (p: PlayerState, g: GardenState): PlayerState => ({ ...p, garden: g });

export const gardenStockOf = (p: PlayerState, id: GardenItemId): number => Math.max(0, Math.floor(p.gardenStock?.[id] ?? 0));
/** Compost in the glasshouse (Pajkel's fish scraps and the shop's bags). */
export const compostOf = (p: PlayerState): number => gardenStockOf(p, 'compost');

export function addGardenItem(p: PlayerState, id: GardenItemId, n: number): PlayerState {
  if (n === 0 || !GARDEN_ITEM_IDS.includes(id)) return p;
  const next = Math.min(GARDEN_STOCK_MAX, Math.max(0, gardenStockOf(p, id) + n));
  const stock: Partial<Record<GardenItemId, number>> = { ...p.gardenStock, [id]: next };
  if (next === 0) delete stock[id];
  const out: PlayerState = { ...p, gardenStock: stock };
  if (Object.keys(stock).length === 0) delete out.gardenStock;
  return out;
}

/** Every dish Pajkel starts leaves fish scraps for the compost. */
export const addScraps = (p: PlayerState, dishes = 1): PlayerState => addGardenItem(p, 'compost', SCRAPS_PER_DISH * dishes);

/** Does she own the glasshouse? (The id of core/data/camp; read here so the camp rules can use this module.) */
export const hasGlasshouse = (p: PlayerState): boolean => (p.camp ?? []).includes('glasshouse');

/** Buys one pack of a garden item (once she owns the glasshouse; sold with the basics at every place). */
export function buyGardenItem(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const item = gardenItemById(id);
  if (!item) return { state, ok: false, error: 'notSold' };
  if (!sold(stock, id)) return { state, ok: false, error: 'notSoldHere' };
  if (!hasGlasshouse(state)) return { state, ok: false, error: 'locked' };
  if (state.coins < item.price) return { state, ok: false, error: 'needCoins', missing: item.price - state.coins };
  return { ok: true, state: addGardenItem({ ...state, coins: state.coins - item.price }, item.id, item.pack) };
}

// ---- Tending ---------------------------------------------------------------------------------------

export interface TendResult {
  state: PlayerState;
  ok: boolean;
  error?: GardenError;
  /** For `needStock`: the item that ran out. */
  missing?: GardenItemId;
  harvest?: Harvest;
}

const fail = (state: PlayerState, error: GardenError, missing?: GardenItemId): TendResult => ({ state, ok: false, error, missing });

/**
 * Uses a tool on one bed. Right tools: the one the bed needs (`bedNeed`), and the Feed tool as fertiliser on a corn bed that is sown and
 * not yet ripe (once per crop). Anything else is `wrongTool`; a prep step without its seeds or compost is `needStock`. A harvest adds the
 * bait to the bag and starts the bed over.
 */
export function tendBed(p: PlayerState, now: number, index: number, tool: GardenTool, rng: Rng): TendResult {
  const g = gardenOf(p, now);
  const bed = g.beds[index];
  if (!bed) return fail(p, 'noBed');
  const kind = kindOf(bed);
  const need = bedNeed(bed);
  // The tank's fish come from the bag with a pick (`stockTank`), never from a plain tap.
  if (tool === 'fish') return fail(p, need === 'fish' ? 'needFish' : 'wrongTool');
  const put = (b: Bed, from: PlayerState = p): PlayerState => withGarden(from, { ...g, beds: g.beds.map((x, i) => (i === index ? b : x)) });

  if (tool === need) {
    if (tool === 'harvest') {
      const base = randInt(rng, kind.yield.min, kind.yield.max);
      const n = bed.fed && kind.fertiliser ? Math.round(base * kind.fertiliser.yieldMult) : base;
      return { ok: true, state: put(restartBed(bed), addBait(p, kind.yield.bait, n)), harvest: { index, bait: kind.yield.bait, n } };
    }
    // The big can's watering also covers the next stage (nothing to carry over after the last one).
    if (tool === 'can') return { ok: true, state: put({ ...bed, watered: true, ...(gardenMods(p).bigCan && bed.stage < kind.stages.length - 1 ? { soak: true } : {}) }) };
    const step = kind.prep[bed.prep];
    let from = p;
    if (step.use) {
      if (gardenStockOf(p, step.use.item) < step.use.n) return fail(p, 'needStock', step.use.item);
      from = addGardenItem(p, step.use.item, -step.use.n);
    }
    return { ok: true, state: put({ ...bed, prep: bed.prep + 1 }, from) };
  }
  // Fertiliser: the Feed tool on a sown, unripe corn bed, once.
  if (tool === 'feed' && kind.fertiliser && prepDone(bed) && !isRipe(bed) && !bed.fed) {
    if (gardenStockOf(p, 'fertiliser') < 1) return fail(p, 'needStock', 'fertiliser');
    return { ok: true, state: put({ ...bed, fed: true }, addGardenItem(p, 'fertiliser', -1)) };
  }
  return fail(p, 'wrongTool');
}

/** A tap on a bed: does whatever it needs next. `wrongTool` when it just grows. */
export function tapBed(p: PlayerState, now: number, index: number, rng: Rng): TendResult {
  const bed = gardenOf(p, now).beds[index];
  const need = bed ? bedNeed(bed) : null;
  return need ? tendBed(p, now, index, need, rng) : fail(p, bed ? 'wrongTool' : 'noBed');
}

/** The indexes of the small fish in the bag that the tank takes (roach, rudd, bleak). */
export const tankFishIn = (p: PlayerState): number[] => p.bag.map((f, i) => (TANK_FISH.includes(f.speciesId) ? i : -1)).filter((i) => i >= 0);

/**
 * Starts a tank: `bagIndexes` (exactly `TANK_START_FISH` different bag slots, all small fish) leave the bag and swim in the tank for good.
 * `wrongTool` when the bed is not a tank waiting for fish; `needFish` when the pick is not two small fish from the bag.
 */
export function stockTank(p: PlayerState, now: number, index: number, bagIndexes: readonly number[]): TendResult {
  const g = gardenOf(p, now);
  const bed = g.beds[index];
  if (!bed) return fail(p, 'noBed');
  if (bedNeed(bed) !== 'fish') return fail(p, 'wrongTool');
  const picks = [...new Set(bagIndexes)];
  if (picks.length !== TANK_START_FISH || picks.length !== bagIndexes.length) return fail(p, 'needFish');
  const fish = picks.map((i) => p.bag[i]);
  if (fish.some((f) => !f || !TANK_FISH.includes(f.speciesId))) return fail(p, 'needFish');
  const next: Bed = { ...bed, prep: bed.prep + 1, fish: fish.map((f) => f.speciesId) };
  const bag = p.bag.filter((_, i) => !picks.includes(i));
  return { ok: true, state: withGarden({ ...p, bag }, { ...g, beds: g.beds.map((x, i) => (i === index ? next : x)) }) };
}

/** The extra beds she does not own yet (kind ids, cheapest first). */
export const unownedExtraBeds = (g: GardenState): BedKindId[] => EXTRA_BEDS.filter((k) => !g.beds.some((b) => b.kind === k.id)).map((k) => k.id);

/** Buys an extra bed (the fly box, the tank) for the glasshouse: one of each. It is added at the end of the bed list. */
export function buyBed(p: PlayerState, now: number, id: string): Outcome {
  const kind = bedKindById(id);
  if (!kind || kind.price === undefined) return { state: p, ok: false, error: 'notSold' };
  if (!hasGlasshouse(p)) return { state: p, ok: false, error: 'locked' };
  const g = gardenOf(p, now);
  if (g.beds.some((b) => b.kind === kind.id)) return { state: p, ok: false, error: 'owned' };
  if (p.coins < kind.price) return { state: p, ok: false, error: 'needCoins', missing: kind.price - p.coins };
  return { ok: true, state: withGarden({ ...p, coins: p.coins - kind.price }, { ...g, beds: [...g.beds, freshBed(kind.id)] }) };
}

export interface TendAllResult {
  state: PlayerState;
  /** Beds the tool worked on. */
  done: number;
  harvests: Harvest[];
  /** The first bed that needed the tool but had no stock for it. */
  needStock: boolean;
  /** The item the first such bed lacked. */
  missing?: GardenItemId;
}

/** A tool applied to every bed it can work on, in bed order, until the stock runs out. */
export function tendAll(p: PlayerState, now: number, tool: GardenTool, rng: Rng): TendAllResult {
  let state = p;
  let done = 0;
  let needStock = false;
  let missing: GardenItemId | undefined;
  const harvests: Harvest[] = [];
  const n = gardenOf(p, now).beds.length;
  for (let i = 0; i < n; i++) {
    const r = tendBed(state, now, i, tool, rng);
    if (r.ok) {
      state = r.state;
      done++;
      if (r.harvest) harvests.push(r.harvest);
    } else if (r.error === 'needStock') {
      needStock = true;
      missing ??= r.missing;
    }
  }
  return { state, done, harvests, needStock, missing };
}

/** How many beds each tool could work on right now (the tool bar lights up for the ones above 0; stock not checked). */
export function toolReady(g: GardenState): Record<GardenTool, number> {
  const out: Record<GardenTool, number> = { hoe: 0, seeds: 0, can: 0, feed: 0, harvest: 0, fish: 0 };
  for (const b of g.beds) {
    const need = bedNeed(b);
    if (need) out[need]++;
    if (kindOf(b).fertiliser && prepDone(b) && !isRipe(b) && !b.fed) out.feed++;
  }
  return out;
}

/** How many beds the tool could work on right now WITH the stock she has (the tool bar is gold only when this is above 0). */
export function toolWorkable(p: PlayerState, g: GardenState): Record<GardenTool, number> {
  const ready = toolReady(g);
  const left: Record<GardenItemId, number> = {
    seeds: gardenStockOf(p, 'seeds'),
    fertiliser: gardenStockOf(p, 'fertiliser'),
    compost: gardenStockOf(p, 'compost'),
    fishfood: gardenStockOf(p, 'fishfood'),
  };
  // Feed works two ways: the item a bed's prep step uses (compost for the worm and fly boxes, fish food for the tank), or fertiliser for a
  // sown unripe corn bed that has not had it. Seeds are counted per sowing.
  let feed = 0;
  let seedBeds = 0;
  for (const b of g.beds) {
    const k = kindOf(b);
    const step = prepDone(b) ? null : k.prep[b.prep];
    if (step?.tool === 'seeds' || step?.tool === 'feed') {
      const need = step.use ?? { item: 'seeds' as GardenItemId, n: 0 };
      if (left[need.item] >= need.n && (step.tool !== 'seeds' || left.seeds > 0)) {
        left[need.item] -= need.n;
        if (step.tool === 'seeds') seedBeds++;
        else feed++;
      }
    } else if (k.fertiliser && prepDone(b) && !isRipe(b) && !b.fed && left.fertiliser > 0) {
      left.fertiliser--;
      feed++;
    }
  }
  return { ...ready, seeds: seedBeds, feed };
}

export interface GardenSummary {
  ripe: number;
  dry: number;
  prep: number;
  growing: number;
}

/** What the beds are doing, for the icon's dot and the info line. */
export function gardenSummary(p: PlayerState, now: number): GardenSummary {
  const s: GardenSummary = { ripe: 0, dry: 0, prep: 0, growing: 0 };
  for (const b of gardenOf(p, now).beds) s[bedStatus(b)]++;
  return s;
}

/** What the beds of one bay (`bayOf[i]` is bed i's bay) want, and which other bays have a bed that calls (ripe, thirsty, wants fish or feed). */
export interface BayReport {
  ripe: number;
  dry: number;
  /** A tank on this bay is waiting for fish. */
  needsFish: boolean;
  /** The other bays (0-based) with a bed that needs attention, ascending. */
  callingBays: number[];
}

export function bayReport(beds: readonly Bed[], bayOf: readonly number[], bay: number): BayReport {
  const r: BayReport = { ripe: 0, dry: 0, needsFish: false, callingBays: [] };
  beds.forEach((b, i) => {
    const at = bayOf[i];
    if (at === undefined) return;
    const st = bedStatus(b);
    const need = bedNeed(b);
    if (at === bay) {
      if (st === 'ripe') r.ripe++;
      else if (st === 'dry') r.dry++;
      if (need === 'fish') r.needsFish = true;
    } else if (st === 'ripe' || st === 'dry' || need === 'fish' || need === 'feed') {
      if (!r.callingBays.includes(at)) r.callingBays.push(at);
    }
  });
  r.callingBays.sort((a, b) => a - b);
  return r;
}

/** Something worth a visit: a ripe bed or a dry one (a bare bed is not a call). */
export const gardenCalls = (p: PlayerState, now: number): boolean => {
  if (!hasGlasshouse(p) || !p.garden) return false;
  const s = gardenSummary(p, now);
  return s.ripe > 0 || s.dry > 0;
};

// ---- Saving and dev presets ------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

function normalizeBed(v: unknown): Bed | null {
  if (!isObj(v)) return null;
  const kind = bedKindById(String(v.kind));
  if (!kind) return null;
  const prep = Math.floor(num(v.prep, 0, kind.prep.length, 0));
  const stage = prep >= kind.prep.length ? Math.floor(num(v.stage, 0, kind.stages.length, 0)) : 0;
  const ripe = stage >= kind.stages.length;
  const watered = !ripe && prep >= kind.prep.length && v.watered === true;
  const progress = watered ? num(v.progress, 0, kind.stages[stage].minutes - 0.001, 0) : 0;
  const bed: Bed = { kind: kind.id, prep, stage, progress, watered, fed: prep >= kind.prep.length && !!kind.fertiliser && v.fed === true };
  if (watered && v.soak === true && stage < kind.stages.length - 1) bed.soak = true;
  // The tank's fish: known small species only; a tank past its fish step without them starts over.
  const fishStep = kind.prep.findIndex((st) => st.tool === 'fish');
  if (fishStep < 0) return bed;
  const fish = Array.isArray(v.fish) ? v.fish.filter((f): f is string => typeof f === 'string' && TANK_FISH.includes(f)).slice(0, TANK_START_FISH) : [];
  if (fish.length === TANK_START_FISH) return { ...bed, fish };
  return prep > fishStep ? freshBed(kind.id) : bed;
}

/** Anything saved -> a clean garden (or none): known kinds only, every number in range, at least the starter beds. */
export function normalizeGarden(v: unknown): GardenState | undefined {
  if (!isObj(v) || !Array.isArray(v.beds)) return undefined;
  const beds = v.beds.slice(0, 24).map(normalizeBed).filter((b): b is Bed => b !== null);
  if (beds.length === 0) return undefined;
  while (beds.length < STARTER_BEDS.length) beds.push(freshBed(STARTER_BEDS[beds.length]));
  return { at: num(v.at, 0, 1e9, 0), beds };
}

export function normalizeGardenStock(v: unknown): Partial<Record<GardenItemId, number>> {
  const out: Partial<Record<GardenItemId, number>> = {};
  if (!isObj(v)) return out;
  for (const id of GARDEN_ITEM_IDS) {
    const n = Math.floor(num(v[id], 0, GARDEN_STOCK_MAX, 0));
    if (n > 0) out[id] = n;
  }
  return out;
}

/** The keys the save keeps: each only when there is something to keep. */
export function normalizeGardenSave(p: Obj): Pick<PlayerState, 'garden' | 'gardenStock'> {
  const garden = normalizeGarden(p.garden);
  const stock = normalizeGardenStock(p.gardenStock);
  return { ...(garden ? { garden } : {}), ...(Object.keys(stock).length > 0 ? { gardenStock: stock } : {}) };
}

/** The two fish a dev tank holds. */
const DEV_FISH = ['roach', 'rudd'];

/** `?garden=ripe|dry|empty|mixed` (dev): every bed (the starter ones and the `extra` kinds, slice 49) in that state, at `now`. `mixed` shows one of each state. */
export function presetGarden(kind: 'ripe' | 'dry' | 'empty' | 'mixed', now: number, extra: readonly BedKindId[] = []): GardenState {
  const beds = [...STARTER_BEDS, ...extra].map((id): Bed => {
    const k = bedKindById(id)!;
    const ripe: Bed = { kind: id, prep: k.prep.length, stage: k.stages.length, progress: 0, watered: false, fed: false, ...(id === 'tank' ? { fish: DEV_FISH } : {}) };
    const dry: Bed = { ...ripe, stage: 1, watered: false };
    if (kind === 'ripe') return ripe;
    if (kind === 'dry') return dry;
    return freshBed(id);
  });
  if (kind === 'mixed') {
    const corn = (stage: number, watered: boolean, progress = 0, fed = false): Bed => ({ kind: 'corn', prep: 2, stage, progress, watered, fed });
    const more: Bed[] = extra.map((id) =>
      id === 'flybox' ? { kind: id, prep: 1, stage: 1, progress: 120, watered: true, fed: false } : { kind: id, prep: 2, stage: 1, progress: 200, watered: true, fed: false, fish: DEV_FISH },
    );
    return { at: now, beds: [corn(3, false), corn(1, true, 200, true), corn(2, false), freshBed('corn'), { kind: 'worms', prep: 1, stage: 1, progress: 100, watered: true, fed: false }, ...more] };
  }
  return { at: now, beds };
}
