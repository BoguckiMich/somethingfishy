import Phaser from 'phaser';
import { Z } from '../layers';
import { bundleTotal, doneCount as checklistDone, totalOf } from '../../core/checklist/checklist';
import { sound } from '../../audio/sound';
import { TEX } from '../../art/textures';
import { isSeen, markSeen as markHintSeen } from '../../core/tips';
import { CAR_PARTS, CAR_SIZE } from '../../art/carArt';
import { showMapPanel } from '../../ui/mapPanel';
import { canOpenMap, napAvailable } from '../../core/carMap';
import { ALL_LOCATIONS } from '../../core/data/locations';
import { TRAVEL_MINUTES, canTravel, withPlace } from '../../core/place';
import { showRoadCard, type RoadCardHandle } from '../../ui/roadCard';
import { setHandoff } from '../travelHandoff';
import type { Profile } from '../../core/profile';
import { tr, tx } from '../../i18n';
import { POND_ID } from '../../core/data/ice';
import { POND_SEEN, buyIceDrill, pondStatus, type PondStatus } from '../../core/pond';
import { isInCar } from '../companions/behaviour';
import { LakeScene } from '../LakeScene';

/** Driving off takes this long (the car leaves the left edge), the screen then goes dark; the arrival is the same in reverse. */
const DRIVE_OFF_MS = 1000;

const DRIVE_COVER_FROM_MS = 600;

const ARRIVE_MS = 1100;

const ARRIVE_CLEAR_MS = 800;

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'carPos' | 'chapters' | 'clock' | 'companions' | 'flags' | 'gear' | 'hud' | 'loc' | 'notices' | 'panel' | 'player' | 'restKind' | 'saving'
  | 'setPlayer' | 'shoreArt' | 'sleep' | 'state' | 'swallowUp' | 'today'
>;

/** The car and the ways between places: the map, the drive, the road card, and the scene rebuilt at the other end (slice 25a). */
export class Roads {
  /** A drive in progress (slice 25a): the car leaving, then the road card; the scene is rebuilt for the new place after it. */
  travel: { to: string; ageMs: number; card: RoadCardHandle | null } | null = null;
  /** After a drive: ms since arriving (the car rolls in from the left, the screen clears); null = not arriving. */
  arriveMs: number | null = null;
  /** The road card that covers the screen until this scene has drawn its first frame. */
  coverCard: RoadCardHandle | undefined;
  /** Dev flag ?travel=1: the River bend is open on the map whatever the checklist says. */
  travelAny = false;
  carZs: { img: Phaser.GameObjects.Image; age: number }[] = [];

  constructor(private readonly h: Host) {}

  /** Can the road map open right now (fix/board-and-car)? Any companion mode; Alex idle or the bobber waiting. */
  mapAllowed(): boolean {
    return canOpenMap({ fishing: this.h.state.kind, panelOpen: !!this.h.panel, fading: !!this.h.sleep.sleepFade }) && !this.travel;
  }

  /** The road map (slice 18): from the car at any time `canOpenMap` allows; "Nap in the car..." there opens the nap card when possible. */
  openMap(): void {
    if (!this.mapAllowed()) return;
    this.h.swallowUp = false;
    const status = this.pondStatusNow();
    // Once she has seen it on the map she knows it: it stays there (as "Frozen in winter") after the season.
    if (status !== 'hidden' && !isSeen(this.h.player.seen, POND_SEEN)) this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, POND_SEEN) });
    this.h.panel = showMapPanel(
      {
        nap: () => napAvailable({ fishing: this.h.state.kind, mode: this.h.companions.state.mode, asleepInCar: isInCar(this.h.companions.state), cooldownLeftMs: this.h.sleep.napRestMs }),
        onNap: () => this.h.sleep.openNapCard(),
        onChecklist: () => this.h.notices.openChecklist(),
        checklist: { done: checklistDone(this.h.player), total: bundleTotal },
        river: { done: checklistDone(this.h.player, 'river-bend'), total: totalOf('river-bend') },
        quarry: { done: checklistDone(this.h.player, 'old-quarry'), total: totalOf('old-quarry') },
        current: this.h.loc.id,
        travelAny: this.travelAny,
        travel: () => this.travelStatus(),
        onTravel: (id) => this.startTravel(id),
        select: this.h.flags.select,
        pond: {
          status: () => this.pondStatusNow(),
          coins: () => this.h.player.coins,
          onBuy: () => {
            const r = buyIceDrill(this.h.player);
            if (!r.ok) return;
            this.h.setPlayer(r.state);
            sound.play('coin');
            this.h.hud.showToast(tr('pond.drillBought'));
          },
        },
      },
      () => (this.h.panel = null),
    );
  }

  /** The Frozen pond on the map now (slice 60). `?travel=1` counts as the road being fixed. */
  private pondStatusNow(): PondStatus {
    return pondStatus(this.h.player, this.h.today, this.travelAny);
  }

  /** Can she drive now? Only with the line out of the water and nothing else going on (companions just fade with the screen). */
  private travelStatus(): { available: boolean; reason: string } {
    if (this.h.state.kind !== 'idle') return { available: false, reason: this.h.restKind() === 'waiting' ? tx('Reel in first') : tx('Not now') };
    const ok = canTravel({ fishing: this.h.state.kind, panelOpen: false, fading: !!this.h.sleep.sleepFade, busy: this.travel !== null || this.h.chapters.storyRun !== null });
    return ok ? { available: true, reason: '' } : { available: false, reason: tx('Not now') };
  }

  /** "Drive there": the car rolls off the left edge, the screen goes dark, the road card shows, then the new place is built. */
  startTravel(to: string): void {
    if (!this.travelStatus().available || to === this.h.loc.id || !ALL_LOCATIONS.some((l) => l.id === to)) return;
    if (to === POND_ID && this.pondStatusNow() !== 'open') return;
    this.travel = { to, ageMs: 0, card: null };
    sound.play('thunk'); // the car door
    window.setTimeout(() => sound.play('drive'), 350);
  }

  updateTravel(deltaMs: number): void {
    if (this.coverCard) {
      // The new place has drawn a frame under the road card: let the card go.
      this.coverCard.close();
      this.coverCard = undefined;
    }
    const t = this.travel;
    if (!t) {
      if (this.arriveMs !== null) {
        this.arriveMs += deltaMs;
        const k = Math.min(1, this.arriveMs / ARRIVE_MS);
        this.h.shoreArt.carDx = -(CAR_SIZE.w + 8) * (1 - k) * (1 - k);
        if (this.arriveMs >= Math.max(ARRIVE_MS, ARRIVE_CLEAR_MS)) {
          this.arriveMs = null;
          this.h.shoreArt.carDx = 0;
        }
      }
      return;
    }
    t.ageMs += deltaMs;
    const k = Math.min(1, t.ageMs / DRIVE_OFF_MS);
    this.h.shoreArt.carDx = -(CAR_SIZE.w + 8) * k * k;
    if (t.ageMs >= DRIVE_OFF_MS && !t.card) {
      t.card = showRoadCard(this.h.loc.id, t.to, () => this.finishTravel());
    }
  }

  /** The black cover over the scene while driving off (0..1) and while arriving. */
  travelCover(): number {
    if (this.travel) return Math.min(1, Math.max(0, (this.travel.ageMs - DRIVE_COVER_FROM_MS) / (DRIVE_OFF_MS - DRIVE_COVER_FROM_MS)));
    if (this.arriveMs !== null) return Math.max(0, 1 - this.arriveMs / ARRIVE_CLEAR_MS);
    return 0;
  }

  /** The road card is done: save the new place and the half hour on the clock, then rebuild the scene for the place. */
  private finishTravel(): void {
    const t = this.travel;
    if (!t) return;
    const total = this.h.clock.minute + TRAVEL_MINUTES;
    const clock = total >= 1440 ? { day: this.h.clock.day + 1, minute: total - 1440 } : { ...this.h.clock, minute: total };
    this.h.player = withPlace(this.h.player, t.to);
    this.h.clock = clock;
    this.h.saving.persist();
    this.remount(true, t.card ?? undefined);
  }

  /** Replaces this scene with a fresh one for the place in the player's state (Phaser keeps a scene's fields across a restart). */
  remount(arrive: boolean, card?: RoadCardHandle, extra?: { toast?: string; profile?: Profile; say?: string; keepClock?: boolean }): void {
    setHandoff({ player: this.h.player, clock: this.h.clock, arrive, card, ...extra });
    const game = this.h.game;
    window.setTimeout(() => {
      game.scene.stop('Lake');
      game.scene.remove('Lake');
      game.scene.add('Lake', LakeScene, true);
    }, 0);
  }

  /** A tap on the car (never casts): asleep inside makes a "Zzz...", otherwise the road map. */
  tapCar(): void {
    if (!this.mapAllowed()) return;
    this.h.gear.markHint('car');
    // Asleep inside: a "Zzz..." puffs and the map opens anyway (it is only a panel, the sleep goes on).
    if (isInCar(this.h.companions.state)) {
      this.spawnZzz(true);
      if (Math.random() < 1 / 3) sound.play('sleepyBoof');
    }
    this.openMap();
  }

  spawnZzz(big: boolean): void {
    const img = this.h.add
      .image(this.h.carPos.x + CAR_PARTS.window.x + 12, this.h.carPos.y + CAR_PARTS.window.y, big ? TEX.zBig : TEX.zSmall)
      .setDepth(Z.angler + 1);
    this.carZs.push({ img, age: 0 });
  }

  /** The Quiet Lake checklist is done: the road is fixed (the last journal page). */
  roadFixed(): boolean {
    return this.h.chapters.journalAll || checklistDone(this.h.player) >= bundleTotal;
  }
}
