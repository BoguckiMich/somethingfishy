import { describe, expect, it } from 'vitest';
import { CHAT_LINES, WELCOME_LINES } from './data/pajkelLines';
import { CHAT_TUNING, chatBuckets, gameMinuteOf, isRecent, newChatState, pickChatLine, tapChat, welcomeKind, welcomeLine, type ChatContext } from './pajkelChat';
import { newPlayer } from './inventory';
import { seededRng } from './random';
import { normalizeSave } from './save';

const QUIET: ChatContext = { lostRecently: false, praiseRecently: false, lucky: false, bagCount: 2, bagSlots: 10, dog: [], tod: 'day', place: 'lake' };
const ctx = (o: Partial<ChatContext> = {}): ChatContext => ({ ...QUIET, ...o });
const flat = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(flat) : typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : []);
const bucketsOf = (c: ChatContext, seed = 1) => chatBuckets(c, seededRng(seed)).map((b) => b.bucket);

describe('the quarry bucket', () => {
  it('has 8 lines and the quarry never talks about the lake or the dock', () => {
    expect(CHAT_LINES.place.quarry).toHaveLength(8);
    for (const l of CHAT_LINES.place.quarry) expect(l).not.toMatch(/lake|dock/i);
    const line = pickChatLine({ ...QUIET, tod: 'day', place: 'quarry' }, [], seededRng(3));
    expect([...CHAT_LINES.time.day, ...CHAT_LINES.place.quarry, ...CHAT_LINES.generic]).toContain(line.line);
  });
});

describe('the chat lines', () => {
  const all = [...flat(CHAT_LINES), ...flat(WELCOME_LINES)];
  it('are plain pixel-font-safe ASCII, short enough for the bubble, with only known placeholders and no hard-coded names', () => {
    for (const l of all) {
      expect(l, l).toMatch(/^[\x20-\x7e]+$/);
      expect(l.length, l).toBeLessThanOrEqual(32);
      for (const m of l.match(/\{[^}]*\}/g) ?? []) expect(['{player}', '{companion}', '{dog}', '{place}', '{water}'], l).toContain(m);
      expect(l, l).not.toMatch(/\b(Alex|Pajkel|Bestia)\b/);
    }
  });
  it('are unique and each bucket has enough to not repeat inside the memory', () => {
    expect(new Set(all).size).toBe(all.length);
    for (const l of [CHAT_LINES.lost, CHAT_LINES.praise, CHAT_LINES.lucky, CHAT_LINES.bag, CHAT_LINES.generic, ...Object.values(CHAT_LINES.place)]) expect(l.length).toBeGreaterThanOrEqual(6);
    for (const l of [...Object.values(CHAT_LINES.weather), ...Object.values(CHAT_LINES.dog), ...Object.values(CHAT_LINES.time)]) expect(l.length).toBeGreaterThanOrEqual(CHAT_TUNING.noRepeat);
    expect(CHAT_LINES.generic.length).toBeGreaterThan(CHAT_TUNING.noRepeat);
  });
});

describe('which bucket wins (first match)', () => {
  it('a fish lost beats everything, then praise, the lucky stone, a full bag, the weather, Bestia', () => {
    const everything = ctx({ lostRecently: true, praiseRecently: true, lucky: true, bagCount: 10, weather: 'rain', dog: ['asleep'] });
    expect(bucketsOf(everything).slice(0, 6)).toEqual(['lost', 'praise', 'lucky', 'bag', 'weather', 'dog']);
    expect(bucketsOf({ ...everything, lostRecently: false })[0]).toBe('praise');
    expect(bucketsOf({ ...everything, lostRecently: false, praiseRecently: false })[0]).toBe('lucky');
    expect(bucketsOf({ ...everything, lostRecently: false, praiseRecently: false, lucky: false })[0]).toBe('bag');
    expect(bucketsOf({ ...everything, lostRecently: false, praiseRecently: false, lucky: false, bagCount: 3 })[0]).toBe('weather');
  });
  it('a bag with one free slot counts as nearly full, two free does not', () => {
    expect(bucketsOf(ctx({ bagCount: 9 }))[0]).toBe('bag');
    expect(bucketsOf(ctx({ bagCount: 8 }))[0]).not.toBe('bag');
  });
  it('rain, wind and fog are always talked about; a calm day only some of the time', () => {
    for (const w of ['rain', 'windy', 'fog'] as const) for (let s = 1; s <= 20; s++) expect(bucketsOf(ctx({ weather: w }), s)[0]).toBe('weather');
    let sunny = 0;
    for (let s = 1; s <= 200; s++) if (bucketsOf(ctx({ weather: 'sunny' }), s)[0] === 'weather') sunny++;
    expect(sunny).toBeGreaterThan(30);
    expect(sunny).toBeLessThan(110);
  });
  it('Bestia: asleep and mid-fetch always, fed-today now and then; asleep wins over fetching', () => {
    expect(chatBuckets(ctx({ dog: ['asleep', 'fetching', 'fed'] }), seededRng(1))[0]).toEqual({ bucket: 'dog', dogMood: 'asleep' });
    expect(chatBuckets(ctx({ dog: ['fetching', 'fed'] }), seededRng(1))[0]).toEqual({ bucket: 'dog', dogMood: 'fetching' });
    let fed = 0;
    for (let s = 1; s <= 200; s++) if (bucketsOf(ctx({ dog: ['fed'] }), s)[0] === 'dog') fed++;
    expect(fed).toBeGreaterThan(60);
    expect(fed).toBeLessThan(140);
  });
  it('with nothing going on the time of day, the place and anything else all get their turn', () => {
    const first = new Set<string>();
    for (let s = 1; s <= 60; s++) first.add(bucketsOf(ctx(), s)[0]);
    expect([...first].sort()).toEqual(['generic', 'place', 'time']);
  });
});

describe('the line picked', () => {
  it('comes from the winning bucket and fits the context (place, time of day, weather, placeholders left for the display)', () => {
    const l = pickChatLine(ctx({ lostRecently: true }), [], seededRng(3));
    expect(l.bucket).toBe('lost');
    expect(CHAT_LINES.lost).toContain(l.line);
    expect(CHAT_LINES.weather.rain).toContain(pickChatLine(ctx({ weather: 'rain' }), [], seededRng(3)).line);
    expect([...CHAT_LINES.time.night, ...CHAT_LINES.place.river, ...CHAT_LINES.generic]).toContain(pickChatLine(ctx({ tod: 'night', place: 'river' }), [], seededRng(5)).line);
    expect(CHAT_LINES.dog.asleep).toContain(pickChatLine(ctx({ dog: ['asleep'] }), [], seededRng(2)).line);
  });

  it('never repeats one of the last 4 lines, even when a bucket runs out (it falls through to the next)', () => {
    let st = newChatState();
    let now = 0;
    const said: string[] = [];
    for (let i = 0; i < 60; i++) {
      const r = tapChat(st, ctx({ weather: 'rain' }), now, seededRng(100 + i));
      expect(r.line).not.toBeNull();
      expect(said.slice(-CHAT_TUNING.noRepeat)).not.toContain(r.line);
      said.push(r.line!);
      st = r.state;
      now += CHAT_TUNING.cooldownMs;
    }
    expect(st.recent).toHaveLength(CHAT_TUNING.noRepeat);
    expect(new Set(said).size).toBeGreaterThan(8);
  });
});

describe('the 3 s cooldown', () => {
  it('a tap inside it does nothing and changes nothing; after it a line is said again', () => {
    const a = tapChat(newChatState(), ctx(), 10_000, seededRng(1));
    expect(a.line).not.toBeNull();
    const b = tapChat(a.state, ctx(), 12_999, seededRng(2));
    expect(b.line).toBeNull();
    expect(b.state).toBe(a.state);
    const c = tapChat(b.state, ctx(), 13_000, seededRng(3));
    expect(c.line).not.toBeNull();
    expect(c.line).not.toBe(a.line);
  });
});

describe('"just now" in game minutes', () => {
  it('is 2 game minutes, also across midnight, and a clock that went back is not recent', () => {
    const at = gameMinuteOf({ day: 1, minute: 600 });
    expect(isRecent(gameMinuteOf({ day: 1, minute: 601.9 }), at)).toBe(true);
    expect(isRecent(gameMinuteOf({ day: 1, minute: 602.1 }), at)).toBe(false);
    expect(isRecent(gameMinuteOf({ day: 2, minute: 1 }), gameMinuteOf({ day: 1, minute: 1439.5 }))).toBe(true);
    expect(isRecent(at - 5, at)).toBe(false);
    expect(isRecent(at, null)).toBe(false);
  });
});

describe('welcome back', () => {
  it('first launch of a new real day: yesterday and the day before are "back", 3 or more days "away", the same day nothing', () => {
    expect(welcomeKind('2026-11-29', '2026-11-29', true)).toBeNull();
    expect(welcomeKind('2026-11-28', '2026-11-29', true)).toBe('back');
    expect(welcomeKind('2026-11-27', '2026-11-29', true)).toBe('back');
    expect(welcomeKind('2026-11-26', '2026-11-29', true)).toBe('away');
    expect(welcomeKind('2026-01-01', '2026-11-29', true)).toBe('away');
    expect(welcomeKind('2026-11-30', '2026-11-29', true)).toBeNull(); // the device date went back
  });
  it('an old save without welcomeDay is welcomed; a brand-new game is not', () => {
    expect(welcomeKind(undefined, '2026-11-29', true)).toBe('back');
    expect(welcomeKind(undefined, '2026-11-29', false)).toBeNull();
    expect(welcomeKind('nonsense', '2026-11-29', true)).toBe('back');
    expect(welcomeKind('2026-11-28', 'not a date', true)).toBeNull();
  });
  it('the line depends on the kind and the time of day', () => {
    for (const kind of ['back', 'away'] as const) for (const tod of ['dawn', 'day', 'dusk', 'night'] as const) expect(WELCOME_LINES[kind][tod]).toContain(welcomeLine(kind, tod, seededRng(4)));
    expect(new Set(flat(WELCOME_LINES.back)).size).toBeGreaterThan(8);
    expect(flat(WELCOME_LINES.back).filter((l) => flat(WELCOME_LINES.away).includes(l))).toEqual([]);
  });
  it('is saved as welcomeDay: a real date is kept, anything else is dropped', () => {
    const norm = (v: unknown) => normalizeSave({ version: 1, player: { ...newPlayer(), welcomeDay: v }, clock: {} }).player;
    expect(norm('2026-11-29').welcomeDay).toBe('2026-11-29');
    expect('welcomeDay' in norm('2026-13-45')).toBe(false);
    expect('welcomeDay' in norm(5)).toBe(false);
    expect('welcomeDay' in normalizeSave({ version: 1, player: newPlayer(), clock: {} }).player).toBe(false);
  });
});
