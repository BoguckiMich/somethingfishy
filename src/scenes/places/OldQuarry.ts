import { caveOpen } from '../../core/cave';
import { timeOfDay } from '../../core/clock';
import type { WeatherId } from '../../core/data/weather';
import { quarryGearOf } from '../../core/inventory';
import { zoneAt } from '../../core/location';
import { inHourWindow } from '../../core/moments/moments';
import { QUARRY_GEAR } from '../../core/quarryGear';
import { recordQuarryVisit, rollQuarryGlint } from '../../core/story/story';
import type { DayLook } from '../../art/dayCycle';
import { onQuarryWater, WALL_TOP } from '../../art/quarryArt';
import { createQuarryTextures, TEX } from '../../art/textures';
import { tr } from '../../i18n';
import { Z } from '../layers';
import { QuarryView, RING_PLACE } from '../QuarryView';
import { LAKE_LOOK, Place, type AddWorld, type PlaceLook, type PlaceThing } from './Place';

/** The Old quarry: the gate, the boulders, clear water with a shimmer, and the ring of stones that becomes the way down (slice 61). */
export class OldQuarryPlace extends Place {
  readonly look: PlaceLook = {
    ...LAKE_LOOK,
    farShore: TEX.quarryWall,
    water: TEX.quarryWater,
    reflection: TEX.quarryReflection,
    nearShore: TEX.quarryNearShore,
    dock: TEX.quarryShelf,
    post: null, // the shelf is rock
    textures: createQuarryTextures,
    farShoreAt: { y: WALL_TOP, depth: Z.farShore },
    reflectionAt: { ...LAKE_LOOK.reflectionAt, alpha: 0.6 },
    onWater: onQuarryWater,
    featuresPainted: true,
    ambience: ['quarry'],
  };
  override readonly things: readonly PlaceThing[] = [
    {
      id: 'ring',
      under: (x, y) => caveOpen(this.h.player) && ((x - RING_PLACE.x) / (RING_PLACE.rx + 8)) ** 2 + ((y - RING_PLACE.y) / (RING_PLACE.ry + 8)) ** 2 <= 1,
      act: () => this.h.cave.goUnder(true),
    },
  ];
  override readonly hintWeathers: readonly WeatherId[] = ['overcast', 'sunny'];
  private view!: QuarryView;

  override build(world: AddWorld): void {
    this.view = new QuarryView(this.h, Z.nearShore, Z.waterFx, world);
  }

  override drawUnderWater(t: number, strength: number, worldTint: number, sparkle: number): void {
    this.view.drawNoon(this.h.windows.noonK, t, worldTint);
    this.view.draw(t, strength, sparkle);
  }

  /** The doorstep's glow, and the night Pajkel first notices it. */
  override draw(look: DayLook): void {
    const night = timeOfDay(this.h.clock.minute) === 'night';
    const open = caveOpen(this.h.player);
    this.view.drawDoor(open, night ? 1 : 0, this.h.elapsed / 1000, look.worldTint);
    if (open && night && this.h.elapsed > 8000 && this.h.state.kind === 'idle' && !this.h.panel && !this.h.sleep.sleepFade) this.sayOnce('caveRing', tr('cave.ringLine'));
  }

  /** With the polarised glasses, and into the pit with the deep sinker (slice 35f). */
  override onCast(distanceM: number): void {
    const gear = quarryGearOf(this.h.player);
    if (gear.glasses && !this.seen('glassesLine')) this.sayOnce('glassesLine', tr('pajkel.glassesLine'));
    else if (gear.sinker && zoneAt(this.h.loc, distanceM).id === QUARRY_GEAR.sinkerBandId) this.sayOnce('sinkerLine', tr('pajkel.sinkerLine'));
  }

  /** The visit (O1) and the noon hours (O4), slice 35d. */
  override visit(): void {
    const seen = recordQuarryVisit(this.h.player, this.h.clock.minute);
    if (seen !== this.h.player) this.h.setPlayer(seen);
  }

  /** While O3 is next a daytime moment may instead be the glint that opens it (slice 35d). */
  override takesMoment(): boolean {
    const glint = rollQuarryGlint(this.h.player, inHourWindow(this.h.clock.minute, 7, 19), Math.random);
    if (!glint) return false;
    this.h.setPlayer(glint);
    this.h.chapters.storyTimerMs = Math.min(this.h.chapters.storyTimerMs, 4000);
    return true;
  }
}
