import Phaser from 'phaser';
import type { SfxName } from '../audio/sound';
import { W } from '../art/layout';
import { EYE, FC, eyeRuns, scaleSprite } from '../art/finaleArt';
import { Raster } from '../art/raster';
import { addRaster } from '../art/textures';
import { FINALE, finaleFrame, reliefFlat, type FinaleFrame } from '../core/finale';
import { MOMENT_TUNING } from '../core/data/moments';
import { hash01, pixelEllipse } from './fxMath';
import { Z } from './layers';

/**
 * The finale of the story (slice 51f, S5 "In Waves"): the sea goes flat and silent, a huge pale eye opens far out and looks at her, one slow wave rolls in to the pier and leaves a
 * shining scale on the planks. The timeline is pure (`core/finale.ts`) and the eye's pixels too (`art/finaleArt.ts`); this class draws them, keeps the little state a tap needs, and reports
 * back through hooks. The scene owns the cards, the pendant and the story's bookkeeping. One run at a time.
 */

export interface FinaleHooks {
  sfx(name: SfxName): void;
  /** Pajkel's bubble. */
  say(): void;
  /** The shine was tapped and its burst played: open the cards. */
  tapped(): void;
  /** The sea is itself again (the relief is over). */
  finished(): void;
}

type Stage = 'idle' | 'run' | 'cards' | 'relief';

/** Where the shine lies on the planks (game px) and its tap box. */
export const SHINE_AT = { x: 178, y: 408 } as const;
/** Where the wave stops: the planks' far end, under Alex (the dock's top edge, y 358). */
const WAVE_Y = { from: 264, to: 372 } as const;
const TAP_BURST_MS = 800;
const SCALE_KEY = 'finale:scale';

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const smooth = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};

export class FinaleView {
  private readonly eyeG: Phaser.GameObjects.Graphics;
  private readonly waveG: Phaser.GameObjects.Graphics;
  private readonly plankG: Phaser.GameObjects.Graphics;
  private readonly tintG: Phaser.GameObjects.Graphics;
  private readonly scaleImg: Phaser.GameObjects.Image;
  private stage: Stage = 'idle';
  private mode: 'dawn' | 'late' = 'dawn';
  private t = 0;
  private reliefT = 0;
  private tapAge = -1;
  private told = false;
  private said = false;
  private sparked = false;
  private splashed = false;
  private readonly ringSpawned = new Set<number>();
  private rings: { age: number; ms: number; rx: number; ry: number }[] = [];
  /** The latest frame (the scene reads `flat` and `glow` for the sea, the tint and the sound). */
  private last: FinaleFrame = finaleFrame(0);

  constructor(
    scene: Phaser.Scene,
    private readonly hooks: FinaleHooks,
  ) {
    addRaster(scene, SCALE_KEY, () => Raster.fromSprite(scaleSprite()));
    this.eyeG = scene.add.graphics().setDepth(Z.waterFx + 0.3);
    this.waveG = scene.add.graphics().setDepth(Z.waterFx + 0.35);
    this.plankG = scene.add.graphics().setDepth(Z.dock + 0.06);
    this.tintG = scene.add.graphics().setDepth(28);
    this.scaleImg = scene.add.image(SHINE_AT.x, SHINE_AT.y, SCALE_KEY).setOrigin(0.5, 0.5).setScale(2).setDepth(14.5).setVisible(false);
  }

  /** The finale is on (running, waiting for the cards, or in the cards): taps never cast, random moments and chapters wait. */
  get active(): boolean {
    return this.stage === 'run' || this.stage === 'cards';
  }

  /** The sea is not itself (the run, the cards and the relief). */
  get busy(): boolean {
    return this.stage !== 'idle';
  }

  /** How flat and silent the sea is now, 0..1, and the eye's glow. */
  get flat(): number {
    return this.stage === 'relief' ? reliefFlat(this.reliefT) : this.stage === 'idle' ? 0 : this.last.flat;
  }
  get glow(): number {
    return this.stage === 'relief' || this.stage === 'idle' ? 0 : this.last.glow;
  }

  /** The finale's own clock in ms (for the tests of the scene and the dev harness). */
  get time(): number {
    return this.t;
  }

  start(mode: 'dawn' | 'late'): void {
    this.clear();
    this.stage = 'run';
    this.mode = mode;
  }

  /** Ends everything at once, without a report (a place change, a reset). */
  clear(): void {
    this.stage = 'idle';
    this.t = 0;
    this.reliefT = 0;
    this.tapAge = -1;
    this.told = false;
    this.said = false;
    this.sparked = false;
    this.splashed = false;
    this.ringSpawned.clear();
    this.rings = [];
    this.last = finaleFrame(0);
    this.eyeG.clear();
    this.waveG.clear();
    this.plankG.clear();
    this.tintG.clear();
    this.scaleImg.setVisible(false);
  }

  /** The cards are done: the sea comes slowly back to life. */
  cardsDone(): void {
    if (this.stage !== 'cards') return;
    this.stage = 'relief';
    this.reliefT = 0;
  }

  // ---- Taps -----------------------------------------------------------------------------------

  private hitRect(): Phaser.Geom.Rectangle | null {
    if (this.stage !== 'run' || this.tapAge >= 0 || !this.last.tappable) return null;
    const m = MOMENT_TUNING.minTapPx + 14;
    return new Phaser.Geom.Rectangle(SHINE_AT.x - m / 2, SHINE_AT.y - m / 2, m, m);
  }

  /** Is this point the shine (so the press is hers)? */
  hit(x: number, y: number): boolean {
    return this.hitRect()?.contains(x, y) ?? false;
  }

  /** A tap while it runs: it never casts. True when it was taken (anywhere on screen while it plays). */
  tap(x: number, y: number): boolean {
    if (this.stage !== 'run') return false;
    if (this.hit(x, y)) {
      this.tapAge = 0;
      this.hooks.sfx('sparkle');
    }
    return true;
  }

  // ---- Per frame --------------------------------------------------------------------------------

  update(dtMs: number, elapsed: number): void {
    if (this.stage === 'idle') return;
    if (this.stage === 'run') {
      this.t += dtMs;
      this.last = finaleFrame(this.t);
      this.sound();
      if (this.tapAge >= 0) {
        this.tapAge += dtMs;
        if (this.tapAge >= TAP_BURST_MS && !this.told) {
          this.told = true;
          this.stage = 'cards';
          this.hooks.tapped();
        }
      }
    } else if (this.stage === 'relief') {
      this.reliefT += dtMs;
      if (this.reliefT >= FINALE.reliefMs) {
        this.clear();
        this.hooks.finished();
        return;
      }
    }
    for (const r of this.rings) r.age += dtMs;
    this.rings = this.rings.filter((r) => r.age < r.ms);
    this.draw(elapsed);
  }

  /** The small events of the timeline, once each: the ripples round the eye, the splash, the sparkle, Pajkel's line. */
  private sound(): void {
    const f = this.last;
    for (const at of [FINALE.eyeStartMs + 400, FINALE.eyeHoldMs + 400, FINALE.eyeOpenMs, FINALE.blinkAtMs + FINALE.blinkMs * 0.6, FINALE.eyeCloseAtMs + FINALE.eyeCloseMs * 0.5]) {
      if (this.t >= at && !this.ringSpawned.has(at)) {
        this.ringSpawned.add(at);
        this.rings.push({ age: 0, ms: 4200, rx: 120, ry: 22 });
        this.rings.push({ age: -700, ms: 4200, rx: 120, ry: 22 });
        this.hooks.sfx('plop');
      }
    }
    if (f.wave >= 1 && !this.splashed) {
      this.splashed = true;
      this.hooks.sfx('splash');
    }
    if (f.shine > 0.35 && !this.sparked) {
      this.sparked = true;
      this.hooks.sfx('sparkle');
    }
    if (f.sayDue && !this.said) {
      this.said = true;
      this.hooks.say();
    }
  }

  private draw(elapsed: number): void {
    const f = this.last;
    const relief = this.stage === 'relief';
    const flat = this.flat;
    // The dawn tint of a finale that did not come at dawn (a late one): a warm rose over the sea.
    const g = this.tintG;
    g.clear();
    if (this.mode === 'late' && flat > 0.01) g.fillStyle(0xf2a688, FINALE.lateTint * flat).fillRect(0, 0, W, 452);
    this.drawEye(f, elapsed);
    this.drawWave(f);
    this.drawPlanks(f, elapsed, relief);
  }

  private drawEye(f: FinaleFrame, elapsed: number): void {
    const g = this.eyeG;
    g.clear();
    if (this.stage === 'relief' || this.stage === 'idle') return;
    // The eye is there from a little before the lid starts to move until it has closed again and its glow has gone.
    const presence = smooth((this.t - (FINALE.eyeStartMs - 1800)) / 2600) * (1 - smooth((this.t - (FINALE.eyeCloseAtMs + FINALE.eyeCloseMs)) / 2800));
    if (presence <= 0.004) return;
    const { cx, cy } = EYE;
    // The glow: soft nested ellipses of pale mint on the water, a warmer one close in, breathing slowly.
    const breath = 0.88 + 0.12 * Math.sin(elapsed / 1400);
    for (let i = 0; i < 7; i++) {
      const k = 1 - i / 7;
      g.fillStyle(FC.halo, 0.05 * f.glow * presence * breath * (0.5 + k)).fillEllipse(cx, cy + 3, EYE.rx * 2 + 70 - i * 18, EYE.ry * 2 + 40 - i * 7);
    }
    g.fillStyle(FC.haloWarm, 0.06 * f.glow * presence * breath).fillEllipse(cx, cy + 2, EYE.rx * 1.5, EYE.ry * 1.5);
    // Its light on the water, towards the pier: a faint trail of dashes that wavers.
    const trail = f.glow * presence;
    for (let y = cy + EYE.ry + 8; y < 356; y += 4) {
      const u = (y - cy) / 120;
      const wob = Math.round(Math.sin(elapsed / 900 + y / 7) * 2.4);
      const len = Math.max(4, Math.round(30 * (1 - u * 0.55)));
      if (hash01(y * 3.7 + Math.floor(elapsed / 700)) < 0.65) g.fillStyle(FC.halo, trail * 0.2 * Math.max(0, 1 - u)).fillRect(cx - (len >> 1) + wob, y, len, 1);
    }
    // The eye itself.
    const runs = eyeRuns(f.open, f.gaze.x, f.gaze.y);
    for (const [x, y, w, color, alpha] of runs) g.fillStyle(color, alpha * presence).fillRect(cx + x, cy + y, w, 1);
    // The ripples spreading from it over the flat water.
    for (const r of this.rings) {
      if (r.age < 0) continue;
      const t = r.age / r.ms;
      pixelEllipse(g, cx, cy + 4, r.rx * (0.7 + 0.6 * t), r.ry * (0.7 + 0.6 * t), FC.halo, (1 - t) * 0.5 * presence);
    }
  }

  private drawWave(f: FinaleFrame): void {
    const g = this.waveG;
    g.clear();
    if (f.wave < 0 || this.stage === 'idle') return;
    const p = f.wave;
    const e = smooth(p);
    const y = Math.round(WAVE_Y.from + (WAVE_Y.to - WAVE_Y.from) * e);
    const th = 1 + Math.round(3 * e);
    const a = Math.min(1, p / 0.1) * (1 - smooth((p - 0.9) / 0.1));
    if (a <= 0.01) return;
    const t = this.t;
    // A long, slow swell: a darker trough before the crest, a broken pale crest and a soft band of lighter water behind it.
    for (let x = 0; x < W; x += 3) {
      const dy = Math.round(Math.sin(x / 31 + t / 1300) * 1.5 + Math.sin(x / 11 - t / 700) * 0.5);
      g.fillStyle(0x1e5a74, 0.22 * a).fillRect(x, y - 3 + dy, 3, 2);
      g.fillStyle(0xbfe6e4, 0.2 * a).fillRect(x, y + th + dy, 3, th + 2);
    }
    for (let x = 0; x < W; x += 5) {
      if (hash01(x * 1.3 + 4) < 0.18) continue;
      const dy = Math.round(Math.sin(x / 31 + t / 1300) * 1.5 + Math.sin(x / 11 - t / 700) * 0.5);
      g.fillStyle(0xeaf8f4, 0.7 * a).fillRect(x, y + dy, 5, th);
      if (th > 2) g.fillStyle(0xffffff, 0.5 * a).fillRect(x + 1, y + dy, 3, 1);
    }
  }

  /** The planks: a wet sheen where the wave washed in, a few drops thrown up at the pier's end, and the shine itself. */
  private drawPlanks(f: FinaleFrame, elapsed: number, relief: boolean): void {
    const g = this.plankG;
    g.clear();
    if (this.stage === 'idle') {
      this.scaleImg.setVisible(false);
      return;
    }
    const sinceArrive = this.t - FINALE.shineAtMs;
    if (!relief && sinceArrive > -900) {
      const wet = smooth((sinceArrive + 900) / 1500) * (1 - smooth((sinceArrive - 3500) / 9000));
      if (wet > 0.01) {
        g.fillStyle(0x1a4a62, 0.2 * wet).fillRect(120, 362, 120, 78);
        g.fillStyle(0xbfe6e4, 0.12 * wet).fillRect(120, 362, 120, 4);
      }
      // Drops thrown up as the wave meets the pier, falling back.
      if (sinceArrive > -400 && sinceArrive < 1700) {
        const u = (sinceArrive + 400) / 2100;
        for (let i = 0; i < 12; i++) {
          const x = 124 + Math.round(hash01(i * 5.1) * 112);
          const h = 8 + hash01(i * 2.3) * 16;
          const dy = -Math.round(Math.sin(Math.PI * clamp01(u * 1.25 - hash01(i * 7.7) * 0.25)) * h);
          g.fillStyle(0xeaf8f4, (1 - u) * 0.9).fillRect(x, 362 + dy, 1, 1 + (i % 2));
        }
      }
    }
    // The shine: a glow, the scale, a twinkle of four-point stars; after the tap it rises a little and goes out in a burst.
    const tap = this.tapAge;
    const s = f.shine * (tap >= 0 ? 1 - smooth(tap / TAP_BURST_MS) : 1);
    const show = this.stage === 'run' && s > 0.005;
    this.scaleImg.setVisible(show);
    if (!show) return;
    const bob = tap >= 0 ? -Math.round((tap / TAP_BURST_MS) * 14) : Math.round(Math.sin(elapsed / 650));
    this.scaleImg.setPosition(SHINE_AT.x, SHINE_AT.y + bob).setAlpha(Math.min(1, s * 1.2));
    const pulse = 0.7 + 0.3 * Math.sin(elapsed / 480);
    for (let i = 0; i < 5; i++) g.fillStyle(FC.halo, s * pulse * (0.05 + 0.04 * (4 - i))).fillEllipse(SHINE_AT.x, SHINE_AT.y + bob + 1, 46 - i * 8, 34 - i * 6);
    // Four-point twinkles, each on its own beat.
    for (let i = 0; i < 4; i++) {
      const ph = (elapsed / 900 + i * 0.37) % 1;
      const k = Math.sin(Math.PI * ph);
      if (k < 0.15) continue;
      const tx = SHINE_AT.x + [-12, 11, -4, 9][i];
      const ty = SHINE_AT.y + bob + [-9, -12, 12, 9][i];
      const arm = Math.round(1 + k * 2);
      g.fillStyle(0xffffff, s * k).fillRect(tx - arm, ty, arm * 2 + 1, 1).fillRect(tx, ty - arm, 1, arm * 2 + 1);
    }
    if (tap >= 0) {
      const u = tap / TAP_BURST_MS;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + 0.3;
        const r = 4 + u * (14 + (i % 3) * 5);
        g.fillStyle(i % 2 ? 0xffffff : FC.scaleLight, (1 - u) * 0.95).fillRect(Math.round(SHINE_AT.x + Math.cos(ang) * r), Math.round(SHINE_AT.y + bob + Math.sin(ang) * r * 0.8), 2, 2);
      }
    }
  }
}
