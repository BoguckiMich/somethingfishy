import type Phaser from 'phaser';
import { PAL } from '../art/palette';
import { HOLE_SIZE, holePos, SNOWMAN_POS, THERMOS_POS, WARM_PATCH } from '../art/pondArt';
import { TEX } from '../art/textures';
import { depthBandOf, DEPTH_BANDS, ICE_HOLES } from '../core/data/ice';
import type { JigState } from '../core/iceFishing';
import { FONT, FS, textPad } from '../font';
import { tr } from '../i18n';
import { drawFrame } from './frameDraw';
import { Z } from './layers';

/** How near a tap must be to a hole to choose it. */
const HOLE_REACH = { x: 30, y: 16 };
/** The depth gauge: the left side of the ice, clear of the holes and the rod. */
const GAUGE = { x: 6, y: 232, w: 16, h: 120 };
/** "Pull up": under the dock, above the hint line. */
const PULL = { x: 124, y: 526, w: 112, h: 36 };
const DOG_SNOW = { everyMs: 9000, forMs: 1600 };

export interface PondFrame {
  elapsed: number;
  tint: (c: number) => number;
  worldTint: number;
  idle: boolean;
  jig: JigState | null;
  /** A fish on the way up: its depth, 0 (at the hole) to 1 (the bottom), or null. */
  fishDepth: number | null;
  /** The hole her line is in (bite, fight, reeling up), or null. */
  hole: number | null;
  /** Bestia on her feet and doing nothing in particular: her muzzle. */
  dog: { x: number; y: number; face: 1 | -1 } | null;
}

/** The Frozen pond's own layers (slice 60): the holes, the snowman, the thermos, the warm patch's breath, the depth gauge and "Pull up". */
export class PondView {
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly hud: Phaser.GameObjects.Graphics;
  private readonly pullLabel: Phaser.GameObjects.Text;
  private pulling = false;

  constructor(scene: Phaser.Scene, addWorld: (i: Phaser.GameObjects.Image) => void) {
    addWorld(scene.add.image(WARM_PATCH.x, WARM_PATCH.y, TEX.pondPatch).setDepth(Z.waterDecor - 0.1));
    ICE_HOLES.forEach((_, i) => {
      const p = holePos(i);
      addWorld(scene.add.image(p.x - HOLE_SIZE.cx, p.y - HOLE_SIZE.cy, TEX.pondHole).setOrigin(0, 0).setDepth(Z.waterDecor));
    });
    addWorld(scene.add.image(SNOWMAN_POS.x, SNOWMAN_POS.y, TEX.pondSnowman).setOrigin(0.5, 1).setScale(2).setDepth(Z.angler - 0.15));
    addWorld(scene.add.image(THERMOS_POS.x, THERMOS_POS.y, TEX.pondThermos).setOrigin(0.5, 1).setDepth(Z.angler - 0.1));
    this.fx = scene.add.graphics().setDepth(Z.angler - 0.05);
    this.hud = scene.add.graphics().setDepth(Z.uiText - 0.1);
    this.pullLabel = scene.add
      .text(PULL.x + PULL.w / 2, PULL.y + PULL.h / 2, tr('pond.pullUp'), { fontFamily: FONT, fontSize: `${FS.body}px`, color: '#fff6e4', padding: textPad(0, 0) })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
  }

  /** The hole under a tap, or undefined. */
  holeAt(x: number, y: number): number | undefined {
    const i = ICE_HOLES.findIndex((_, n) => Math.abs(x - holePos(n).x) <= HOLE_REACH.x && Math.abs(y - holePos(n).y) <= HOLE_REACH.y);
    return i < 0 ? undefined : i;
  }

  pullHit(x: number, y: number): boolean {
    return this.pulling && x >= PULL.x - 6 && x <= PULL.x + PULL.w + 6 && y >= PULL.y - 6 && y <= PULL.y + PULL.h + 6;
  }

  draw(f: PondFrame): void {
    const g = this.fx;
    g.clear();
    this.hud.clear();
    // The warm patch breathes: thin wisps that rise and fade. It is never mentioned by name.
    for (let i = 0; i < 4; i++) {
      const t = (f.elapsed / 5200 + i * 0.25) % 1;
      const x = WARM_PATCH.x - 14 + i * 9 + Math.round(Math.sin(f.elapsed / 900 + i * 2) * 2);
      const y = Math.round(WARM_PATCH.y - 2 - t * 18);
      g.fillStyle(0xe8f4fc, 0.45 * Math.sin(Math.PI * t)).fillRect(x, y, 2, 2).fillRect(x + 1, y - 2, 1, 2);
    }
    // Idle: a soft twinkle on each hole in turn, so they read as places to tap.
    if (f.idle) {
      const n = Math.floor(f.elapsed / 900) % ICE_HOLES.length;
      const p = holePos(n);
      const k = Math.sin(((f.elapsed % 900) / 900) * Math.PI);
      g.fillStyle(PAL.white, k).fillRect(p.x + 7, p.y - 9, 1, 5).fillRect(p.x + 5, p.y - 7, 5, 1);
    }
    // Bestia eating snow.
    const bite = f.elapsed % DOG_SNOW.everyMs;
    if (f.dog && bite < DOG_SNOW.forMs) {
      const mx = f.dog.x + f.dog.face * 9;
      const my = f.dog.y - 7;
      // A little heap under her nose, with flecks flying off it.
      const hx = Math.round(mx + f.dog.face * 2);
      g.fillStyle(f.tint(0x8aa8c8)).fillRect(hx - 5, my + 7, 11, 2);
      g.fillStyle(f.tint(0xffffff)).fillRect(hx - 4, my + 5, 9, 3).fillRect(hx - 2, my + 3, 5, 2);
      for (let i = 0; i < 5; i++) {
        const t = (bite / 420 + i * 0.2) % 1;
        g.fillStyle(f.tint(0xffffff), 1 - t).fillRect(Math.round(mx + f.dog.face * (i % 3) - 1 + Math.sin(i * 7) * 3 * t), Math.round(my + t * 9), 2, 2);
      }
    }
    this.pulling = f.jig !== null;
    this.pullLabel.setVisible(this.pulling);
    if (f.jig) {
      this.drawGauge(f.jig);
      drawFrame(this.hud, PULL.x, PULL.y, PULL.w, PULL.h, 'buttonWood');
    } else if (f.fishDepth !== null) {
      this.drawFishDepth(f.fishDepth, f.elapsed);
    }
  }

  /** The same gauge during a fight: the fish on the line, coming up to the hole. */
  private drawFishDepth(depth: number, elapsed: number): void {
    const g = this.hud;
    const { x, y, w, h } = GAUGE;
    this.drawBands(depth);
    const at = y + 4 + Math.round(depth * (h - 9));
    const cx = x + w / 2 + Math.round(Math.sin(elapsed / 160));
    g.fillStyle(PAL.white, 0.9).fillRect(x + w / 2, y, 1, at - y);
    g.fillStyle(0x241a2e).fillRect(cx - 6, at - 3, 12, 7);
    g.fillStyle(0xffe27a).fillRect(cx - 2, at - 2, 6, 5).fillRect(cx - 3, at - 1, 8, 3).fillRect(cx - 5, at - 2, 2, 5);
    g.fillStyle(0x241a2e).fillRect(cx + 3, at - 1, 1, 1);
  }

  private drawBands(depth: number): void {
    const g = this.hud;
    const { x, y, w, h } = GAUGE;
    drawFrame(g, x - 3, y - 3, w + 6, h + 6, 'hud');
    const band = depthBandOf(depth);
    let from = 0;
    for (const [i, b] of DEPTH_BANDS.entries()) {
      const top = y + Math.round(from * h);
      const bottom = y + Math.round(b.to * h);
      g.fillStyle([0x8fc4dc, 0x4a7ea4, 0x28486c][i], b.id === band ? 1 : 0.55).fillRect(x, top, w, bottom - top);
      from = b.to;
    }
  }

  /** The line's depth in three bands, the bait on it, and the fishes' interest as little marks beside the bait. */
  private drawGauge(j: JigState): void {
    const g = this.hud;
    const { x, y, w, h } = GAUGE;
    this.drawBands(j.depth);
    const at = y + 3 + Math.round(j.depth * (h - 8));
    const twitch = j.sinceTapMs < 200 ? -3 : 0;
    g.fillStyle(PAL.white, 0.9).fillRect(x + w / 2, y, 1, at + twitch - y);
    g.fillStyle(j.spookMs > 0 ? PAL.redLight : PAL.gold).fillRect(x + w / 2 - 2, at + twitch, 5, 4);
    const marks = Math.ceil(j.interest * 3 - 0.001);
    for (let i = 0; i < marks; i++) {
      const my = at - 6 + i * 5;
      g.fillStyle(0x241a2e).fillRect(x + w + 5, my - 1, 10, 5);
      g.fillStyle(0xffe27a).fillRect(x + w + 8, my, 5, 3).fillRect(x + w + 6, my, 1, 3).fillRect(x + w + 7, my + 1, 1, 1);
    }
  }
}
