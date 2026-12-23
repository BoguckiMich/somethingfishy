import Phaser from 'phaser';
import { sound } from '../../audio/sound';
import { isSeen, markSeen as markHintSeen, type Glint } from '../../core/tips';
import { QUARRY_GEAR } from '../../core/quarryGear';
import { SEA_GEAR, canDig, lowTideCycle } from '../../core/seaGear';
import { QUIET_LAKE, RIVER_BEND } from '../../core/data/locations';
import { zoneAt } from '../../core/location';
import { lureReturnsOf, riverGearOf, quarryGearOf, seaGearOf, digLugworms, takeLureReturn } from '../../core/inventory';
import { tr } from '../../i18n';
import { BRING_GAP_MS, nextBringAt } from '../RigChip';
import { lureById } from '../../core/data/spinning';
import { bringRequest } from '../companions/behaviour';
import { DIG_MS } from './shared';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'clock' | 'companions' | 'ctx' | 'elapsed' | 'flags' | 'hud' | 'loc' | 'panel' | 'player' | 'roads' | 'setPlayer' | 'sleep' | 'state' | 'talk'
  | 'tideNow'
>;

/** The gear that has a moment of its own: first-cast lines, the lugworm dig, and the lures Bestia brings back. */
export class GearMoments {
  /** New gear waits in the shop (a bundle just unlocked it); cleared when she opens the shop. */
  shopDot = false;
  gearToastTimer: Phaser.Time.TimerEvent | undefined;
  /** The lugworm dig's animation clock in ms (slice 51e); null when nobody is digging. */
  digMs: number | null = null;
  /** Pajkel's line for the new spinning rod waits for a calm moment (slice 32). */
  spinLineDue = false;
  /** Scene ms when Bestia may next fetch a washed-up lure; null = none waits (slice 32). */
  private bringAtMs: number | null = null;
  private broughtSeen = 0;

  constructor(private readonly h: Host) {}

  /** The first time a bobber settles in the river's slack water, Pajkel says so (saved like the hints; once). */
  onDriftSettled(): void {
    if (isSeen(this.h.player.seen, 'eddy')) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'eddy') });
    if (this.h.talk.pajCanSpeak() && this.h.companions.state.bubble === null) this.h.companions.say(tr('pajkel.eddyLine'));
  }

  /** The first cast at the river with the trotting float / the heavy lead, Pajkel says how it rides (saved like the hints; once each). */
  onRiverGearCast(): void {
    if (!this.h.loc.current || !this.h.talk.pajCanSpeak() || this.h.companions.state.bubble !== null) return;
    const gear = riverGearOf(this.h.player);
    const next = gear.float && !isSeen(this.h.player.seen, 'riverFloat') ? 'riverFloat' : gear.lead && !isSeen(this.h.player.seen, 'riverLead') ? 'riverLead' : undefined;
    if (!next) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, next) });
    this.h.companions.say(next === 'riverFloat' ? tr('pajkel.floatLine') : tr('pajkel.leadLine'));
  }

  /** The first cast at the lake / the river after the water features arrived (slice 54), Pajkel says the fish have favourite spots and the thumb aims (saved like the hints; once per place). */
  onAimedPlaceCast(): void {
    const id = this.h.loc.id === QUIET_LAKE.id ? 'aimLake' : this.h.loc.id === RIVER_BEND.id ? 'aimRiver' : undefined;
    if (!id || isSeen(this.h.player.seen, id) || !this.h.talk.pajCanSpeak() || this.h.companions.state.bubble !== null) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, id) });
    this.h.companions.say(tr(id === 'aimLake' ? 'feature.pajkelLake' : 'feature.pajkelRiver'));
  }

  /** The first cast at the quarry with the polarised glasses, and the first into the pit with the deep sinker, Pajkel says so (saved like the hints; once each). */
  onQuarryGearCast(distanceM: number): void {
    if (this.h.loc.id !== QUARRY_GEAR.placeId || !this.h.talk.pajCanSpeak() || this.h.companions.state.bubble !== null) return;
    const gear = quarryGearOf(this.h.player);
    const inPit = zoneAt(this.h.loc, distanceM).id === QUARRY_GEAR.sinkerBandId;
    const next = gear.glasses && !isSeen(this.h.player.seen, 'glassesLine') ? 'glassesLine' : gear.sinker && inPit && !isSeen(this.h.player.seen, 'sinkerLine') ? 'sinkerLine' : undefined;
    if (!next) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, next) });
    this.h.companions.say(next === 'glassesLine' ? tr('pajkel.glassesLine') : tr('pajkel.sinkerLine'));
  }

  /** The first cast into the open sea with the grip lead, Pajkel says so (saved like the hints; once). */
  onSeaGearCast(distanceM: number): void {
    if (this.h.loc.id !== SEA_GEAR.placeId || !this.h.player.gripLead || isSeen(this.h.player.seen, 'gripLine')) return;
    if (zoneAt(this.h.loc, distanceM).id !== SEA_GEAR.leadBandId || !this.h.talk.pajCanSpeak() || this.h.companions.state.bubble !== null) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'gripLine') });
    this.h.companions.say(tr('sea.gripLine'));
  }

  /** Is the lugworm dig spot open now (slice 51e)? The spade, low tide at the sea, this.h low tide not yet dug; `?dig=1` keeps it open. */
  digOpen(): boolean {
    if (this.h.loc.id !== SEA_GEAR.placeId || this.digMs !== null) return false;
    if (this.h.flags.dig) return true;
    return canDig(seaGearOf(this.h.player), this.h.tideNow().state, this.h.player.lastDig, this.h.clock.day, this.h.clock.minute);
  }

  /** A tap on the dig spot: Alex digs (the spade goes in three times), 3-5 lugworms go into the bag and this.h low tide is marked dug. */
  tapDig(): void {
    if (!this.digOpen() || this.h.panel || this.h.sleep.sleepFade) return;
    const r = digLugworms(this.h.player, lowTideCycle(this.h.clock.day, this.h.clock.minute), this.h.ctx.rng);
    this.h.setPlayer(this.h.flags.dig ? { ...r.state, lastDig: this.h.player.lastDig } : r.state);
    this.digMs = 0;
    sound.play('dig');
    this.h.hud.showToast(tr('sea.dug', { n: r.n }));
    if (!isSeen(this.h.player.seen, 'digLine') && this.h.talk.pajCanSpeak()) {
      this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'digLine') });
      this.h.companions.say(tr('sea.digDoneLine'));
    }
  }

  /** Runs the dig animation and Pajkel's line the first time the spot opens (slice 51e). */
  updateDig(deltaMs: number): void {
    if (this.digMs !== null) {
      this.digMs += deltaMs;
      if (this.digMs >= DIG_MS) this.digMs = null;
      return;
    }
    if (!this.digOpen() || isSeen(this.h.player.seen, 'digSpot') || this.h.panel || this.h.roads.travel || this.h.roads.arriveMs !== null || this.h.companions.state.bubble !== null || !this.h.talk.pajCanSpeak() || this.h.elapsed < 4000) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'digSpot') });
    this.h.companions.say(tr('sea.digSpotLine'));
  }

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
      this.h.hud.showToast(`{dog} brought back your ${lureById(r.lure)?.name.toLowerCase() ?? 'lure'}.`);
      if (this.h.talk.pajCanSpeak()) this.h.companions.say(tr('pajkel.spinBringBack'));
    }
  }

  /** A first tap on a shore thing stops its glint (saved). */
  markHint(id: Glint): void {
    if (isSeen(this.h.player.seen, id)) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, id) });
  }
}
