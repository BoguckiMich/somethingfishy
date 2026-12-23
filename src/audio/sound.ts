import { bedGains, finishBed } from '../core/ambientBed';
import { gateByVolume } from '../core/ambientLayers';
import type { WeatherId } from '../core/data/weather';
import type { EerieLevel } from '../core/eerie';
import { advanceReel, REEL_PRIMED } from '../core/reelClicks';
import { DEFAULT_SOUND_SETTINGS, loadSoundSettings, normalizeSoundSettings, saveSoundSettings, volumeGain, type SoundSettings } from '../core/soundSettings';
import { vary } from '../core/variation';
import { AMBIENT_LAYERS, AmbientBed, type AmbientLayer, type LayerGains } from './ambient';
import { AudioEngine } from './AudioEngine';
import { playSfx, type SfxName, type SfxOptions } from './sfx';

export { SFX_NAMES, type SfxName } from './sfx';
export { AMBIENT_LAYERS, type AmbientLayer } from './ambient';

/**
 * The one door the game uses for sound: `sound.play('plop')`, `sound.setMinute(m)`. Scenes and
 * panels never build audio nodes. Everything is a harmless no-op before the first tap, with the
 * sound turned off, or where Web Audio does not exist.
 */
class Sound {
  private engine = new AudioEngine();
  private bed: AmbientBed | null = null;
  private settings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };
  private storage: Storage | undefined;
  private persist = true;
  private minute = 12 * 60;
  private lastMinuteKey = -1;
  private debugMinute: number | null = null;
  private solo: ReadonlySet<AmbientLayer> | null = null;
  private reelAcc = REEL_PRIMED;
  private eerie: EerieLevel = 0;
  private uncanny = false;
  private weather: WeatherId | undefined;
  private ownsFire = false;
  private debugWeather: WeatherId | null = null;
  private river = false;
  private quarry = false;
  private cave = false;
  private sea = false;
  /** The Ironjaw's noon window (slice 35e), 0 closed .. 1 open: the hum comes in and the crickets hush. */
  private noon = 0;
  /** The Other Angler's lantern window (slice 51d), 0 closed .. 1 open: the hollow tone comes in and the gulls fall silent. */
  private lantern = 0;
  /** The finale (slice 51f): how flat the sea is and how open the eye's glow (both 0..1). */
  private finale = { flat: 0, glow: 0 };
  /** The car is driving away (slice 52): the whole bed ducks, and comes back when the new place's scene says so. */
  private travelling = false;

  /**
   * Call once at startup: loads the settings and hooks the first-tap unlock and the page
   * visibility. `persist: false` (the dev sandbox) never writes the settings.
   */
  init(storage: Storage | undefined, persist: boolean): void {
    this.storage = storage;
    this.persist = persist;
    this.settings = loadSoundSettings(storage);
    this.engine.setBuses(volumeGain(this.settings.sfx), volumeGain(this.settings.ambience));
    this.engine.onReady = (g) => {
      this.bed = new AmbientBed(g);
      this.applyMix();
    };
    this.engine.start();
  }

  get current(): SoundSettings {
    return { ...this.settings };
  }

  /** The Sounds / Ambience volumes (0..100); saved at once unless sandboxed. */
  set(settings: SoundSettings): void {
    this.settings = normalizeSoundSettings(settings);
    this.engine.setBuses(volumeGain(this.settings.sfx), volumeGain(this.settings.ambience));
    this.applyMix();
    if (this.persist) saveSoundSettings(this.storage, this.settings);
  }

  play(name: SfxName, opts: SfxOptions = {}): void {
    if (this.settings.sfx <= 0) return;
    const g = this.engine.ready;
    if (!g) return;
    try {
      playSfx(g, name, vary(Math.random), opts);
    } catch {
      // sound is a bonus, never a crash
    }
  }

  /**
   * Reel clicks: call every frame while fighting with `reeling` true when the thumb is down;
   * clicks come at a steady rate only while reeling.
   */
  reel(dtMs: number, reeling: boolean): void {
    const r = advanceReel(this.reelAcc, dtMs, reeling);
    this.reelAcc = r.acc;
    if (r.clicks > 0) this.play('reel');
  }

  /** The game clock; the ambient layers crossfade with it. Cheap to call every frame. */
  setMinute(minute: number): void {
    this.minute = minute;
    if (this.debugMinute !== null) return;
    const key = Math.floor(minute);
    if (key === this.lastMinuteKey) return;
    this.lastMinuteKey = key;
    this.applyMix();
  }

  /** How eerie the lake is (0 normal, 1 the Pale One's window, 2 its fight): quiets the crickets, then the whole ambience, and brings the drone in. */
  setEerie(level: EerieLevel): void {
    if (level === this.eerie) return;
    this.eerie = level;
    this.applyMix();
  }

  /** An uncanny lake moment (bubbles, a dark shape) is on screen: the crickets dip while it is. */
  setUncanny(on: boolean): void {
    if (on === this.uncanny) return;
    this.uncanny = on;
    this.applyMix();
  }

  // ---- Dev sound board -------------------------------------------------------------------

  /** Dev: pins the ambient time of day (null follows the game clock again). */
  setDebugMinute(minute: number | null): void {
    this.debugMinute = minute;
    this.applyMix();
  }

  /** Dev: only these layers play, at full strength, whatever the time (null = follow the clock). */
  setSolo(layers: ReadonlySet<AmbientLayer> | null): void {
    this.solo = layers;
    this.applyMix();
  }

  /** Today's weather (rain and wind beds, quieter birds) and whether the campfire is owned (its crackle at dusk and night). Cheap to call every frame. */
  setCamp(weather: WeatherId | undefined, ownsFire: boolean): void {
    if (weather === this.weather && ownsFire === this.ownsFire) return;
    this.weather = weather;
    this.ownsFire = ownsFire;
    this.applyMix();
  }

  /** The place's water runs (its background is the river): the current layer plays and the lake lapping ducks. Cheap to call every frame. */
  setRiver(on: boolean): void {
    if (on === this.river) return;
    this.river = on;
    this.applyMix();
  }

  /** The place is the Old quarry (slice 35a): still water, the drip echo, no frogs. Cheap to call every frame. */
  setQuarry(on: boolean): void {
    if (on === this.quarry) return;
    this.quarry = on;
    this.applyMix();
  }

  /** Underground (slice 61): no sky sounds. Cheap to call every frame. */
  setCave(on: boolean): void {
    if (on === this.cave) return;
    this.cave = on;
    this.applyMix();
  }

  /** The place is the Sea pier (slice 51a): the surf, gulls by day, a buoy bell, the foghorn in fog; no frogs. Cheap to call every frame. */
  setSea(on: boolean): void {
    if (on === this.sea) return;
    this.sea = on;
    this.applyMix();
  }

  /** How open the Ironjaw's noon window is, 0..1 (slice 35e); quantised so the bed is only retargeted a few times while it eases. Cheap to call every frame. */
  setNoon(k: number): void {
    const q = Math.round(Math.min(1, Math.max(0, k)) * 20) / 20;
    if (q === this.noon) return;
    this.noon = q;
    this.applyMix();
  }


  /** How open the lantern window is, 0..1 (slice 51d); quantised like `setNoon`. Cheap to call every frame. */
  setLantern(k: number): void {
    const q = Math.round(Math.min(1, Math.max(0, k)) * 20) / 20;
    if (q === this.lantern) return;
    this.lantern = q;
    this.applyMix();
  }

  /** The finale's silence (slice 51f), 0..1 each; quantised so the bed is only retargeted a few times while it eases. Cheap to call every frame. */
  setFinale(flat: number, glow: number): void {
    const q = (k: number) => Math.round(Math.min(1, Math.max(0, k)) * 20) / 20;
    const next = { flat: q(flat), glow: q(glow) };
    if (next.flat === this.finale.flat && next.glow === this.finale.glow) return;
    this.finale = next;
    this.applyMix();
  }

  /** The car drives off (true) or the new place has arrived (false): the ambience ducks to a third while the screen goes dark. Cheap to call every frame. */
  setTravel(on: boolean): void {
    if (on === this.travelling) return;
    this.travelling = on;
    this.applyMix();
  }

  /** Dev: pins the weather of the sound board (null follows the game's weather again). */
  setDebugWeather(weather: WeatherId | null): void {
    this.debugWeather = weather;
    this.applyMix();
  }

  /** The gains the ambient bed should have right now (also what the sound board's tests read). */
  private mix(): LayerGains {
    const gains = bedGains({
      minute: this.debugMinute ?? this.minute,
      eerie: this.eerie,
      uncanny: this.uncanny,
      weather: this.debugWeather ?? this.weather,
      fire: this.ownsFire || this.debugMinute !== null,
      river: this.river,
      quarry: this.quarry,
      cave: this.cave,
      sea: this.sea,
      noon: this.noon,
      lantern: this.lantern,
      finale: this.finale,
    });
    if (this.solo) for (const l of AMBIENT_LAYERS) gains[l] = this.solo.has(l) ? 1 : 0;
    // Ambience at 0: every layer parks (its sources stop after the fade) and wakes again when the volume comes back.
    return gateByVolume(finishBed(gains, this.travelling ? 1 : 0), this.settings.ambience);
  }

  private applyMix(): void {
    if (!this.bed) return;
    this.bed.setTargets(this.mix());
  }
}

export const sound = new Sound();
