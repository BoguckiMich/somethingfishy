import Phaser from 'phaser';
import { CAVE_ID, FIRSTBORN, GLOW_PICK } from '../../core/data/cave';
import { caveOpen, firstbornSpent, glowPickState, pickGlow } from '../../core/cave';
import { showCaveCard } from '../../ui/caveCard';
import { sound } from '../../audio/sound';
import type { DayLook } from '../../art/dayCycle';
import { isSeen, markSeen as markHintSeen } from '../../core/tips';
import { timeOfDay } from '../../core/clock';
import { OLD_QUARRY } from '../../core/data/locations';
import { withPlace } from '../../core/place';
import { INITIAL_STATE } from '../../core/fishingSession';
import { tr } from '../../i18n';
import { dogVisible } from '../companions/behaviour';
import type { LakeScene } from '../LakeScene';

/** Minutes on the game clock for the way down or back up. */
const CAVE_TRAVEL_MINUTES = 10;

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'campMushroom' | 'caveView' | 'clock' | 'companions' | 'elapsed' | 'hud' | 'panel' | 'player' | 'quarryView' | 'restKind' | 'roads' | 'saving'
  | 'setPlayer' | 'sleep' | 'state' | 'talk'
>;

/** The Underground lake (slice 61): the way down and up, the glowing caps, and what lives there. */
export class CaveWays {
  /** On the way down or back up: the card covers the screen and nothing is pressed. */
  descending = false;
  private echoInMs = 20_000;

  constructor(private readonly h: Host) {}

/** Down through the ring of stones, or back up the rope: a short card, ten minutes on the clock, the place rebuilt. */
  goUnder(down: boolean): void {
    if (this.descending || this.h.roads.travel || this.h.panel || this.h.sleep.sleepFade || (down && !caveOpen(this.h.player))) return;
    const k = this.h.restKind();
    if (k !== 'idle' && k !== 'waiting') return;
    this.h.state = INITIAL_STATE;
    this.descending = true;
    sound.play('plop');
    const card = showCaveCard(down, () => {
      const total = this.h.clock.minute + CAVE_TRAVEL_MINUTES;
      this.h.clock = total >= 1440 ? { day: this.h.clock.day + 1, minute: total - 1440 } : { ...this.h.clock, minute: total };
      this.h.player = withPlace(this.h.player, down ? CAVE_ID : OLD_QUARRY.id);
      this.h.saving.persist();
      this.h.roads.remount(false, card, { keepClock: true, ...(down ? { say: tr('cave.arrive') } : {}) });
    });
  }

  /** The glowing caps: once a night they give up a little glow bait. */
  tapCaps(): void {
    if (this.h.panel || this.h.sleep.sleepFade) return;
    const state = glowPickState(this.h.player, this.h.clock);
    if (state !== 'give') return this.h.hud.showToast(tr(state === 'tonight' ? 'cave.tonight' : 'cave.enough'));
    this.h.setPlayer(pickGlow(this.h.player, this.h.clock));
    sound.play('tap');
    this.h.hud.showToast(tr('cave.picked', { n: GLOW_PICK.give }));
    if (this.h.talk.pajCanSpeak() && this.h.companions.state.bubble === null) this.h.companions.say(tr('cave.pickedLine'));
  }

  /** The cave's own frame, the doorstep's glow at the quarry, the camp keepsake; and now and then Bestia boofs at her own echo. */
  drawCave(look: DayLook, deltaMs: number): void {
    const night = timeOfDay(this.h.clock.minute) === 'night';
    this.h.campMushroom?.update(this.h.elapsed, night ? 1 : timeOfDay(this.h.clock.minute) === 'dusk' ? 0.5 : 0);
    if (this.h.quarryView) {
      const open = caveOpen(this.h.player);
      this.h.quarryView.drawDoor(open, night ? 1 : 0, this.h.elapsed / 1000, look.worldTint);
      const calm = this.h.state.kind === 'idle' && !this.h.panel && !this.h.sleep.sleepFade && this.h.companions.state.bubble === null;
      if (open && night && calm && this.h.elapsed > 8000 && !isSeen(this.h.player.seen, 'caveRing') && this.h.talk.pajCanSpeak()) {
        this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'caveRing') });
        this.h.companions.say(tr('cave.ringLine'));
      }
    }
    if (!this.h.caveView) return;
    this.h.caveView.update({
      elapsed: this.h.elapsed,
      deltaMs,
      ripe: glowPickState(this.h.player, this.h.clock) === 'give',
      stir: night && !this.h.player.log[FIRSTBORN.speciesId] && !firstbornSpent(this.h.player, this.h.clock),
    });
    this.echoInMs -= deltaMs;
    if (this.echoInMs > 0) return;
    this.echoInMs = 50_000 + Math.random() * 50_000;
    const c = this.h.companions.state;
    if (this.h.state.kind !== 'idle' || this.h.panel || this.h.sleep.sleepFade || !dogVisible(c) || c.mode === 'bed') return;
    sound.play('boof');
    this.h.time.delayedCall(650, () => sound.play('sleepyBoof'));
    if (!isSeen(this.h.player.seen, 'caveEcho') && this.h.talk.pajCanSpeak() && c.bubble === null) {
      this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'caveEcho') });
      this.h.companions.say(tr('cave.boofEcho'));
    }
  }
}
