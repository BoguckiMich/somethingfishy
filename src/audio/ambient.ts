import { AMBIENT_LAYERS, AMBIENT_LEVEL, type AmbientLayer, type LayerGains } from '../core/ambientBed';
import { layersToRun, TEARDOWN_TC_MULT } from '../core/ambientLayers';
import { nextCallDelayMs, type CallKind } from '../core/callSchedule';
import type { Rng } from '../core/random';
import { vary } from '../core/variation';
import type { AudioGraph } from './AudioEngine';
import { burst, tone } from './synth';

export { AMBIENT_LAYERS, type AmbientLayer, type LayerGains };
const LEVEL = AMBIENT_LEVEL;
/** Seconds the layer gains take to follow the time of day (a smooth crossfade). */
const FADE_TC = 1.2;
/** The drone swells in and out more slowly than the rest (seconds). */
const DRONE_FADE_TC = 2.2;
/** Rain and wind come and go slowly, like the weather's own 10 s crossfade (seconds). */
const WEATHER_FADE_TC = 2.5;
/** The layer whose gain says whether a scheduled event is worth playing. */
const EVENT_LAYER: Record<CallKind, AmbientLayer> = { birds: 'birds', frogs: 'frogs', drops: 'rain', crackle: 'fire', drip: 'drip', gull: 'gulls', bell: 'bell', horn: 'horn' };
/** A call is skipped when its layer is quieter than this. */
const AUDIBLE = 0.03;

/**
 * The ambient bed: a constant water texture, a pulsed cricket texture (both continuous), and
 * randomly spaced bird and frog calls (see core/callSchedule). Each layer has its own gain node;
 * `setTargets` moves them smoothly.
 */
export class AmbientBed {
  private layers = {} as Record<AmbientLayer, GainNode>;
  private targets: LayerGains = { water: 0, birds: 0, frogs: 0, crickets: 0, drone: 0, rain: 0, wind: 0, fire: 0, current: 0, drip: 0, hum: 0, surf: 0, gulls: 0, bell: 0, horn: 0, tone: 0 };
  private frogFilter: BiquadFilterNode;
  /** The sound sources each layer owns while it runs (none while it is parked). */
  private sources = {} as Record<AmbientLayer, AudioScheduledSourceNode[]>;
  private running = {} as Record<AmbientLayer, boolean>;
  private teardown: Partial<Record<AmbientLayer, ReturnType<typeof setTimeout>>> = {};
  private building: AmbientLayer = 'water';
  private timers: Partial<Record<CallKind, ReturnType<typeof setTimeout>>> = {};
  private stopped = false;

  constructor(
    private g: AudioGraph,
    private rng: Rng = Math.random,
  ) {
    const { ctx } = g;
    for (const l of AMBIENT_LAYERS) {
      this.sources[l] = [];
      this.running[l] = false;
      const node = ctx.createGain();
      node.gain.value = 0;
      node.connect(g.ambBus);
      this.layers[l] = node;
    }
    this.frogFilter = ctx.createBiquadFilter();
    // A throaty formant: the buzz of the pulses rings around 1 kHz instead of a dull low "boing".
    this.frogFilter.type = 'bandpass';
    this.frogFilter.frequency.value = 1000;
    this.frogFilter.Q.value = 1.4;
    this.frogFilter.connect(this.layers.frogs);

    // The layers' sound sources are built lazily by `setTargets`: only the layers that are audible run.
    this.schedule('birds');
    this.schedule('frogs');
    this.schedule('drops');
    this.schedule('crackle');
    this.schedule('drip');
    this.schedule('gull');
    this.schedule('bell');
    this.schedule('horn');
  }

  /** Gains 0..1 per layer (the ambient mix, or a solo choice); eased in over about a second. Layers that stay silent are stopped after their fade. */
  setTargets(t: LayerGains): void {
    if (this.stopped) return;
    this.targets = { ...t };
    const now = this.g.ctx.currentTime;
    const run = layersToRun(t);
    for (const l of AMBIENT_LAYERS) {
      const tc = l === 'drone' ? DRONE_FADE_TC : l === 'rain' || l === 'wind' || l === 'current' || l === 'surf' ? WEATHER_FADE_TC : FADE_TC;
      if (run[l]) {
        clearTimeout(this.teardown[l]);
        this.teardown[l] = undefined;
        this.startLayer(l);
      } else if (this.running[l] && this.teardown[l] === undefined) {
        // Let the gain ease to 0 first (it follows the same curve as before), then stop the sources.
        this.teardown[l] = setTimeout(() => this.stopLayer(l), tc * TEARDOWN_TC_MULT * 1000);
      }
      this.layers[l].gain.setTargetAtTime(t[l] * LEVEL[l], now, tc);
    }
  }

  private track(s: AudioScheduledSourceNode): void {
    this.sources[this.building].push(s);
  }

  private startLayer(l: AmbientLayer): void {
    if (this.running[l]) return;
    this.running[l] = true;
    this.building = l;
    switch (l) {
      case 'water': this.buildWater(); break;
      case 'crickets': this.buildCrickets(); break;
      case 'drone': this.buildDrone(); break;
      case 'rain': this.buildRain(); break;
      case 'wind': this.buildWind(); break;
      case 'fire': this.buildFire(); break;
      case 'current': this.buildCurrent(); break;
      case 'hum': this.buildHum(); break;
      case 'surf': this.buildSurf(); break;
      case 'tone': this.buildTone(); break;
      default: break; // birds, frogs, drip, gulls, bell and horn are scheduled calls with no continuous source
    }
  }

  private stopLayer(l: AmbientLayer): void {
    this.teardown[l] = undefined;
    if (!this.running[l]) return;
    this.running[l] = false;
    const { ctx } = this.g;
    const gain = this.layers[l].gain;
    const srcs = this.sources[l];
    this.sources[l] = [];
    try {
      // The gain is already ~0; a last short ramp makes the stop click-free.
      gain.cancelScheduledValues(ctx.currentTime);
      gain.setValueAtTime(gain.value, ctx.currentTime);
      gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
    } catch {
      // ignore
    }
    setTimeout(() => {
      for (const s of srcs) {
        try {
          s.stop();
          s.disconnect();
        } catch {
          // already stopped
        }
      }
    }, 80);
  }

  stop(): void {
    this.stopped = true;
    for (const k of Object.keys(this.timers) as CallKind[]) clearTimeout(this.timers[k]);
    for (const l of AMBIENT_LAYERS) {
      clearTimeout(this.teardown[l]);
      for (const s of this.sources[l]) {
        try {
          s.stop();
        } catch {
          // already stopped
        }
      }
      this.sources[l] = [];
    }
  }

  /** Lapping: two slowly breathing bands of looped noise. */
  private buildWater(): void {
    const { ctx } = this.g;
    const loop = (): AudioBufferSourceNode => {
      const src = ctx.createBufferSource();
      src.buffer = this.g.noise;
      src.loop = true;
      src.start(0, this.rng() * 1.5);
      this.track(src);
      return src;
    };
    const lfo = (hz: number, depth: number, target: AudioParam): void => {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      const amount = ctx.createGain();
      amount.gain.value = depth;
      osc.connect(amount).connect(target);
      osc.start();
      this.track(osc);
    };

    // Body of the lap: dark noise swelling and ebbing.
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = 420;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.55;
    lfo(0.11, 0.3, bodyGain.gain);
    lfo(0.29, 0.15, bodyGain.gain);
    loop().connect(body).connect(bodyGain).connect(this.layers.water);

    // A faint brighter wash that comes and goes a little out of step.
    const wash = ctx.createBiquadFilter();
    wash.type = 'bandpass';
    wash.frequency.value = 1300;
    wash.Q.value = 0.6;
    const washGain = ctx.createGain();
    washGain.gain.value = 0.12;
    lfo(0.19, 0.1, washGain.gain);
    lfo(0.43, 0.05, washGain.gain);
    loop().connect(wash).connect(washGain).connect(this.layers.water);
  }

  /** Crickets: two detuned voices, each chirping in grouped pulses (fast pulse x slow phrase). */
  private buildCrickets(): void {
    const { ctx } = this.g;
    const voice = (hz: number, pulseHz: number, phraseHz: number, level: number): void => {
      const carrier = ctx.createOscillator();
      carrier.frequency.value = hz;
      const pulse = ctx.createGain();
      pulse.gain.value = 0.5; // 0.5 + 0.5 * sine = 0..1
      const phrase = ctx.createGain();
      phrase.gain.value = 0.5;
      const out = ctx.createGain();
      out.gain.value = level;
      for (const [rate, target] of [[pulseHz, pulse.gain], [phraseHz, phrase.gain]] as const) {
        const osc = ctx.createOscillator();
        osc.frequency.value = rate;
        const depth = ctx.createGain();
        depth.gain.value = 0.5;
        osc.connect(depth).connect(target);
        osc.start();
        this.track(osc);
      }
      carrier.connect(pulse).connect(phrase).connect(out).connect(this.layers.crickets);
      carrier.start();
      this.track(carrier);
    };
    // Lowered from ~4 kHz (it read as a whine on a phone speaker) to a softer tree-cricket range.
    voice(2150, 24, 1.2, 0.6);
    voice(1880, 20, 0.85, 0.45);
  }

  /**
   * The Pale One's drone: two sawtooth voices a hair apart (a slow beating around 55 Hz), a sine a
   * fifth and an octave up, all through a lowpass whose cutoff drifts, plus a breath of dark noise.
   * The saw harmonics keep it audible on a phone speaker, where the fundamental alone would vanish.
   */
  private buildDrone(): void {
    const { ctx } = this.g;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 2.2;
    const swell = ctx.createGain();
    swell.gain.value = 0.7;
    filter.connect(swell).connect(this.layers.drone);

    const lfo = (hz: number, depth: number, target: AudioParam): void => {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      const amount = ctx.createGain();
      amount.gain.value = depth;
      osc.connect(amount).connect(target);
      osc.start();
      this.track(osc);
    };
    lfo(0.06, 90, filter.frequency); // the cutoff slowly opens and closes
    lfo(0.11, 0.25, swell.gain); // and the whole thing breathes

    const voice = (type: OscillatorType, hz: number, level: number): void => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = hz;
      const gain = ctx.createGain();
      gain.gain.value = level;
      osc.connect(gain).connect(filter);
      osc.start();
      this.track(osc);
    };
    voice('sawtooth', 55, 0.5);
    voice('sawtooth', 55.6, 0.5);
    voice('sine', 82.4, 0.35);
    voice('sine', 110.9, 0.18);

    const src = ctx.createBufferSource();
    src.buffer = this.g.noise;
    src.loop = true;
    src.start(0, this.rng() * 1.5);
    this.track(src);
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'lowpass';
    rumble.frequency.value = 160;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.5;
    src.connect(rumble).connect(rumbleGain).connect(this.layers.drone);
  }

  /** A looping slice of the shared noise, started somewhere inside it. */
  private noiseLoop(): AudioBufferSourceNode {
    const src = this.g.ctx.createBufferSource();
    src.buffer = this.g.noise;
    src.loop = true;
    src.start(0, this.rng() * 1.5);
    this.track(src);
    return src;
  }

  /** A slow oscillator that moves `target` by +-`depth`. */
  private wobble(hz: number, depth: number, target: AudioParam): void {
    const osc = this.g.ctx.createOscillator();
    osc.frequency.value = hz;
    const amount = this.g.ctx.createGain();
    amount.gain.value = depth;
    osc.connect(amount).connect(target);
    osc.start();
    this.track(osc);
  }

  /** Rain: a steady hiss, a brighter shimmer that swells and ebbs, and a dull patter on the lake (the droplets are scheduled in `call`). */
  private buildRain(): void {
    const { ctx } = this.g;
    const hiss = ctx.createBiquadFilter();
    hiss.type = 'highpass';
    hiss.frequency.value = 700;
    const hissTop = ctx.createBiquadFilter();
    hissTop.type = 'lowpass';
    hissTop.frequency.value = 7000;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.42;
    this.wobble(0.13, 0.08, hissGain.gain);
    this.noiseLoop().connect(hiss).connect(hissTop).connect(hissGain).connect(this.layers.rain);

    const shimmer = ctx.createBiquadFilter();
    shimmer.type = 'bandpass';
    shimmer.frequency.value = 3200;
    shimmer.Q.value = 0.5;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.2;
    this.wobble(0.21, 0.08, shimmerGain.gain);
    this.noiseLoop().connect(shimmer).connect(shimmerGain).connect(this.layers.rain);

    const patter = ctx.createBiquadFilter();
    patter.type = 'lowpass';
    patter.frequency.value = 380;
    const patterGain = ctx.createGain();
    patterGain.gain.value = 0.3;
    this.noiseLoop().connect(patter).connect(patterGain).connect(this.layers.rain);
  }

  /** Wind: two band-passed noises whose centre frequencies drift slowly and whose loudness gusts, out of step. */
  private buildWind(): void {
    const { ctx } = this.g;
    const band = (hz: number, q: number, level: number, driftHz: number, drift: number, gustHz: number, gust: number): void => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      filter.Q.value = q;
      this.wobble(driftHz, drift, filter.frequency);
      const gain = ctx.createGain();
      gain.gain.value = level;
      this.wobble(gustHz, gust, gain.gain);
      this.noiseLoop().connect(filter).connect(gain).connect(this.layers.wind);
    };
    band(420, 2.4, 0.6, 0.07, 160, 0.05, 0.3);
    band(900, 1.6, 0.3, 0.11, 280, 0.083, 0.16);
  }

  /** The fire's low, soft roar under the crackles (the snaps are scheduled in `call`). */
  private buildFire(): void {
    const { ctx } = this.g;
    const roar = ctx.createBiquadFilter();
    roar.type = 'bandpass';
    roar.frequency.value = 230;
    roar.Q.value = 0.7;
    const roarGain = ctx.createGain();
    roarGain.gain.value = 0.3;
    this.wobble(0.31, 0.1, roarGain.gain);
    this.noiseLoop().connect(roar).connect(roarGain).connect(this.layers.fire);
  }

  /**
   * The river current (M2 groundwork B), a different character from the rain's broadband hiss: a dark body of rushing water that swells very slowly,
   * a mid "babble" band whose centre wanders and whose loudness burbles faster, and a thin high gurgle over the gravel riffle. No hiss above ~3 kHz.
   * Not yet heard by its author: the levels and rates are an educated guess, to be tuned by listening.
   */
  private buildCurrent(): void {
    const { ctx } = this.g;
    const band = (type: BiquadFilterType, hz: number, q: number, level: number, driftHz: number, drift: number, swellHz: number, swell: number): void => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      if (drift > 0) this.wobble(driftHz, drift, filter.frequency);
      const gain = ctx.createGain();
      gain.gain.value = level;
      this.wobble(swellHz, swell, gain.gain);
      this.noiseLoop().connect(filter).connect(gain).connect(this.layers.current);
    };
    band('lowpass', 340, 0.7, 0.6, 0.05, 40, 0.07, 0.22); // the weight of the water, a slow swell
    band('bandpass', 1050, 1.1, 0.3, 0.17, 260, 0.37, 0.12); // the babble
    band('bandpass', 2300, 2.2, 0.1, 0.29, 500, 0.91, 0.06); // a thin gurgle over the stones
  }

  /**
   * The Ironjaw's noon hum (slice 35e): a low ringing, like a struck bell heard through the rock. Two sines a hair apart (a slow beating around 98 Hz),
   * a quiet fifth and an octave above that ring, all swelling slowly. No noise, so it never reads as weather. Not heard by its author: levels are a guess.
   */
  private buildHum(): void {
    const { ctx } = this.g;
    const swell = ctx.createGain();
    swell.gain.value = 0.8;
    this.wobble(0.09, 0.25, swell.gain);
    swell.connect(this.layers.hum);
    const voice = (hz: number, level: number, tremHz = 0, trem = 0): void => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = hz;
      const gain = ctx.createGain();
      gain.gain.value = level;
      if (trem > 0) this.wobble(tremHz, trem, gain.gain);
      osc.connect(gain).connect(swell);
      osc.start();
      this.track(osc);
    };
    voice(98, 0.55);
    voice(99.4, 0.5);
    voice(147, 0.22, 0.31, 0.12);
    voice(196.8, 0.14, 0.23, 0.08);
    voice(392.4, 0.05, 0.4, 0.04);
  }

  /**
   * The lantern window's low hollow tone (slice 51d): a breath of sound like wind across the mouth of a bottle. A low sine pair a hair apart (about 62 Hz, beating slowly),
   * a hollow fifth that comes and goes, and a trace of lowpassed noise, swelling on a long cycle. Not heard by its author: levels are a guess.
   */
  private buildTone(): void {
    const { ctx } = this.g;
    const swell = ctx.createGain();
    swell.gain.value = 0.7;
    this.wobble(0.07, 0.3, swell.gain);
    swell.connect(this.layers.tone);
    const voice = (hz: number, level: number, tremHz = 0, trem = 0): void => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = hz;
      const gain = ctx.createGain();
      gain.gain.value = level;
      if (trem > 0) this.wobble(tremHz, trem, gain.gain);
      osc.connect(gain).connect(swell);
      osc.start();
      this.track(osc);
    };
    voice(62, 0.6);
    voice(62.9, 0.5);
    voice(93.5, 0.2, 0.17, 0.14);
    voice(124.6, 0.08, 0.11, 0.06);
  }

  /**
   * The surf (slice 51a): waves arriving on a beach. A dark body of noise that swells and ebbs on a slow cycle (about 9 s), a hiss that rushes up the sand
   * as each wave breaks (a bandpass that opens with the swell, a little out of step with the body) and drains back, and a faint thin spray on top.
   * Not yet heard by its author: the levels and rates are an educated guess, to be tuned by listening.
   */
  private buildSurf(): void {
    const { ctx } = this.g;
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = 520;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.5;
    this.wobble(0.11, 0.38, bodyGain.gain); // a wave every ~9 s
    this.wobble(0.043, 0.12, bodyGain.gain); // the sets: some waves bigger
    this.noiseLoop().connect(body).connect(bodyGain).connect(this.layers.surf);

    // The break: a bright rush that follows the swell a moment later.
    const rush = ctx.createBiquadFilter();
    rush.type = 'bandpass';
    rush.frequency.value = 1500;
    rush.Q.value = 0.55;
    this.wobble(0.11, 500, rush.frequency);
    const rushGain = ctx.createGain();
    rushGain.gain.value = 0.2;
    this.wobble(0.11, 0.16, rushGain.gain);
    this.noiseLoop().connect(rush).connect(rushGain).connect(this.layers.surf);

    // Spray: faint and thin, a wash of high noise.
    const spray = ctx.createBiquadFilter();
    spray.type = 'highpass';
    spray.frequency.value = 3600;
    const sprayGain = ctx.createGain();
    sprayGain.gain.value = 0.04;
    this.wobble(0.11, 0.03, sprayGain.gain);
    this.noiseLoop().connect(spray).connect(sprayGain).connect(this.layers.surf);
  }

  private schedule(kind: CallKind): void {
    if (this.stopped) return;
    this.timers[kind] = setTimeout(() => {
      if (this.targets[EVENT_LAYER[kind]] > AUDIBLE && this.g.ctx.state === 'running') this.call(kind);
      this.schedule(kind);
    }, nextCallDelayMs(kind, this.rng));
  }

  /** One bird song or frog croak, with its own random pitch and length. */
  private call(kind: CallKind): void {
    const { ctx } = this.g;
    const v = vary(this.rng, 0.12);
    const t = ctx.currentTime + 0.02;
    if (kind === 'gull') {
      // A gull: a mewing "kee-ow" (up, then a long slide down), two to four times, the last one trailing off. A little reedy, never shrill.
      const dest = this.layers.gulls;
      const base = (1700 + this.rng() * 500) * v.pitch;
      const cries = 2 + Math.floor(this.rng() * 3);
      let at = 0;
      for (let i = 0; i < cries; i++) {
        const k = 1 - 0.07 * i;
        const peak = 0.2 * v.volume * (i === cries - 1 ? 0.7 : 1);
        tone(this.g, dest, t, { type: 'triangle', f0: base * k, f1: base * k * 1.45, at, dur: 0.13, attack: 0.02, peak });
        tone(this.g, dest, t, { type: 'triangle', f0: base * k * 1.4, f1: base * k * 0.78, at: at + 0.12, dur: 0.3 + 0.08 * i, attack: 0.01, peak: peak * 0.9 });
        tone(this.g, dest, t, { type: 'sawtooth', f0: base * k * 1.4, f1: base * k * 0.78, at: at + 0.12, dur: 0.22, attack: 0.01, peak: peak * 0.12 });
        at += 0.5 + this.rng() * 0.25;
      }
    } else if (kind === 'bell') {
      // A buoy bell out in the bay: a struck bell (a bright partial and two inharmonic ones that die first), a second, softer strike as the buoy rocks back.
      const dest = this.layers.bell;
      const f = (620 + this.rng() * 60) * v.pitch;
      const strike = (at: number, level: number): void => {
        tone(this.g, dest, t, { f0: f, at, dur: 2.4, attack: 0.004, peak: 0.28 * level * v.volume });
        tone(this.g, dest, t, { f0: f * 2.43, at, dur: 1.2, attack: 0.003, peak: 0.12 * level * v.volume });
        tone(this.g, dest, t, { f0: f * 3.9, at, dur: 0.5, attack: 0.003, peak: 0.06 * level * v.volume });
      };
      strike(0, 1);
      strike(1.1 + this.rng() * 0.5, 0.55);
    } else if (kind === 'horn') {
      // The foghorn: two low sawtooth voices a hair apart through a lowpass, a slow swell and a long fall, then a second, lower blast.
      const { ctx } = this.g;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      lp.Q.value = 1.2;
      lp.connect(this.layers.horn);
      setTimeout(() => lp.disconnect(), 9000);
      const f = 82 * v.pitch;
      for (const [at, k, dur] of [[0, 1, 3.4], [4.2, 0.84, 3.8]] as const) {
        tone(this.g, lp, t, { type: 'sawtooth', f0: f * k, f1: f * k * 0.97, at, dur, attack: 0.5, peak: 0.34 * v.volume });
        tone(this.g, lp, t, { type: 'sawtooth', f0: f * k * 1.006, f1: f * k * 0.975, at, dur, attack: 0.5, peak: 0.3 * v.volume });
        tone(this.g, lp, t, { type: 'sine', f0: f * k * 2, f1: f * k * 1.94, at, dur: dur * 0.8, attack: 0.5, peak: 0.12 * v.volume });
      }
    } else if (kind === 'drip') {
      // A drip in the quarry: a round plink that bends upward, answered by two softer, lower echoes off the rock.
      const f0 = (900 + this.rng() * 900) * v.pitch;
      for (let i = 0; i < 3; i++) {
        const k = 1 - 0.12 * i;
        tone(this.g, this.layers.drip, t, { f0: f0 * k, f1: f0 * k * 1.7, at: i * (0.27 + 0.05 * i), dur: 0.08 + 0.04 * i, attack: 0.003, peak: 0.2 * v.volume * Math.pow(0.42, i) });
      }
      burst(this.g, this.layers.drip, t, { filter: 'lowpass', f0: 700, q: 0.8, dur: 0.06, attack: 0.003, peak: 0.08 * v.volume });
    } else if (kind === 'drops') {
      // A soft droplet: a tiny rising plip on the water, now and then a leaf tick beside it.
      const f0 = (900 + this.rng() * 1400) * v.pitch;
      tone(this.g, this.layers.rain, t, { f0, f1: f0 * 1.7, dur: 0.045 + this.rng() * 0.03, attack: 0.004, peak: 0.07 * v.volume });
      if (this.rng() < 0.3) burst(this.g, this.layers.rain, t, { filter: 'bandpass', f0: 3800 * v.pitch, q: 1.2, dur: 0.02, attack: 0.002, peak: 0.05 * v.volume });
    } else if (kind === 'crackle') {
      // A crackle: one to four tiny dry snaps close together; now and then a deeper pop.
      const snaps = 1 + Math.floor(this.rng() * 4);
      for (let i = 0; i < snaps; i++) {
        burst(this.g, this.layers.fire, t, { filter: 'bandpass', f0: (1400 + this.rng() * 3600) * v.pitch, q: 1.6, at: i * (0.012 + this.rng() * 0.03), dur: 0.008 + this.rng() * 0.012, attack: 0.002, peak: (0.14 + this.rng() * 0.2) * v.volume });
      }
      if (this.rng() < 0.18) tone(this.g, this.layers.fire, t, { f0: (180 + this.rng() * 80) * v.pitch, f1: 90, dur: 0.07, attack: 0.004, peak: 0.12 * v.volume });
    } else if (kind === 'birds') {
      const dest = this.layers.birds;
      const base = (2400 + this.rng() * 1600) * v.pitch;
      const notes = 2 + Math.floor(this.rng() * 4);
      let at = 0;
      for (let i = 0; i < notes; i++) {
        const f0 = base * (0.9 + this.rng() * 0.3);
        const dur = 0.07 + this.rng() * 0.06;
        const rising = this.rng() > 0.4;
        tone(this.g, dest, t, { f0, f1: f0 * (rising ? 1.25 : 0.8), at, dur, attack: 0.012, peak: 0.3 * v.volume });
        at += dur + 0.03 + this.rng() * 0.05;
      }
    } else {
      // "Rib-bit": two raspy syllables, each a fast train of tiny buzzy pulses (the rasp is the
      // ~80 Hz pulse rate), the second a little higher. One or two ribbits per call.
      const ribbits = this.rng() < 0.65 ? 1 : 2;
      const base = (260 + this.rng() * 90) * v.pitch;
      const gap = 0.0125;
      const syllable = (start: number, f: number, pulses: number, peak: number): void => {
        for (let i = 0; i < pulses; i++) {
          tone(this.g, this.frogFilter, t, { type: 'sawtooth', f0: f, f1: f * 1.04, at: start + i * gap, dur: 0.011, attack: 0.004, peak });
        }
      };
      for (let r = 0; r < ribbits; r++) {
        const at = r * 0.42;
        syllable(at, base, 7, 0.3 * v.volume);
        syllable(at + 0.15, base * 1.22, 6, 0.26 * v.volume);
      }
    }
  }
}
