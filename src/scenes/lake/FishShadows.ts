import { isSeen, markSeen as markHintSeen } from '../../core/tips';
import { glassesOn } from '../../core/quarryGear';
import { forceShadows, newShadows, releaseShadow, tickShadows, weatherClarity, castable, type ShadowEnv, type ShadowField } from '../../core/shadows';
import { ShadowView } from '../ShadowView';
import { timeOfDay } from '../../core/clock';
import { quarryGearOf } from '../../core/inventory';
import { tr } from '../../i18n';
import { WEATHER_IDS } from '../../core/data/weather';
import type { LakeScene } from '../LakeScene';

/** Pajkel's first-shadow line waits this long after the scene opens, so the arrival lines are not replaced (slice 35c). */
const SHADOW_LINE_AFTER_MS = 9000;

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'clock' | 'companions' | 'elapsed' | 'loc' | 'panel' | 'player' | 'roads' | 'setPlayer' | 'state' | 'talk' | 'weather'
>;

/** The quarry's fish shadows (slice 35c): what they know of the world and how clearly they show. */
export class FishShadows {
  /** The quarry's fish shadows (slice 35c): the pure state, the field they swim in, and the drawing. */
  shadows = newShadows();
  shadowView?: ShadowView;
  shadowArea?: ShadowField;
  /** Dev flag ?shadows=N: put N shadows in the water at the next update (slice 35c). */
  devShadows: { n: number; fish?: string } | null = null;

  constructor(private readonly h: Host) {}

  /** What the shadows need to know about the world right now (slice 35c). */
  private shadowEnv(): ShadowEnv {
    return { field: this.shadowArea!, location: this.h.loc, timeOfDay: timeOfDay(this.h.clock.minute), minute: this.h.clock.minute, weather: this.h.weather.weatherId(), glasses: this.glassesOn() };
  }

  /** The polarised glasses are on (slice 35f): owned, and at the quarry. */
  glassesOn(): boolean {
    return glassesOn(quarryGearOf(this.h.player), this.h.loc.id);
  }

  /** How strongly a shadow with this.h fade (`life`) shows: the weathers' clarity mixed by how much of each is on screen, so a change of weather crossfades. */
  shadowClarity(life: number, phase: number): number {
    let shown = 0;
    let c = 0;
    for (const id of WEATHER_IDS) {
      const v = this.h.weather.weatherVis(id);
      shown += v;
      c += v * weatherClarity(id, this.shadows.clockMs, phase, this.glassesOn());
    }
    return life * (c + Math.max(0, 1 - shown));
  }

  /** The quarry's shadows swim on, a lured one that is no longer waited for is let go, and Pajkel says his line at the first one (slice 35c). */
  updateShadows(deltaMs: number): void {
    if (!this.shadowView || !this.shadowArea) return;
    if (this.devShadows) {
      forceShadows(this.shadows, this.shadowEnv(), Math.random, this.devShadows.n, this.devShadows.fish);
      this.devShadows = null;
    }
    tickShadows(this.shadows, deltaMs, this.shadowEnv(), Math.random);
    const lureId = this.h.state.kind === 'waiting' ? this.h.state.sight : undefined;
    for (const sh of this.shadows.shadows) if (sh.mode === 'lured' && sh.id !== lureId) releaseShadow(this.shadows, sh.id, Math.random);
    // The arrival lines (the weather's, the welcome) come first; a line said over theirs would replace them.
    if (this.h.elapsed < SHADOW_LINE_AFTER_MS) return;
    if (isSeen(this.h.player.seen, 'shadows') || this.h.panel || this.h.roads.travel || this.h.companions.state.bubble !== null || !this.h.talk.pajCanSpeak()) return;
    if (this.h.state.kind !== 'idle' && this.h.state.kind !== 'waiting') return;
    if (!this.shadows.shadows.some((sh) => castable(sh) && this.shadowClarity(sh.life, sh.phase) > 0.35)) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'shadows') });
    this.h.companions.say(tr('pajkel.shadowLine'));
  }
}
