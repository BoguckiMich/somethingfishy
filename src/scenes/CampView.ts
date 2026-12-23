import Phaser from 'phaser';
import { PAL } from '../art/palette';
import { lerpColor, type DayLook } from '../art/dayCycle';
import { campfireKey, grillKey, lanternKey, smokerKey, TEX, windsockKey } from '../art/textures';
import {
  BED_FRONT_FROM,
  BED_SIZE,
  CAMPFIRE_FLAME,
  CAMPFIRE_FRAMES,
  CAMPFIRE_SIZE,
  GRILL_COALS,
  GRILL_SIZE,
  POLE_ANCHOR,
  POLE_SIZE,
  SMOKER_CHIMNEY,
  SMOKER_FIREBOX,
  SMOKER_SIZE,
  TENT_ANCHOR,
  TENT_APEX,
  TENT_DOOR,
  TENT_SIZE,
  tentDoorHalf,
} from '../art/campArt';
import { SOCK_ORIGIN_X } from '../art/campLayout';
import { LANTERN_FLAME, LANTERN_SIZE } from '../art/lanternArt';
import { BOWL_SIZE } from '../art/bowlArt';
import { campfireLook, hasCamp, tentGlow, windsockLevel } from '../core/camp';
import { lanternGlow } from '../core/bedtime';
import { jobsOn } from '../core/cooking';
import { hasNightKit, type PlayerState } from '../core/inventory';
import type { CookMethod } from '../core/data/kitchen';
import type { WeatherId } from '../core/data/weather';
import type { Spots } from '../core/location';
import { multiply, pixelEllipse } from './fxMath';
import { Z } from './layers';
import { NightLight } from './NightLight';

/** Dock posts standing in the water: [centre x, base y]. */
export const POST_BASES: [number, number][] = [
  [113, 376],
  [113, 404],
  [113, 432],
  [252, 376],
  [252, 404],
  [252, 432],
];

const LIGHT_BULBS = [PAL.redLight, PAL.gold, PAL.leafHi, PAL.blueFlower, PAL.pink] as const;
/** The dock lantern's feet, and the centre of its glow (between the lantern and Alex, near the dock end). */
const GLOW_CENTER = { x: 194, y: 374 };
const GLOW_RX = 64;
const GLOW_COLOR = 0xffa94a;

/** One firefly's fixed flight (the scene rolls the layout once). */
export interface Firefly {
  x: number;
  y: number;
  ax: number;
  ay: number;
  sx: number;
  sy: number;
  phase: number;
  blink: number;
}

/**
 * What the camp, the lantern, the dock posts' ripples and the fireflies need to know this frame. One object the scene fills in place each
 * frame (no allocation per frame); the view never reaches back into the scene.
 */
export interface CampFrame {
  look: DayLook;
  deltaMs: number;
  /** Scene ms since it opened. */
  elapsed: number;
  /** Game clock minute of the day. */
  minute: number;
  player: PlayerState;
  weatherId: WeatherId | undefined;
  /** The cave (slice 61): nothing of the camp stands there, not even the bowl. */
  underground?: boolean;
  /** How much of the rain shows now (0..1, crossfading). */
  rainVis: number;
  /** The eerie calm (0..1): the post ripples fade in it. */
  eerieCalm: number;
  /** Bestia's bowl has food in it. */
  bowlHasFood: boolean;
  /** Bestia lies in the dock bed (its front rim is drawn over her). */
  bedOccupied: boolean;
  /** Pajkel's feet y: the campfire sorts in front of or behind him. */
  pajY: number;
  /** The trophy board stands on the shore. */
  trophyBoard?: boolean;
  /** The Old quarry has no dock posts. */
  quarry: boolean;
}

/**
 * The camp and the evening lights (slices 16, 23e, 27, 30, 40): the dock lantern and its glow, the camp items (tent, poles, bed, windsock, campfire with
 * sparks and smoke, the string lights, the grill and the smoker with their smoke), the ripples round the dock posts and the fireflies. Moved out of
 * LakeScene as it was; the scene owns the rules and the clock, this owns the pictures and the particles.
 */
export class CampView {
  readonly frame: CampFrame;
  // The pictures and layers are made by the add*() calls below, each at its own place in the scene's build.
  private lanternImg!: Phaser.GameObjects.Image;
  private lanternFx!: Phaser.GameObjects.Graphics;
  private postFx!: Phaser.GameObjects.Graphics;
  private fireflies!: Phaser.GameObjects.Graphics;
  private campFire!: Phaser.GameObjects.Image;
  private campTent!: Phaser.GameObjects.Image;
  private campPole!: Phaser.GameObjects.Image;
  /** The lights' second pole, standing where the tent's ridge pole would be while the tent is not owned. */
  private campPole2!: Phaser.GameObjects.Image;
  private campBed!: Phaser.GameObjects.Image;
  /** Bestia's food bowl by the car (slice 30): empty, or with kibble from the moment a treat goes in until she has eaten it. */
  private bowlImg!: Phaser.GameObjects.Image;
  /** The bed's front rim again, drawn over Bestia when she lies in it (slice 27). */
  private campBedFront!: Phaser.GameObjects.Image;
  private campSock!: Phaser.GameObjects.Image;
  /** Pajkel's grill and smoker (slice 40) and their smoke puffs. */
  private campGrill!: Phaser.GameObjects.Image;
  private campSmoker!: Phaser.GameObjects.Image;
  private kitchenSmoke: { x: number; y: number; age: number; life: number; seed: number; big: boolean }[] = [];
  private kitchenSmokeClock = 0;
  private campFx!: Phaser.GameObjects.Graphics;
  private campSparks: { x: number; y: number; age: number; life: number; vx: number }[] = [];
  private sparkClock = 0;
  /** Smoke puffs over the campfire and the clock for the next one (slice 27). */
  private campSmoke: { x: number; y: number; age: number; life: number; seed: number }[] = [];
  private smokeClock = 0;
  /** Only where the place has the new look (PlaceLook.softLight). */
  private night?: NightLight;
  private shadows?: Phaser.GameObjects.Graphics;

  /**
   * `addWorld` registers images for the day/night tint. `flies` is the scene's fixed firefly layout (filled after this is built; the view only reads
   * it when it draws). The view makes nothing here: equal depths draw in creation order, so the scene calls the add*() methods at the same places of
   * its build where the pictures used to be made.
   */
  constructor(
    private readonly spots: Spots,
    private readonly flies: readonly Firefly[],
    private readonly addWorld: (...imgs: Phaser.GameObjects.Image[]) => void,
    initial: CampFrame,
  ) {
    this.frame = initial;
  }

  /** The ripple layer round the dock posts. */
  addPostLayer(scene: Phaser.Scene): void {
    this.postFx = scene.add.graphics().setDepth(Z.postFx);
  }

  /** The dock lantern and the layer for its glow. */
  addLantern(scene: Phaser.Scene): void {
    this.lanternImg = scene.add.image(this.spots.lantern.x, this.spots.lantern.y, lanternKey(false)).setOrigin(0.5, 1).setDepth(Z.angler - 0.1).setVisible(false);
    this.lanternFx = scene.add.graphics().setDepth(Z.angler + 0.4);
  }

  /** The firefly layer. */
  addFireflyLayer(scene: Phaser.Scene): void {
    this.fireflies = scene.add.graphics().setDepth(Z.fireflies);
  }

  /** The camp's pictures (slice 23e): ground things sort by their feet's y, a hair behind the other shore things (Z.angler - 0.3 .. -0.2). */
  addCamp(scene: Phaser.Scene): void {
    const spots = this.spots;
    const campDepth = (feetY: number) => Z.angler - 0.3 + feetY / 10000;
    this.campTent = scene.add.image(spots.camp.tent.x - TENT_SIZE.w / 2, spots.camp.tent.y - TENT_SIZE.h, TEX.campTent).setOrigin(0, 0).setDepth(campDepth(spots.camp.tent.y)).setVisible(false);
    this.campPole = scene.add.image(spots.camp.pole.x, spots.camp.pole.y, TEX.campPole).setOrigin(0, 0).setDepth(campDepth(spots.camp.pole.y + POLE_SIZE.h)).setVisible(false);
    this.campPole2 = scene.add.image(spots.camp.tent.x - TENT_SIZE.w / 2 + TENT_ANCHOR.x - POLE_ANCHOR.x, spots.camp.tent.y - TENT_SIZE.h + TENT_ANCHOR.y - POLE_ANCHOR.y, TEX.campPole).setOrigin(0, 0).setDepth(campDepth(spots.camp.tent.y - TENT_SIZE.h + POLE_SIZE.h)).setVisible(false);
    this.campBed = scene.add.image(spots.camp.bed.x, spots.camp.bed.y, TEX.campBed).setOrigin(0, 0).setDepth(Z.dock + 0.5).setVisible(false); // on the dock slice 31: above the planks, under Bestia
    this.campSock = scene.add.image(spots.camp.sock.x, spots.camp.sock.y, windsockKey(0, 0)).setOrigin(SOCK_ORIGIN_X, 1).setFlipX(true).setDepth(campDepth(spots.camp.sock.y)).setVisible(false);
    this.campBedFront = scene.add.image(spots.camp.bed.x, spots.camp.bed.y, TEX.campBed).setOrigin(0, 0).setDepth(Z.angler + 0.3).setCrop(0, BED_FRONT_FROM, BED_SIZE.w, BED_SIZE.h - BED_FRONT_FROM).setVisible(false);
    // Her food bowl (slice 30): free and always there, on the grass by the car; sorted by its feet like the camp things.
    this.bowlImg = scene.add.image(spots.bowl.x, spots.bowl.y, TEX.bowl).setOrigin(0, 0).setDepth(campDepth(spots.bowl.y + BOWL_SIZE.h));
    this.addWorld(this.campTent, this.campPole, this.campPole2, this.campBed, this.campBedFront, this.campSock, this.bowlImg);
    this.campGrill = scene.add.image(spots.camp.grill.x, spots.camp.grill.y, grillKey(0)).setOrigin(0.5, 1).setDepth(campDepth(spots.camp.grill.y)).setVisible(false);
    this.campSmoker = scene.add.image(spots.camp.smoker.x, spots.camp.smoker.y, smokerKey(0)).setOrigin(0.5, 1).setDepth(campDepth(spots.camp.smoker.y)).setVisible(false);
    this.addWorld(this.campGrill, this.campSmoker);
    this.campFire = scene.add.image(spots.camp.fire.x, spots.camp.fire.y, campfireKey(0)).setOrigin(0.5, 1).setDepth(campDepth(spots.camp.fire.y)).setVisible(false);
    this.campFx = scene.add.graphics().setDepth(Z.angler - 0.15);
  }

  /** Lamps that light up what is near them, and shadows under the things on the shore. */
  addSoftLight(scene: Phaser.Scene, onWater: ((x: number, y: number) => boolean) | null): void {
    const { lantern, camp } = this.spots;
    this.night = new NightLight(scene, { lantern: { x: lantern.x, y: lantern.y - 6 }, fire: { x: camp.fire.x, y: camp.fire.y - 7 } }, onWater);
    this.shadows = scene.add.graphics().setDepth(Z.nearShore + 0.5);
  }

  /** A flat shadow under everything that stands on the shore now, a little to the right of its feet. */
  private drawShadows(): void {
    const g = this.shadows;
    if (!g) return;
    g.clear();
    const { camp, sign, trophy, bowl } = this.spots;
    const p = this.frame.player;
    const under = (x: number, y: number, half: number, on = true) => {
      if (!on) return;
      g.fillStyle(PAL.outline, 0.2);
      for (let k = -2; k <= 2; k++) {
        const w = Math.round(half * Math.sqrt(1 - (k / 3) ** 2));
        g.fillRect(Math.round(x) - w + 3, Math.round(y) + k, w * 2, 1);
      }
    };
    under(camp.tent.x, camp.tent.y, 23, hasCamp(p, 'tent'));
    under(camp.pole.x + POLE_ANCHOR.x, camp.pole.y + POLE_SIZE.h - 1, 6, hasCamp(p, 'lights'));
    under(camp.fire.x, camp.fire.y - 1, 11, hasCamp(p, 'campfire'));
    under(camp.grill.x, camp.grill.y - 1, 11, hasCamp(p, 'grill'));
    under(camp.smoker.x, camp.smoker.y - 1, 10, hasCamp(p, 'smoker'));
    under(camp.sock.x, camp.sock.y - 1, 6, hasCamp(p, 'windsock'));
    under(sign.x, sign.y - 1, 15);
    under(trophy.x, trophy.y - 1, 17, this.frame.trophyBoard);
    under(bowl.x + BOWL_SIZE.w / 2, bowl.y + BOWL_SIZE.h - 1, BOWL_SIZE.w / 2 + 1);
  }

  /** The dock lantern (owned with the night kit) and its warm, stepped glow from 20:00 to 05:00. */
  drawLantern(): void {
    const f = this.frame;
    const look = f.look;
    const own = hasNightKit(f.player);
    const glow = own ? lanternGlow(f.minute) : 0;
    const lanternImg = this.lanternImg;
    lanternImg.setVisible(own).setTexture(lanternKey(glow > 0.02));
    if (glow > 0.02) lanternImg.clearTint();
    else lanternImg.setTint(look.worldTint);
    const g = this.lanternFx;
    g.clear();
    this.drawShadows();
    const flicker = 1 + 0.05 * Math.sin(f.elapsed / 170) + 0.03 * Math.sin(f.elapsed / 61);
    this.night?.set('lantern', glow * flicker);
    if (glow <= 0.02) return;
    // Concentric flat ellipses, each a little brighter towards the middle: reads as pixel-art light.
    const rings = this.night ? 0 : 7;
    for (let i = 0; i < rings; i++) {
      const rx = (GLOW_RX * (rings - i)) / rings;
      const ry = rx * 0.8;
      g.fillStyle(GLOW_COLOR, 0.05 * glow * flicker);
      for (let y = -Math.floor(ry); y < ry; y += 2) {
        const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1) / ry) ** 2)));
        if (half > 0) g.fillRect(GLOW_CENTER.x - half, GLOW_CENTER.y + y, half * 2, 2);
      }
    }
    // The flame itself.
    const fx = this.spots.lantern.x - Math.floor(LANTERN_SIZE.w / 2) + LANTERN_FLAME.x;
    const fy = this.spots.lantern.y - LANTERN_SIZE.h + LANTERN_FLAME.y;
    g.fillStyle(PAL.gold, 0.25 * glow).fillRect(fx - 3, fy - 3, 7, 7);
  }

  /**
   * The camp items she owns (slice 23e): the tent, the pole and the bed are plain tinted sprites; the campfire flickers over 3 frames
   * and glows from 20:00 to 05:00 (the lantern's ramp) with a few rising sparks; the string lights are small coloured bulbs on a sagging
   * wire that shine at night; the windsock hangs limp, half or fully blown out by today's weather and flaps a little.
   */
  drawCamp(): void {
    const fr = this.frame;
    const look = fr.look;
    const deltaMs = fr.deltaMs;
    const p = fr.player;
    this.campTent.setVisible(hasCamp(p, 'tent'));
    this.campBed.setVisible(hasCamp(p, 'dogbed'));
    this.bowlImg.setTexture(fr.bowlHasFood ? TEX.bowlFull : TEX.bowl).setVisible(!fr.underground);
    this.campBedFront.setVisible(hasCamp(p, 'dogbed') && fr.bedOccupied);
    const lights = hasCamp(p, 'lights');
    this.campPole.setVisible(lights);
    this.campPole2.setVisible(lights && !hasCamp(p, 'tent'));
    const sock = hasCamp(p, 'windsock');
    this.campSock.setVisible(sock);
    const g = this.campFx;
    g.clear();
    const glow = lanternGlow(fr.minute);

    if (sock) {
      const level = windsockLevel(fr.weatherId);
      const period = [1100, 520, 260][level];
      this.campSock.setTexture(windsockKey(level, (Math.floor(fr.elapsed / period) % 2) as 0 | 1));
    }

    if (hasCamp(p, 'campfire')) {
      // Slice 27: rain damps it (a low flame, a duller picture, half the light, lots of smoke); a dry dusk or night flickers livelier.
      const fx = campfireLook(fr.rainVis, glow);
      let frame = Math.floor(fr.elapsed / 130 + Math.sin(fr.elapsed / 900) * 1.5);
      if (fx.lowFlame > 0 && ((Math.floor(fr.elapsed / 130) * 2654435761) >>> 0) % 100 < fx.lowFlame * 100) frame = CAMPFIRE_FRAMES - 1; // frame 2 is the low flame
      // Sorted by feet like everything on the grass: the fire is in front of Pajkel when he stands behind it (feet above its own).
      this.campFire.setDepth(fr.pajY < this.spots.camp.fire.y ? Z.angler + 0.6 : Z.angler - 0.3 + this.spots.camp.fire.y / 10000);
      this.campFire.setVisible(true).setTexture(campfireKey(((frame % CAMPFIRE_FRAMES) + CAMPFIRE_FRAMES) % CAMPFIRE_FRAMES));
      // The logs go dark with the evening like everything else; the fire itself does not (the tint fades to white as the glow rises).
      this.campFire.setTint(lerpColor(lerpColor(look.worldTint, 0xffffff, Math.max(glow, 0.35)), 0x8c929c, fx.damp));
      const cx = this.spots.camp.fire.x - CAMPFIRE_SIZE.w / 2 + CAMPFIRE_FLAME.x;
      const cy = this.spots.camp.fire.y - CAMPFIRE_SIZE.h + CAMPFIRE_FLAME.y;
      this.drawSmoke(g, deltaMs, cx, cy, fx.smokeEveryMs, look);
      if (glow <= 0.02) this.night?.set('fire', 0);
      else {
        // The flicker: two quick waves plus a slow swell, and now and then a brighter lick of flame.
        const lick = Math.max(0, Math.sin(fr.elapsed / 770) * Math.sin(fr.elapsed / 310)) ** 3;
        const flicker = 1 + fx.flicker * (0.7 * Math.sin(fr.elapsed / 110) + 0.4 * Math.sin(fr.elapsed / 47) + 1.2 * lick);
        this.night?.set('fire', glow * fx.glow * (0.9 + 0.1 * flicker));
        const rings = this.night ? 0 : 6;
        for (let i = 0; i < rings; i++) {
          const rx = (54 * flicker * (rings - i)) / rings;
          const ry = rx * 0.7;
          g.fillStyle(GLOW_COLOR, 0.085 * glow * fx.glow);
          for (let y = -Math.floor(ry); y < ry; y += 2) {
            const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1) / ry) ** 2)));
            if (half > 0) g.fillRect(cx - half, cy + 2 + y, half * 2, 2);
          }
        }
        g.fillStyle(PAL.gold, 0.2 * glow * fx.glow).fillRect(cx - 4, cy - 3, 9, 8);
      }
      // A spark now and then rises from the flames and fades (more at dusk and night, hardly any in the rain).
      this.sparkClock += deltaMs;
      if (this.sparkClock > fx.sparkEveryMs) {
        this.sparkClock = 0;
        if (this.campSparks.length < 5) this.campSparks.push({ x: cx + (Math.random() - 0.5) * 6, y: cy - 4, age: 0, life: 900 + Math.random() * 600, vx: (Math.random() - 0.5) * 8 });
      }
      this.campSparks = this.campSparks.filter((s) => (s.age += deltaMs) < s.life);
      for (const s of this.campSparks) {
        const t = s.age / s.life;
        g.fillStyle(t < 0.5 ? PAL.gold : PAL.redLight, 1 - t).fillRect(Math.round(s.x + s.vx * t), Math.round(s.y - 22 * t), 1, 1);
      }
    } else {
      this.campFire.setVisible(false);
      this.campSparks = [];
      this.campSmoke = [];
    }

    this.night?.drawWater(fr.elapsed);
    this.drawTentGlow(g, tentGlow(hasCamp(p, 'tent'), glow, fr.rainVis));
    this.drawKitchen(g, look, glow, deltaMs);

    if (lights) {
      // The wire from the tent's ridge pole to the pole: a shallow sag, a bulb every ~9 px.
      const ax = this.spots.camp.tent.x - TENT_SIZE.w / 2 + TENT_ANCHOR.x;
      const ay = this.spots.camp.tent.y - TENT_SIZE.h + TENT_ANCHOR.y;
      const bx = this.spots.camp.pole.x + POLE_ANCHOR.x;
      const by = this.spots.camp.pole.y + POLE_ANCHOR.y;
      const sag = 3;
      const wireY = (x: number) => {
        const t = (x - ax) / (bx - ax);
        return Math.round(ay + (by - ay) * t + sag * 4 * t * (1 - t));
      };
      g.fillStyle(multiply(PAL.outline, look.worldTint), 1);
      for (let x = ax; x <= bx; x++) g.fillRect(x, wireY(x), 1, 1);
      const n = 7;
      for (let i = 1; i <= n; i++) {
        const x = Math.round(ax + ((bx - ax) * i) / (n + 1));
        const y = wireY(x) + 2; // the bulb hangs from a 1 px socket under the wire
        const col = LIGHT_BULBS[i % LIGHT_BULBS.length];
        // A gentle twinkle: each bulb dips now and then, out of step with its neighbours.
        const tw = 0.82 + 0.18 * Math.sin(fr.elapsed / 380 + i * 1.9);
        if (glow > 0.02) {
          g.fillStyle(col, 0.14 * glow * tw).fillRect(x - 4, y - 3, 10, 10);
          g.fillStyle(col, 0.18 * glow * tw).fillRect(x - 2, y - 2, 6, 7);
          g.fillStyle(PAL.outline, 1).fillRect(x, y - 1, 2, 1);
          g.fillStyle(col, 1).fillRect(x, y, 2, 3);
          g.fillStyle(PAL.white, 0.75 * glow * tw).fillRect(x, y, 1, 1);
        } else {
          g.fillStyle(multiply(PAL.outline, look.worldTint), 1).fillRect(x, y - 1, 2, 1);
          g.fillStyle(multiply(col, look.worldTint), 1).fillRect(x, y, 2, 3);
        }
      }
    }
  }

  /**
   * The grill and the smoker (slice 40). The grill's coals glow and a thin smoke rises while a dish cooks (a warm halo at dusk and night); the
   * smoker's firebox and window glow and grey smoke puffs from its chimney while it has fish in it. Cold ones are plain, tinted like the world.
   */
  private drawKitchen(g: Phaser.GameObjects.Graphics, look: DayLook, glow: number, deltaMs: number): void {
    const fr = this.frame;
    const p = fr.player;
    const flick = Math.floor(fr.elapsed / 170 + Math.sin(fr.elapsed / 700) * 1.2);
    const lit = (m: CookMethod) => hasCamp(p, m) && jobsOn(p, m).length > 0;
    const sp = this.spots.camp;
    const showGrill = hasCamp(p, 'grill');
    const showSmoker = hasCamp(p, 'smoker');
    const grillLit = lit('grill');
    const smokerLit = lit('smoker');
    this.campGrill.setVisible(showGrill).setTexture(grillKey(grillLit ? 1 + (((flick % 2) + 2) % 2) : 0));
    this.campSmoker.setVisible(showSmoker).setTexture(smokerKey(smokerLit ? 1 + (((flick % 2) + 2) % 2) : 0));
    // The glowing parts stay bright at dusk and night; the wood goes dark with the world.
    this.campGrill.setTint(grillLit ? lerpColor(look.worldTint, 0xffffff, Math.max(glow, 0.3)) : look.worldTint);
    this.campSmoker.setTint(smokerLit ? lerpColor(look.worldTint, 0xffffff, Math.max(glow, 0.25)) : look.worldTint);
    const halo = (cx: number, cy: number, r: number, strength: number) => {
      for (let i = 0; i < 4; i++) {
        const rx = (r * (4 - i)) / 4;
        const ry = rx * 0.6;
        g.fillStyle(GLOW_COLOR, 0.07 * strength);
        for (let y = -Math.floor(ry); y < ry; y += 2) {
          const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1) / ry) ** 2)));
          if (half > 0) g.fillRect(cx - half, cy + y, half * 2, 2);
        }
      }
    };
    const gx = sp.grill.x - GRILL_SIZE.w / 2 + GRILL_COALS.x;
    const gy = sp.grill.y - GRILL_SIZE.h + GRILL_COALS.y;
    const sx = sp.smoker.x - SMOKER_SIZE.w / 2 + SMOKER_FIREBOX.x;
    const sy = sp.smoker.y - SMOKER_SIZE.h + SMOKER_FIREBOX.y;
    const cx = sp.smoker.x - SMOKER_SIZE.w / 2 + SMOKER_CHIMNEY.x;
    const cy = sp.smoker.y - SMOKER_SIZE.h + SMOKER_CHIMNEY.y;
    if (grillLit) {
      const k = 0.5 + 0.5 * Math.min(1, glow * 1.5 + 0.3);
      halo(gx, gy + 2, 26, k);
      g.fillStyle(PAL.gold, 0.25 * k).fillRect(gx - 5, gy - 1, 11, 4);
    }
    if (smokerLit) {
      const k = 0.4 + 0.6 * Math.min(1, glow * 1.5 + 0.2);
      halo(sx, sy + 1, 22, k);
      g.fillStyle(PAL.redLight, 0.22 * k).fillRect(sx - 4, sy - 1, 9, 3);
    }
    // Smoke: the grill a thin wisp, the smoker bigger grey puffs from its chimney.
    this.kitchenSmokeClock += deltaMs;
    if (this.kitchenSmokeClock > 650) {
      this.kitchenSmokeClock = 0;
      if (this.kitchenSmoke.length < 16) {
        if (grillLit) this.kitchenSmoke.push({ x: gx + (Math.random() - 0.5) * 5, y: gy - 6, age: 0, life: 1700 + Math.random() * 700, seed: Math.random() * 6, big: false });
        if (smokerLit) this.kitchenSmoke.push({ x: cx + (Math.random() - 0.5) * 3, y: cy - 1, age: 0, life: 2600 + Math.random() * 900, seed: Math.random() * 6, big: true });
      }
    }
    this.kitchenSmoke = this.kitchenSmoke.filter((q) => (q.age += deltaMs) < q.life);
    const col = lerpColor(0xc4c8d0, look.worldTint, 0.35);
    for (const q of this.kitchenSmoke) {
      const t = q.age / q.life;
      const size = (q.big ? 4 : 2) + Math.floor(t * (q.big ? 5 : 3));
      const x = Math.round(q.x + Math.sin(t * 4 + q.seed) * 2 + t * (q.big ? 9 : 5));
      const y = Math.round(q.y - (q.big ? 44 : 30) * t);
      g.fillStyle(col, (q.big ? 0.6 : 0.4) * (1 - t) * Math.min(1, t * 8)).fillRect(x - Math.floor(size / 2), y - Math.floor(size / 2), size, size);
    }
  }

  /** Puffs of grey smoke that rise from the campfire, drift a little and fade (slice 27). `every` ms apart. */
  private drawSmoke(g: Phaser.GameObjects.Graphics, deltaMs: number, cx: number, cy: number, every: number, look: DayLook): void {
    this.smokeClock += deltaMs;
    if (this.smokeClock > every) {
      this.smokeClock = 0;
      if (this.campSmoke.length < 12) this.campSmoke.push({ x: cx + (Math.random() - 0.5) * 4, y: cy - 6, age: 0, life: 2200 + Math.random() * 900, seed: Math.random() * 6 });
    }
    this.campSmoke = this.campSmoke.filter((s) => (s.age += deltaMs) < s.life);
    const col = lerpColor(0xc4c8d0, look.worldTint, 0.35);
    for (const s of this.campSmoke) {
      const t = s.age / s.life;
      const size = 3 + Math.floor(t * 4);
      const x = Math.round(s.x + Math.sin(t * 4 + s.seed) * 2.5 + t * 7);
      const y = Math.round(s.y - 40 * t);
      g.fillStyle(col, 0.5 * (1 - t) * Math.min(1, t * 8)).fillRect(x - Math.floor(size / 2), y - Math.floor(size / 2), size, size);
    }
  }

  /** A soft, even warm glow from inside the tent (slice 27): the cloth is lit, the doorway glows and a faint halo spills on the grass. */
  private drawTentGlow(g: Phaser.GameObjects.Graphics, tg: number): void {
    if (tg <= 0.02) return;
    const wx = this.spots.camp.tent.x - TENT_SIZE.w / 2;
    const wy = this.spots.camp.tent.y - TENT_SIZE.h;
    const breath = 0.94 + 0.06 * Math.sin(this.frame.elapsed / 1300);
    // The halo on the grass first (under the cloth's glow): wide, very faint rings round the doorway.
    const hx = wx + TENT_DOOR.cx;
    const hy = wy + TENT_DOOR.bottom - 3;
    for (let i = 0; i < 4; i++) {
      const rx = (30 * (4 - i)) / 4;
      const ry = rx * 0.4;
      g.fillStyle(GLOW_COLOR, 0.05 * tg * breath);
      for (let y = -Math.floor(ry); y < ry; y += 2) {
        const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1) / ry) ** 2)));
        if (half > 0) g.fillRect(hx - half, hy + y, half * 2, 2);
      }
    }
    // The cloth, lit from within: every row of the tent's triangle gets a wash of warm light (stronger lower down, near the lamp).
    for (let y = TENT_APEX + 2; y < TENT_DOOR.bottom; y++) {
      const hw = Math.round(((y - TENT_APEX) * 19) / (TENT_DOOR.bottom + 1 - TENT_APEX)) - 1;
      if (hw > 0) g.fillStyle(0xffc060, (0.06 + 0.14 * ((y - TENT_APEX) / 31)) * tg * breath).fillRect(wx + TENT_DOOR.cx - hw, wy + y, hw * 2 + 1, 1);
    }
    // The doorway: the dark triangle becomes a warm amber one, brightest in the middle.
    for (let y = TENT_DOOR.top; y <= TENT_DOOR.bottom; y++) {
      const dw = tentDoorHalf(y);
      g.fillStyle(0xffb347, 0.62 * tg * breath).fillRect(wx + TENT_DOOR.cx - dw, wy + y, dw * 2 + 1, 1);
      if (dw >= 2) g.fillStyle(0xffe6a0, 0.4 * tg * breath).fillRect(wx + TENT_DOOR.cx - Math.floor(dw / 2), wy + y, dw + 1, 1);
    }
  }

  /** Ripples round the dock posts; the quarry shelf has no posts. */
  drawPosts(): void {
    const fr = this.frame;
    const g = this.postFx;
    g.clear();
    const t = fr.elapsed / 1000;
    const color = multiply(PAL.foam, fr.look.waterTint);
    if (fr.quarry) return; // the shelf has no posts to ripple around
    for (let i = 0; i < POST_BASES.length; i++) {
      const [x, base] = POST_BASES[i];
      for (let k = 0; k < 2; k++) {
        const p = (t * 0.55 + i * 0.27 + k * 0.5) % 1;
        pixelEllipse(g, x, base, 3 + p * 6, 1 + p * 2, color, (1 - p) * 0.75 * (1 - 0.6 * fr.eerieCalm));
      }
    }
  }

  drawFireflies(): void {
    const fr = this.frame;
    const look = fr.look;
    const g = this.fireflies;
    g.clear();
    if (look.fireflyAlpha < 0.03) return;
    const t = fr.elapsed / 1000;
    for (const f of this.flies) {
      const blink = Math.pow(Math.max(0, Math.sin(t * f.blink + f.phase)), 0.6);
      const a = look.fireflyAlpha * blink;
      if (a < 0.05) continue;
      const x = Math.round(f.x + Math.sin(t * f.sx + f.phase) * f.ax);
      const y = Math.round(f.y + Math.sin(t * f.sy + f.phase * 2) * f.ay);
      g.fillStyle(PAL.fireflyGlow, a * 0.18).fillRect(x - 2, y - 2, 5, 5);
      g.fillStyle(PAL.fireflyGlow, a * 0.4).fillRect(x - 1, y - 1, 3, 3);
      g.fillStyle(PAL.firefly, a).fillRect(x, y, 2, 2);
    }
  }
}
