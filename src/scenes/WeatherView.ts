import Phaser from 'phaser';
import { PAL } from '../art/palette';
import { lerpColor, moonArc, sunArc, type DayLook } from '../art/dayCycle';
import { FAR_SHORE_Y, H, SHORE_Y, W } from '../art/layout';
import { onQuarryWater } from '../art/quarryArt';
import { cottageWindow, onOpenWater, RIVER_ROCKS, ROPE_FAR } from '../art/riverArt';
import { glintAlpha, makeGlints, makeStreaks, ropePixels, ropePoints, ropeSway, rockFoam, spitFoam, streakAt, streakSegments, type RiffleGlint, type Streak } from '../art/riverFx';
import { daylight } from '../core/clock';
import { noonLook } from '../core/eerie';
import { fogStrength } from '../core/daily/weather';
import type { WeatherId } from '../core/data/weather';
import { hash01, multiply, pixelEllipse } from './fxMath';
import { Z } from './layers';

/** How many glints the sun or moon spreads over the water. */
export const GLINT_N = 130;
const EERIE_GREEN = 0x1e4a2c; // dark murky green: darkens and greens the water rather than brightening it

/** A twinkling sparkle on the water (the scene rolls the fixed layout once). */
export interface Sparkle {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

/** The fixed random layout of the water's glitter; the scene fills it after the view is built, the view only reads it when it draws. */
export interface WaterLayout {
  sparkles: readonly Sparkle[];
  glintSpeed: readonly number[];
  glintPhase: readonly number[];
}

/**
 * What the water, weather and eerie layers need to know this frame. One object the scene fills in place each frame (no allocation per frame); the
 * view never reaches back into the scene. The `*Vis` numbers are how much of that weather shows now (0..1, crossfading between two weathers).
 */
export interface WeatherFrame {
  look: DayLook;
  /** Scene ms since it opened. */
  elapsed: number;
  /** Game clock minute of the day. */
  minute: number;
  /** The place's picture set: the river and the quarry have their own water. */
  background: 'lake' | 'river' | 'quarry' | 'sea' | 'pond' | 'cave';
  /** The settled (or incoming) weather, and how far its crossfade is (1 = settled). */
  weatherId: WeatherId | undefined;
  weatherBlend: number;
  rainVis: number;
  /** In the Christmas season rain falls as snow (the scene's snow layer draws it), so no streaks. */
  snowy?: boolean;
  fogVis: number;
  windyVis: number;
  /** How much of the sun, moon and stars shows through the weather. */
  skyClear: number;
  eerieCalm: number;
  eerieTint: number;
  /** The Ironjaw's noon window, 0..1. */
  noonK: number;
  /** Drift clock of the water dashes (runs slower while the lake is still). */
  driftT: number;
  /** How fast the river runs now (1 in normal weather). */
  riverFlowRate: number;
  /** The Ferryman's creak: how far the ring has spread (0 = none) and the rope's extra sway. */
  ferryProgress: number;
  ferrySway: number;
}

/** What the quarry's own layers (the shadows, the noon ring, the shimmer) need from the water pass, called at the point where they are drawn. */
export type UnderWaterHook = (t: number, lightLevel: number, still: number, rainVis: number, sparkleColor: number) => void;

/**
 * The lake's moving surface and the weather over it (slices 23b, 25b, 35e): sparkles, drifting dashes, rain rings, the sun/moon glitter, the river's foam
 * and ferry rope, the noon and eerie washes, falling rain and the fog. Moved out of LakeScene as it was; the scene keeps the weather crossfade and the
 * eerie easing (their rules) and hands the numbers in each frame.
 */
export class WeatherView {
  readonly frame: WeatherFrame;
  /** True at the river: the foam, glints and rope are drawn. */
  readonly hasRiver: boolean;
  private readonly waterFx: Phaser.GameObjects.Graphics;
  private readonly eerieFx: Phaser.GameObjects.Graphics;
  /** The river's moving pictures (slice 25b): foam streaks, riffle glints, white water behind rocks, and the ferry rope. */
  private readonly riverFx?: Phaser.GameObjects.Graphics;
  private readonly ropeFx?: Phaser.GameObjects.Graphics;
  private readonly fogFx: Phaser.GameObjects.Graphics;
  private readonly weatherFxG: Phaser.GameObjects.Graphics;
  private readonly riverStreaks: Streak[] = [];
  private readonly riverGlints: RiffleGlint[] = [];
  /** The river's flow clock: real time scaled by the weather, so a rain shower speeds the streaks up without a jump. */
  private riverFlowT = 0;
  private riverLastT = 0;

  /** Makes the layers in the order the scene's water stack needs (equal depths draw in creation order). */
  constructor(scene: Phaser.Scene, river: boolean, private readonly layout: WaterLayout, initial: WeatherFrame) {
    this.frame = initial;
    this.hasRiver = river;
    this.waterFx = scene.add.graphics().setDepth(Z.waterFx);
    this.eerieFx = scene.add.graphics().setDepth(Z.waterFx + 0.5);
    if (river) {
      this.riverFx = scene.add.graphics().setDepth(Z.waterFx + 0.2);
      this.ropeFx = scene.add.graphics().setDepth(Z.posts + 0.2);
      this.riverStreaks = makeStreaks();
      this.riverGlints = makeGlints();
    }
    // Weather (slice 23b): fog over the water and far shore, and the rain over the whole scene (under the UI).
    this.fogFx = scene.add.graphics().setDepth(Z.waterDecor + 0.5);
    this.weatherFxG = scene.add.graphics().setDepth(Z.fireflies + 0.5);
  }

  /** Sparkles, drifting dashes and the sun/moon glint on the water. `underWater` draws the quarry's own layers between the rain rings and the glitter. */
  drawWaterFx(underWater: UnderWaterHook): void {
    const f = this.frame;
    const look = f.look;
    const g = this.waterFx;
    g.clear();
    if (f.background === 'pond') return; // frozen over (slice 60): no sparkles, ripples or glitter
    const t = f.elapsed / 1000;
    const sparkleColor = lerpColor(PAL.foam, look.skyBottom, 0.35);
    const lightLevel = Math.min(1, 0.35 + look.sunAlpha * 0.65 + look.moonAlpha * 0.25);
    // The Pale One's window: the lake goes still (fewer, fainter sparkles, slow dashes, quiet glints).
    const calm = f.eerieCalm;
    const still = 1 - 0.85 * calm;

    for (const sp of this.layout.sparkles) {
      const v = Math.sin(t * sp.speed + sp.phase);
      if (v < 0.55 + 0.35 * calm) continue;
      const a = (v - 0.55 - 0.35 * calm) / (0.45 - 0.35 * calm);
      g.fillStyle(sparkleColor, a * 0.85 * lightLevel * still).fillRect(sp.x, sp.y, a > 0.7 ? 2 : 1, 1);
    }

    // Drifting dashes (a windy day: more of them, and faster).
    const windy = f.windyVis;
    g.fillStyle(sparkleColor, (0.22 + 0.08 * windy) * lightLevel * still);
    for (let i = 0; i < (f.background === 'river' ? 0 : f.background === 'quarry' ? Math.round(2 + 10 * windy) : Math.round(12 + 14 * windy)); i++) {
      const y = FAR_SHORE_Y + 14 + ((i * 97) % (SHORE_Y - FAR_SHORE_Y - 40));
      const speed = 4 + (i % 3) * 3;
      const x = ((i * 53 + f.driftT * speed * (1 + 1.6 * windy)) % (W + 40)) - 20;
      g.fillRect(Math.round(x), y, 5 + (i % 4) * 3, 1);
    }

    const rainVis = f.rainVis;
    if (rainVis > 0) this.drawRainRipples(g, sparkleColor, lightLevel, still * rainVis);
    // The quarry's clear water: slow shimmer bands, fewer in rain, fog and wind (the surface is broken up) and none in the still calm.
    underWater(t, lightLevel, still, rainVis, sparkleColor);

    // Glitter under whichever body is up: short twinkling sparkles, densest at the horizon.
    const sun = sunArc(f.minute);
    const moon = moonArc(f.minute);
    const sunStr = look.sunAlpha * (sun.up ? 1 : 0);
    const moonStr = look.moonAlpha * (moon.up ? 1 : 0);
    const useSun = sunStr >= moonStr;
    const body = useSun ? sun : moon;
    const strength = (useSun ? sunStr : moonStr * 0.95) * (0.7 + 0.3 * Math.min(1, body.height * 1.6)) * still * f.skyClear;
    if (strength < 0.04) return;
    const cx = body.x * W;
    const color = useSun ? lerpColor(0xfff3b4, look.skyBottom, 0.3) : 0xc4d4ff;
    const depthPx = (SHORE_Y - FAR_SHORE_Y) / 3;
    for (let i = 0; i < GLINT_N; i++) {
      const w = t * this.layout.glintSpeed[i] + this.layout.glintPhase[i];
      const v = Math.sin(w);
      if (v < 0.2) continue;
      const cyc = Math.floor(w / Math.PI);
      const r1 = hash01(i * 7.1 + cyc * 13.7);
      const r2 = hash01(i * 3.3 + cyc * 5.9 + 1);
      const r3 = hash01(i * 1.7 + cyc * 9.1 + 2);
      const u = Math.pow(r1, 1.3);
      const y = FAR_SHORE_Y + 5 + u * depthPx;
      const x = cx + (r2 - 0.5) * 2 * (4 + u * 28);
      const len = 1 + Math.floor(r3 * 3);
      // At the river the glitter stays on open water: not over the far bank and the farmstead, the point, the hut or the gravel.
      if (f.background === 'river' && !(onOpenWater(Math.round(x), Math.round(y)) && onOpenWater(Math.round(x) + len, Math.round(y)))) continue;
      if (f.background === 'quarry' && !(onQuarryWater(Math.round(x), Math.round(y)) && onQuarryWater(Math.round(x) + len, Math.round(y)))) continue;
      g.fillStyle(color, v * strength * (1 - u * 0.7)).fillRect(Math.round(x), Math.round(y), len, 1);
    }
  }

  /** The river's moving water (slice 25b): foam streaks along the bend, riffle glints, white water behind the rocks, and the ferry rope. A few dozen rects a frame. */
  drawRiverFx(): void {
    const f = this.frame;
    const look = f.look;
    const g = this.riverFx!;
    const rg = this.ropeFx!;
    g.clear();
    rg.clear();
    const t = f.elapsed / 1000;
    const calm = f.eerieCalm;
    const still = 1 - 0.85 * calm;
    const lightLevel = Math.min(1, 0.4 + look.sunAlpha * 0.6 + look.moonAlpha * 0.25);
    const foam = multiply(PAL.foam, look.waterTint);
    // Streaks drift along the bend, ~1.6x faster in rain; the flow clock keeps its phase when the weather changes.
    const dt = Math.max(0, f.elapsed - this.riverLastT) / 1000;
    this.riverLastT = f.elapsed;
    this.riverFlowT += dt * f.riverFlowRate;
    for (const s of this.riverStreaks) {
      const d = streakAt(s, this.riverFlowT, 1);
      if (!d) continue;
      g.fillStyle(foam, d.alpha * lightLevel * still);
      for (const seg of streakSegments(d)) g.fillRect(seg.x, seg.y, seg.w, d.thick ? 2 : 1);
    }
    // The riffle's standing-wave glints flicker in place.
    const glintColor = lerpColor(multiply(PAL.shallow3, look.waterTint), foam, 0.5);
    for (const gl of this.riverGlints) {
      const a = glintAlpha(gl, t);
      if (a > 0) g.fillStyle(glintColor, a * 0.8 * lightLevel * still).fillRect(gl.x, gl.y, gl.w, 1);
    }
    // The far cottage's window glows warmly after dusk.
    const glow = Math.min(1, look.fireflyAlpha * 1.6);
    if (glow > 0.05) {
      const w = cottageWindow();
      g.fillStyle(0xffc866, 0.22 * glow).fillRect(w.x - 2, w.y - 2, w.w + 4, w.h + 4);
      g.fillStyle(0xffd98a, 0.9 * glow).fillRect(w.x, w.y, w.w, w.h);
    }
    // White water where the current meets the point's nose.
    for (const sf of spitFoam(t)) g.fillStyle(foam, Math.max(0, sf.alpha) * lightLevel * still).fillRect(sf.x, sf.y, sf.w, 1);
    // White water behind the boulders in the water.
    for (const rock of RIVER_ROCKS) {
      for (const rf of rockFoam(rock, t)) g.fillStyle(foam, rf.alpha * lightLevel * still).fillRect(rf.x, rf.y, rf.w, 1);
    }
    // The Ferryman's creak: a soft ripple ring spreads round the far post while the rope creaks by itself.
    if (f.ferryProgress > 0) {
      const p = f.ferryProgress;
      for (const k of [0, 0.3]) {
        const q = p - k;
        if (q <= 0) continue;
        g.lineStyle(1, foam, Math.max(0, 0.7 * (1 - q)) * lightLevel).strokeEllipse(ROPE_FAR.x, ROPE_FAR.y + 4, 6 + q * 26, 2 + q * 8);
      }
    }
    // The ferry rope: pixel-stepped, tinted by the day, swaying more when it is windy.
    const pts = ropePoints(ropeSway(t, f.windyVis) + f.ferrySway);
    const ropeCol = multiply(PAL.sand, look.worldTint);
    const shadow = multiply(PAL.woodDark, look.worldTint);
    // A pixel line, not a box per segment (boxes filled whole diagonals and made the far end look fat): 2 px near us, 1 px far away.
    for (const p of ropePixels(pts)) {
      rg.fillStyle(shadow, 0.5).fillRect(p.x + 1, p.y, p.size, p.size);
      rg.fillStyle(ropeCol, 1).fillRect(p.x, p.y, p.size, p.size);
    }
  }

  /** Rain rings on the lake: a fixed set of slots that each bloom and fade, in a new spot every round (no state). */
  private drawRainRipples(g: Phaser.GameObjects.Graphics, color: number, lightLevel: number, still: number): void {
    const f = this.frame;
    const t = f.elapsed / 1000;
    const span = SHORE_Y - FAR_SHORE_Y - 40;
    for (let i = 0; i < 16; i++) {
      const len = 1.5 + hash01(i * 2.3) * 0.9;
      const u = t / len + hash01(i * 5.1);
      const cyc = Math.floor(u);
      const p = u - cyc;
      const depth = Math.pow(hash01(i * 9.7 + cyc * 3.3), 0.8);
      const x = 8 + hash01(i * 1.9 + cyc * 7.7 + 4) * (W - 16);
      const y = FAR_SHORE_Y + 12 + depth * span;
      const k = 0.5 + depth * 0.8;
      if (f.background === 'river' && !onOpenWater(Math.round(x), Math.round(y), 8)) continue;
      if (f.background === 'quarry' && !onQuarryWater(Math.round(x), Math.round(y), 8)) continue;
      pixelEllipse(g, Math.round(x), Math.round(y), (1 + p * 5) * k, (0.5 + p * 1.6) * k, color, (1 - p) * 0.95 * Math.max(0.5, lightLevel) * still);
    }
  }

  /** Weather over the lake (slice 23b): falling rain streaks, and the morning fog that thins out by 10:00. Both are skipped by the eerie night. */
  drawWeather(): void {
    const f = this.frame;
    const look = f.look;
    const id = f.weatherId;
    const rg = this.weatherFxG;
    const fg = this.fogFx;
    rg.clear();
    fg.clear();
    const t = f.elapsed / 1000;
    const calmLeft = 1 - f.eerieCalm;
    const rainVis = f.rainVis;
    const fogVis = f.fogVis;
    if (!id && f.weatherBlend >= 1) return;
    if (rainVis > 0 && !f.snowy) {
      const color = multiply(0xcfe3f2, look.worldTint);
      rg.fillStyle(color, 0.65 * calmLeft * rainVis);
      for (let i = 0; i < 70; i++) {
        const speed = 230 + hash01(i * 3.7) * 110;
        const y = ((t * speed + hash01(i * 7.7) * (H + 30)) % (H + 30)) - 12;
        const x = Math.round(hash01(i * 2.9) * (W + 20) - y * 0.12);
        rg.fillRect(x, Math.round(y), 1, 3);
        rg.fillRect(x - 1, Math.round(y) + 3, 1, 2);
      }
    }
    if (fogVis > 0) {
      // Full until 08:30, thinning to a mist by 10:00 that stays all the fog hour; a faint mist by night (balance A2); hidden in the Pale One's window.
      const strength = fogStrength(f.minute) * Math.max(0.4, daylight(f.minute)) * calmLeft * fogVis;
      if (strength < 0.01) return;
      const top = FAR_SHORE_Y - 52;
      const bands = 24;
      const bandH = Math.ceil((SHORE_Y - top) / bands);
      const color = multiply(0xf4f7f8, look.worldTint);
      for (let i = 0; i < bands; i++) {
        const u = i / (bands - 1);
        // Thickest over the far bank (it fades in over the first bands so there is no hard top edge), thinner toward the near water,
        // but still a clear milk over the whole lake (balance A2: the old one was too faint to see against the grey-blue water).
        const a = 1.0 * strength * Math.min(1, 0.35 + u * 6) * (1 - 0.45 * u);
        fg.fillStyle(color, a).fillRect(0, top + i * bandH, W, bandH);
      }
      // A few slow wisps on top.
      for (let i = 0; i < 6; i++) {
        const w = 90 + hash01(i * 4.1) * 80;
        const x = ((hash01(i * 1.3) * (W + w) + t * (3 + (i % 3) * 2)) % (W + w)) - w;
        const y = FAR_SHORE_Y + 8 + hash01(i * 8.9) * (SHORE_Y - FAR_SHORE_Y - 90);
        fg.fillStyle(color, 0.28 * strength).fillRect(Math.round(x), Math.round(y), Math.round(w), 7);
      }
    }
  }

  /** The sickly green wash over the water: faint in the Pale One's window, stronger (and slowly pulsing) while it fights. */
  drawEerie(): void {
    const f = this.frame;
    const g = this.eerieFx;
    g.clear();
    // The noon window: the whole water a step brighter (a pale wash, a touch livelier in the middle of the day).
    if (f.noonK > 0.004) g.fillStyle(0xffffff, noonLook(f.noonK).brighten).fillRect(0, FAR_SHORE_Y, W, SHORE_Y - FAR_SHORE_Y + 4);
    if (f.eerieTint < 0.004) return;
    const pulse = 1 + 0.12 * Math.sin(f.elapsed / 900);
    g.fillStyle(EERIE_GREEN, Math.min(1, f.eerieTint * pulse)).fillRect(0, FAR_SHORE_Y, W, SHORE_Y - FAR_SHORE_Y + 4);
  }
}
