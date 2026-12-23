import { tx } from '../i18n';
import Phaser from 'phaser';
import type { SfxName } from '../audio/sound';
import { W } from '../art/layout';
import { ringPoints } from '../art/momentArt';
import { PAL } from '../art/palette';
import { momentKey } from '../art/textures';
import { MOMENTS, MOMENT_TUNING, ROCK_POOL_TUNING, SEA_KINDS, type MomentKind, type RockFind } from '../core/data/moments';
import { easeMomentDim, tickMomentAge } from '../core/moments/moments';
import { randInt, randRange, type Rng } from '../core/random';
import { FONT, FS } from '../font';
import { multiply } from './fxMath';
import { drawGullFlying, wingAt } from './seaDraw';

/**
 * The picture and the taps of the Sea pier's moments (slice 51c), one at a time: a gull on the rail eyeing the bait tin, a seal, the lighthouse skip (the beam itself is SeaView's;
 * this only asks it to pause), a glowing wave, a polite tentacle far out, and the rock-pool finds on the wet sand at low tide. The rules (when, which, what a tap gives) are in
 * core/moments; MomentsView hands the sea kinds to this class and reports through the same hooks.
 */
export type SeaKind = (typeof SEA_KINDS)[number];
export const isSeaKind = (k: MomentKind): k is SeaKind => (SEA_KINDS as readonly string[]).includes(k);

export interface SeaMomentHooks {
  sfx(name: SfxName): void;
  /** A rock-pool find was tapped: the scene counts it, pays the coins and returns them. */
  claimRockFind(find: RockFind): number;
  /** The lighthouse skip: the beam is to stop on the water for this long (ms). */
  holdBeam(ms: number): void;
}

const DEPTH = { water: 9.45, rail: 14.4, text: 31.5 } as const;
/** The gull's perch on the right rail beside the bait tin (the sprite's centre), and where it comes from. */
export const GULL_PERCH = { x: 237, y: 385 };
const GULL_FROM = { x: W + 24, y: 300 };
/** Where a seal can come up (the head's waterline). */
const SEAL_SPOTS = [{ x: 70, y: 326 }, { x: 292, y: 322 }, { x: 84, y: 356 }, { x: 288, y: 352 }] as const;
/** The glowing wave breaks in the surf either side of the pier. */
const GLOW_SPOTS = [{ x: 62, y: 410, hw: 52 }, { x: 300, y: 414, hw: 52 }, { x: 180, y: 446, hw: 60 }] as const;
/** The tentacle's base (the waterline far out) and how high it rises. */
const TENTACLE = { y: [214, 240] as const, x: [90, 270] as const, rise: 44 };
/** Alex's raised hand when she waves back (beside her head at the pier's end). */
const ALEX_HAND = { x: 195, y: 345 };
/** Where the rock-pool finds can sit on the wet sand (the feet), well clear of the notice board (x 248-304, y 444-500). */
export const FIND_SPOTS = [{ x: 26, y: 470 }, { x: 54, y: 478 }, { x: 86, y: 480 }, { x: 324, y: 474 }, { x: 346, y: 484 }] as const;
const FLOAT_MS = 1500;
const ROCK_SPRITE: Record<RockFind, string> = { crab: 'seaCrab', starfish: 'seaStarfish', shell: 'seaShell' };

interface Find {
  kind: RockFind;
  x: number;
  y: number;
  /** Ms since it was tapped, or -1. */
  tappedAge: number;
  /** The crab's sideways wander: phase. */
  phase: number;
}

interface Active {
  kind: SeaKind;
  age: number;
  life: number;
  x: number;
  y: number;
  hw: number;
  tappedAge: number;
  /** Small progress counter per kind. */
  stage: number;
  dir: 1 | -1;
  /** A counter for what has already been said or done (the seal's boofs). */
  n: number;
  finds: Find[];
  sparks: { x: number; y: number; age: number; vx: number; vy: number }[];
}

const ease = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 2;
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

export class SeaMomentsView {
  private low: Phaser.GameObjects.Graphics;
  private high: Phaser.GameObjects.Graphics;
  private images: Phaser.GameObjects.Image[];
  private floatText: Phaser.GameObjects.Text;
  private floatAge = Infinity;
  private floatAt = { x: 0, y: 0 };
  private active: Active | null = null;
  private paused = false;
  private dim = 1;
  private rings: { x: number; y: number; age: number; ms: number; rx: number; ry: number }[] = [];

  constructor(
    scene: Phaser.Scene,
    private hooks: SeaMomentHooks,
    private rng: Rng,
  ) {
    this.low = scene.add.graphics().setDepth(DEPTH.water);
    this.high = scene.add.graphics().setDepth(DEPTH.rail + 0.05);
    this.images = [0, 1, 2, 3].map(() => scene.add.image(0, 0, momentKey('seaCrab')).setOrigin(0.5, 1).setVisible(false));
    this.floatText = scene.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: '#ffd35a', stroke: '#241a2e', strokeThickness: 4, align: 'center' })
      .setOrigin(0.5)
      .setDepth(DEPTH.text)
      .setVisible(false);
  }

  get kind(): SeaKind | null {
    return this.active?.kind ?? null;
  }

  /** The polite tentacle is the sea's one uncanny moment; it stops being so once it was waved back at. */
  get uncanny(): boolean {
    const a = this.active;
    return a !== null && MOMENTS[a.kind].uncanny && a.tappedAge < 0;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  // ---- Spawning -----------------------------------------------------------------------------

  spawn(kind: SeaKind): void {
    this.clear();
    const r = this.rng;
    const a: Active = { kind, age: 0, life: MOMENTS[kind].durationMs, x: 0, y: 0, hw: 0, tappedAge: -1, stage: 0, dir: r() < 0.5 ? 1 : -1, n: 0, finds: [], sparks: [] };
    switch (kind) {
      case 'gullHeist':
        a.x = GULL_PERCH.x;
        a.y = GULL_PERCH.y;
        break;
      case 'seal': {
        const s = SEAL_SPOTS[Math.floor(r() * SEAL_SPOTS.length)];
        a.x = s.x;
        a.y = s.y;
        break;
      }
      case 'lighthouseSkip':
        this.hooks.holdBeam(3000);
        break;
      case 'glowWave': {
        const s = GLOW_SPOTS[Math.floor(r() * GLOW_SPOTS.length)];
        a.x = s.x;
        a.y = s.y;
        a.hw = s.hw;
        break;
      }
      case 'tentacle':
        a.x = Math.round(randRange(r, TENTACLE.x[0], TENTACLE.x[1]));
        a.y = Math.round(randRange(r, TENTACLE.y[0], TENTACLE.y[1]));
        break;
      case 'rockPool': {
        // Three of the five spots, in a shuffled order, one find each (a crab, a starfish and a shell).
        const spots = [...FIND_SPOTS];
        for (let i = spots.length - 1; i > 0; i--) {
          const j = randInt(r, 0, i);
          [spots[i], spots[j]] = [spots[j], spots[i]];
        }
        a.finds = ROCK_POOL_TUNING.finds.map((kindName, i) => ({ kind: kindName, x: spots[i].x, y: spots[i].y, tappedAge: -1, phase: r() * 6.28 }));
        break;
      }
    }
    this.active = a;
  }

  clear(): void {
    this.active = null;
    this.rings = [];
    this.low.clear();
    this.high.clear();
    for (const i of this.images) i.setVisible(false);
  }

  // ---- Taps ---------------------------------------------------------------------------------

  private box(cx: number, cy: number, w: number, h: number): Phaser.Geom.Rectangle {
    const m = MOMENT_TUNING.minTapPx;
    const bw = Math.max(m, w);
    const bh = Math.max(m, h);
    return new Phaser.Geom.Rectangle(cx - bw / 2, cy - bh / 2, bw, bh);
  }

  /** The tappable boxes of the moment right now (the rock pool has up to three). */
  private hitRects(): Phaser.Geom.Rectangle[] {
    const a = this.active;
    if (!a || this.paused || (a.kind !== 'rockPool' && a.tappedAge >= 0)) return [];
    switch (a.kind) {
      case 'gullHeist':
        return a.stage === 1 ? [this.box(a.x, a.y, 34, 34)] : [];
      case 'seal':
        return a.stage === 1 && a.age > 900 && a.age < 9000 ? [this.box(a.x, a.y + 6, 40, 36)] : [];
      case 'glowWave':
        return a.age > 1400 && a.age < a.life - 2500 ? [this.box(a.x, a.y - 4, a.hw * 2, 40)] : [];
      case 'tentacle':
        return a.age > 3500 && a.age < a.life - 3500 ? [this.box(a.x, a.y - TENTACLE.rise / 2, 36, TENTACLE.rise + 24)] : [];
      case 'rockPool':
        return a.finds.filter((f) => f.tappedAge < 0 && a.age > 500).map((f) => this.box(f.x, f.y - 5, 40, 36));
      default:
        return []; // the lighthouse skip has no tap
    }
  }

  hit(x: number, y: number): boolean {
    return this.hitRects().some((r) => r.contains(x, y));
  }

  /** Handles a tap; true when it landed on the moment. */
  tap(x: number, y: number): boolean {
    const a = this.active;
    if (!a || !this.hit(x, y)) return false;
    switch (a.kind) {
      case 'gullHeist':
        a.tappedAge = 0;
        a.stage = 2;
        this.hooks.sfx('quack'); // a gull's shriek
        this.showFloat('SQUAWK!', a.x - 10, a.y - 22);
        break;
      case 'seal':
        a.tappedAge = 0;
        a.stage = 2;
        this.hooks.sfx('plop');
        this.rings.push({ x: a.x, y: a.y + 2, age: 0, ms: 1500, rx: 18, ry: 5 });
        this.showFloat('...bloop.', a.x, a.y - 26);
        break;
      case 'glowWave':
        // A sparkle trail: bright dots follow the crest and rise off it.
        a.tappedAge = 0;
        this.hooks.sfx('sparkle');
        for (let i = 0; i < 34; i++) {
          const px = a.x - a.hw + (i / 33) * a.hw * 2;
          a.sparks.push({ x: px, y: a.y - Math.round(3 * Math.cos((Math.PI * (px - a.x)) / (2 * a.hw))), age: -i * 28, vx: randRange(this.rng, -6, 6), vy: randRange(this.rng, -26, -10) });
        }
        this.showFloat(tx('Ooh.'), a.x, a.y - 24);
        break;
      case 'tentacle':
        // Alex waves back: the tentacle waves faster, then sinks.
        a.tappedAge = 0;
        this.hooks.sfx('plop');
        this.showFloat(tx('({player} waves back.)'), 180, a.y + 30);
        break;
      case 'rockPool': {
        const f = a.finds.find((fd) => fd.tappedAge < 0 && this.box(fd.x, fd.y - 5, 40, 36).contains(x, y));
        if (!f) return false;
        f.tappedAge = 0;
        const coins = this.hooks.claimRockFind(f.kind);
        this.hooks.sfx('sparkle');
        this.showFloat(tx('+{0} coins', coins), f.x, f.y - 28);
        break;
      }
      default:
        return false;
    }
    return true;
  }

  private showFloat(text: string, x: number, y: number): void {
    this.floatText.setText(text);
    this.floatAt = { x: Math.round(Phaser.Math.Clamp(x, 80, W - 80)), y: Math.round(y) };
    this.floatAge = 0;
  }

  // ---- Per frame ----------------------------------------------------------------------------

  /** `tint` is the day look's world tint; `waterTint` the water's. */
  update(dtMs: number, tint: number): void {
    this.floatAge += dtMs;
    this.drawFloat();
    this.low.clear();
    this.high.clear();
    for (const r of this.rings) r.age += dtMs;
    this.rings = this.rings.filter((r) => r.age < r.ms);
    const a = this.active;
    if (!a) {
      for (const i of this.images) i.setVisible(false);
      this.drawRings(tint, 1);
      return;
    }
    this.dim = easeMomentDim(this.dim, this.paused, dtMs);
    const mdt = tickMomentAge(0, dtMs, !this.paused);
    a.age += mdt;
    if (a.tappedAge >= 0) a.tappedAge += mdt;
    for (const f of a.finds) if (f.tappedAge >= 0) f.tappedAge += mdt;
    for (const i of this.images) i.setVisible(false);
    let done = a.age >= a.life;
    switch (a.kind) {
      case 'gullHeist':
        done = this.updateGull(a, tint) || done;
        break;
      case 'seal':
        done = this.updateSeal(a, tint) || done;
        break;
      case 'lighthouseSkip':
        break; // the beam is SeaView's; this only holds the clock
      case 'glowWave':
        done = this.updateGlow(a, mdt) || done;
        break;
      case 'tentacle':
        done = this.updateTentacle(a, tint) || done;
        break;
      case 'rockPool':
        done = this.updatePool(a, tint);
        break;
    }
    this.low.setAlpha(this.dim);
    this.high.setAlpha(this.dim);
    for (const i of this.images) i.setAlpha(i.alpha * this.dim);
    this.drawRings(tint, this.dim);
    if (done) {
      this.active = null;
      for (const i of this.images) i.setVisible(false);
    }
  }

  private place(i: number, key: string, x: number, y: number, alpha: number, tint: number, depth: number): Phaser.GameObjects.Image {
    return this.images[i].setTexture(momentKey(key)).setPosition(Math.round(x), Math.round(y)).setAlpha(alpha).setTint(tint).setDepth(depth).setVisible(true).setOrigin(0.5, 1).setFlipX(false).setAngle(0).setCrop();
  }

  private drawRings(tint: number, alpha: number): void {
    for (const r of this.rings) {
      const t = r.age / r.ms;
      const k = 0.35 + 0.65 * t;
      this.low.fillStyle(multiply(PAL.foam, tint), (1 - t) * 0.85 * alpha);
      for (const p of ringPoints(r.rx * k, r.ry * k)) this.low.fillRect(Math.round(r.x) + p.x, Math.round(r.y) + p.y, 1, 1);
    }
  }

  private drawFloat(): void {
    const on = this.floatAge < FLOAT_MS;
    this.floatText.setVisible(on);
    if (!on) return;
    const k = this.floatAge / FLOAT_MS;
    this.floatText.setPosition(this.floatAt.x, this.floatAt.y - k * 16).setAlpha(Math.min(1, (FLOAT_MS - this.floatAge) / 400));
  }

  // ---- The moments --------------------------------------------------------------------------

  /** The gull: it flies in from the right and lands on the rail by the bait tin, stares at the tin (a little head bob), and flies off after a while or when tapped. */
  private updateGull(a: Active, tint: number): boolean {
    const IN_MS = 1500;
    const OUT_MS = 1300;
    const out = a.stage === 2 || a.age > a.life - 7000;
    if (!out && a.age < IN_MS) {
      const t = ease(a.age / IN_MS);
      const x = GULL_FROM.x + (a.x - GULL_FROM.x) * t;
      const y = GULL_FROM.y + (a.y - 10 - GULL_FROM.y) * t - Math.sin(t * Math.PI) * 10;
      drawGullFlying(this.high, x, y, wingAt(a.age), 2, tint, 1);
      return false;
    }
    if (!out) {
      a.stage = 1;
      // It stands on the rail, the head bobbing now and then as it eyes the tin.
      const bob = a.age % 2300 > 1900 ? 1 : 0;
      this.place(0, 'gullStand', a.x, a.y + 5 + bob, 1, tint, DEPTH.rail);
      return false;
    }
    if (a.stage !== 2) {
      a.stage = 2;
      a.tappedAge = Math.max(a.tappedAge, 0);
    }
    const t = a.tappedAge / OUT_MS;
    if (t >= 1) return true;
    // Up and away to the right, wings beating fast.
    drawGullFlying(this.high, a.x + 140 * t * t + 8 * t, a.y - 6 - 80 * t, wingAt(a.tappedAge * 1.6), 2, tint, 1 - clamp01((t - 0.7) / 0.3));
    return false;
  }

  /** The seal: the water breaks, the head comes up, looks at the pier (Bestia boofs twice), and sinks again by itself or when tapped. */
  private updateSeal(a: Active, tint: number): boolean {
    const RISE = 800;
    const STAY = 9000;
    const SINK = 900;
    const sinkAt = a.tappedAge >= 0 ? a.age - a.tappedAge : STAY;
    const h = 9;
    let k: number;
    if (a.age < RISE) k = ease(a.age / RISE);
    else if (a.age < sinkAt) k = 1;
    else k = 1 - clamp01((a.age - sinkAt) / SINK);
    if (a.age >= RISE && a.stage === 0) {
      a.stage = 1;
      this.rings.push({ x: a.x, y: a.y + 2, age: 0, ms: 2000, rx: 16, ry: 4.5 });
    }
    if (a.age < 90 && this.rings.length === 0) this.rings.push({ x: a.x, y: a.y + 2, age: 0, ms: 1600, rx: 12, ry: 3.5 });
    // Bestia loses her mind: two boofs after the seal has looked at her.
    if (a.age > 1100 && a.n === 0) {
      a.n = 1;
      this.hooks.sfx('boof');
    }
    if (a.age > 1900 && a.n === 1) {
      a.n = 2;
      this.hooks.sfx('boof');
    }
    if (k <= 0 && a.age > sinkAt) return true;
    const bob = Math.round(Math.sin(a.age / 700));
    // A cropped image keeps its whole frame: the visible top rows end at the waterline when the frame's bottom sits (h - rows) below it.
    const rows = Math.max(1, Math.round(h * k));
    const img = this.place(0, 'sealHead', a.x, a.y + bob + h - rows, 1, tint, DEPTH.water + 0.1);
    img.setCrop(0, 0, 14, rows);
    // A thin line of foam where the head meets the water.
    this.low.fillStyle(multiply(PAL.foam, tint), 0.7 * (0.4 + 0.6 * k)).fillRect(Math.round(a.x) - 9, Math.round(a.y) + 1, 18, 1);
    return false;
  }

  /** A glowing wave: a crest of blue-green light builds along the surf, breaks into sparkles and fades. Tapped, a trail of sparks follows it. Lights are not tinted by the day. */
  private updateGlow(a: Active, dtMs: number): boolean {
    const BUILD = 2600;
    const env = clamp01(a.age / BUILD) * clamp01((a.life - a.age) / 3500);
    const g = this.low;
    const cx = Math.round(a.x);
    // The crest travels a little toward the beach while it builds, and breaks (a flash and a spray of dots) at the middle of its life.
    const drift = Math.round(clamp01(a.age / (a.life * 0.6)) * 5);
    const broke = clamp01((a.age - a.life * 0.5) / 900);
    for (let dx = -a.hw; dx <= a.hw; dx++) {
      const along = Math.abs(dx) / a.hw;
      if (along > env) continue; // it grows outwards from the middle
      const y = Math.round(a.y + drift - 3 * Math.cos((Math.PI * dx) / (2 * a.hw)));
      const flick = 0.55 + 0.45 * Math.sin(a.age / 260 + dx * 0.35);
      g.fillStyle(0x2f9fe8, 0.1 * env).fillRect(cx + dx, y - 3, 1, 8);
      g.fillStyle(0x5fe6cc, (0.28 + 0.2 * broke) * env).fillRect(cx + dx, y - 1, 1, 3);
      g.fillStyle(0xdafff2, (0.55 + 0.4 * flick) * env * (1 - 0.4 * along)).fillRect(cx + dx, y, 1, 1);
    }
    if (broke > 0 && broke < 1) {
      for (let i = 0; i < 16; i++) {
        const px = cx - a.hw + ((i * 37) % (a.hw * 2));
        const rise = broke * (6 + (i % 5) * 3);
        g.fillStyle(0xdafff2, (1 - broke) * 0.9).fillRect(px, Math.round(a.y + drift - 3 - rise), 1 + (i % 2), 1);
      }
    }
    // The tap's sparkle trail.
    for (const s of a.sparks) {
      s.age += dtMs;
      if (s.age < 0 || s.age > 1500) continue;
      const t = s.age / 1500;
      const al = Math.sin(Math.min(1, t) * Math.PI);
      g.fillStyle(i2c(s.age), al).fillRect(Math.round(s.x + s.vx * t), Math.round(s.y + s.vy * t), 2, 2);
    }
    a.sparks = a.sparks.filter((s) => s.age <= 1500);
    if (a.tappedAge >= 0) return a.tappedAge > 3800 && a.sparks.length === 0;
    return false;
  }

  /** The polite tentacle: a tip rises out of the sea far off and waves, slowly; tapped, Alex waves back (a raised hand), the tentacle waves faster and sinks. */
  private updateTentacle(a: Active, tint: number): boolean {
    const RISE = 3200;
    const tapped = a.tappedAge >= 0;
    const sinkStart = tapped ? 2600 : a.life - 3600;
    const age = a.age;
    let k = clamp01(age / RISE);
    if (tapped && a.tappedAge > 2600) k = 1 - clamp01((a.tappedAge - 2600) / 1400);
    else if (!tapped && age > sinkStart) k = 1 - clamp01((age - sinkStart) / 3000);
    if (k <= 0 && age > RISE) return true;
    const wave = tapped ? 3.2 : 1.3;
    const h = Math.round(TENTACLE.rise * ease(k));
    const g = this.low;
    const col = multiply(0x7a8f95, tint);
    const lite = multiply(0xb7c9c8, tint);
    for (let i = 0; i < h; i++) {
      const u = i / TENTACLE.rise;
      const sway = Math.sin(age / (tapped ? 230 : 640) - u * 3.2) * (1 + 4.5 * u * u) * (age > RISE ? 1 : 0.4 + 0.6 * k);
      const w = Math.max(1, Math.round(5 - 3.6 * u));
      const px = Math.round(a.x + sway * (wave > 2 ? 1 : 0.8));
      const py = a.y - i;
      g.fillStyle(col, 1).fillRect(px - Math.floor(w / 2), py, w, 1);
      if (i % 4 === 2 && w >= 2) g.fillStyle(lite, 0.9).fillRect(px - Math.floor(w / 2), py, 1, 1);
    }
    // The tip curls (a little hook).
    if (h > 8) {
      const tx = Math.round(a.x + Math.sin(age / (tapped ? 230 : 640) - (h / TENTACLE.rise) * 3.2) * (1 + 4.5 * (h / TENTACLE.rise) ** 2));
      g.fillStyle(col, 1).fillRect(tx + 1, a.y - h - 1, 1, 1).fillRect(tx + 2, a.y - h, 1, 1);
    }
    // Rings round its foot, and a thin line of foam.
    g.fillStyle(multiply(PAL.foam, tint), 0.5 * k).fillRect(a.x - 5, a.y + 1, 10, 1);
    if (age > 200 && a.stage === 0) {
      a.stage = 1;
      this.rings.push({ x: a.x, y: a.y + 1, age: 0, ms: 2600, rx: 14, ry: 3 });
    }
    // Alex's hand, raised and waving beside her head (it drops when the tentacle sinks).
    if (tapped && a.tappedAge < 3400) {
      const sway = Math.round(Math.sin(a.tappedAge / 140) * 2);
      const skin = multiply(0xf8cfab, tint);
      this.high.fillStyle(multiply(PAL.outline, tint), 1).fillRect(ALEX_HAND.x - 2 + sway, ALEX_HAND.y - 1, 5, 6).fillRect(ALEX_HAND.x - 1 + sway / 2, ALEX_HAND.y + 4, 4, 10);
      this.high.fillStyle(skin, 1).fillRect(ALEX_HAND.x - 1 + sway, ALEX_HAND.y, 3, 4).fillRect(ALEX_HAND.x + sway / 2, ALEX_HAND.y + 4, 2, 9);
    }
    return false;
  }

  /** The rock-pool finds: a crab, a starfish and a shell sit on the wet sand; each tap is one find. The moment ends when all are taken or it is time to go. */
  private updatePool(a: Active, tint: number): boolean {
    let live = 0;
    a.finds.forEach((f, i) => {
      const fadeIn = clamp01(a.age / 700);
      const leaving = clamp01((a.life - a.age) / 2500);
      let al = fadeIn * leaving;
      let lift = 0;
      if (f.tappedAge >= 0) {
        const t = clamp01(f.tappedAge / 650);
        al *= 1 - t;
        lift = -Math.round(10 * t);
        if (t >= 1) return;
      }
      live++;
      // The crab sidles; the shell twinkles; the starfish just lies there.
      const dx = f.kind === 'crab' && f.tappedAge < 0 ? Math.round(Math.sin(a.age / 900 + f.phase) * 4) : 0;
      this.place(i, ROCK_SPRITE[f.kind], f.x + dx, f.y + lift, al, tint, 10.5);
      if (f.kind === 'crab' && dx !== 0) this.images[i].setFlipX(Math.cos(a.age / 900 + f.phase) > 0);
      // A little wet shine round it.
      this.high.fillStyle(multiply(PAL.white, tint), 0.35 * al).fillRect(f.x - 8, f.y + 1, 16, 1);
      if (f.kind === 'shell' && Math.sin(a.age / 400 + f.phase) > 0.8) this.high.fillStyle(PAL.white, 0.9 * al).fillRect(f.x + 2, f.y - 8, 1, 1).fillRect(f.x + 1, f.y - 7, 3, 1).fillRect(f.x + 2, f.y - 6, 1, 1);
    });
    return live === 0 && a.age > 900;
  }
}

/** A glowing spark's colour by age: white-green at first, then blue. */
const i2c = (age: number): number => (age < 500 ? 0xdafff2 : age < 1000 ? 0x7ff0d6 : 0x4aa8f0);
