import { weatherForHour } from './daily/weather';
import { WEATHER_IDS, type WeatherId } from './data/weather';

/**
 * The weather spell (slice 46): after a weather dance the chosen weather holds until the end of the NEXT real hour (danced at 14:20 -> until
 * 16:00), then the hourly forecast (`weatherForHour`) resumes. Pure: every time is passed in.
 */
export interface WeatherSpell {
  weather: WeatherId;
  /** Real time (ms since 1970) the spell ends; it is ignored from then on. */
  untilMs: number;
}

/** No honest spell lasts longer than "the rest of this hour and the next": a hand-edited far-future time is not honoured past this. */
export const SPELL_MAX_MS = 2 * 3600_000;

/** The start of the hour after next, in the player's own time zone: the moment a spell cast at `now` ends. */
export const spellUntilMs = (now: Date): number => new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 2, 0, 0, 0).getTime();

export const makeSpell = (weather: WeatherId, now: Date): WeatherSpell => ({ weather, untilMs: spellUntilMs(now) });

/** Is the spell on at `nowMs`? */
export const spellActive = (spell: WeatherSpell | undefined, nowMs: number): spell is WeatherSpell =>
  !!spell && nowMs < spell.untilMs && spell.untilMs - nowMs <= SPELL_MAX_MS;

/** Real ms left of the spell (0 when it is over or there is none). */
export const spellMsLeft = (spell: WeatherSpell | undefined, nowMs: number): number => (spellActive(spell, nowMs) ? spell.untilMs - nowMs : 0);

/**
 * THE current weather: the spell's while it is on, else the hourly forecast for the real `date` and `hour`. Every reader of "the weather now"
 * (bites, rare-fish rules, Ironjaw's noon light, the ambient sound, the windsock, Pajkel's lines, the look) goes through this one function.
 * An invalid date or hour has none, as `weatherForHour`.
 */
export function weatherInEffect(spell: WeatherSpell | undefined, nowMs: number, date: string, hour: number): WeatherId | undefined {
  if (spellActive(spell, nowMs)) return spell.weather;
  return weatherForHour(date, hour);
}

/** Anything saved -> a usable spell or nothing. An expired one is kept (it is ignored at read time, as the clock is not known here). */
export function normalizeSpell(v: unknown): WeatherSpell | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const weather = WEATHER_IDS.find((w) => w === o.weather);
  if (!weather || typeof o.untilMs !== 'number' || !Number.isFinite(o.untilMs) || o.untilMs <= 0 || o.untilMs > 8.64e15) return undefined;
  return { weather, untilMs: Math.floor(o.untilMs) };
}
