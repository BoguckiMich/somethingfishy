import type { Rng } from '../random';
import { guestTurn } from './iceRace';

/** The table contest (slice 65): who plays, in what order, and who wins. Pure; it never touches the game's save. */
export const MAX_PLAYERS = 8;
export const NAME_MAX = 12;
export const ROUND_CHOICES = [1, 2, 3] as const;
const GUEST_SKILL = 0.2;

export interface Contestant {
  name: string;
  /** The unexpected guest, for whom there is always a free place at the table: the game fishes for them. */
  guest?: boolean;
  /** Points per round played. */
  scores: number[];
}
export interface Contest {
  rounds: number;
  players: Contestant[];
}
export interface Placing {
  name: string;
  guest: boolean;
  total: number;
  /** 1 for the winner; a tie shares the place. */
  place: number;
}

/** Names as typed: trimmed, cut, empty ones dropped, and a repeated one numbered so the table can tell them apart. */
export function cleanNames(raw: readonly string[]): string[] {
  const out: string[] = [];
  for (const r of raw) {
    const base = r.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX).trim();
    if (!base || out.length >= MAX_PLAYERS) continue;
    let name = base;
    for (let i = 2; out.some((o) => o.toLowerCase() === name.toLowerCase()); i++) name = `${base.slice(0, NAME_MAX - 2)} ${i}`;
    out.push(name);
  }
  return out;
}

export function newContest(names: readonly string[], rounds: number, guestName?: string): Contest {
  const players: Contestant[] = cleanNames(names).map((name) => ({ name, scores: [] }));
  if (guestName) players.push({ name: guestName, guest: true, scores: [] });
  return { rounds: Math.min(3, Math.max(1, Math.floor(rounds))), players };
}

/** Whose turn it is (people only) and in which round (from 1); null when everybody has played. */
export function nextUp(c: Contest): { index: number; round: number } | null {
  for (let r = 0; r < c.rounds; r++) {
    const index = c.players.findIndex((p) => !p.guest && p.scores.length <= r);
    if (index >= 0) return { index, round: r + 1 };
  }
  return null;
}

/** Writes a turn's points down. Once the last person of a round has played, the guest fishes too. */
export function addScore(c: Contest, index: number, points: number, rng: Rng): Contest {
  const players = c.players.map((p, i) => (i === index ? { ...p, scores: [...p.scores, points] } : p));
  const played = Math.min(...players.filter((p) => !p.guest).map((p) => p.scores.length));
  return { ...c, players: players.map((p) => (p.guest && p.scores.length < played ? { ...p, scores: [...p.scores, guestTurn(rng, GUEST_SKILL).score] } : p)) };
}

export const totalOf = (p: Contestant): number => p.scores.reduce((a, b) => a + b, 0);

export function placings(c: Contest): Placing[] {
  const rows = c.players.map((p) => ({ name: p.name, guest: !!p.guest, total: totalOf(p) })).sort((a, b) => b.total - a.total);
  return rows.map((r) => ({ ...r, place: rows.findIndex((o) => o.total === r.total) + 1 }));
}

/** What the phone remembers between contests, apart from the save: the names round the table, the choices and the best turn ever. */
export interface TableMemory {
  names: string[];
  rounds: number;
  guest: boolean;
  best: { name: string; points: number } | null;
}
export const TABLE_KEY = 'rybki.table.v1';

export function normalizeMemory(raw: unknown): TableMemory {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof TableMemory, unknown>>;
  const b = r.best as { name?: unknown; points?: unknown } | null | undefined;
  return {
    names: Array.isArray(r.names) ? cleanNames(r.names.filter((n): n is string => typeof n === 'string')) : [],
    rounds: ROUND_CHOICES.includes(r.rounds as 1) ? (r.rounds as number) : 1,
    guest: r.guest !== false,
    best: b && typeof b.name === 'string' && typeof b.points === 'number' && Number.isFinite(b.points) && b.points > 0 ? { name: b.name.slice(0, NAME_MAX), points: Math.floor(b.points) } : null,
  };
}

export function loadMemory(storage: Pick<Storage, 'getItem'> | undefined): TableMemory {
  try {
    return normalizeMemory(JSON.parse(storage?.getItem(TABLE_KEY) ?? 'null'));
  } catch {
    return normalizeMemory(null);
  }
}

export function saveMemory(storage: Pick<Storage, 'setItem'> | undefined, m: TableMemory): void {
  try {
    storage?.setItem(TABLE_KEY, JSON.stringify(m));
  } catch {
    // Remembering the names is a nicety.
  }
}
