import { dayNumber, isValidDate } from './daily/dates';
import { addBait, type PlayerState } from './inventory';
import { hashString } from './quests/quests';
import { seededRng } from './random';

/**
 * Bestia's morning find (slice 62a). Pure: on the first calm moment of a new real date she brings one small thing and leaves it on the dock; it
 * waits there until tapped. What it is comes from the date (its own seeded rng, never the game's), leaning to things she has not brought yet.
 * No streak and no penalty: a missed day is just a day without a find. A clock moved backwards never makes a new one.
 */
export interface FindDef {
  id: string;
  /** Coins and worms it is worth when taken (most are just silly). */
  coins?: number;
  worms?: number;
  /** Only Dec 1 to the end of February. */
  winter?: true;
  /** Only once this place is open. */
  place?: string;
  /** Who comments on it: Pajkel, or the narrator. */
  by: 'paj' | 'narrator';
}

export const FINDS = [
  { id: 'boot', by: 'paj' },
  { id: 'glove', by: 'narrator' },
  { id: 'pinecone', by: 'paj' },
  { id: 'goodStick', by: 'narrator' },
  { id: 'sandwich', by: 'paj' },
  { id: 'sock', by: 'paj' },
  { id: 'feather', by: 'narrator' },
  { id: 'float', by: 'paj' },
  { id: 'button', coins: 5, by: 'narrator' },
  { id: 'worms', worms: 3, by: 'paj' },
  { id: 'purse', coins: 12, by: 'paj' },
  { id: 'snowball', winter: true, by: 'narrator' },
  { id: 'icicle', winter: true, by: 'paj' },
  { id: 'riverStone', place: 'river-bend', by: 'narrator' },
  { id: 'curlyRock', place: 'old-quarry', by: 'paj' },
  { id: 'shell', place: 'sea-pier', by: 'narrator' },
] as const satisfies readonly FindDef[];

export type FindId = (typeof FINDS)[number]['id'];
export const findDef = (id: unknown): (FindDef & { id: FindId }) | undefined => FINDS.find((f) => f.id === id);

/** A thing not on the shelf yet is this much likelier than one she has brought before. */
export const NEW_WEIGHT = 4;

export interface MorningFind {
  /** The real date it was rolled for. */
  date: string;
  id: FindId;
  /** It lies on the dock. */
  down?: true;
  /** She has taken it (the reward is paid). */
  taken?: true;
}

/** The finds that can turn up now: the season's and the open places'. */
export const eligibleFinds = (winter: boolean, places: readonly string[]): (FindDef & { id: FindId })[] =>
  (FINDS as readonly (FindDef & { id: FindId })[]).filter((f) => (!f.winter || winter) && (!f.place || places.includes(f.place)));

/** The find still waiting to be taken, if any. */
export const openFind = (p: PlayerState): MorningFind | undefined => (p.morningFind && !p.morningFind.taken ? p.morningFind : undefined);

export function pickFind(today: string, found: Readonly<Record<string, string>>, winter: boolean, places: readonly string[]): FindId {
  const pool = eligibleFinds(winter, places);
  const weights = pool.map((f) => (found[f.id] ? 1 : NEW_WEIGHT));
  let roll = seededRng(hashString(`find:${today}`))() * weights.reduce((a, b) => a + b, 0);
  const at = weights.findIndex((w) => (roll -= w) < 0);
  return pool[at < 0 ? pool.length - 1 : at].id;
}

/**
 * Today's find, if the date is later than the last one rolled (same or earlier: the player comes back unchanged). Nothing before her first fish.
 * An untaken find of an earlier day is simply replaced.
 */
export function ensureFind(p: PlayerState, today: string, winter: boolean, places: readonly string[]): PlayerState {
  if (!isValidDate(today) || Object.keys(p.log).length === 0) return p;
  if (p.morningFind && dayNumber(today) <= dayNumber(p.morningFind.date)) return p;
  return { ...p, morningFind: { date: today, id: pickFind(today, p.treasures ?? {}, winter, places) } };
}

/** It has been set down on the dock. */
export function putFindDown(p: PlayerState): PlayerState {
  const f = openFind(p);
  return f && !f.down ? { ...p, morningFind: { ...f, down: true } } : p;
}

export interface Taken {
  player: PlayerState;
  id: FindId;
  /** The first time this one is on the shelf. */
  first: boolean;
}

/** She takes it: on the shelf, paid once. Null when nothing waits. */
export function takeFind(p: PlayerState, today: string): Taken | null {
  const f = openFind(p);
  const def = findDef(f?.id);
  if (!f || !def) return null;
  const first = !p.treasures?.[def.id];
  let player: PlayerState = { ...p, morningFind: { ...f, down: true, taken: true } };
  if (first) player.treasures = { ...p.treasures, [def.id]: today };
  if (def.coins) player = { ...player, coins: player.coins + def.coins };
  if (def.worms) player = addBait(player, 'worm', def.worms);
  return { player, id: def.id, first };
}

/** How many of the shelf's things she has. */
export const treasureCount = (p: PlayerState): number => FINDS.filter((f) => p.treasures?.[f.id]).length;

/** Dev flag `?find=<id>`: that thing waits today. */
export const forceFind = (p: PlayerState, id: FindId, today: string): PlayerState => ({ ...p, morningFind: { date: today, id } });

/** The saved fields, each key only when there is something to keep (older saves have none). */
export function normalizeMorningFind(p: Record<string, unknown>): Pick<PlayerState, 'morningFind' | 'treasures'> {
  const f = (typeof p.morningFind === 'object' && p.morningFind !== null ? p.morningFind : {}) as Record<string, unknown>;
  const def = findDef(f.id);
  const morningFind: MorningFind | undefined =
    def && isValidDate(f.date) ? { date: f.date, id: def.id, ...(f.down === true ? { down: true as const } : {}), ...(f.taken === true ? { taken: true as const } : {}) } : undefined;
  const t = (typeof p.treasures === 'object' && p.treasures !== null ? p.treasures : {}) as Record<string, unknown>;
  const treasures = Object.fromEntries(FINDS.flatMap((d) => (isValidDate(t[d.id]) ? [[d.id, t[d.id] as string]] : [])));
  return { ...(morningFind ? { morningFind } : {}), ...(Object.keys(treasures).length > 0 ? { treasures } : {}) };
}
