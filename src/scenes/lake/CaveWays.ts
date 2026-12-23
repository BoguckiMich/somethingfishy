import Phaser from 'phaser';
import { CAVE_ID } from '../../core/data/cave';
import { caveOpen } from '../../core/cave';
import { showCaveCard } from '../../ui/caveCard';
import { sound } from '../../audio/sound';
import { OLD_QUARRY } from '../../core/data/locations';
import { withPlace } from '../../core/place';
import { INITIAL_STATE } from '../../core/fishingSession';
import { tr } from '../../i18n';
import type { LakeScene } from '../LakeScene';

/** Minutes on the game clock for the way down or back up. */
const CAVE_TRAVEL_MINUTES = 10;

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'clock' | 'panel' | 'player' | 'restKind' | 'roads' | 'saving' | 'sleep' | 'state'
>;

/** The Underground lake (slice 61): the way down from the quarry and back up. */
export class CaveWays {
  /** On the way down or back up: the card covers the screen and nothing is pressed. */
  descending = false;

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
}
