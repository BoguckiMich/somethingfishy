import Phaser from 'phaser';
import { GATE_BOX, makeShimmers, QUARRY_ROCKS, shimmerAt, type QuarryShimmer } from '../art/quarryArt';
import { quarryBoulderKey, TEX } from '../art/textures';

/**
 * The Old quarry's dressing that is not the shared lake scenery (slice 35a): the rusted gate, the boulders and the gentle shimmer on the clear
 * water. The big pictures (wall, water, bank, shelf) are the scene's own layers; this only adds what the quarry has more. No current: the shimmer
 * only brightens and fades in place.
 */
export class QuarryView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly shimmers: QuarryShimmer[] = makeShimmers();

  /** `nearShoreZ` is the depth of the bank picture, `fxZ` the water effects layer; `addWorld` registers an image for the day/night tint. */
  constructor(scene: Phaser.Scene, nearShoreZ: number, fxZ: number, addWorld: (img: Phaser.GameObjects.Image) => void) {
    addWorld(scene.add.image(GATE_BOX.x, GATE_BOX.y, TEX.quarryGate).setOrigin(0, 0).setDepth(nearShoreZ + 0.5));
    for (const rock of QUARRY_ROCKS) {
      addWorld(scene.add.image(rock.x, rock.y, quarryBoulderKey(rock.size)).setOrigin(0.5, 1).setFlipX(rock.flip).setDepth(nearShoreZ + 0.3 + rock.y / 10000));
    }
    this.g = scene.add.graphics().setDepth(fxZ + 0.2);
  }

  /** Draws the shimmer bands: `strength` 0..1 is how much light there is on the water (and how calm it is), `color` the band colour. */
  draw(t: number, strength: number, color: number): void {
    const g = this.g;
    g.clear();
    if (strength < 0.02) return;
    for (const s of this.shimmers) {
      const b = shimmerAt(s, t);
      if (b.alpha < 0.05) continue;
      g.fillStyle(color, b.alpha * 0.6 * strength).fillRect(b.x, b.y, b.w, 1);
      if (b.alpha > 0.6) g.fillStyle(color, (b.alpha - 0.6) * 0.8 * strength).fillRect(b.x + 2, b.y + 1, Math.max(1, b.w - 4), 1);
    }
  }
}
