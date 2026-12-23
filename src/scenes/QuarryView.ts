import Phaser from 'phaser';
import { GATE_BOX, makeShimmers, QUARRY_ROCKS, shimmerAt, type QuarryShimmer } from '../art/quarryArt';
import { quarryBoulderKey, TEX } from '../art/textures';
import { PAL } from '../art/palette';
import { Q } from '../art/quarryArt';

/**
 * The Old quarry's dressing that is not the shared lake scenery (slice 35a): the rusted gate, the boulders and the gentle shimmer on the clear
 * water. The big pictures (wall, water, bank, shelf) are the scene's own layers; this only adds what the quarry has more. No current: the shimmer
 * only brightens and fades in place.
 */
/** The ring of carved stones on the bottom of the pit (O4's picture, and the Ironjaw's noon window of slice 35e): where it lies and how big it is. */
export const RING_PLACE = { x: 176, y: 218, rx: 60, ry: 13 };

const mul = (a: number, b: number): number => {
  const ch = (s: number) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** Fourteen carved stones round an ellipse, the far ones first, each with its own grooves; `tint` is the day's world tint. */
export function drawRingStones(g: Phaser.GameObjects.Graphics, cx: number, cy: number, alpha: number, tint: number): void {
  const stones = Array.from({ length: 14 }, (_, i) => {
    const t = (i / 14) * Math.PI * 2 + 0.2;
    return { x: cx + Math.round(Math.cos(t) * RING_PLACE.rx), y: cy + Math.round(Math.sin(t) * RING_PLACE.ry), i };
  }).sort((p, q) => p.y - q.y);
  for (const s of stones) {
    g.fillStyle(PAL.outline, 0.8 * alpha).fillRect(s.x - 6, s.y - 4, 13, 9);
    g.fillStyle(mul(Q.slateDark, tint), 0.95 * alpha).fillRect(s.x - 5, s.y - 3, 11, 7);
    g.fillStyle(mul(Q.slateLight, tint), 1 * alpha).fillRect(s.x - 5, s.y - 3, 11, 4);
    g.fillStyle(mul(Q.slate, tint), 0.95 * alpha).fillRect(s.x - 5, s.y + 1, 11, 1);
    g.fillStyle(PAL.outline, 0.85 * alpha).fillRect(s.x - 3 + (s.i % 3), s.y - 2, 1, 4).fillRect(s.x + 1 + (s.i % 2), s.y - 1, 2, 1).fillRect(s.x + 1 + (s.i % 2), s.y + 1, 1, 1);
  }
}

export class QuarryView {
  private readonly g: Phaser.GameObjects.Graphics;
  /** The noon window's ring of stones on the bottom (slice 35e): under the shadows and the shimmer. */
  private readonly ringG: Phaser.GameObjects.Graphics;
  private readonly shimmers: QuarryShimmer[] = makeShimmers();
  /** The doorstep (slice 61): the same ring, standing open, with its own soft light. */
  private readonly doorG: Phaser.GameObjects.Graphics;

  /** `nearShoreZ` is the depth of the bank picture, `fxZ` the water effects layer; `addWorld` registers an image for the day/night tint. */
  constructor(scene: Phaser.Scene, nearShoreZ: number, fxZ: number, addWorld: (img: Phaser.GameObjects.Image) => void) {
    addWorld(scene.add.image(GATE_BOX.x, GATE_BOX.y, TEX.quarryGate).setOrigin(0, 0).setDepth(nearShoreZ + 0.5));
    for (const rock of QUARRY_ROCKS) {
      addWorld(scene.add.image(rock.x, rock.y, quarryBoulderKey(rock.size)).setOrigin(0.5, 1).setFlipX(rock.flip).setDepth(nearShoreZ + 0.3 + rock.y / 10000));
    }
    this.g = scene.add.graphics().setDepth(fxZ + 0.2);
    this.ringG = scene.add.graphics().setDepth(fxZ - 0.02);
    this.doorG = scene.add.graphics().setDepth(fxZ - 0.01);
  }

  /** The open doorstep (slice 61): faint stones by day, a soft breathing glow after dark (`night` 0..1). Nothing while the way is shut. */
  drawDoor(open: boolean, night: number, t: number, tint: number): void {
    const g = this.doorG;
    g.clear();
    if (!open) return;
    const { x, y, rx, ry } = RING_PLACE;
    const glow = night * (0.8 + 0.2 * Math.sin(t * 1.3));
    for (let k = 3; k >= 1; k--) {
      for (let dy = -ry; dy <= ry; dy++) {
        const w = Math.round(((rx * k) / 3.2) * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
        g.fillStyle(0x7ff0d8, 0.09 * glow).fillRect(x - w, y + dy, 2 * w, 1);
      }
    }
    drawRingStones(g, x, y, 0.3 + 0.35 * night, tint);
    // The stones' own light, not dimmed by the hour.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      g.fillStyle(0xc4fff0, glow * (0.5 + 0.4 * Math.sin(t * 1.7 + i))).fillRect(x + Math.round(Math.cos(a) * rx) - 1, y + Math.round(Math.sin(a) * ry) - 1, 3, 1);
    }
  }

  /** The Ironjaw's noon window (slice 35e): `k` 0..1 is how open it is; the light on the bottom and the faint ring of carved stones, slowly breathing. */
  drawNoon(k: number, t: number, tint: number): void {
    const g = this.ringG;
    g.clear();
    if (k < 0.02) return;
    const breathe = 0.85 + 0.15 * Math.sin(t * 1.1);
    const a = k * breathe;
    const { x, y, rx, ry } = RING_PLACE;
    // The light on the bottom: a pale floor inside the ring (two stacked ellipses of pixel rows).
    for (let dy = -(ry + 4); dy <= ry + 4; dy++) {
      const w = Math.round((rx + 8) * Math.sqrt(Math.max(0, 1 - (dy / (ry + 4)) ** 2)));
      g.fillStyle(PAL.foam, 0.1 * a).fillRect(x - w, y + dy, 2 * w, 1);
    }
    drawRingStones(g, x, y, 0.5 * a, tint);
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
