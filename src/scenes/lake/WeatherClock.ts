import { sound } from '../../audio/sound';
import { dayLook, type DayLook } from '../../art/dayCycle';
import { showDancePick } from '../../ui/danceCard';
import { beginDance, danceAllowed } from '../../core/dance';
import { DANCE_TIMING } from '../../core/data/dance';
import { weatherInEffect } from '../../core/weatherSpell';
import { DanceView } from '../DanceView';
import { hasCamp } from '../../core/camp';
import { trList } from '../../i18n';
import { pickLine } from '../companions/behaviour';
import { WEATHER_IDS, WEATHER_LOOK, type WeatherId } from '../../core/data/weather';
import { weatherEffects, weatherFlipAllowed, weatherHourKey, type WeatherEffects } from '../../core/daily/weather';
import { weatherLook } from '../../art/weatherArt';
import type { LakeScene } from '../LakeScene';

/** Underground (slice 61): one dim, cool look at every hour, no sky, and the clock labels stay as they are. */
const CAVE_LOOK: DayLook = { skyTop: 0x05070d, skyBottom: 0x0c1220, waterTint: 0xffffff, worldTint: 0x8c92bc, cloudTint: 0x000000, starAlpha: 0, sunAlpha: 0, moonAlpha: 0, fireflyAlpha: 0 };

/** The weather crossfade when the real hour flips (rain, fog, grey, wind). */
const WEATHER_FADE_MS = 10000;

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'clock' | 'companions' | 'elapsed' | 'hourNow' | 'loc' | 'panel' | 'panels' | 'player' | 'setPlayer' | 'sleep' | 'state' | 'today'
>;

/** The weather in force and its crossfades (slice 23b), and the weather dance that changes it (slice 46). */
export class WeatherClock {
  /** Dev flag ?weather=: that weather for the whole session (null = by the real hour). */
  weatherOverride: WeatherId | null = null;
  /** The weather in force (hourly, decided 2026-11-24) and the real hour it belongs to (`YYYY-MM-DD-HH`). */
  weatherCur: WeatherId | undefined;
  weatherKey: string | undefined;
  /** During a crossfade: the weather leaving, and how far the new one has come in (1 = done). */
  private weatherFrom: WeatherId | undefined;
  weatherBlend = 1;
  /** A new real hour (or the dev flip) waiting for Alex to be idle or waiting. */
  weatherWant: { key: string | undefined; id: WeatherId | undefined } | null = null;
  /** Dev flag ?weatherflip=<sec>: force a flip to a different weather after that many seconds (once). */
  weatherFlipMs = -1;
  /** The weather dance (slice 46) while it runs: the weather it ends with and whether that was handed to the crossfade yet. */
  dance: { weather: WeatherId; flipped: boolean } | null = null;
  danceView!: DanceView;
  /** Dev flag ?debug=dance=<weather>: start that dance this many ms from now. */
  debugDanceIn: { ms: number; weather: WeatherId } | null = null;

  constructor(private readonly h: Host) {}

  /**
   * The weather changes only while Alex is idle or waiting, with no panel up (never in a fight, bite, cast or show-off),
   * crossfading over WEATHER_FADE_MS. The session's effects (`weatherNow`) switch at once; Pajkel's line follows by the key.
   */
  updateWeather(deltaMs: number): void {
    if (this.weatherFlipMs >= 0 && this.h.elapsed >= this.weatherFlipMs) {
      // Dev: a forced flip to the next weather in the list.
      this.weatherFlipMs = -1;
      const i = this.weatherCur ? WEATHER_IDS.indexOf(this.weatherCur) : -1;
      this.weatherWant = { key: this.weatherKey, id: WEATHER_IDS[(i + 1) % WEATHER_IDS.length] };
    }
    if (this.weatherBlend < 1) this.weatherBlend = Math.min(1, this.weatherBlend + deltaMs / WEATHER_FADE_MS);
    if (!this.weatherWant || !weatherFlipAllowed(this.h.state.kind, !!this.h.panel || this.h.panels.nameCardOpen || !!this.h.sleep.sleepFade)) return;
    const { key, id } = this.weatherWant;
    this.weatherWant = null;
    this.weatherKey = key;
    if (id !== this.weatherCur) {
      this.weatherFrom = this.weatherCur;
      this.weatherCur = id;
      this.weatherBlend = 0;
    }
  }

  /** How much of `id` shows right now (1 when it is the settled weather, fading in and out during a crossfade). */
  weatherVis(id: WeatherId): number {
    if (this.h.loc.cave) return 0;
    if (this.weatherBlend >= 1) return this.weatherCur === id ? 1 : 0;
    return (this.weatherCur === id ? this.weatherBlend : 0) + (this.weatherFrom === id ? 1 - this.weatherBlend : 0);
  }

  /** How much of the sun, moon and stars shows through the weather (1 clear; rain, fog and overcast hide most of it). Tester pass 2026-11-29: they shone at full strength in rain. */
  skyClear(): number {
    return (1 - 0.85 * this.weatherVis('rain')) * (1 - 0.75 * this.weatherVis('fog')) * (1 - 0.55 * this.weatherVis('overcast'));
  }

  /** How grey the sky and water are now (the old and new weather mixed during a crossfade). */
  private weatherGrey(): number {
    if (this.h.loc.cave) return 0;
    const g = (id: WeatherId | undefined) => (id ? WEATHER_LOOK.grey[id] : 0);
    return this.weatherBlend >= 1 ? g(this.weatherCur) : g(this.weatherFrom) + (g(this.weatherCur) - g(this.weatherFrom)) * this.weatherBlend;
  }

  /** The weather the clock asks for now: a weather spell (slice 46) while it is on, else the hourly forecast. The one place both are read. */
  forecastNow(): WeatherId | undefined {
    return weatherInEffect(this.h.player.weatherSpell, Date.now(), this.h.today, this.h.hourNow);
  }

  /** The dance is over its middle: the weather it cast goes to the crossfade (the usual 10 s one), and Pajkel does not repeat the hour's weather line. */
  private applyDanceWeather(): void {
    sound.play('gust'); // slice 52: the weather turns
    const key = weatherHourKey(this.h.today, this.h.hourNow);
    this.weatherWant = { key, id: this.weatherOverride ?? this.forecastNow() };
    if (key) this.h.setPlayer({ ...this.h.player, weatherSeen: key });
  }

  /** The weather in force (slice 23b): the dev flag, else the pure pick from the real date and hour, switched in by `updateWeather`. */
  weatherId(): WeatherId | undefined {
    return this.h.loc.cave ? undefined : this.weatherCur;
  }

  weatherNow(): WeatherEffects | undefined {
    const id = this.weatherId();
    return id ? weatherEffects(id, this.h.clock.minute) : undefined;
  }

  /** The day look with today's weather on it (overcast and rain go grey). */
  look2(): DayLook {
    if (this.h.loc.cave) return CAVE_LOOK;
    return weatherLook(dayLook(this.h.clock.minute), this.weatherGrey());
  }

  /** The pick card: five weathers, the one on now greyed. The ingredients are used when she confirms. */
  openDancePick(): void {
    if (this.h.panel || this.dance || !danceAllowed(this.h.state.kind, this.h.panels.nameCardOpen)) return;
    this.h.panel = showDancePick(
      this.weatherId(),
      (w) => this.startDance(w),
      () => (this.h.panel = null),
    );
  }

  /** Uses one of each ingredient, casts the spell and starts the show (`force`: the dev flag, which dances for the weather already on too). */
  private startDance(weather: WeatherId, force = false): void {
    if (this.dance) return;
    const next = beginDance(this.h.player, weather, this.weatherId(), new Date());
    if (next) this.h.setPlayer(next);
    else if (!force) return;
    this.dance = { weather, flipped: false };
    this.h.companions.setDancing(true);
    this.danceView.start();
  }

  /** Runs the dance: the view draws it, halfway through its last second the weather goes to the crossfade, at the end Pajkel is back with a smug line. */
  updateDance(deltaMs: number): void {
    if (this.debugDanceIn && !this.dance && this.h.state.kind === 'idle' && (this.debugDanceIn.ms -= deltaMs) <= 0) {
      const w = this.debugDanceIn.weather;
      this.debugDanceIn = null;
      this.startDance(w, true);
    }
    const d = this.dance;
    if (!d) return;
    const ended = this.danceView.update(deltaMs, this.look2().worldTint, !hasCamp(this.h.player, 'campfire'));
    if (!d.flipped && (ended || this.danceView.elapsedMs >= DANCE_TIMING.flipAtMs)) {
      d.flipped = true;
      this.applyDanceWeather();
    }
    if (ended) {
      this.dance = null;
      this.h.companions.setDancing(false);
      if (this.h.companions.state.mode !== 'bed') this.h.companions.say(pickLine(trList('dance.doneLines')));
    }
  }
}
