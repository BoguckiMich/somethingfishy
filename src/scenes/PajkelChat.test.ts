import { describe, expect, it } from 'vitest';
import { CHAT_LINES, WELCOME_LINES } from '../core/data/pajkelLines';
import { CHAT_TUNING } from '../core/pajkelChat';
import { seededRng } from '../core/random';
import { PajkelChat, type ChatSceneInputs } from './PajkelChat';

const IN: ChatSceneInputs = { clock: { day: 3, minute: 600 }, lucky: false, bagCount: 1, bagSlots: 10, dog: [], place: 'lake' };
const noLog = { log: {} };
const played = { log: { perch: { count: 1, bestLengthCm: 20, bestWeightG: 100 } } };
const TODAY = '2026-11-29';

describe('PajkelChat (the scene side)', () => {
  it('a fish lost is consoled for 2 game minutes, then the context is quiet again', () => {
    const c = new PajkelChat();
    c.noteLost({ day: 3, minute: 599 });
    expect(c.tap(IN, 0, seededRng(1))).toSatisfy((l: string) => (CHAT_LINES.lost as readonly string[]).includes(l));
    expect(c.context({ ...IN, clock: { day: 3, minute: 600.5 } }).lostRecently).toBe(true);
    expect(c.context({ ...IN, clock: { day: 3, minute: 602.5 } }).lostRecently).toBe(false);
  });

  it('a medal or gold catch is praised, and praise comes after consolation when both are fresh', () => {
    const c = new PajkelChat();
    c.notePraise({ day: 3, minute: 599 });
    expect(c.tap(IN, 0, seededRng(1))).toSatisfy((l: string) => (CHAT_LINES.praise as readonly string[]).includes(l));
    const d = new PajkelChat();
    d.notePraise({ day: 3, minute: 599.5 });
    d.noteLost({ day: 3, minute: 599.8 });
    expect(d.tap(IN, 0, seededRng(1))).toSatisfy((l: string) => (CHAT_LINES.lost as readonly string[]).includes(l));
  });

  it('keeps the 3 s cooldown across taps', () => {
    const c = new PajkelChat();
    expect(c.tap(IN, 1000, seededRng(1))).not.toBeNull();
    expect(c.tap(IN, 1000 + CHAT_TUNING.cooldownMs - 1, seededRng(2))).toBeNull();
    expect(c.tap(IN, 1000 + CHAT_TUNING.cooldownMs, seededRng(3))).not.toBeNull();
  });

  describe('the welcome', () => {
    it('is said ~3 s after the scene settled, once, and asks to save today', () => {
      const c = new PajkelChat();
      const p = { welcomeDay: '2026-11-28', ...played };
      expect(c.welcome(p, TODAY, { minute: 600 }, 2900, 5000, null, seededRng(1))).toBeNull();
      const w = c.welcome(p, TODAY, { minute: 600 }, 3000, 6000, null, seededRng(1))!;
      expect(WELCOME_LINES.back.day).toContain(w.line);
      expect(w.saveDay).toBe(TODAY);
      expect(c.welcome(p, TODAY, { minute: 600 }, 9000, 9000, null, seededRng(1))).toBeNull();
    });
    it('3 or more days away uses the away lines, by the time of day', () => {
      const c = new PajkelChat();
      const w = c.welcome({ welcomeDay: '2026-11-20', ...played }, TODAY, { minute: 22 * 60 }, 3000, 3000, null, seededRng(2))!;
      expect(WELCOME_LINES.away.night).toContain(w.line);
    });
    it('the same real day says nothing and keeps the date; a first-ever launch says nothing but records today', () => {
      expect(new PajkelChat().welcome({ welcomeDay: TODAY, ...played }, TODAY, { minute: 600 }, 5000, 5000, null)).toEqual({ line: null, saveDay: null });
      expect(new PajkelChat().welcome(noLog, TODAY, { minute: 600 }, 5000, 5000, null)).toEqual({ line: null, saveDay: TODAY });
    });
    it('the dev flag forces it whatever the date and never saves', () => {
      const c = new PajkelChat();
      const w = c.welcome({ welcomeDay: TODAY, ...noLog }, TODAY, { minute: 600 }, 3000, 3000, 'away', seededRng(1))!;
      expect(WELCOME_LINES.back.day.concat(WELCOME_LINES.away.day as never)).toContain(w.line);
      expect(w.saveDay).toBeNull();
    });
    it('the chat does not repeat the welcome line right after it, and waits out the cooldown', () => {
      const c = new PajkelChat();
      const w = c.welcome({ welcomeDay: '2026-11-28', ...played }, TODAY, { minute: 600 }, 3000, 3000, null, seededRng(1))!;
      expect(c.tap(IN, 3500, seededRng(1))).toBeNull();
      const l = c.tap(IN, 6000, seededRng(1));
      expect(l).not.toBe(w.line);
    });
  });
});
