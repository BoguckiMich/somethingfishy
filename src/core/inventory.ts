import type { Photo } from './album';
import { CAVE_ID } from './data/cave';
import type { Derby, Ribbon } from './derby';
import { POND_ID } from './data/ice';
import type { TrophyState } from './rare';
import type { TideState } from './tide';
import type { ChristmasState } from './christmas/state';
import { speciesById, type Species } from './data/fish';
import { BAITS, WORM_ID, baitById, type Bait } from './data/baits';
import { RODS } from './data/rods';
import { NIGHT_KIT } from './data/nightKit';
import { LINES, REELS } from './data/tackle';
import { RIVER_GEAR_ITEMS, riverGearItem } from './data/riverGear';
import type { RiverGearOwned } from './current';
import { QUARRY_GEAR_ITEMS, quarryGearItem } from './data/quarryGear';
import type { QuarryGearOwned } from './quarryGear';
import { SEA_GEAR_ITEMS, seaGearItem } from './data/seaGear';
import { SEA_GEAR, digCount, type SeaGearOwned } from './seaGear';
import { LURES, SPIN_ROD, SPIN_ROD_ID, lureById, type Lure } from './data/spinning';
import { DEEP_NIGHT_PRICE_MULT, RARITY_PRICE_MULT, SHOP } from './data/shop';
import { inSleepWindow } from './bedtime';
import { inWarmWindow, timeOfDay } from './clock';
import { FOTD_TUNING } from './data/fotd';
import type { GameEvent } from './events';
import { sizeShare, type HookedFish } from './fish';
import { newFishLog, type FishLog } from './fishLog';
import type { Craving } from './craving';
import type { MorningFind } from './morningFind';
import type { BarGear, Line, Reel, Rod } from './gear';
import type { Rng } from './random';
import { newDaily, type DailyState } from './daily/daily';
import { newQuests, questsOf, questsOnSale, type QuestsState } from './quests/quests';
import type { WeeklyState } from './quests/weekly';
import { newNotes, type NotesState } from './moments/moments';
import type { ChecklistState } from './checklist/checklist';
import type { MilestoneFlags, StoryState } from './story/story';
import { gearUnlocked } from './gearGates';
import { QUIET_LAKE_STOCK, sold, type ShopStock } from './data/shopStock';
import { TREATS } from './data/treats';
import { BAGS } from './data/bags';
import { bagSlotsOf, nextBag } from './bags';
import { addTreats } from './feeding';
import type { CookJob, Dish } from './cooking';
import type { DanceItemId } from './data/dance';
import type { WeatherSpell } from './weatherSpell';
import type { GardenState } from './garden';
import type { GardenItemId } from './data/garden';
import type { DecorId, GardenUpgradeId } from './data/gardenUpgrades';

/**
 * The player's belongings: coins, worms, the bag and the equipped rod. A plain serialisable
 * object (slice 9 will just save it). Everything here is pure: each function returns the new
 * state plus a result, and never mutates its input.
 */
export interface BagFish {
  speciesId: string;
  lengthCm: number;
  weightG: number;
  /** Coins when sold, fixed at catch time. */
  price: number;
  /** Caught perfectly (the fish never left the green zone, slice 23f): its tier is one higher. Stored only when true. The price stays by size. */
  perfect?: true;
  /** Caught at the River bend / at dusk / while Bestia played fetch (slice 25e, the river checklist's story slots). Stored only when true. */
  river?: true;
  dusk?: true;
  fetch?: true;
  /** Caught at the Old quarry / by day / between 01:00 and 05:00 / by casting at a shadow (slice 35d, the quarry checklist's story slots). Stored only when true. */
  quarry?: true;
  day?: true;
  warm?: true;
  sight?: true;
  /** Caught at the Sea pier, and the tide state at that moment (slice 51c, the sea checklist's Tide Table slots). Stored only for a sea fish. */
  sea?: true;
  tide?: TideState;
  /** Caught through the ice at the Frozen pond (slice 60): no story checklist takes it. Stored only when true. */
  ice?: true;
  /** Caught at the Underground lake (slice 61): no checklist takes it. Stored only when true. */
  cave?: true;
}

/** Where and how a fish was caught, for the river and quarry checklists (slices 25e, 35d). */
export interface CatchContext {
  /** The place id she fished at. */
  place?: string;
  /** Bestia was playing fetch on the grass at the time. */
  fetch?: boolean;
  /** The cast showed the bait to a fish shadow (slice 35c). */
  sight?: boolean;
  /** The sea's tide state at the moment of the catch (slice 51c; only read at the Sea pier). */
  tide?: TideState;
}

export interface PlayerState {
  coins: number;
  worms: number;
  /** Special baits owned, by bait id (slice 15c); worms stay in `worms`. Missing = none. Read with baitCount(). */
  baits?: Record<string, number>;
  /** The bait she chose; missing or 'worm' = worms. Read with chosenBait(), which also handles a used-up choice. */
  baitId?: string;
  bag: BagFish[];
  /** The bag tier bought (slice 36), an id of core/data/bags; missing = the starter bag. Read with bagSlotsOf() (core/bags.ts). */
  bagId?: string;
  rodId: string;
  /** The best line / reel owned (slice 15a); missing = none. Read with equippedLine() / equippedReel(). */
  lineId?: string;
  reelId?: string;
  /** The fish log: counts and records per species. */
  log: FishLog;
  /** The daily bait box (slice 13a); missing in older saves, read with dailyOf(). */
  daily?: DailyState;
  /** Today's three quests (slice 13b); missing in older saves, read with questsOf(). */
  quests?: QuestsState;
  /** Which bottle notes were read this round (slice 14); missing in older saves, read with notesOf(). */
  notes?: NotesState;
  /** Owns the river gear (slice 25g): the trotting float and the heavy lead; missing = no. Read with riverGearOf(). */
  riverFloat?: boolean;
  riverLead?: boolean;
  /** Owns the quarry gear (slice 35f): the polarised glasses and the deep sinker; missing = no. Read with quarryGearOf(). */
  glasses?: boolean;
  sinker?: boolean;
  /** Owns the sea gear (slice 51e): the grip lead and the bait spade; missing = no. Read with seaGearOf(). */
  /** The ice drill (slice 60, core/pond.ts): bought once, for the Frozen pond. */
  iceDrill?: boolean;
  /** The night (core/cave.ts nightOf) the Firstborn last bit: one a night at most (slice 61). */
  firstbornNight?: number;
  /** The night she last picked glow bait off the cave's mushrooms (slice 61). */
  glowNight?: number;
  gripLead?: boolean;
  baitSpade?: boolean;
  /** The tide cycle's number (`lowTideCycle`) of the low tide she last dug lugworms at (slice 51e); missing = never. */
  lastDig?: number;
  /** The spinning rod (slice 32), bought at the River bend; missing = no. Read with hasSpinRod(). */
  spinRod?: boolean;
  /** Lures owned, by lure id (slice 32); missing = none. Read with lureCount(). */
  lures?: Record<string, number>;
  /** The rig she fishes with (slice 32): missing = float. Read with activeRig(), which also needs the rod and a lure. */
  rig?: 'spin';
  /** The lure she chose; missing = the first one she has. Read with chosenLure(). */
  lure?: string;
  /** Snapped lures that washed up and wait for Bestia to bring them back (slice 32), the lure ids in the order they were lost. Read with lureReturnsOf(). */
  lureReturns?: string[];
  /** Owns the night kit "Lantern & blanket" (slice 16); missing = no. */
  nightKit?: boolean;
  /** Filled slots per checklist bundle (slice 20); missing = nothing filled. Read with checklistOf(). */
  checklist?: ChecklistState;
  /** Story chapters seen, queued Pajkel lines and the Pale One beat (slice 21); missing = nothing yet. Read with storyOf(). */
  story?: StoryState;
  /** Progress flags for the story chapters (slice 24); missing = none recorded yet. Read with storyMilestones(). */
  milestones?: MilestoneFlags;
  /** Hints seen (slice 22c): shore things tapped once and the first casts made (ids of core/tips); missing = nothing yet. */
  seen?: string[];
  /** The real hour (YYYY-MM-DD-HH) Pajkel last said a weather line for (slice 23b, hourly since 2026-11-24; an old plain date is read as its hour 00); missing = never. */
  weatherSeen?: string;
  /** Bestia's morning find (slice 62a) and her shelf of treasures (find id -> the date it was first taken). Rules in core/morningFind.ts. */
  morningFind?: MorningFind;
  treasures?: Record<string, string>;
  /** `Date.now()` when the last nap woke them (balance A2: a 2-minute rest before the next nap, `core/bedtime.napCooldownLeftMs`); missing = never. Saved so a reload does not skip the rest. */
  napAt?: number;
  /** The trophy board (slice 23d): the biggest catch of each rare fish; missing = none caught yet. */
  trophies?: TrophyState;
  /** The camp items owned (slice 23e), ids of core/data/camp in shop order; missing = none. Read with campOwned(). */
  camp?: string[];
  /** Where she is (slice 25a): a Location id; missing = Quiet Lake. Read with placeOf() (core/place.ts). */
  place?: string;
  /** The fossils found at the Old quarry (slice 35d), ids of core/data/fossils in the order found; missing = none. Read with fossilsOf(). */
  fossils?: string[];
  /** Rock-pool finds tapped on the wet sand at low tide at the Sea pier (slice 51c): a counter, missing = none. The sea checklist's Rock Pools show them. Read with rockPoolsOf() (core/rockPools.ts). */
  rockPools?: number;
  /** The Stick Museum (slice 26): ids of core/data/sticks in the order found, the fetch rounds finished, and how many sticks were found on which real date (the daily cap). Read with sticksOf() / fetchRoundsOf(). */
  sticks?: string[];
  fetchRounds?: number;
  stickDay?: string;
  stickDayN?: number;
  /** Pebble skipping (slice 26): the best skips of one throw, and the real date Pajkel last said his record line. Read with skipsBestOf(). */
  skipsBest?: number;
  skipsLineDay?: string;
  /** The lucky stone (slice 33): fights left (1..5) of the steadier line after a 5-skip throw; missing = none. Read with luckyChargesOf() (core/luckyStone.ts). */
  luckyStone?: number;
  /** Treasure chests found in fights (slice 53), a lifetime counter; missing = none. Read with chestsOf() (core/treasure.ts). */
  chests?: number;
  /** The photo album (slice 58), oldest first, at most PHOTO_LIMIT; missing = empty. Rules in core/album.ts. */
  album?: Photo[];
  /** Pajkel's welcome back (slice 33): the real date (YYYY-MM-DD) of the last launch he welcomed her on; missing = never. */
  welcomeDay?: string;
  /** The weekly quest (slice 33): this week's goal, its progress and whether it was claimed; missing = none rolled yet. Read with weeklyOf() (core/quests/weekly.ts). */
  weekly?: WeeklyState;
  /** Feeding Bestia (slice 30): dog treats in the bag, the real date she last ate and how many treats that day, and the cozy bonus waiting (her next finished fetch round counts as a stick round). Read with treatsOf() / fedToday() / cozyPending() (core/feeding.ts). */
  treats?: number;
  fedDay?: string;
  fedDayN?: number;
  cozy?: true;
  /** Pajkel's kitchen (slice 40): spice uses left by spice id, the dishes in the grill and smoker, the finished dishes, the recipes found ("species:method") and the misses with a wrong spice. Read with cooking.ts. */
  spices?: Partial<Record<string, number>>;
  cooking?: CookJob[];
  dishes?: Dish[];
  recipes?: string[];
  /** Pajkel's craving (slice 57): the day's wish, how many were fulfilled and the recipe keys he hinted at. Rules in core/craving.ts. */
  craving?: Craving;
  cravingsMet?: number;
  recipeHints?: string[];
  cookMiss?: Record<string, number>;
  /** The dishes started today per method (the daily limit): the game day they count for and the counts; missing = none. Read with cooksLeft(). */
  cookDay?: { day: number; grill: number; smoker: number };
  /** The weather dance (slice 46): the ingredients she holds by id (missing = none) and the weather spell the last dance cast (ignored once it ends). Read with core/dance.ts and core/weatherSpell.ts. */
  danceKit?: Partial<Record<DanceItemId, number>>;
  weatherSpell?: WeatherSpell;
  /** The glasshouse (slice 47): the beds and what grows in them, and the seeds, fertiliser and compost (the fish scraps of Pajkel's dishes) she has. Read with gardenOf() / gardenStockOf() (core/garden.ts). */
  garden?: GardenState;
  gardenStock?: Partial<Record<GardenItemId, number>>;
  /** Glasshouse upgrades she owns (slice 50: two plots, the big can, the sprinkler, better soil) and the decorations she owns and has switched on. Read with core/gardenUpgrades.ts. */
  gardenUpgrades?: GardenUpgradeId[];
  gardenDecor?: { owned: DecorId[]; on: DecorId[] };
  /** Christmas (slice 48): the cosmetics owned and worn, the advent doors opened per year, the birthday surprises and fireworks seen. Read with christmasOf() (core/christmas/state.ts). */
  xmas?: ChristmasState;
  /** The weekend derby (slice 62b): this or the last weekend's, and the ribbons kept. Rules in core/derby.ts. */
  derby?: Derby;
  ribbons?: Ribbon[];
}

export function newPlayer(): PlayerState {
  return { coins: SHOP.startCoins, worms: SHOP.startWorms, bag: [], rodId: RODS[0].id, log: newFishLog(), daily: newDaily(), quests: newQuests(), notes: newNotes() };
}

export function equippedRod(p: PlayerState): Rod {
  return RODS.find((r) => r.id === p.rodId) ?? RODS[0];
}

// ---- Baits (slice 15c) ------------------------------------------------------------------------

/** How many of a bait she has (worms live in `worms`). */
export function baitCount(p: PlayerState, id: string): number {
  if (id === WORM_ID) return p.worms;
  return Math.max(0, Math.floor(p.baits?.[id] ?? 0));
}

/**
 * The bait that will really go on the hook: her choice while it has any left; else worms if any;
 * else the special bait she has most of (ties: data order); with nothing at all, worms (count 0).
 */
export function chosenBait(p: PlayerState): string {
  const id = p.baitId && (p.baitId === WORM_ID || baitById(p.baitId)) ? p.baitId : WORM_ID;
  if (baitCount(p, id) > 0) return id;
  if (p.worms > 0) return WORM_ID;
  let best: string = WORM_ID;
  let most = 0;
  for (const b of BAITS) {
    const n = baitCount(p, b.id);
    if (n > most) {
      best = b.id;
      most = n;
    }
  }
  return best;
}

/** Worms (always listed, even at 0), then every special bait she has any of, in shop order. */
export function ownedBaits(p: PlayerState): { id: string; count: number }[] {
  const out = [{ id: WORM_ID, count: p.worms }];
  for (const b of BAITS) if (baitCount(p, b.id) > 0) out.push({ id: b.id, count: baitCount(p, b.id) });
  return out;
}

/** All baits together, worms included (the soft-lock guard counts this). */
export const totalBait = (p: PlayerState): number => BAITS.reduce((sum, b) => sum + baitCount(p, b.id), p.worms);

/** Adds `n` of a special bait (worms: adds worms). Unknown ids and n <= 0 change nothing. */
export function addBait(p: PlayerState, id: string, n: number): PlayerState {
  if (n <= 0) return p;
  if (id === WORM_ID) return { ...p, worms: p.worms + n };
  if (!baitById(id)) return p;
  return { ...p, baits: { ...p.baits, [id]: baitCount(p, id) + n } };
}

/** Chooses a bait she has (worms always, even at 0); anything else is refused. */
export function chooseBait(p: PlayerState, id: string): { state: PlayerState; ok: boolean } {
  if (id !== WORM_ID && (!baitById(id) || baitCount(p, id) <= 0)) return { state: p, ok: false };
  return { state: { ...p, baitId: id }, ok: true };
}

/** Buys one shop pack of a bait. */
export function buyBait(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const bait: Bait | undefined = baitById(id);
  if (!bait?.pack) return fail(state, 'notSold');
  if (!sold(stock, id)) return fail(state, 'notSoldHere');
  if (state.coins < bait.pack.price) return fail(state, 'needCoins', bait.pack.price - state.coins);
  return { ok: true, state: addBait({ ...state, coins: state.coins - bait.pack.price }, id, bait.pack.size) };
}

/** Buys one pack of dog treats (slice 30), sold with the basics everywhere. */
export function buyTreats(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  if (!sold(stock, TREATS.id)) return fail(state, 'notSoldHere');
  if (state.coins < TREATS.price) return fail(state, 'needCoins', TREATS.price - state.coins);
  return { ok: true, state: addTreats({ ...state, coins: state.coins - TREATS.price }, TREATS.packSize) };
}

/** Can the player cast at all? Needs some of the chosen bait, or worms as the fallback. */
export function canCast(p: PlayerState): boolean {
  // A spin cast needs a lure, not bait (slice 32).
  return activeRig(p) === 'spin' || baitCount(p, chosenBait(p)) > 0;
}

/** basePrice x rarity multiplier x (0.7 + position of the length in the species range), rounded. */
export function priceFor(species: Species, lengthCm: number): number {
  return Math.round(species.basePrice * RARITY_PRICE_MULT[species.rarity] * (SHOP.priceMin + SHOP.priceSpan * sizeShare(species, lengthCm)));
}

/** A caught fish as a bag entry; today's fish (slice 19) sells for double and a fish caught in deep night (`minute` 02:00-05:00) for 15 % less, both fixed here at catch time. */
export function toBagFish(hooked: HookedFish, fotdId?: string, perfect = false, minute?: number, ctx?: CatchContext): BagFish {
  const species = speciesById(hooked.speciesId)!;
  const mult = (fotdId && hooked.speciesId === fotdId ? FOTD_TUNING.priceMult : 1) * (minute !== undefined && inSleepWindow(minute) ? DEEP_NIGHT_PRICE_MULT : 1);
  // The river checklist's story slots (slice 25e): only a river catch carries the tags.
  const river = ctx?.place === 'river-bend';
  const quarry = ctx?.place === 'old-quarry';
  const sea = ctx?.place === 'sea-pier';
  return {
    ...hooked,
    price: Math.round(priceFor(species, hooked.lengthCm) * mult),
    ...(perfect ? { perfect: true as const } : {}),
    ...(river ? { river: true as const } : {}),
    ...(river && minute !== undefined && timeOfDay(minute) === 'dusk' ? { dusk: true as const } : {}),
    ...(river && ctx?.fetch ? { fetch: true as const } : {}),
    // The quarry checklist's story slots (slice 35d): only a quarry catch carries these.
    ...(quarry ? { quarry: true as const } : {}),
    ...(quarry && minute !== undefined && timeOfDay(minute) === 'day' ? { day: true as const } : {}),
    ...(quarry && minute !== undefined && inWarmWindow(minute) ? { warm: true as const } : {}),
    ...(quarry && ctx?.sight ? { sight: true as const } : {}),
    // The sea checklist's slots (slice 51c): a sea catch knows its tide state (the Tide Table) and that it came from the sea (the gold-star slot by place).
    ...(sea ? { sea: true as const } : {}),
    ...(sea && ctx?.tide ? { tide: ctx.tide } : {}),
    ...(ctx?.place === POND_ID ? { ice: true as const } : {}),
    ...(ctx?.place === CAVE_ID ? { cave: true as const } : {}),
  };
}

export const bagValue = (bag: BagFish[]): number => bag.reduce((sum, f) => sum + f.price, 0);

/** Index of the lowest-price fish (the first one on a tie), or -1 for an empty bag. */
export function cheapestIndex(bag: BagFish[]): number {
  let best = -1;
  bag.forEach((f, i) => {
    if (best < 0 || f.price < bag[best].price) best = i;
  });
  return best;
}

export type ShopError = 'needCoins' | 'bestRod' | 'bestLine' | 'bestReel' | 'badIndex' | 'emptyBag' | 'notSold' | 'needRod' | 'owned' | 'locked' | 'notSoldHere' | 'onlyKeepers';
export type Outcome =
  | { state: PlayerState; ok: true }
  | { state: PlayerState; ok: false; error: ShopError; /** Coins still missing, for 'needCoins'. */ missing?: number };

const fail = (state: PlayerState, error: ShopError, missing?: number): Outcome => ({ state, ok: false, error, missing });

// ---- The bag ------------------------------------------------------------------------------

/** Puts a caught fish in the bag, or reports `bagFull` (state untouched) so the UI can ask. */
export function addCatch(
  state: PlayerState,
  hooked: HookedFish,
  fotdId?: string,
  perfect = false,
  minute?: number,
  ctx?: CatchContext,
): { state: PlayerState; result: 'added' | 'bagFull'; fish: BagFish } {
  const fish = toBagFish(hooked, fotdId, perfect, minute, ctx);
  if (state.bag.length >= bagSlotsOf(state)) return { state, result: 'bagFull', fish };
  return { state: { ...state, bag: [...state.bag, fish] }, result: 'added', fish };
}

/** The player lets the new fish go: nothing changes. */
export function releasePending(state: PlayerState): PlayerState {
  return state;
}

/** Takes out the cheapest fish and puts the new one in its place. */
export function swapForCheapest(state: PlayerState, fish: BagFish): { state: PlayerState; removed: BagFish } {
  const i = cheapestIndex(state.bag);
  if (i < 0) return { state: { ...state, bag: [fish] }, removed: fish };
  const bag = state.bag.filter((_, j) => j !== i);
  return { state: { ...state, bag: [...bag, fish] }, removed: state.bag[i] };
}

// ---- The shop -----------------------------------------------------------------------------

/** The coins of a sale that count for the sell quests: the cave's catches (slice 61) never do. */
const questCoins = (fish: readonly BagFish[]): number => bagValue(fish.filter((f) => f.cave !== true));

/** Adds the coins of a sale to the sell-coins quests (a no-op without quests). */
function withSale(state: PlayerState, coins: number): PlayerState {
  if (!state.quests) return state;
  const r = questsOnSale(questsOf(state), coins);
  return r.quests === state.quests ? state : { ...state, quests: r.quests };
}

export function sellOne(state: PlayerState, index: number): Outcome {
  const fish = state.bag[index];
  if (!fish) return fail(state, 'badIndex');
  return { ok: true, state: withSale({ ...state, coins: state.coins + fish.price, bag: state.bag.filter((_, i) => i !== index) }, questCoins([fish])) };
}

export function sellAll(state: PlayerState): Outcome {
  if (state.bag.length === 0) return fail(state, 'emptyBag');
  return { ok: true, state: withSale({ ...state, coins: state.coins + bagValue(state.bag), bag: [] }, questCoins(state.bag)) };
}

/** Sells the bag fish at these indexes in one go (slice 37: "Sell all" leaves the keepers). Counts as one sale for the quests. */
export function sellSome(state: PlayerState, indexes: number[]): Outcome {
  const pick = new Set(indexes);
  const sold = state.bag.filter((_, i) => pick.has(i));
  if (sold.length === 0) return fail(state, 'badIndex');
  const coins = bagValue(sold);
  return { ok: true, state: withSale({ ...state, coins: state.coins + coins, bag: state.bag.filter((_, i) => !pick.has(i)) }, questCoins(sold)) };
}

export function buyWorms(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  if (!sold(stock, 'worms')) return fail(state, 'notSoldHere');
  if (state.coins < SHOP.wormPackPrice) return fail(state, 'needCoins', SHOP.wormPackPrice - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - SHOP.wormPackPrice, worms: state.worms + SHOP.wormPackSize } };
}

/** The next rod up from the equipped one, or undefined when the best is owned. */
export function nextRod(state: PlayerState): Rod | undefined {
  const i = RODS.findIndex((r) => r.id === state.rodId);
  return RODS[(i < 0 ? 0 : i) + 1];
}

/** Buys the next rod and equips it at once. */
export function buyRod(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const rod = nextRod(state);
  if (!rod) return fail(state, 'bestRod');
  if (!sold(stock, rod.id)) return fail(state, 'notSoldHere');
  if (!gearUnlocked(rod.id, state)) return fail(state, 'locked');
  if (state.coins < rod.price) return fail(state, 'needCoins', rod.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - rod.price, rodId: rod.id } };
}

// ---- Lines and reels (slice 15a) ------------------------------------------------------------

/** The owned line (the best bought), or undefined for none. */
export const equippedLine = (p: PlayerState): Line | undefined => LINES.find((l) => l.id === p.lineId);
export const equippedReel = (p: PlayerState): Reel | undefined => REELS.find((r) => r.id === p.reelId);

/** The next line up from the owned one (the first when none), or undefined when the best is owned. */
export function nextLine(state: PlayerState): Line | undefined {
  return LINES[LINES.findIndex((l) => l.id === state.lineId) + 1];
}
export function nextReel(state: PlayerState): Reel | undefined {
  return REELS[REELS.findIndex((r) => r.id === state.reelId) + 1];
}

export function buyLine(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const line = nextLine(state);
  if (!line) return fail(state, 'bestLine');
  if (!sold(stock, line.id)) return fail(state, 'notSoldHere');
  if (!gearUnlocked(line.id, state)) return fail(state, 'locked');
  if (state.coins < line.price) return fail(state, 'needCoins', line.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - line.price, lineId: line.id } };
}

export function buyReel(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const reel = nextReel(state);
  if (!reel) return fail(state, 'bestReel');
  if (!sold(stock, reel.id)) return fail(state, 'notSoldHere');
  if (!gearUnlocked(reel.id, state)) return fail(state, 'locked');
  if (state.coins < reel.price) return fail(state, 'needCoins', reel.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - reel.price, reelId: reel.id } };
}

// ---- River gear (slice 25g) ------------------------------------------------------------------

/** Which river gear she owns (both passive and always on; they act only where the place has a current). */
export const riverGearOf = (p: PlayerState): RiverGearOwned => ({ float: p.riverFloat === true, lead: p.riverLead === true });

export const hasRiverGear = (p: PlayerState, id: string): boolean => {
  const item = riverGearItem(id);
  return item !== undefined && p[item.flag] === true;
};

/** Buys the trotting float or the heavy lead (once each): sold at the river only, behind river checklist bundles. */
export function buyRiverGear(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const item = riverGearItem(id);
  if (!item || !sold(stock, item.id)) return fail(state, 'notSoldHere');
  if (hasRiverGear(state, id)) return fail(state, 'owned');
  if (!gearUnlocked(item.id, state)) return fail(state, 'locked');
  if (state.coins < item.price) return fail(state, 'needCoins', item.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - item.price, [item.flag]: true } };
}

/** The river gear she owns, as the items (for "Your tackle"). */
export const ownedRiverGear = (p: PlayerState) => RIVER_GEAR_ITEMS.filter((g) => p[g.flag] === true);

// ---- Quarry gear (slice 35f) -----------------------------------------------------------------

/** Which quarry gear she owns (both passive and always on; they act only at the Old quarry). */
export const quarryGearOf = (p: PlayerState): QuarryGearOwned => ({ glasses: p.glasses === true, sinker: p.sinker === true });

export const hasQuarryGear = (p: PlayerState, id: string): boolean => {
  const item = quarryGearItem(id);
  return item !== undefined && p[item.flag] === true;
};

/** Buys the polarised glasses or the deep sinker (once each): sold at the quarry only, behind quarry checklist bundles. */
export function buyQuarryGear(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const item = quarryGearItem(id);
  if (!item || !sold(stock, item.id)) return fail(state, 'notSoldHere');
  if (hasQuarryGear(state, id)) return fail(state, 'owned');
  if (!gearUnlocked(item.id, state)) return fail(state, 'locked');
  if (state.coins < item.price) return fail(state, 'needCoins', item.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - item.price, [item.flag]: true } };
}

/** The quarry gear she owns, as the items (for "Your tackle"). */
export const ownedQuarryGear = (p: PlayerState) => QUARRY_GEAR_ITEMS.filter((g) => p[g.flag] === true);

// ---- Sea gear (slice 51e) ----------------------------------------------------------------------

/** Which sea gear she owns (both passive; they act only at the Sea pier). */
export const seaGearOf = (p: PlayerState): SeaGearOwned => ({ lead: p.gripLead === true, spade: p.baitSpade === true });

export const hasSeaGear = (p: PlayerState, id: string): boolean => {
  const item = seaGearItem(id);
  return item !== undefined && p[item.flag] === true;
};

/** Buys the grip lead or the bait spade (once each): sold at the sea only, behind sea checklist bundles. */
export function buySeaGear(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const item = seaGearItem(id);
  if (!item || !sold(stock, item.id)) return fail(state, 'notSoldHere');
  if (hasSeaGear(state, id)) return fail(state, 'owned');
  if (!gearUnlocked(item.id, state)) return fail(state, 'locked');
  if (state.coins < item.price) return fail(state, 'needCoins', item.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - item.price, [item.flag]: true } };
}

/** The sea gear she owns, as the items (for "Your tackle"). */
export const ownedSeaGear = (p: PlayerState) => SEA_GEAR_ITEMS.filter((g) => p[g.flag] === true);

/** A dig at low tide (slice 51e): 3-5 lugworms into the bag, and this low tide (its cycle number) marked dug. The caller has checked `canDig`. */
export function digLugworms(p: PlayerState, cycle: number, rng: Rng): { state: PlayerState; n: number } {
  const n = digCount(rng);
  return { state: { ...addBait(p, SEA_GEAR.lugwormId, n), lastDig: cycle }, n };
}

// ---- Spinning (slice 32) ---------------------------------------------------------------------------

export const hasSpinRod = (p: PlayerState): boolean => p.spinRod === true;

/** How many of a lure she has. */
export const lureCount = (p: PlayerState, id: string): number => (lureById(id) ? Math.max(0, Math.floor(p.lures?.[id] ?? 0)) : 0);

/** The lures she has any of, in shop order. */
export const ownedLures = (p: PlayerState): { lure: Lure; count: number }[] => LURES.filter((l) => lureCount(p, l.id) > 0).map((l) => ({ lure: l, count: lureCount(p, l.id) }));

/** The lure on the line: her choice while she has any, else the first one she has; undefined with none. */
export function chosenLure(p: PlayerState): string | undefined {
  if (p.lure && lureCount(p, p.lure) > 0) return p.lure;
  return ownedLures(p)[0]?.lure.id;
}

/** The rig that will really be used: spin only with the rod, the rig chosen and a lure to cast. */
export const activeRig = (p: PlayerState): 'float' | 'spin' => (p.rig === 'spin' && hasSpinRod(p) && chosenLure(p) !== undefined ? 'spin' : 'float');

/** Chooses a lure she has and switches to the spinning rig with it (picking a lure picks the rig). */
export function chooseLure(p: PlayerState, id: string): { state: PlayerState; ok: boolean } {
  if (!hasSpinRod(p) || lureCount(p, id) <= 0) return { state: p, ok: false };
  return { state: { ...p, lure: id, rig: 'spin' }, ok: true };
}

/** Back to the float rig (the bait picker's choice sets it). The spinning rig needs a lure (`chooseLure`). */
export function chooseFloatRig(p: PlayerState): PlayerState {
  if (p.rig === undefined) return p;
  const { rig: _gone, ...rest } = p;
  return rest;
}

/** Adds `n` of a lure (unknown ids and n <= 0 change nothing). */
export function addLure(p: PlayerState, id: string, n: number): PlayerState {
  if (n <= 0 || !lureById(id)) return p;
  return { ...p, lures: { ...p.lures, [id]: lureCount(p, id) + n } };
}

/** One lure is gone for good; `bringBack` queues it for Bestia. The choice and the rig fall back when it was the last one. */
export function loseLure(p: PlayerState, id: string, bringBack: boolean): PlayerState {
  if (lureCount(p, id) <= 0) return p;
  const left = lureCount(p, id) - 1;
  const lures = { ...p.lures };
  if (left > 0) lures[id] = left;
  else delete lures[id];
  const next: PlayerState = { ...p, lures };
  if (Object.keys(lures).length === 0) delete next.lures;
  if (bringBack) next.lureReturns = [...(p.lureReturns ?? []), id];
  return next;
}

/** The lures waiting for Bestia, oldest first. */
export const lureReturnsOf = (p: PlayerState): string[] => (p.lureReturns ?? []).filter((id) => lureById(id) !== undefined);

/** Bestia brings the oldest waiting lure back: it is owned again. `lure` is its id (undefined when none was waiting). */
export function takeLureReturn(p: PlayerState): { state: PlayerState; lure?: string } {
  const [lure, ...rest] = lureReturnsOf(p);
  if (!lure) return { state: p };
  const back = addLure(p, lure, 1);
  const next: PlayerState = { ...back };
  if (rest.length > 0) next.lureReturns = rest;
  else delete next.lureReturns;
  return { state: next, lure };
}

/** Buys the spinning rod (once): sold at the river only, behind a river checklist bundle. */
export function buySpinRod(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  if (!sold(stock, SPIN_ROD_ID)) return fail(state, 'notSoldHere');
  if (hasSpinRod(state)) return fail(state, 'owned');
  if (!gearUnlocked(SPIN_ROD_ID, state)) return fail(state, 'locked');
  if (state.coins < SPIN_ROD.price) return fail(state, 'needCoins', SPIN_ROD.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - SPIN_ROD.price, spinRod: true } };
}

/** Buys one lure (any number of times; needs the rod). A new lure is not auto-chosen: picking one switches the rig. */
export function buyLure(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const lure = lureById(id);
  if (!lure || !sold(stock, lure.id)) return fail(state, 'notSoldHere');
  if (!hasSpinRod(state)) return fail(state, 'needRod');
  if (!gearUnlocked(lure.id, state)) return fail(state, 'locked');
  if (state.coins < lure.price) return fail(state, 'needCoins', lure.price - state.coins);
  return { ok: true, state: addLure({ ...state, coins: state.coins - lure.price }, lure.id, 1) };
}

// ---- Bags (slice 36) -------------------------------------------------------------------------------

/** Buys the next bag tier (a bigger one replaces the one she has; a smaller one is already outgrown): sold at every place; the bigger ones wait for lake bundles. The fish stay in the new bag. */
export function buyBag(state: PlayerState, id: string, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  const bag = BAGS.find((b) => b.id === id && b.price > 0);
  if (!bag || !sold(stock, bag.id)) return fail(state, 'notSoldHere');
  if (bag.slots <= bagSlotsOf(state)) return fail(state, 'owned');
  // In order (user, 2026-11-29): only the next bag up can be bought, never skipping one.
  if (nextBag(state)?.id !== bag.id) return fail(state, 'locked');
  if (!gearUnlocked(bag.id, state)) return fail(state, 'locked');
  if (state.coins < bag.price) return fail(state, 'needCoins', bag.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - bag.price, bagId: bag.id } };
}

// ---- The night kit (slice 16) ----------------------------------------------------------------

export const hasNightKit = (p: PlayerState): boolean => p.nightKit === true;

/** The shop shows the kit once the fiberglass rod, or a better one, is owned. */
export function nightKitForSale(p: PlayerState): boolean {
  const need = RODS.findIndex((r) => r.id === NIGHT_KIT.needsRodId);
  return RODS.findIndex((r) => r.id === p.rodId) >= need;
}

/** Buys "Lantern & blanket": once only, and only when the rod requirement is met. */
export function buyNightKit(state: PlayerState, stock: ShopStock = QUIET_LAKE_STOCK): Outcome {
  if (!sold(stock, NIGHT_KIT.id)) return fail(state, 'notSoldHere');
  if (hasNightKit(state)) return fail(state, 'owned');
  if (!nightKitForSale(state)) return fail(state, 'needRod');
  if (state.coins < NIGHT_KIT.price) return fail(state, 'needCoins', NIGHT_KIT.price - state.coins);
  return { ok: true, state: { ...state, coins: state.coins - NIGHT_KIT.price, nightKit: true } };
}

/** What the catch bar really uses: the equipped rod's values with the line and reel multipliers on top. */
export function effectiveBarGear(state: PlayerState): BarGear {
  const rod = equippedRod(state).barGear;
  return {
    ...rod,
    lineDrain: rod.lineDrain * (equippedLine(state)?.drain ?? 1),
    reelResponse: rod.reelResponse * (equippedReel(state)?.response ?? 1),
  };
}

/**
 * Soft-lock guard: no worms, too few coins for a pack and nothing to sell means no way forward,
 * so the bait shop owner slips the player a few worms.
 */
export function freeWormsIfStuck(state: PlayerState): { state: PlayerState; granted: boolean } {
  // She can still earn with dishes to sell, a job in the kitchen, or a lure for the spinning rod.
  const canEarn = (state.dishes?.length ?? 0) > 0 || (state.cooking?.length ?? 0) > 0 || (hasSpinRod(state) && ownedLures(state).length > 0);
  const stuck = totalBait(state) === 0 && state.coins < SHOP.wormPackPrice && state.bag.length === 0 && !canEarn;
  if (!stuck) return { state, granted: false };
  return { state: { ...state, worms: SHOP.freeWorms }, granted: true };
}

// ---- Worm use, driven by the session's events ----------------------------------------------

/**
 * Updates the player from a game event. A caught fish always uses the chosen bait (worm or special, slice 15c); a fish lost in the
 * fight uses it half the time (rolled through `rng`); scares and missed bites never cost one.
 */
export function applyEvent(state: PlayerState, event: GameEvent, rng: Rng): { state: PlayerState; wormUsed: boolean; baitUsed?: string } {
  // Spinning (slice 32): a lure catch or loss spends no bait (and draws nothing from the rng); a lost lure goes from the count.
  if (event.type === 'lureLost') return { state: loseLure(state, event.lure, event.bringBack), wormUsed: false };
  if ((event.type === 'fishCaught' || event.type === 'fishLost') && event.lure) return { state, wormUsed: false };
  const uses =
    event.type === 'fishCaught' || (event.type === 'fishLost' && rng() < SHOP.lostFightWormChance);
  const id = chosenBait(state);
  if (!uses || baitCount(state, id) <= 0) return { state, wormUsed: false };
  if (id === WORM_ID) return { state: { ...state, worms: state.worms - 1 }, wormUsed: true, baitUsed: id };
  const left = baitCount(state, id) - 1;
  const baits = { ...state.baits, [id]: left };
  // The last one is gone: the choice falls back to worms (chosenBait would do it anyway; this keeps the save tidy).
  const next: PlayerState = { ...state, baits };
  if (left <= 0) delete next.baitId;
  return { state: next, wormUsed: false, baitUsed: id };
}

/** The tab the shop opens on (slice 22b): Sell when the bag has fish, else Buy. */
export const shopStartTab = (p: PlayerState): 'sell' | 'buy' => (p.bag.length > 0 || (p.dishes?.length ?? 0) > 0 ? 'sell' : 'buy');
