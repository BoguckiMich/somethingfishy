import Phaser from 'phaser';
import { lerpColor, type DayLook } from '../art/dayCycle';
import { H, W } from '../art/layout';
import { PAL } from '../art/palette';
import { Raster } from '../art/raster';
import { snowCover } from '../art/snowArt';
import { addRaster } from '../art/textures';
import { BULBS, CAR_BULBS, TREE_BULBS, TREE_SIZE, XM, snowmanSprite, treeSprite } from '../art/xmasArt';
import { lanternGlow } from '../core/bedtime';
import { snowfall } from '../core/christmas/season';
import { isWorn } from '../core/christmas/state';
import type { PlayerState } from '../core/inventory';
import { hash01, multiply } from './fxMath';
import { Z } from './layers';

/** Where the camp things stand at the lake (feet): the tree on the right-hand grass, the snowman at the left by the car. */
export const TREE_FEET = { x: 330, y: 548 };
export const SNOWMAN_FEET = { x: 64, y: 594 };
/** The dock posts have this height (the string lights hang between their tops). */
const POST_H = 11;

/** What the Christmas world needs to know this frame. */
export interface XmasWorldFrame {
  look: DayLook;
  minute: number;
  elapsed: number;
  player: PlayerState;
  /** Dec 1 - Jan 6. */
  season: boolean;
  /** The weather is rain (it falls as snow in the season). */
  heavy: boolean;
  /** No snow while the eerie calm holds. */
  calm: number;
  /** The car's top-left. */
  carPos: { x: number; y: number };
}

export interface XmasWorldSetup {
  /** The texture of the place's near shore (grass, sand, stone) and where it is drawn. */
  groundKey: string;
  groundTop: number;
  groundDepth: number;
  background: 'lake' | 'river' | 'quarry' | 'sea';
  /** Dock posts of the place (the lake's), for the string lights. */
  postBases: readonly (readonly [number, number])[];
  addWorld(img: Phaser.GameObjects.Image): void;
}

const FLAKES = 70;
/** Rain in the season: this many bigger flakes. */
const HEAVY_FLAKES = 230;

/**
 * The Christmas world (slice 48): the snow on the ground and the frost on the shore of this place, the snowflakes, the camp's tree and snowman, and
 * the string lights (on the car, the dock posts and the tree) that glow from dusk. All of it only in season / when worn.
 */
export class XmasWorld {
  private snow: Phaser.GameObjects.Image | null = null;
  private tree: Phaser.GameObjects.Image | null = null;
  private snowman: Phaser.GameObjects.Image | null = null;
  private readonly flakes: Phaser.GameObjects.Graphics;
  private readonly lights: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly setup: XmasWorldSetup,
  ) {
    this.flakes = scene.add.graphics().setDepth(Z.fireflies + 0.05);
    this.lights = scene.add.graphics().setDepth(Z.angler + 0.45);
  }

  /** The snow overlay of this place's ground, made from the ground's own pixels the first time the season shows. */
  private ensureSnow(): Phaser.GameObjects.Image | null {
    if (this.snow) return this.snow;
    const key = `xmas:snow:${this.setup.groundKey}`;
    const tex = this.scene.textures.get(this.setup.groundKey);
    const src = tex.getSourceImage() as CanvasImageSource & { width: number; height: number };
    if (!src || !src.width) return null;
    if (!this.scene.textures.exists(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(src, 0, 0);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
      addRaster(this.scene, key, () => snowCover({ width: px.width, height: px.height, data: px.data }));
    }
    this.snow = this.scene.add.image(0, this.setup.groundTop, key).setOrigin(0, 0).setDepth(this.setup.groundDepth);
    this.setup.addWorld(this.snow);
    return this.snow;
  }

  private ensureCamp(): void {
    if (this.tree) return;
    addRaster(this.scene, 'xmas:tree', () => Raster.fromSprite(treeSprite()));
    addRaster(this.scene, 'xmas:snowman', () => Raster.fromSprite(snowmanSprite()));
    const depth = (y: number) => Z.angler - 0.3 + y / 10000;
    this.tree = this.scene.add.image(TREE_FEET.x, TREE_FEET.y, 'xmas:tree').setOrigin(0.5, 1).setDepth(depth(TREE_FEET.y));
    this.snowman = this.scene.add.image(SNOWMAN_FEET.x, SNOWMAN_FEET.y, 'xmas:snowman').setOrigin(0.5, 1).setDepth(depth(SNOWMAN_FEET.y));
    this.setup.addWorld(this.tree);
    this.setup.addWorld(this.snowman);
  }

  update(f: XmasWorldFrame): void {
    const snow = f.season ? this.ensureSnow() : this.snow;
    snow?.setVisible(f.season).setTint(lerpColor(f.look.worldTint, 0xe0eaff, 0.55)); // snow stays cool-white at golden hour
    const lake = this.setup.background === 'lake';
    const tree = lake && isWorn(f.player, 'tree');
    const snowman = lake && isWorn(f.player, 'snowman');
    if (tree || snowman) this.ensureCamp();
    this.tree?.setVisible(tree).setTint(f.look.worldTint);
    this.snowman?.setVisible(snowman).setTint(f.look.worldTint);
    this.drawFlakes(f);
    this.drawLights(f, tree, lake && isWorn(f.player, 'campLights'));
  }

  // ---- Snowfall ---------------------------------------------------------------------------------------

  private drawFlakes(f: XmasWorldFrame): void {
    const g = this.flakes;
    g.clear();
    if (!f.season) return;
    const amount = snowfall(f.elapsed, f.heavy) * (1 - f.calm);
    if (amount <= 0.01) return;
    const t = f.elapsed / 1000;
    const color = lerpColor(f.look.worldTint, 0xffffff, 0.45);
    // Rain in the season is snowfall: many more, bigger, faster flakes than the light spell, drifting with a slight slant.
    const n = f.heavy ? HEAVY_FLAKES : Math.ceil(FLAKES * amount);
    for (let i = 0; i < n; i++) {
      const speed = (f.heavy ? 46 : 20) + hash01(i * 3.1) * (f.heavy ? 34 : 16);
      const y = (t * speed + hash01(i * 7.3) * (H + 20)) % (H + 20) - 10;
      const slant = f.heavy ? t * 9 : 0;
      const x = Math.round((((hash01(i * 2.3) * W + slant + Math.sin(t * 0.8 + i) * (f.heavy ? 9 : 7)) % W) + W) % W);
      if (f.heavy) {
        const size = i % 3 === 0 ? 4 : i % 3 === 1 ? 3 : 2;
        g.fillStyle(color, 0.7 + 0.3 * hash01(i * 9.1)).fillRect(x, Math.round(y), size, size);
        if (size >= 3) g.fillStyle(color, 0.45).fillRect(x - 1, Math.round(y) + 1, 1, size - 2).fillRect(x + size, Math.round(y) + 1, 1, size - 2);
        continue;
      }
      const big = i % 4 === 0;
      g.fillStyle(color, 0.55 + 0.4 * hash01(i * 9.1)).fillRect(x, Math.round(y), big ? 2 : 1, big ? 2 : 1);
      if (big) g.fillStyle(color, 0.35).fillRect(x - 1, Math.round(y) + 1, 1, 1).fillRect(x + 2, Math.round(y) + 1, 1, 1);
    }
  }

  // ---- Lights -----------------------------------------------------------------------------------------

  private bulb(g: Phaser.GameObjects.Graphics, x: number, y: number, col: number, glow: number, tint: number, tw: number): void {
    if (glow > 0.02) {
      g.fillStyle(col, 0.12 * glow * tw).fillRect(x - 4, y - 4, 10, 10);
      g.fillStyle(col, 0.2 * glow * tw).fillRect(x - 2, y - 2, 6, 6);
      g.fillStyle(col, 1).fillRect(x, y - 1, 2, 3);
      g.fillStyle(PAL.white, 0.75 * glow * tw).fillRect(x, y - 1, 1, 1);
    } else {
      g.fillStyle(multiply(col, tint), 1).fillRect(x, y - 1, 2, 3);
    }
  }

  private drawLights(f: XmasWorldFrame, tree: boolean, dock: boolean): void {
    const g = this.lights;
    g.clear();
    const glow = lanternGlow(f.minute);
    const tint = f.look.worldTint;
    const tw = (i: number) => 0.82 + 0.18 * Math.sin(f.elapsed / 380 + i * 1.9);
    // The tree's baubles shine at night (the day ones are in its picture).
    if (tree && glow > 0.02) {
      const x0 = TREE_FEET.x - TREE_SIZE.w / 2;
      const y0 = TREE_FEET.y - TREE_SIZE.h;
      TREE_BULBS.forEach((b, i) => this.bulb(g, x0 + b.x, y0 + b.y, BULBS[i % BULBS.length], glow, tint, tw(i)));
      g.fillStyle(XM.gold, 0.2 * glow).fillRect(x0 + 8, y0 - 2, 8, 7);
    }
    // The car's string: the dim bulbs are in its overlay; at dusk they light.
    if (isWorn(f.player, 'carLights') && glow > 0.02) {
      CAR_BULBS.forEach((b, i) => this.bulb(g, f.carPos.x + b.x, f.carPos.y + b.y + 2, BULBS[i % BULBS.length], glow, tint, tw(i + 3)));
    }
    // The camp's full set: swags between the tops of the dock posts, one on each side, a bulb every few pixels.
    if (dock) {
      const posts = this.setup.postBases;
      const wire = multiply(PAL.outline, tint);
      for (const side of [0, 1]) {
        const col = posts.filter(([x]) => (side === 0 ? x < 180 : x >= 180));
        for (let i = 0; i + 1 < col.length; i++) {
          const [ax, abase] = col[i];
          const [bx, bbase] = col[i + 1];
          const ay = abase - POST_H;
          const by = bbase - POST_H;
          g.fillStyle(wire, 1);
          const steps = Math.max(1, Math.abs(by - ay));
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            g.fillRect(Math.round(ax + (bx - ax) * t + Math.sin(t * Math.PI) * (side === 0 ? -3 : 3)), Math.round(ay + (by - ay) * t), 1, 1);
          }
          for (let k = 1; k <= 3; k++) {
            const t = k / 4;
            const x = Math.round(ax + (bx - ax) * t + Math.sin(t * Math.PI) * (side === 0 ? -3 : 3));
            this.bulb(g, x, Math.round(ay + (by - ay) * t) + 2, BULBS[(i * 3 + k + side) % BULBS.length], glow, tint, tw(i * 4 + k));
          }
        }
        // Little bulbs on the posts' tops.
        for (const [x, base] of col) this.bulb(g, x - 1, base - POST_H - 1, BULBS[(x + side) % BULBS.length], glow, tint, tw(x));
      }
    }
  }
}
