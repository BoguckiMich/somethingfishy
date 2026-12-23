import type Phaser from 'phaser';
import type { WeatherId } from '../../core/data/weather';
import { riverGearOf } from '../../core/inventory';
import { recordRiverVisit } from '../../core/story/story';
import type { DayLook } from '../../art/dayCycle';
import { FAR_SHORE_TOP, FAR_SHORE_Y } from '../../art/layout';
import {
  bandBendY, FERRY, FERRY_SIGN_FEET, HUT_FEET, HUT_SIZE, JETTY, jettyBox, onOpenWater, RIGHT_BANK, RIVER_ROCKS, ROPE_POST_POS,
} from '../../art/riverArt';
import { boulderKey, createRiverTextures, TEX } from '../../art/textures';
import { tr } from '../../i18n';
import { Z } from '../layers';
import { LAKE_LOOK, Place, type AddWorld, type PlaceLook } from './Place';

/** The River bend: W.'s hut, the ferry and its rope post, the right bank, and water that bends and carries the bobber. */
export class RiverBendPlace extends Place {
  readonly look: PlaceLook = {
    ...LAKE_LOOK,
    farShore: TEX.riverFarBank,
    water: TEX.riverWater,
    reflection: TEX.riverReflection,
    nearShore: TEX.riverNearBank,
    dock: TEX.riverLanding,
    post: TEX.riverPost,
    textures: createRiverTextures,
    // The far bank (with the farmstead) is drawn above the water glow and the water layers: its picture holds no pixel below `farShoreY`, so nothing washes over it.
    farShoreAt: { y: FAR_SHORE_TOP, depth: Z.reflection + 0.5 },
    reflectionAt: { y: FAR_SHORE_Y, alpha: 0.42 },
    // The gravel bars rise out of the water: no sparkles on dry stones.
    onWater: onOpenWater,
    ambience: ['river'],
  };
  /** Overcast for the Barbel King, windy for the Ferry pike. */
  override readonly hintWeathers: readonly WeatherId[] = ['overcast', 'windy'];
  private ferry!: Phaser.GameObjects.Image;
  private ferryReflection!: Phaser.GameObjects.Image;
  private jettyReflection!: Phaser.GameObjects.Image;
  private bankReflection!: Phaser.GameObjects.Image;

  override build(world: AddWorld): void {
    const put = (key: string, x: number, y: number, depth: number, ox = 0, oy = 0) => {
      const i = this.h.add.image(x, y, key).setOrigin(ox, oy).setDepth(depth);
      world(i);
      return i;
    };
    const reflect = (key: string, x: number, y: number, depth: number, alpha: number) => this.h.add.image(x, y, key).setOrigin(0, 0).setDepth(depth).setAlpha(alpha);
    // W.'s hut on the near bank at the right, behind the sign and the windsock; the boulders along the bank and in the riffle; the rope post on the landing's left edge.
    put(TEX.hut, HUT_FEET.x - HUT_SIZE.w / 2, HUT_FEET.y - HUT_SIZE.h, Z.nearShore + 0.5);
    for (const rock of RIVER_ROCKS) put(boulderKey(rock.size), rock.x, rock.y, Z.nearShore + 0.3 + rock.y / 10000, 0.5, 1).setFlipX(rock.flip);
    put(TEX.ropePost, ROPE_POST_POS.x, ROPE_POST_POS.baseY, Z.nearShore + 0.35 + ROPE_POST_POS.baseY / 10000, 0, 1);
    put(TEX.riverRightBank, RIGHT_BANK.x, RIGHT_BANK.y, Z.waterFx + 0.6);
    // The ferry moored at the far post (it bobs a pixel with the current) and the stake sign by the rope post.
    this.ferry = put(TEX.ferry, FERRY.x, FERRY.y, Z.waterFx + 0.55);
    this.ferryReflection = reflect(TEX.ferryReflection, FERRY.x, FERRY.y + FERRY.h, Z.reflection + 0.2, 0.45);
    put(TEX.ferrySign, FERRY_SIGN_FEET.x, FERRY_SIGN_FEET.y, Z.nearShore + 0.35 + FERRY_SIGN_FEET.y / 10000, 0.5, 1);
    // The far landing: a short jetty the ferry is moored against, with a faint reflection.
    const jetty = jettyBox();
    put(TEX.jetty, JETTY.x, jetty.y, Z.waterFx + 0.5);
    this.jettyReflection = reflect(TEX.jettyReflection, JETTY.x, jetty.y + JETTY.h, Z.reflection + 0.2, 0.4);
    this.bankReflection = reflect(TEX.riverRightReflection[0], RIGHT_BANK.x, RIGHT_BANK.y, Z.reflection + 0.1, 0.42);
  }

  override tint(look: DayLook): void {
    this.bankReflection.setTint(look.waterTint).setTexture(TEX.riverRightReflection[Math.floor(this.h.elapsed / 650) % 3]);
    const bob = Math.sin(this.h.elapsed / 900) > 0.35 ? 1 : 0;
    this.ferry.setY(FERRY.y + bob);
    this.ferryReflection.setTint(look.waterTint).setY(FERRY.y + FERRY.h + bob);
    this.jettyReflection.setTint(look.waterTint);
  }

  override bend(x: number): number {
    return bandBendY(x);
  }

  /** How the trotting float and the heavy lead ride (slice 25g), then where the fish like to be (slice 54). */
  override onCast(): void {
    const gear = riverGearOf(this.h.player);
    if (gear.float && !this.seen('riverFloat')) this.sayOnce('riverFloat', tr('pajkel.floatLine'));
    else if (gear.lead) this.sayOnce('riverLead', tr('pajkel.leadLine'));
    this.sayOnce('aimRiver', tr('feature.pajkelRiver'));
  }

  /** The first time a bobber settles in the slack water. */
  override onSettled(): void {
    if (this.seen('eddy')) return;
    this.markSeen('eddy');
    if (this.h.talk.pajCanSpeak() && this.h.companions.state.bubble === null) this.h.companions.say(tr('pajkel.eddyLine'));
  }

  /** The dusk (or the night coming without a dusk visit) opens R4 (slice 25e). */
  override visit(): void {
    const seen = recordRiverVisit(this.h.player, this.h.clock.minute);
    if (seen !== this.h.player) this.h.setPlayer(seen);
  }
}
