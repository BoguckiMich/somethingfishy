import Phaser from 'phaser';
import { isSeen, markSeen as markHintSeen, type Glint } from '../../core/tips';
import { lureReturnsOf, takeLureReturn } from '../../core/inventory';
import { tr, tx } from '../../i18n';
import { BRING_GAP_MS, nextBringAt } from '../RigChip';
import { lureById } from '../../core/data/spinning';
import { bringRequest } from '../companions/behaviour';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'companions' | 'elapsed' | 'hud' | 'panel' | 'player' | 'setPlayer' | 'sleep' | 'state' | 'talk'
>;

/** The gear that has a moment of its own: new things in the shop, the spinning rod, and the lures Bestia brings back. */
export class GearMoments {
  /** New gear waits in the shop (a bundle just unlocked it); cleared when she opens the shop. */
  shopDot = false;
  gearToastTimer: Phaser.Time.TimerEvent | undefined;
  /** Pajkel's line for the new spinning rod waits for a calm moment (slice 32). */
  spinLineDue = false;
  /** Scene ms when Bestia may next fetch a washed-up lure; null = none waits (slice 32). */
  private bringAtMs: number | null = null;
  private broughtSeen = 0;

  constructor(private readonly h: Host) {}

  /**
   * The spinning rod's side of the shore (slice 32): Pajkel's line once the rod is bought, and Bestia fetching a washed-up lure (about a minute
   * after it was lost, then every few minutes while more wait): she is sent from the dock when the line is idle or waiting and nothing is open.
   */
  updateSpinGear(): void {
    const k = this.h.state.kind;
    const c = this.h.companions.state;
    const calm = (k === 'idle' || k === 'waiting') && !this.h.panel && !this.h.sleep.sleepFade;
    if (this.spinLineDue && k === 'idle' && calm && this.h.talk.pajCanSpeak() && c.bubble === null) {
      this.spinLineDue = false;
      if (!isSeen(this.h.player.seen, 'spinLine')) {
        this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'spinLine') });
        this.h.companions.say(tr('pajkel.spinLine'));
      }
    }
    this.bringAtMs = nextBringAt(lureReturnsOf(this.h.player).length > 0, this.bringAtMs, this.h.elapsed);
    if (this.bringAtMs !== null && this.h.elapsed >= this.bringAtMs && calm && bringRequest(c) === 'started') this.bringAtMs = this.h.elapsed + BRING_GAP_MS;
    while (this.broughtSeen < c.lureBrought) {
      this.broughtSeen++;
      const r = takeLureReturn(this.h.player);
      if (!r.lure) continue;
      this.h.setPlayer(r.state);
      this.h.hud.showToast(tx('{dog} brought back your {0}.', lureById(r.lure)?.name.toLowerCase() ?? tx('lure')));
      if (this.h.talk.pajCanSpeak()) this.h.companions.say(tr('pajkel.spinBringBack'));
    }
  }

  /** A first tap on a shore thing stops its glint (saved). */
  markHint(id: Glint): void {
    if (isSeen(this.h.player.seen, id)) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, id) });
  }
}
