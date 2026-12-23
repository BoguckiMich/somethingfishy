import Phaser from 'phaser';
import { caveShore, glowColorOf, GLOW_CLUSTER, mushroomSprite, MUSHROOMS, ROPE } from '../art/caveArt';
import { FAR_SHORE_Y, W } from '../art/layout';
import { PAL } from '../art/palette';
import { Raster } from '../art/raster';
import { addRaster, lanternKey } from '../art/textures';
import { FONT, FS } from '../font';
import { tr } from '../i18n';
import { Z } from './layers';

/**
 * The Underground lake's life (slice 61): the glowing mushrooms and their light, the slow drips, the lantern, the light down the rope, and
 * now and then something pale turning over in the black water. The big pictures (wall, water, floor, shelf) are the scene's own layers.
 */

/** The warm pool of light round her and the two of them. */
const LIGHT = { x: 156, y: 420 };
const DRIP_FALL_MS = 620;
const RING_MS = 1600;

export interface CaveFrame {
  elapsed: number;
  deltaMs: number;
  /** There is glow bait to pick tonight: the cluster sparkles. */
  ripe: boolean;
  /** It is night and the Firstborn has not risen yet: a pale shape may turn over far out. */
  stir: boolean;
}

export class CaveView {
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly water: Phaser.GameObjects.Graphics;
  private readonly light: Phaser.GameObjects.Graphics;
  private readonly lamp: Phaser.GameObjects.Image;
  private readonly drops: { x: number; y: number; age: number }[] = [];
  private nextDripMs = 1500;

  constructor(scene: Phaser.Scene, lanternAt: { x: number; y: number }) {
    for (const [i, m] of MUSHROOMS.entries()) {
      const key = `cave:mush:${m.big ? 'b' : 's'}${m.violet ? 'v' : 't'}`;
      addRaster(scene, key, () => Raster.fromSprite(mushroomSprite(m.big, m.violet === true)));
      // Not tinted by the cave's gloom: they are the light.
      scene.add.image(m.x, m.y, key).setOrigin(0.5, 1).setDepth((m.wall ? Z.farShore + 0.2 : Z.nearShore + 0.6) + i / 1000);
    }
    this.water = scene.add.graphics().setDepth(Z.waterFx + 0.3);
    this.glow = scene.add.graphics().setDepth(Z.postFx - 0.4).setBlendMode(Phaser.BlendModes.ADD);
    this.light = scene.add.graphics().setDepth(Z.postFx - 0.3).setBlendMode(Phaser.BlendModes.ADD);
    this.lamp = scene.add.image(lanternAt.x, lanternAt.y, lanternKey(true)).setOrigin(0.5, 1).setDepth(Z.angler - 0.1);
    scene.add.text(ROPE.x, ROPE.foot + 4, tr('cave.wayUp'), { fontFamily: FONT, fontSize: `${FS.tiny}px`, color: '#f3e3bf', stroke: '#05070d', strokeThickness: 3 }).setOrigin(0.5, 0).setDepth(Z.bobber);
  }

  private ellipse(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number): void {
    g.fillStyle(color, alpha);
    for (let y = -ry; y < ry; y += 2) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1) / ry) ** 2)));
      if (half > 0) g.fillRect(Math.round(cx) - half, Math.round(cy + y), half * 2, 2);
    }
  }

  update(f: CaveFrame): void {
    const t = f.elapsed / 1000;
    const g = this.glow;
    g.clear();
    const w = this.water;
    w.clear();

    for (const [i, m] of MUSHROOMS.entries()) {
      const pulse = 0.8 + 0.2 * Math.sin(t * 0.9 + i * 1.7);
      const color = glowColorOf(m.violet);
      const r = m.big ? 18 : 11;
      const cy = m.y - (m.big ? 6 : 4);
      for (let k = 3; k >= 1; k--) this.ellipse(g, m.x, cy, (r * k) / 2, (r * k) / 2.6, color, 0.045 * pulse);
      // The wall ones lie long and broken on the still water.
      if (m.wall) {
        for (let k = 0; k < 9; k++) {
          const y = FAR_SHORE_Y + 5 + k * 5;
          const x = m.x + Math.round(Math.sin(t * 1.3 + k * 0.9 + i) * (0.5 + k * 0.3));
          w.fillStyle(color, 0.22 * pulse * (1 - k / 9)).fillRect(x - (m.big ? 4 : 2), y, m.big ? 8 : 4, 1);
        }
      }
    }
    if (f.ripe) {
      for (let k = 0; k < 4; k++) {
        const a = Math.sin(t * 2.2 + k * 1.9);
        if (a > 0.2) g.fillStyle(PAL.white, a * 0.8).fillRect(GLOW_CLUSTER.x - 18 + k * 11, GLOW_CLUSTER.y - 14 - ((k * 7) % 10), 1, 1);
      }
    }

    // A far, pale turning-over under the black water: slow, faint, and only when the old one could rise.
    if (f.stir) {
      const phase = (t % 23) / 23;
      if (phase < 0.45) {
        const a = Math.sin((phase / 0.45) * Math.PI);
        const x = 90 + phase * 330;
        this.ellipse(w, x, 224, 34, 6, 0x9fb8b0, 0.09 * a);
        this.ellipse(w, x - 38, 225, 12, 4, 0x9fb8b0, 0.07 * a);
        w.fillStyle(0xd4e090, 0.5 * a).fillRect(Math.round(x + 24), 222, 2, 1);
      }
    }

    // Slow drips from the roof, and the rings they leave.
    this.nextDripMs -= f.deltaMs;
    if (this.nextDripMs <= 0) {
      this.nextDripMs = 1700 + Math.random() * 2600;
      this.drops.push({ x: 20 + Math.floor(Math.random() * (W - 40)), y: 200 + Math.floor(Math.random() * 130), age: 0 });
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += f.deltaMs;
      if (d.age < DRIP_FALL_MS) {
        const k = (d.age / DRIP_FALL_MS) ** 2;
        w.fillStyle(PAL.foam, 0.7).fillRect(d.x, Math.round(30 + (d.y - 30) * k), 1, 3);
        continue;
      }
      const k = (d.age - DRIP_FALL_MS) / RING_MS;
      if (k >= 1) {
        this.drops.splice(i, 1);
        continue;
      }
      for (let j = 0; j < 2; j++) {
        const s = k - j * 0.22;
        if (s <= 0) continue;
        const rx = 2 + s * 14;
        const ry = 1 + s * 4;
        w.fillStyle(PAL.foam, (1 - k) * 0.6);
        for (let a = 0; a < 28; a++) w.fillRect(Math.round(d.x + Math.cos((a / 28) * Math.PI * 2) * rx), Math.round(d.y + Math.sin((a / 28) * Math.PI * 2) * ry), 1, 1);
      }
    }
    // The waterline breathes a little.
    for (let x = 0; x < W; x += 6) if (Math.sin(t * 0.8 + x * 0.17) > 0.75) w.fillStyle(PAL.foam, 0.25).fillRect(x, caveShore(x) - 2, 4, 1);

    // Daylight from the quarry, pale, down the rope.
    for (let k = 0; k < 3; k++) this.ellipse(g, ROPE.x, ROPE.foot - 4, 30 - k * 8, 9 - k * 2, 0xbfd8ff, 0.05);
    for (let y = ROPE.top; y < ROPE.foot; y += 2) {
      const half = 8 + ((y - ROPE.top) / (ROPE.foot - ROPE.top)) * 14;
      g.fillStyle(0xbfd8ff, 0.035).fillRect(Math.round(ROPE.x - half), y, Math.round(half * 2), 2);
    }

    // Her lantern: a warm pool round the three of them, breathing gently.
    const l = this.light;
    l.clear();
    const flicker = 1 + 0.05 * Math.sin(f.elapsed / 170) + 0.03 * Math.sin(f.elapsed / 61);
    for (let k = 6; k >= 1; k--) this.ellipse(l, LIGHT.x, LIGHT.y, (112 * k) / 6, (84 * k) / 6, 0xffb060, 0.026 * flicker);
    this.lamp.setTint(0xffffff);
  }
}

/** Where the Firstborn's keepsake stands at the Quiet Lake camp. */
export const CAMP_MUSHROOM = { x: 292, y: 590 };

/** A glowing mushroom she brought up (slice 61): at the Quiet Lake camp after the Firstborn, lit at night. */
export class CampMushroom {
  private readonly images: Phaser.GameObjects.Image[];
  private readonly glow: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, addWorld: (img: Phaser.GameObjects.Image) => void) {
    this.images = [
      { big: true, x: 0, y: 0 },
      { big: false, x: 11, y: 3 },
    ].map((m) => {
      const key = `cave:mush:${m.big ? 'b' : 's'}t`;
      addRaster(scene, key, () => Raster.fromSprite(mushroomSprite(m.big, false)));
      const img = scene.add.image(CAMP_MUSHROOM.x + m.x, CAMP_MUSHROOM.y + m.y, key).setOrigin(0.5, 1).setDepth(Z.angler - 0.3 + (CAMP_MUSHROOM.y + m.y) / 10000);
      addWorld(img);
      return img;
    });
    this.glow = scene.add.graphics().setDepth(Z.postFx - 0.4).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** `night` 0..1: by day it is a plain little mushroom; after dark it glows (and keeps its own colours). */
  update(elapsed: number, night: number): void {
    const g = this.glow;
    g.clear();
    if (night <= 0.02) return;
    for (const img of this.images) img.clearTint();
    const pulse = 0.8 + 0.2 * Math.sin(elapsed / 900);
    for (let k = 3; k >= 1; k--) g.fillStyle(glowColorOf(), 0.06 * night * pulse).fillEllipse(CAMP_MUSHROOM.x + 3, CAMP_MUSHROOM.y - 5, 16 * k, 11 * k);
  }
}
