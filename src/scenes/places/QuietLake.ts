import { FIRSTBORN } from '../../core/data/cave';
import { timeOfDay } from '../../core/clock';
import type { DayLook } from '../../art/dayCycle';
import { TEX } from '../../art/textures';
import { tr } from '../../i18n';
import { CampMushroom } from '../CaveView';
import { LAKE_LOOK, Place, type AddWorld, type PlaceLook } from './Place';

/** Quiet Lake: lilies and reeds, and later the Firstborn's keepsake in the camp (slice 61). */
export class QuietLakePlace extends Place {
  readonly look: PlaceLook = {
    ...LAKE_LOOK,
    // Away from the bobber column.
    decor: [
      [TEX.lilyA, 30, 330],
      [TEX.lilyB, 62, 352],
      [TEX.lilyB, 16, 296],
      [TEX.lilyA, 292, 300],
      [TEX.lilyB, 322, 330],
      [TEX.lilyA, 296, 376],
      [TEX.lilyB, 30, 400],
      [TEX.lilyA, 326, 262],
      [TEX.lilyB, 52, 250],
      [TEX.lilyA, 70, 428],
      [TEX.lilyB, 290, 424],
      [TEX.reed, 4, 456],
      [TEX.reed, 22, 460],
      [TEX.reed, 322, 458],
      [TEX.reed, 340, 454],
      [TEX.reed, 340, 252],
      [TEX.reed, 8, 262],
    ],
  };
  private mushroom?: CampMushroom;

  override build(world: AddWorld): void {
    if (this.h.player.log[FIRSTBORN.speciesId]) this.mushroom = new CampMushroom(this.h, world);
  }

  override draw(_look: DayLook): void {
    const tod = timeOfDay(this.h.clock.minute);
    this.mushroom?.update(this.h.elapsed, tod === 'night' ? 1 : tod === 'dusk' ? 0.5 : 0);
  }

  /** After the water features arrived (slice 54): the fish have favourite spots, and the thumb aims. */
  override onCast(): void {
    this.sayOnce('aimLake', tr('feature.pajkelLake'));
  }
}
