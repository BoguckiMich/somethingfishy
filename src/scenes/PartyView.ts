import Phaser from 'phaser';
import { CAKE_CANDLES, CAKE_SIZE, SLICE_SIZE, cakeSprite, sliceSprite } from '../art/xmasArt';
import { FAR_SHORE_Y, W } from '../art/layout';
import { PAL } from '../art/palette';
import { Raster } from '../art/raster';
import { addRaster } from '../art/textures';
import { BDAY, blowOut, candlesLit, startBirthday, tickBirthday, type BdayBeat, type BdayRun } from '../core/christmas/birthdayRun';
import { ROCKET_MS, SPARK_MS, fireworksPlan, showLengthMs, type Burst } from '../core/christmas/fireworks';
import type { FireworksKind } from '../core/christmas/moments';
import type { Birthday } from '../core/christmas/season';
import { FONT, FS, textPad } from '../font';
import { tr, fillText, type LineKey } from '../i18n';
import { renderScale } from '../renderScale';
import { sound } from '../audio/sound';
import { drawFrame } from './frameDraw';
import { hash01 } from './fxMath';

/** Everything the party needs from the scene (it never reaches back). */
export interface PartyHooks {
  /** Pajkel's speech bubble. */
  sayPajkel(text: string): void;
  /** Alex's speech bubble (drawn here). */
  sayAlex(text: string): void;
  /** Everybody puts on a party hat. */
  partyHats(): void;
  /** Bestia cheers (the happy spin) and a heart floats up over her. */
  dogCheer(): void;
  dogHeart(): void;
  /** Where Bestia stands now (feet) and which way she faces. */
  dogAt(): { x: number; y: number; face: number };
  /** Where Alex's head is (for her bubble). */
  alexHead(): { x: number; y: number };
}

const DEPTH = 20;
/** The cake stands on the grass in front of the dock, shown at 2x. */
const CAKE_AT = { x: 180, y: 506 };
const CAKE_SCALE = 2;
const BUBBLE_MS = 3600;
/** The "tap to blow out the candles" hint wraps to two lines this wide under the cake, so it stays clear of the car (left) and the sign (right). */
const HINT_W = 150;
const CONFETTI = [0xff5a4a, 0xffd35a, 0x6adc9a, 0x6aa8ff, 0xf08aa8, 0xffffff];

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  age: number;
  life: number;
  size: number;
}

/**
 * The season's two show-pieces (slice 48): the New Year fireworks over the water, and the birthday cake with its confetti. Phaser here, the timeline
 * and the plans in `core/christmas/`. One of each may play at a time.
 */
export class PartyView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly cake: Phaser.GameObjects.Image;
  private readonly slice: Phaser.GameObjects.Image;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly bubbleText: Phaser.GameObjects.Text;
  private run: BdayRun | null = null;
  private show: { kind: FireworksKind; plan: Burst[]; ms: number; fired: Set<number> } | null = null;
  private confetti: Piece[] = [];
  private smoke: { x: number; y: number; age: number }[] = [];
  private alexBubble: { text: string; age: number } | null = null;
  private heartMs = 0;
  /** Where the slice left the cake from, and when (ms into the 'cake' phase) it reached Bestia. */
  private sliceFrom = { x: CAKE_AT.x, y: CAKE_AT.y - 20 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: PartyHooks,
  ) {
    addRaster(scene, 'xmas:cake', () => Raster.fromSprite(cakeSprite()));
    addRaster(scene, 'xmas:slice', () => Raster.fromSprite(sliceSprite()));
    this.g = scene.add.graphics().setDepth(DEPTH);
    this.cake = scene.add.image(CAKE_AT.x, CAKE_AT.y, 'xmas:cake').setOrigin(0.5, 1).setScale(CAKE_SCALE).setDepth(DEPTH + 0.1).setVisible(false);
    this.slice = scene.add.image(0, 0, 'xmas:slice').setOrigin(0.5, 1).setScale(CAKE_SCALE).setDepth(DEPTH + 0.2).setVisible(false);
    this.hint = scene.add
      .text(CAKE_AT.x, CAKE_AT.y + 8, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#fff6e0', stroke: '#241a2e', strokeThickness: 4, padding: textPad(2, 1), align: 'center', wordWrap: { width: HINT_W } })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH + 0.3)
      .setResolution(renderScale())
      .setVisible(false);
    this.bubbleText = scene.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#241a2e', padding: textPad(7, 4), align: 'center', wordWrap: { width: W - 12 } })
      .setDepth(DEPTH + 8)
      .setResolution(renderScale())
      .setVisible(false);
  }

  /** The birthday cake is on (a tap should blow the candles out). */
  get waitingForBreath(): boolean {
    return this.run?.phase === 'wait';
  }

  /** The birthday is in progress (any phase). */
  get birthdayOn(): boolean {
    return this.run !== null;
  }

  get fireworksOn(): boolean {
    return this.show !== null;
  }

  // ---- Starting ---------------------------------------------------------------------------------------

  startBirthday(who: Birthday): void {
    if (this.run) return;
    const s = startBirthday(who);
    this.run = s.run;
    this.beats(s.beats);
  }

  /** A tap: the candles go out (only while they burn). Returns true when the tap was used. */
  tap(): boolean {
    if (!this.run || this.run.phase !== 'wait') return false;
    const r = blowOut(this.run);
    this.run = r.run;
    this.beats(r.beats);
    return true;
  }

  startFireworks(kind: FireworksKind): void {
    this.show = { kind, plan: fireworksPlan(kind), ms: 0, fired: new Set() };
  }

  // ---- The beats --------------------------------------------------------------------------------------

  private say(key: LineKey): void {
    const text = tr(key);
    if (this.run?.who === 'alex') this.hooks.sayPajkel(text);
    else {
      this.alexBubble = { text, age: 0 };
      this.hooks.sayAlex(text);
    }
  }

  private beats(list: readonly BdayBeat[]): void {
    const who = this.run?.who ?? 'alex';
    for (const b of list) {
      switch (b) {
        case 'hello':
          this.say(who === 'alex' ? 'xmas.bday.alex.hello' : 'xmas.bday.pajkel.hello');
          sound.play('fanfare');
          this.hooks.dogCheer();
          break;
        case 'hint':
          this.hint.setText(fillText(tr('xmas.bday.hint'))).setVisible(true);
          break;
        case 'blow': {
          this.hint.setVisible(false);
          sound.play('sparkle');
          this.hooks.partyHats();
          const x0 = CAKE_AT.x - (CAKE_SIZE.w * CAKE_SCALE) / 2;
          const y0 = CAKE_AT.y - CAKE_SIZE.h * CAKE_SCALE;
          for (const c of CAKE_CANDLES) this.smoke.push({ x: x0 + (c.x + 1) * CAKE_SCALE, y: y0 + (c.y - 4) * CAKE_SCALE, age: 0 });
          for (let i = 0; i < 90; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
            const sp = 90 + Math.random() * 170;
            this.confetti.push({ x: CAKE_AT.x + (Math.random() - 0.5) * 40, y: CAKE_AT.y - 36, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: CONFETTI[i % CONFETTI.length], age: -Math.random() * 250, life: 2600 + Math.random() * 1400, size: 2 });
          }
          break;
        }
        case 'wish':
          this.say(who === 'alex' ? 'xmas.bday.alex.wish' : 'xmas.bday.pajkel.wish');
          break;
        case 'slice':
          this.say(who === 'alex' ? 'xmas.bday.dog' : 'xmas.bday.dogAlex');
          this.hooks.dogCheer();
          sound.play('boof');
          break;
        case 'leave':
        case 'done':
          break;
      }
    }
  }

  // ---- Per frame --------------------------------------------------------------------------------------

  update(dtMs: number): void {
    const g = this.g;
    g.clear();
    this.updateBirthday(dtMs);
    this.updateFireworks(dtMs);
    this.updateConfetti(dtMs);
    this.updateBubble(dtMs);
  }

  private updateBirthday(dtMs: number): void {
    const cake = this.cake;
    if (!this.run) {
      cake.setVisible(false);
      this.slice.setVisible(false);
      this.hint.setVisible(false);
      return;
    }
    const t = tickBirthday(this.run, dtMs);
    this.run = t.run;
    this.beats(t.beats);
    const run = this.run;
    if (run.phase === 'done') {
      this.run = null;
      cake.setVisible(false);
      this.slice.setVisible(false);
      return;
    }
    const g = this.g;
    // The cake slides in from the right edge, then stands; it sinks away at the end.
    let x = CAKE_AT.x;
    let alpha = 1;
    if (run.phase === 'arrive') {
      const k = Math.min(1, run.ms / BDAY.arriveMs);
      x = CAKE_AT.x + (1 - (1 - (1 - k) ** 3)) * (W - CAKE_AT.x + 40);
    } else if (run.phase === 'leave') alpha = 1 - run.ms / BDAY.leaveMs;
    const bob = run.phase === 'arrive' ? Math.round(Math.abs(Math.sin(run.ms / 120)) * 2) : 0; // carried: a little bounce
    cake.setVisible(true).setPosition(Math.round(x), CAKE_AT.y - bob).setAlpha(alpha);
    // The candles: a flame each, flickering, with a soft glow, while they are lit.
    const x0 = Math.round(x) - (CAKE_SIZE.w * CAKE_SCALE) / 2;
    const y0 = CAKE_AT.y - bob - CAKE_SIZE.h * CAKE_SCALE;
    if (candlesLit(run)) {
      const now = this.scene.time.now;
      CAKE_CANDLES.forEach((c, i) => {
        const fx = x0 + (c.x + 1) * CAKE_SCALE;
        const fy = y0 + (c.y - 4) * CAKE_SCALE;
        const flick = Math.sin(now / 90 + i * 2.1) + Math.sin(now / 53 + i);
        const h = flick > 0.7 ? 4 : 3;
        g.fillStyle(0xffd35a, 0.14).fillRect(fx - 7, fy - 8, 14, 14);
        g.fillStyle(0xff8a3a, 1).fillRect(fx - 1 + (flick > 1.2 ? 1 : 0), fy - h * 2 + 2, 2, h * 2 - 2);
        g.fillStyle(0xffe27a, 1).fillRect(fx - 1, fy - h * 2 + 4, 2, 2);
        g.fillStyle(0xffffff, 0.9).fillRect(fx, fy - 2, 1, 2);
      });
    }
    if (run.phase === 'wait') {
      const pulse = 0.85 + 0.15 * Math.sin(this.scene.time.now / 260);
      this.hint.setVisible(true).setAlpha(pulse);
      // A dark backing pill so it reads over the grass.
      const w = Math.round(this.hint.width) + 8;
      const h = Math.round(this.hint.height) + 4;
      const px = Math.round(CAKE_AT.x - w / 2);
      const py = CAKE_AT.y + 6;
      g.fillStyle(PAL.outline, 0.88).fillRect(px, py, w, h).fillRect(px + 2, py - 1, w - 4, 1).fillRect(px + 2, py + h, w - 4, 1);
    }
    // The slice flies to Bestia, then she eats it in three bites.
    if (run.phase === 'cake' || run.phase === 'leave') {
      const dog = this.hooks.dogAt();
      const fly = run.phase === 'cake' ? Math.min(1, run.ms / 900) : 1;
      const tx = dog.x + dog.face * 16;
      const ty = dog.y + 1;
      const sx = this.sliceFrom.x + (tx - this.sliceFrom.x) * fly;
      const sy = this.sliceFrom.y + (ty - this.sliceFrom.y) * fly - Math.sin(fly * Math.PI) * 26;
      const eaten = run.phase === 'leave' ? 1 : Math.max(0, Math.min(1, (run.ms - 1300) / 4800));
      const left = 1 - Math.floor(eaten * 4) / 4;
      this.slice.setVisible(left > 0 && fly > 0).setPosition(Math.round(sx), Math.round(sy)).setScale(fly < 1 ? CAKE_SCALE : 1.5).setCrop(0, 0, Math.max(1, Math.round(SLICE_SIZE.w * left)), SLICE_SIZE.h);
      this.heartMs -= dtMs;
      if (fly >= 1 && this.heartMs <= 0 && eaten < 1) {
        this.heartMs = 1300;
        this.hooks.dogHeart();
      }
    } else this.slice.setVisible(false);
    // The blown-out wicks smoke.
    for (const s of this.smoke) {
      s.age += dtMs;
      const k = s.age / 1300;
      if (k < 1) g.fillStyle(0xd9d4cc, 0.6 * (1 - k)).fillRect(Math.round(s.x + Math.sin(s.age / 160) * 2), Math.round(s.y - k * 24), 2, 2);
    }
    this.smoke = this.smoke.filter((s) => s.age < 1300);
  }

  private updateConfetti(dtMs: number): void {
    const g = this.g;
    const dt = dtMs / 1000;
    for (const c of this.confetti) {
      c.age += dtMs;
      if (c.age < 0) continue;
      c.vy += 300 * dt;
      c.vx *= 1 - 0.8 * dt;
      c.vy = Math.min(c.vy, 70 + (c.age > 1200 ? 0 : 200)); // a flutter: they slow to a drift as they fall
      c.x += c.vx * dt + Math.sin(c.age / 180 + c.life) * 0.3;
      c.y += c.vy * dt;
      const k = c.age / c.life;
      if (k < 1) g.fillStyle(c.color, Math.min(1, 3 * (1 - k))).fillRect(Math.round(c.x), Math.round(c.y), c.size, Math.floor(c.age / 120) % 2 === 0 ? c.size : 1);
    }
    this.confetti = this.confetti.filter((c) => c.age < c.life);
  }

  /** Alex's bubble (a plain cream box with the line, over her head) while the birthday is Pajkel's. */
  private updateBubble(dtMs: number): void {
    const b = this.alexBubble;
    this.bubbleText.setVisible(b !== null);
    if (!b) return;
    b.age += dtMs;
    if (b.age > BUBBLE_MS) {
      this.alexBubble = null;
      this.bubbleText.setVisible(false);
      return;
    }
    const alpha = Math.min(1, (BUBBLE_MS - b.age) / 400);
    const head = this.hooks.alexHead();
    if (this.bubbleText.text !== b.text) this.bubbleText.setText(b.text);
    const w = Math.round(this.bubbleText.width);
    const h = Math.round(this.bubbleText.height);
    const left = Math.min(Math.max(Math.round(head.x - w / 2), 4), W - 4 - w);
    const top = Math.round(head.y) - h - 14;
    const g = this.g;
    drawFrame(g, left, top, w, h, 'bubble', alpha);
    g.fillStyle(PAL.cream, alpha).fillRect(head.x - 1, top + h - 2, 3, 2);
    g.fillStyle(PAL.outline, alpha).fillRect(head.x - 2, top + h, 5, 1).fillRect(head.x - 1, top + h + 1, 3, 1).fillRect(head.x, top + h + 2, 1, 1);
    g.fillStyle(PAL.cream, alpha).fillRect(head.x - 1, top + h, 3, 1).fillRect(head.x, top + h + 1, 1, 1);
    this.bubbleText.setPosition(left, top).setAlpha(alpha);
  }

  // ---- Fireworks --------------------------------------------------------------------------------------

  private updateFireworks(dtMs: number): void {
    const show = this.show;
    if (!show) return;
    show.ms += dtMs;
    const g = this.g;
    show.plan.forEach((b, i) => {
      const t = show.ms - b.at;
      if (t < 0) return;
      if (!show.fired.has(i)) {
        show.fired.add(i);
        sound.play('cast', { charge: 0.25 });
      }
      if (t < ROCKET_MS) {
        // The rocket climbs from the far shore with a short tail.
        const k = 1 - (1 - t / ROCKET_MS) ** 2;
        const y = FAR_SHORE_Y - 4 + (b.y - (FAR_SHORE_Y - 4)) * k;
        const x = b.x + Math.sin(t / 70) * 1.2;
        g.fillStyle(0xffe9a8, 1).fillRect(Math.round(x), Math.round(y), 2, 2);
        for (let j = 1; j <= 5; j++) g.fillStyle(0xffb347, 0.7 - j * 0.12).fillRect(Math.round(x), Math.round(y + j * 3), 1, 2);
        return;
      }
      const s = t - ROCKET_MS;
      if (s > SPARK_MS) return;
      if (s < 40 && show.fired.has(1000 + i) === false) {
        show.fired.add(1000 + i);
        sound.play('sparkle');
      }
      const k = s / SPARK_MS;
      // A flash, then the sparks fly out and fall.
      if (s < 260) g.fillStyle(0xffffff, 0.6 * (1 - s / 260)).fillCircle(Math.round(b.x), Math.round(b.y), 16);
      if (s < 900) { g.fillStyle(b.color, 0.07 * (1 - s / 900)).fillCircle(Math.round(b.x), Math.round(b.y), 56); g.fillStyle(b.color, 0.07 * (1 - s / 900)).fillCircle(Math.round(b.x), Math.round(b.y), 34); }
      const n = Math.round(46 * b.size);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + hash01(i * 17 + j) * 0.3;
        const sp = (46 + hash01(i * 31 + j * 7) * 34) * b.size;
        const r = sp * (1 - Math.exp(-3.2 * (s / 1000))) / 3.2;
        const px = b.x + Math.cos(a) * r;
        const py = b.y + Math.sin(a) * r + 38 * (s / 1000) ** 2;
        const alpha = Math.min(1, 3 * (1 - k)) * (0.75 + 0.25 * Math.sin(s / 60 + j));
        const col = j % 5 === 0 ? 0xffffff : b.color;
        g.fillStyle(col, alpha * 0.5).fillRect(Math.round(px) - 1, Math.round(py) - 1, 4, 4);
        g.fillStyle(col, alpha).fillRect(Math.round(px), Math.round(py), 2, 2);
        g.fillStyle(col, alpha * 0.4).fillRect(Math.round(px - Math.cos(a) * 3), Math.round(py - Math.sin(a) * 3 - 1), 1, 1);
        // The reflection on the water: squashed, faint.
        const ry = FAR_SHORE_Y + (FAR_SHORE_Y - py) * 0.35;
        if (ry > FAR_SHORE_Y + 2) g.fillStyle(col, alpha * 0.25).fillRect(Math.round(px), Math.round(ry), 2, 1);
      }
    });
    if (show.ms > showLengthMs(show.kind)) this.show = null;
  }

  /** Leaves the show for what is on (a scene restart rebuilds the view anyway). */
  stopAll(): void {
    this.run = null;
    this.show = null;
    this.confetti = [];
    this.alexBubble = null;
  }

  /** Dev: how long the plan of a kind is (for the harness). */
  get fireworksMs(): number {
    return this.show ? showLengthMs(this.show.kind) : 0;
  }

}
