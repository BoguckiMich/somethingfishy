import type { MomentKind } from '../../core/data/moments';
import { digLugworms, seaGearOf } from '../../core/inventory';
import { zoneAt } from '../../core/location';
import { canDig, lowTideCycle, SEA_GEAR } from '../../core/seaGear';
import { absMinute, armFinale, finaleSeen, recordSeaVisit, storyOf } from '../../core/story/story';
import { heldTide, tideAt, type Tide } from '../../core/tide';
import { sound } from '../../audio/sound';
import type { DayLook } from '../../art/dayCycle';
import { FAR_SHORE_TOP, FAR_SHORE_Y } from '../../art/layout';
import { DIG_SPOT, onSeaWater } from '../../art/seaArt';
import { createSeaTextures, TEX } from '../../art/textures';
import { tr } from '../../i18n';
import { Z } from '../layers';
import { SeaView } from '../SeaView';
import { LAKE_LOOK, Place, type AddWorld, type PlaceLook, type PlaceThing } from './Place';

/** The lugworm dig (slice 51e): how long the spade goes in and out. */
const DIG_MS = 1600;

/** The Sea pier: the swell, the tide and its wet sand, the lighthouse beam, and the dawn the finale waits for. */
export class SeaPierPlace extends Place {
  readonly look: PlaceLook = {
    ...LAKE_LOOK,
    farShore: TEX.seaFar,
    water: TEX.seaWater,
    reflection: TEX.seaReflection,
    nearShore: TEX.seaNearShore,
    dock: TEX.seaPier,
    post: null, // the pier's picture has its own
    textures: createSeaTextures,
    farShoreAt: { y: FAR_SHORE_TOP, depth: Z.reflection + 0.5 },
    reflectionAt: { y: FAR_SHORE_Y, alpha: 0.5 },
    onWater: onSeaWater,
    // The sun and moon set into the water (the horizon is the sea's first row), not behind hills.
    horizonY: FAR_SHORE_Y + 5,
    ambience: ['sea'],
  };
  override readonly things: readonly PlaceThing[] = [
    { id: 'dig', last: true, under: (x, y) => this.digOpen() && Math.hypot(x - DIG_SPOT.x, y - DIG_SPOT.y) <= DIG_SPOT.r, act: () => this.dig() },
  ];
  private view!: SeaView;
  /** The dig's animation clock in ms; null when nobody is digging. */
  private digMs: number | null = null;
  private armMs = 0;

  override build(world: AddWorld): void {
    this.view = new SeaView(this.h, world);
  }

  override drawWater(look: DayLook): void {
    const tide = this.tide();
    this.view.draw({
      elapsed: this.h.elapsed,
      minute: this.h.clock.minute,
      look,
      level: tide.level,
      tide: tide.state,
      lantern: this.h.windows.lanternK,
      finale: this.h.finale?.flat ?? 0,
      digOpen: this.digOpen() || this.digMs !== null,
      ...(this.digMs !== null ? { dig: this.digMs / DIG_MS } : {}),
      windyVis: this.h.weather.weatherVis('windy'),
      rainVis: this.h.weather.weatherVis('rain'),
      fogVis: this.h.weather.weatherVis('fog'),
    });
  }

  override holdBeam(ms: number): void {
    this.view.holdBeam(ms);
  }

  /** The game clock's tide, or the one `?tide=` holds. */
  override tide(): Tide {
    return this.h.flags.tide ? heldTide(this.h.flags.tide) : tideAt(this.h.clock.day, this.h.clock.minute);
  }

  /** The first cast into the open sea with the grip lead (slice 51e). */
  override onCast(distanceM: number): void {
    if (this.h.player.gripLead && zoneAt(this.h.loc, distanceM).id === SEA_GEAR.leadBandId) this.sayOnce('gripLine', tr('sea.gripLine'));
  }

  // ---- The lugworm dig (slice 51e) ----

  /** The spade, low tide, and this low tide not yet dug; `?dig=1` keeps it open. */
  private digOpen(): boolean {
    if (this.digMs !== null) return false;
    return !!this.h.flags.dig || canDig(seaGearOf(this.h.player), this.tide().state, this.h.player.lastDig, this.h.clock.day, this.h.clock.minute);
  }

  /** Alex digs (the spade goes in three times): 3-5 lugworms go into the bag and this low tide is marked dug. */
  private dig(): void {
    if (!this.digOpen() || this.h.panel || this.h.sleep.sleepFade) return;
    const r = digLugworms(this.h.player, lowTideCycle(this.h.clock.day, this.h.clock.minute), this.h.ctx.rng);
    this.h.setPlayer(this.h.flags.dig ? { ...r.state, lastDig: this.h.player.lastDig } : r.state);
    this.digMs = 0;
    sound.play('dig');
    this.h.hud.showToast(tr('sea.dug', { n: r.n }));
    if (!this.seen('digLine') && this.h.talk.pajCanSpeak()) {
      this.markSeen('digLine');
      this.h.companions.say(tr('sea.digDoneLine'));
    }
  }

  /** The dig's animation, and Pajkel's line the first time the spot opens. */
  override update(deltaMs: number): void {
    if (this.digMs !== null) {
      this.digMs += deltaMs;
      if (this.digMs >= DIG_MS) this.digMs = null;
      return;
    }
    if (this.h.elapsed < 4000 || this.h.panel || this.h.roads.travel || this.h.roads.arriveMs !== null || !this.digOpen()) return;
    this.sayOnce('digSpot', tr('sea.digSpotLine'));
  }

  // ---- The story ----

  /** The visit (S1) and the real date of the latest one (S2 and S3 want a later day than the chapter before), slice 51c. */
  override visit(deltaMs: number): void {
    const seen = recordSeaVisit(this.h.player, this.h.today);
    if (seen !== this.h.player) this.h.setPlayer(seen);
    // The sea checklist is done: remember when, so the finale waits for the next dawn after it (slice 51f). Looked at once a second.
    this.armMs -= deltaMs;
    if (this.armMs > 0) return;
    this.armMs = 1000;
    const st = storyOf(this.h.player);
    if (st.finaleArmed !== undefined || finaleSeen(st)) return;
    const armed = armFinale(st, this.h.player, absMinute(this.h.clock.day, this.h.clock.minute));
    if (armed.finaleArmed !== undefined) this.h.setPlayer({ ...this.h.player, story: armed });
  }

  /** The random gull waits until S2 (the three-gull heist) was told, so the chapter is not spoiled. */
  override momentsHeldBack(): MomentKind[] {
    return storyOf(this.h.player).done.S2 === undefined && this.h.chapters.storyOn ? ['gullHeist'] : [];
  }
}
