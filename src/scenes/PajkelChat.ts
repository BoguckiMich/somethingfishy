import { timeOfDay } from '../core/clock';
import { isValidDate } from '../core/daily/dates';
import type { WeatherId } from '../core/data/weather';
import type { PlayerState } from '../core/inventory';
import { CHAT_TUNING, gameMinuteOf, isRecent, newChatState, noteSaid, tapChat, welcomeKind, welcomeLine, type ChatContext, type ChatState, type DogMood, type WelcomeKind } from '../core/pajkelChat';
import type { Rng } from '../core/random';

/**
 * The scene's side of Pajkel's chat (slice 33, extracted from LakeScene): it remembers the lines said and when a fish was last lost or
 * praised, builds the context from what the scene tells it, and decides when the welcome is due. No Phaser here, so it is easy to test;
 * the scene only says the line it returns.
 */
export interface ChatSceneInputs {
  clock: { day: number; minute: number };
  lucky: boolean;
  bagCount: number;
  bagSlots: number;
  weather?: WeatherId;
  /** What Bestia is doing now. */
  dog: readonly DogMood[];
  place: 'lake' | 'river' | 'quarry' | 'sea';
  /** The season's lines (slice 48): given only inside the Christmas season. */
  seasonal?: readonly string[];
  snowing?: boolean;
}

export class PajkelChat {
  private state: ChatState = newChatState();
  private lostAt: number | null = null;
  private praiseAt: number | null = null;
  /** The welcome was said (or ruled out) this session. */
  private welcomeDone = false;

  /** A fish got away (the fight was lost). */
  noteLost(clock: { day: number; minute: number }): void {
    this.lostAt = gameMinuteOf(clock);
  }

  /** A medal or gold-star catch was made. */
  notePraise(clock: { day: number; minute: number }): void {
    this.praiseAt = gameMinuteOf(clock);
  }

  context(i: ChatSceneInputs): ChatContext {
    const now = gameMinuteOf(i.clock);
    return {
      lostRecently: isRecent(now, this.lostAt),
      praiseRecently: isRecent(now, this.praiseAt),
      lucky: i.lucky,
      bagCount: i.bagCount,
      bagSlots: i.bagSlots,
      weather: i.weather,
      dog: i.dog,
      tod: timeOfDay(i.clock.minute),
      place: i.place,
      ...(i.seasonal ? { seasonal: i.seasonal } : {}),
      ...(i.snowing ? { snowing: true } : {}),
    };
  }

  /** A tap on Pajkel at scene time `nowMs`: the line to say, or null (cooling down: the tap does nothing). */
  tap(i: ChatSceneInputs, nowMs: number, rng: Rng = Math.random): string | null {
    const r = tapChat(this.state, this.context(i), nowMs, rng);
    this.state = r.state;
    return r.line;
  }

  /**
   * Is the welcome due now? Only once per session, and only once the scene has settled for `welcomeDelayMs` (`settledMs`: scene ms while he could speak).
   * `force` (the dev flag) says it whatever the date. Returns null while it is not time yet or it was handled; else the line (null = nothing to say today)
   * and the real date to save as `welcomeDay` (null = leave it). A first-ever launch says nothing but records today.
   */
  welcome(
    p: Pick<PlayerState, 'welcomeDay' | 'log'>,
    today: string,
    clock: { minute: number },
    settledMs: number,
    nowMs: number,
    force: WelcomeKind | null,
    rng: Rng = Math.random,
  ): { line: string | null; saveDay: string | null } | null {
    if (this.welcomeDone) return null;
    const played = Object.keys(p.log).length > 0;
    const kind = force ?? welcomeKind(p.welcomeDay, today, played);
    if (kind === null) {
      // Nothing to say today. A first-ever launch (or a date that changed with nothing to welcome) still records today.
      this.welcomeDone = true;
      return { line: null, saveDay: isValidDate(p.welcomeDay) ? null : today };
    }
    if (settledMs < CHAT_TUNING.welcomeDelayMs) return null;
    this.welcomeDone = true;
    const line = welcomeLine(kind, timeOfDay(clock.minute), rng);
    this.state = noteSaid(this.state, line, nowMs);
    return { line, saveDay: force ? null : today };
  }
}
