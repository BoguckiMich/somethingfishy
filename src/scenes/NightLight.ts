import type Phaser from 'phaser';
import { DOCK, W } from '../art/layout';
import { LAMP_COLOR, lightPoolRaster } from '../art/lightArt';
import { mulberry32 } from '../art/raster';
import { addRaster } from '../art/textures';
import { Z } from './layers';

type LampId = 'lantern' | 'fire';
interface Lamp {
  wide: Phaser.GameObjects.Image;
  core: Phaser.GameObjects.Image;
  /** A thin warm film: takes the night's blue out of white snow, which light alone cannot do. */
  film: Phaser.GameObjects.Image;
}
interface Glint {
  lamp: LampId;
  x: number;
  y: number;
  len: number;
  near: number;
  phase: number;
  speed: number;
}

/** Phaser.BlendModes.ADD; the number, so that the camp can be tested without loading Phaser. */
const ADD = 1;
const WIDE = { rx: 104, ry: 74 };
const CORE = { rx: 46, ry: 34 };

/**
 * The lantern's and the campfire's light at night. It brightens what lies under it (planks, snow, people) by the lamp's colour instead of
 * laying a film of paint over it, so their own colours come back near the lamp and black stays black; the water round the dock glitters with it.
 */
export class NightLight {
  private readonly lamps: Partial<Record<LampId, Lamp>> = {};
  /** Snow and grass throw more light back than the dark planks, so the fire is held down. */
  private static readonly POWER: Record<LampId, { wide: number; core: number; film: number }> = { lantern: { wide: 0.95, core: 0.6, film: 0.08 }, fire: { wide: 0.8, core: 0.2, film: 0.24 } };
  private readonly strength: Record<LampId, number> = { lantern: 0, fire: 0 };
  private readonly water: Phaser.GameObjects.Graphics;
  private readonly glints: Glint[] = [];

  /** `onWater` keeps the glitter off stones and banks; null = the water does not glitter (ice). A place without a camp has only the lantern. */
  constructor(scene: Phaser.Scene, at: { lantern: { x: number; y: number }; fire?: { x: number; y: number } }, onWater: ((x: number, y: number) => boolean) | null) {
    addRaster(scene, 'light:wide', () => lightPoolRaster(WIDE.rx, WIDE.ry, 0.95));
    addRaster(scene, 'light:core', () => lightPoolRaster(CORE.rx, CORE.ry, 1.1));
    const lit = litBlend(scene);
    const pool = (key: string, p: { x: number; y: number }, blend: number, depth: number) =>
      scene.add.image(p.x, p.y, key).setBlendMode(blend).setDepth(depth).setVisible(false);
    const lamp = (p: { x: number; y: number }): Lamp => ({
      wide: pool('light:wide', p, lit, Z.angler + 0.62),
      core: pool('light:core', p, lit, Z.angler + 0.63),
      film: pool('light:core', p, 0, Z.angler + 0.61),
    });
    this.lamps.lantern = lamp(at.lantern);
    if (at.fire) this.lamps.fire = lamp(at.fire);
    this.water = scene.add.graphics().setDepth(Z.waterFx + 0.3);

    // Fixed places for the glitter: thick near the lamp, thinning out over the water; the fire only reaches the edge of the shore.
    const rnd = mulberry32(905);
    const scatter = (id: LampId, p: { x: number; y: number }, n: number, reachX: number, y0: number, y1: number, reach: number) => {
      for (let i = 0; i < n; i++) {
        const x = Math.round(p.x + (rnd() + rnd() - 1) * reachX);
        const y = Math.round(y0 + rnd() * (y1 - y0));
        const near = 1 - Math.hypot(x - p.x, (y - p.y) * 1.2) / reach;
        if (near <= 0 || x < 0 || x > W || (y > DOCK.y - 1 && x > DOCK.x - 6 && x < DOCK.x + DOCK.w + 2) || !onWater?.(x, y)) continue;
        this.glints.push({ lamp: id, x, y, len: 2 + Math.floor(rnd() * 6), near, phase: rnd() * 6.28, speed: 1 + rnd() * 1.8 });
      }
    };
    scatter('lantern', at.lantern, 340, 150, 286, 446, 150);
    if (at.fire) scatter('fire', at.fire, 90, 70, 428, 450, 90);
  }

  /** How strongly a lamp burns now, 0..1; its flicker is already in it. */
  set(id: LampId, strength: number): void {
    this.strength[id] = strength;
    const lamp = this.lamps[id];
    if (!lamp) return;
    const { wide, core, film } = lamp;
    const power = NightLight.POWER[id];
    const on = strength > 0.02;
    wide.setVisible(on).setAlpha(Math.min(1, power.wide * strength));
    core.setVisible(on).setAlpha(Math.min(1, power.core * strength));
    film.setVisible(on).setAlpha(Math.min(1, power.film * strength));
  }

  drawWater(elapsed: number): void {
    const g = this.water;
    g.clear();
    for (const q of this.glints) {
      const wave = Math.sin((elapsed / 1000) * q.speed + q.phase);
      const a = this.strength[q.lamp] * Math.min(1, q.near * 2) * (0.25 + 0.75 * Math.max(0, wave));
      if (a < 0.04) continue;
      g.fillStyle(q.near > 0.55 && wave > 0.5 ? 0xffd98a : LAMP_COLOR, Math.min(1, a * 0.9)).fillRect(q.x - (q.len >> 1) + Math.round(wave), q.y, q.len, 1);
    }
  }
}

/** A soft glow of any colour (the mushrooms' light), without the rings of stacked ellipses. Its alpha is the strength. */
export function softGlow(scene: Phaser.Scene, x: number, y: number, rx: number, ry: number, color: number, depth: number): Phaser.GameObjects.Image {
  const key = `light:glow:${rx}x${ry}`;
  addRaster(scene, key, () => lightPoolRaster(rx, ry, 1.1, 0xffffff));
  return scene.add.image(x, y, key).setBlendMode(ADD).setDepth(depth).setTint(color).setAlpha(0);
}

const blends = new WeakMap<Phaser.Renderer.WebGL.WebGLRenderer, number>();

/** picture x (1 + light): Phaser has no such blend, so WebGL gets one. Canvas falls back to plain adding. */
function litBlend(scene: Phaser.Scene): number {
  const r = scene.sys.renderer;
  if (!('gl' in r)) return ADD;
  let id = blends.get(r);
  if (id === undefined) {
    r.addBlendMode([r.gl.DST_COLOR, r.gl.ONE], r.gl.FUNC_ADD);
    id = r.blendModes.length - 1; // addBlendMode's own answer is one too low
    blends.set(r, id);
  }
  return id;
}
