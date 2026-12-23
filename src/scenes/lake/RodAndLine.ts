import Phaser from 'phaser';
import { multiply, pixelEllipse } from '../fxMath';
import { sound } from '../../audio/sound';
import { biteFx, nibbleFx, nightTip, tipFlash } from '../../art/biteFx';
import { lerpColor, type DayLook } from '../../art/dayCycle';
import { BOBBER_X, distanceToY, ROD_TIP, W } from '../../art/layout';
import { PAL } from '../../art/palette';
import { SHOW_OFF_FISH_ANCHOR, alexCrankKey, alexKey, alexShowOffKey } from '../../art/characters';
import { crankFrame, lureScreenPos } from '../../art/spinFx';
import { fishHugKey, fishKey, fishSizeClass, isHugged } from '../../art/fishArt';
import { TEX } from '../../art/textures';
import { aimCastX, castDistance, chargePower } from '../../core/casting';
import { CATCH_BAR_TUNING } from '../../core/catchBar';
import { LINE_FIGHT_TUNING } from '../../core/data/lineFight';
import { inGold, leanOfThumb, lineGearOf, surgeLevel, warnLevel } from '../../core/lineFight';
import { IRONJAW } from '../../core/data/legendary';
import { bandBendY, EDDY_X } from '../../art/riverArt';
import { activeRig } from '../../core/inventory';
import { gearOfFight, type FishingState } from '../../core/fishingSession';
import { tr } from '../../i18n';
import { SPIN_ROD } from '../../core/data/spinning';
import { CatchBarView } from '../CatchBarView';
import { holePos } from '../../art/pondArt';
import { coverKindOf, depthLeft, fishScreenPos, LineFightView, type FightAnchor } from '../LineFightView';
import { driftPos } from '../../core/current';
import { dogVisible } from '../companions/behaviour';
import { luckyBarGear } from '../../core/luckyStone';
import { HAPTICS, vibrate } from '../haptics';
import { ALEX_POS, ROD_HAND } from './shared';
import type { LakeScene } from '../LakeScene';

const NIBBLE_ANIM_MS = 260;

/** Where the hugged fish's head end sits on Alex's sprite (her chest), and how far the hug leans to her side (sprite px). */
const HUG_HEAD_Y = 23;

const HUG_DX = 0;

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'companions' | 'ctx' | 'elapsed' | 'fishShadows' | 'flags' | 'loc' | 'look' | 'lookOverride' | 'panel' | 'player' | 'pondView' | 'send' | 'spin'
  | 'state' | 'stateAge' | 'weather'
>;

/** The rod, the line and the bobber as they are drawn, and the feel of a line fight. */
export class RodAndLine {
  alexImg!: Phaser.GameObjects.Image;
  bobberImg!: Phaser.GameObjects.Image;
  catchBar!: CatchBarView;
  /** How deep the bait hung when the fish took it (0..1): where its way up starts on the gauge. */
  private hookDepth = 0.6;
  /** The hole her line was last in. */
  hole = 0;
  lineView!: LineFightView;
  /** Line fights seen this.h session: the first few show the hint line. */
  lineFights = 0;
  /** The thumb that leans the rod (slice 56): its pointer and the x the lean is measured from. */
  leanThumb: { id: number; origin: number } | null = null;
  /** The rod's drawn lean, eased toward the thumb's. */
  rodLean = 0;
  /** Last frame's line-fight phase, to pulse the phone when a surge starts. */
  lineHaptic = { phase: '', buzzAge: 0, tickAge: 0, gold: false };
  /** The fish she holds up in the show-off (a separate sprite so slice 6 can swap species). */
  showOffFish!: Phaser.GameObjects.Image;
  showOffHands!: Phaser.GameObjects.Image;
  /** Eased rod bend while fighting: more while the thumb is down, less when released. */
  fightBend = 8;
  /** Where the fight is centred while it eases from the drifted bobber back to the middle (slice 25c); null at a lake. */
  fightFrom: FightAnchor | null = null;
  alertMark!: Phaser.GameObjects.Text;
  /** Animation progress 0..1 for the current casting/retrieving state. */
  anim = 0;
  /** Ripple rings on the water. */
  ripples: { x: number; y: number; age: number; big: boolean }[] = [];
  /** Time since the last nibble, for the bobber dip animation. */
  nibbleAge = Infinity;
  /** Time since the float went under for the real bite (0 outside the hook window), for the bite splash (slice 37). */
  biteAge = 0;

  constructor(private readonly h: Host) {}

  /** Where a drifting bobber sits (slice 25c): `x` along its run from the landing to the eddy, `dy` the band's bend offset there so it stays in its band. Still water: the landing column. */
  driftSpot(drift: number | undefined, aimX?: number): { x: number; dy: number } {
    // Clear water (slice 35c): the aimed cast lands in its own column (no current there, so no drift).
    if (drift === undefined || !this.h.loc.current) return { x: aimX ?? BOBBER_X, dy: 0 };
    // Slice 54: an aimed cast drifts from where it landed; one that landed left of the eddy (the willow's bank) is already in the slack and stays.
    const from = aimX ?? BOBBER_X;
    const x = Phaser.Math.Linear(from, Math.min(from, EDDY_X), driftPos(drift));
    return { x, dy: bandBendY(x) };
  }

  /** The line fight's centre: where the drifted bobber was at the hook, easing back to the middle over ~1.2 s. */
  private fightAnchor(): FightAnchor | undefined {
    // On the ice (slice 60) the fish pulls about under the hole she hooked it through.
    if (this.h.loc.ice) return { x: holePos(this.hole).x, dy: 0, holeY: holePos(this.hole).y };
    const from = this.fightFrom;
    if (!from) return undefined;
    const t = Math.min(1, this.h.stateAge / 1200);
    const k = t * t * (3 - 2 * t);
    return { x: Phaser.Math.Linear(from.x, BOBBER_X, k), dy: from.dy * (1 - k) };
  }

  /** The spinning rod is in her hands (slice 32): chosen while she waits to cast, or the cast in the water is a lure cast. */
  spinRodOut(): boolean {
    const k = this.h.state.kind;
    return k === 'idle' || k === 'charging' ? activeRig(this.h.player) === 'spin' : this.h.spin.active;
  }

  bobberPosition(): { x: number; y: number } | null {
    const s = this.h.state;
    if (this.h.loc.ice) return this.iceLineEnd();
    if (s.kind === 'casting') {
      // Arc from rod tip to the landing point; "height" shown as upward offset.
      const t = this.anim;
      // At the river the water's bands bend (slice 25c): the bobber lands where its drifting self will sit at the start of the run.
      const targetY = distanceToY(s.distanceM) + (this.h.loc.current ? bandBendY(s.aimX ?? BOBBER_X) : 0);
      const tip = this.rodTip();
      const y = Phaser.Math.Linear(tip.y, targetY, t) - Math.sin(Math.PI * t) * (30 + s.distanceM * 2);
      return { x: Phaser.Math.Linear(tip.x, s.aimX ?? BOBBER_X, t), y };
    }
    if (s.kind === 'waiting') {
      // Settled in the eddy (slice 25c): calmer, with a slow circular sway.
      const settled = s.drift !== undefined && s.drift >= 1;
      const spot = this.driftSpot(s.drift, s.aimX);
      const bob = Math.round(Math.sin(this.h.elapsed / 400) * (settled ? 0.6 : 1.2) + (settled ? Math.sin(this.h.elapsed / 1300) * 0.9 : 0));
      const sway = settled ? Math.round(Math.cos(this.h.elapsed / 1300) * 1.5) : 0;
      // A nibble tugs the bobber down briefly.
      const dip = this.nibbleAge < NIBBLE_ANIM_MS ? Math.round(Math.sin((this.nibbleAge / NIBBLE_ANIM_MS) * Math.PI) * 3) : 0;
      // A windy day pushes the bobber a few px sideways (purely visual; the line follows it).
      const drift = Math.round(this.h.weather.weatherVis('windy') * (Math.sin(this.h.elapsed / 1700) * 2.2 + Math.sin(this.h.elapsed / 610) * 0.8));
      return { x: spot.x + sway + drift, y: distanceToY(s.distanceM) + spot.dy + bob + dip };
    }
    if (s.kind === 'spinning') return lureScreenPos(s.spin.distanceM, s.spin.depth, this.driftSpot(s.spin.drift));
    if (s.kind === 'bite') {
      const shake = Math.round(Math.sin(this.h.elapsed / 30));
      const spot = this.driftSpot(s.drift, s.aimX);
      return { x: spot.x + shake, y: distanceToY(s.distanceM) + spot.dy + 3 };
    }
    if (s.kind === 'fighting') {
      // A line fight: the bobber rides under the splash at the end of the line.
      if (s.line) return fishScreenPos(s.line, this.h.elapsed, this.fightAnchor());
      // The bobber jerks with the fish: it follows the fish height on the bar and its speed.
      const { fish, fishVel } = s.bar;
      const kick = Phaser.Math.Clamp(fishVel * 9, -10, 10);
      const jitter = Math.sin(this.h.elapsed / 45) * Math.min(2.5, 0.6 + Math.abs(fishVel) * 4);
      return {
        x: (this.fightAnchor()?.x ?? BOBBER_X) + Math.round((fish - 0.5) * 24 + kick * 0.6 + jitter),
        y: distanceToY(s.distanceM) + 2 + Math.round((0.5 - fish) * 8 - kick * 0.5),
      };
    }
    if (s.kind === 'lost') {
      // Nothing pulls on it any more: it just floats and bobs.
      const spot = this.driftSpot(s.drift, s.aimX);
      return { x: spot.x, y: distanceToY(s.distanceM) + spot.dy + Math.round(Math.sin(this.h.elapsed / 400) * 1.2) };
    }
    if (s.kind === 'retrieving') {
      const t = this.anim * this.anim; // ease-in: starts slow, speeds up
      const spot = this.driftSpot(s.drift, s.aimX);
      return { x: Phaser.Math.Linear(spot.x, BOBBER_X, t), y: Phaser.Math.Linear(distanceToY(s.distanceM) + spot.dy, this.rodTip().y, t) };
    }
    return null;
  }

  /** Where her line meets the ice (slice 60): the float sits in the hole she chose, and comes up to the rod as she pulls it in. */
  private iceLineEnd(): { x: number; y: number } | null {
    const s = this.h.state;
    if (s.kind === 'idle' || s.kind === 'charging' || s.kind === 'caught') return null;
    const p = holePos(s.kind === 'jigging' ? s.jig.hole : this.hole);
    if (s.kind === 'retrieving') {
      const t = this.anim * this.anim;
      return { x: Phaser.Math.Linear(p.x, BOBBER_X, t), y: Phaser.Math.Linear(p.y, this.rodTip().y, t) };
    }
    const bob = s.kind === 'jigging' ? (this.nibbleAge < NIBBLE_ANIM_MS ? 2 : s.jig.sinceTapMs < 200 ? -2 : 0) : s.kind === 'bite' ? 2 : 0;
    const shake = s.kind === 'bite' || s.kind === 'fighting' ? Math.round(Math.sin(this.h.elapsed / 40)) : 0;
    return { x: p.x + shake, y: p.y + bob };
  }

  /** Current animated rod tip (and how much the rod bends), from the game state. */
  rodTip(): { x: number; y: number; bend: number } {
    const s = this.h.state;
    const t = this.h.elapsed / 1000;
    let dx = 0;
    let dy = 0;
    let bend = 3;
    const bobberY = 'distanceM' in s ? distanceToY(s.distanceM) : ROD_TIP.y;
    const tow = Math.sign(bobberY - ROD_TIP.y) || 1;
    switch (s.kind) {
      case 'idle':
      case 'waiting':
      case 'jigging':
        if (s.kind === 'jigging' && s.jig.sinceTapMs < 220) dy -= Math.sin((s.jig.sinceTapMs / 220) * Math.PI) * 9;
        dx = Math.sin(t * 1.1);
        dy += Math.sin(t * 0.8 + 1) * 0.9;
        if (this.nibbleAge < NIBBLE_ANIM_MS) dy += Math.sin(this.nibbleAge / 32) * 2.5 * (1 - this.nibbleAge / NIBBLE_ANIM_MS);
        break;
      case 'charging': {
        const p = chargePower(s.heldMs);
        dx = -16 * p;
        dy = 52 * p;
        bend = 3 + 8 * p;
        break;
      }
      case 'casting': {
        const ms = this.h.stateAge;
        dy = ms < 110 ? Phaser.Math.Linear(40, -16, ms / 110) : -16 * Math.exp(-(ms - 110) / 110) * Math.cos((ms - 110) / 45);
        bend = ms < 110 ? 2 : 3 + Math.max(0, 8 * Math.exp(-(ms - 110) / 90));
        break;
      }
      case 'bite':
        dx = 4 + Math.sin(t * 40);
        dy = tow * 5;
        bend = 9;
        break;
      case 'fighting': {
        if (s.line) {
          // The tip dips and trembles with the tension, and jerks when a surge is telegraphed and when it hits.
          const ten = s.line.tension;
          const warn = warnLevel(s.line);
          const pull = surgeLevel(s.line);
          const redNow = ten >= lineGearOf(this.h.ctx.barGear).snapLimit ? 1 : 0;
          dx = 3 + Math.sin(t * 18) * (0.8 + 1.6 * ten) + Math.sin(t * 70) * 2.5 * redNow;
          dy = tow * (4 + 9 * ten + 5 * pull) + Math.sin(t * 29) * (0.8 + 1.4 * ten) + (warn > 0 ? Math.sin(t * 60) * 2.4 * warn : 0);
          bend = this.fightBend + Math.sin(t * 24) * (0.6 + 1.2 * ten);
          // The rod leans with the thumb (slice 56).
          dx += 28 * this.rodLean;
          dy += 6 * Math.abs(this.rodLean);
          break;
        }
        const hold = s.bar.holding;
        dx = 3 + Math.sin(t * 18) * (hold ? 1.5 : 1);
        dy = tow * (hold ? 11 : 6) + Math.sin(t * 29) * (hold ? 2 : 1.2);
        bend = this.fightBend + Math.sin(t * 24) * (hold ? 1.6 : 0.8);
        break;
      }
      case 'lost': {
        // The tip springs back when the fish comes off.
        const ms = this.h.stateAge;
        dy = -10 * Math.exp(-ms / 160) * Math.cos(ms / 55);
        bend = 3 + 8 * Math.exp(-ms / 200);
        break;
      }
      case 'retrieving':
        if (this.h.spin.snagging) {
          ({ dx, dy, bend } = this.h.spin.rodMotion(s, this.h.elapsed));
          break;
        }
        dy = 12 * Math.sin(this.anim * Math.PI);
        bend = 6;
        break;
      case 'spinning':
        ({ dx, dy, bend } = this.h.spin.rodMotion(s, this.h.elapsed));
        break;
    }
    return { x: Math.round(ROD_TIP.x + dx), y: Math.round(ROD_TIP.y + dy), bend };
  }

  /**
   * The rod, held out to the upper right: cork grip, small reel, a 2 px blank tapering to 1 px,
   * line guides and a red tip. Drawn as pixels with a dark rim so it reads on water and planks.
   */
  drawRod(g: Phaser.GameObjects.Graphics, look: DayLook, tip: { x: number; y: number; bend: number }): void {
    const hand = ROD_HAND;
    const dxv = tip.x - hand.x;
    const dyv = tip.y - hand.y;
    const len = Math.hypot(dxv, dyv) || 1;
    const ux = dxv / len;
    const uy = dyv / len;
    // The butt pokes out behind the hand.
    const p0 = { x: hand.x - ux * 6, y: hand.y - uy * 6 };
    const total = len + 6;
    // Bend toward the right of the rod direction (the tip droops under load).
    const ctrl = { x: (p0.x + tip.x) / 2 - uy * tip.bend, y: (p0.y + tip.y) / 2 + ux * tip.bend };
    const tint = (c: number) => multiply(c, look.worldTint);
    const rim = PAL.outline;
    const n = Math.ceil(total * 1.5);
    const pts: { x: number; y: number; t: number; th: number }[] = [];
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const x = Math.round(u * u * p0.x + 2 * u * t * ctrl.x + t * t * tip.x);
      const y = Math.round(u * u * p0.y + 2 * u * t * ctrl.y + t * t * tip.y);
      if (x === lx && y === ly) continue;
      lx = x;
      ly = y;
      pts.push({ x, y, t, th: t * total < 9 ? 2 : 1 });
    }
    // Subtle rim: a translucent shadow pixel under and beside the rod.
    for (const p of pts) g.fillStyle(rim, p.th > 1 ? 0.7 : 0.4).fillRect(p.x + 1, p.y + 1, p.th, p.th).fillRect(p.x - 1, p.y, 1, 1);
    for (const p of pts) {
      const grip = p.t * total < 9;
      const c = grip ? ((p.x + p.y) % 3 === 0 ? PAL.sandDark : PAL.sand) : p.t < 0.7 ? PAL.woodHi : PAL.strawLight;
      g.fillStyle(tint(c)).fillRect(p.x, p.y, p.th, p.th);
    }
    // Line guides.
    for (const gt of [0.45, 0.68, 0.88]) {
      const p = pts[Math.min(pts.length - 1, Math.floor(gt * pts.length))];
      g.fillStyle(tint(PAL.white)).fillRect(p.x + 1, p.y - 1, 1, 1);
    }
    // Reel under the grip.
    const rx = Math.round(hand.x - ux * 1) - 1;
    const ry = Math.round(hand.y - uy * 1) + 2;
    g.fillStyle(rim).fillRect(rx - 1, ry - 1, 6, 6);
    g.fillStyle(tint(PAL.stone)).fillRect(rx, ry, 4, 4);
    g.fillStyle(tint(PAL.stoneLight)).fillRect(rx, ry, 2, 2);
    g.fillStyle(tint(PAL.gold)).fillRect(rx + 3, ry + 3, 1, 1);
    // Red tip.
    g.fillStyle(PAL.redLight).fillRect(tip.x, tip.y, 2, 1);
  }

  /** `sag` bows the line sideways, `droop` lets it hang down (a slack line). */
  drawLine(g: Phaser.GameObjects.Graphics, look: DayLook, tip: { x: number; y: number }, bx: number, by: number, sag: number, droop = 0, tone = 0xffffff): void {
    const color = multiply(multiply(PAL.white, tone), lerpColor(0xffffff, look.worldTint, 0.6));
    const cx = (tip.x + bx) / 2 + sag;
    const cy = (tip.y + by) / 2 + droop;
    const len = Math.hypot(bx - tip.x, by - tip.y);
    const n = Math.max(6, Math.ceil(len / 1.5));
    g.fillStyle(color, 0.85);
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const x = Math.round(u * u * tip.x + 2 * u * t * cx + t * t * bx);
      const y = Math.round(u * u * tip.y + 2 * u * t * cy + t * t * by);
      if (x === lx && y === ly) continue;
      g.fillRect(x, y, 1, 1);
      lx = x;
      ly = y;
    }
  }

  /**
   * Bites readable with the sound off (slice 37): droplets and a dot ring on a nibble, a bright gold and white splash and a
   * flashing tip on the real bite, and a brighter tip with a faint halo at night. Whole pixels, relative to the bobber.
   */
  drawBiteFx(g: Phaser.GameObjects.Graphics, tintFx: (c: number) => number, look: DayLook, x: number, y: number, kind: string): void {
    const px = Math.round(x);
    const py = Math.round(y);
    const under = kind === 'bite' || kind === 'fighting';
    const stick = this.h.loc.current !== undefined && this.h.player.riverFloat === true;
    const tipY = py + (stick ? (under ? -5 : -7) : under ? -4 : -5);
    const tone = { foam: PAL.foam, gold: PAL.gold, white: PAL.white } as const;
    const dots = kind === 'bite' ? biteFx(this.biteAge) : kind === 'waiting' ? nibbleFx(this.nibbleAge) : [];
    for (const d of dots) {
      g.fillStyle(d.tone === 'foam' ? tintFx(tone.foam) : tone[d.tone], d.alpha);
      g.fillRect(px + d.dx, py + d.dy, d.size, d.size);
    }
    if (kind !== 'waiting' && kind !== 'bite') return;
    const night = nightTip(look.starAlpha);
    if (night.halo > 0) {
      pixelEllipse(g, px, tipY, 3, 2, night.colour, night.halo);
    }
    const flash = kind === 'bite' ? tipFlash(this.biteAge) : 0;
    const tipColour = flash > 0.5 ? PAL.white : night.halo > 0 ? night.colour : 0;
    if (tipColour) {
      g.fillStyle(tipColour, 1);
      g.fillRect(px, tipY, 1, 2);
    }
  }

  /** `under`: pulled below the surface, only the antenna tip shows. */
  placeBobber(x: number, y: number, under: boolean, look: DayLook): void {
    const px = Math.round(x);
    const py = Math.round(y);
    this.bobberImg.setVisible(true).setTint(lerpColor(0xffffff, look.worldTint, 0.55));
    // The trotting float (slice 25g) is a slim stick float at the river; the lake keeps the round bobber.
    const stick = this.h.loc.current !== undefined && this.h.player.riverFloat === true;
    if (under) {
      this.bobberImg.setTexture(stick ? TEX.stickFloatUnder : TEX.bobberUnder).setOrigin(0.5, 1).setPosition(px, py - 1);
    } else {
      this.bobberImg.setTexture(stick ? TEX.stickFloat : TEX.bobber).setOrigin(0.5, stick ? 0.7 : 5 / 9).setPosition(px, py);
    }
  }

  /**
   * Power feedback, kept in the top half of the screen so a thumb holding anywhere near the
   * bottom never covers it: a horizontal bar up top, plus a marker on the water showing where
   * the bobber would land right now.
   */
  drawPowerMeter(g: Phaser.GameObjects.Graphics, power: number): void {
    const full = power >= 1;
    const color = full ? PAL.redLight : PAL.gold;
    const edge = full ? PAL.red : PAL.sandDark;

    // Bar: dark frame, cream rim, amber fill with a highlight row and tick marks.
    const w = 240;
    const x = (W - w) / 2;
    const y = 78;
    g.fillStyle(PAL.outline).fillRect(x - 4, y - 3, w + 8, 18).fillRect(x - 3, y - 4, w + 6, 20);
    g.fillStyle(PAL.woodHi).fillRect(x - 3, y - 3, w + 6, 18);
    g.fillStyle(PAL.woodDeep).fillRect(x - 2, y - 2, w + 4, 16);
    const fillW = Math.round(w * power);
    g.fillStyle(edge).fillRect(x, y, fillW, 12);
    g.fillStyle(color).fillRect(x, y, fillW, 9);
    g.fillStyle(PAL.white, 0.55).fillRect(x, y, fillW, 2);
    if (full) g.fillStyle(PAL.gold).fillRect(x + w - 6, y - 1, 6, 14).fillStyle(PAL.white, 0.8).fillRect(x + w - 6, y - 1, 6, 2);
    g.fillStyle(PAL.woodDeep);
    for (let i = 1; i < 10; i++) g.fillRect(x + Math.round((w * i) / 10), y + 9, 1, 3);

    // Landing marker on the water.
    const distanceM = castDistance(power, this.spinRodOut() ? SPIN_ROD : this.h.ctx.rod);
    const pulse = 1 + Math.sin(this.h.elapsed / 120) * 0.2;
    // Clear water (slice 35c): the marker sits where the cast will land, under the thumb.
    const lx = this.h.loc.aim && !this.spinRodOut() && this.h.state.kind === 'charging' && this.h.state.pressX !== undefined ? aimCastX(this.h.state.pressX, this.h.loc.aim) : BOBBER_X;
    const ly = Math.round(distanceToY(distanceM) + (this.h.loc.current && !this.spinRodOut() ? bandBendY(lx) : 0));
    pixelEllipse(g, lx, ly, 8 * pulse, 2.5 * pulse, color, 0.95);
    g.fillStyle(color).fillRect(lx, ly, 1, 1);
  }

  /**
   * The line fight's phone and ear cues (slice 28): a short pulse when a surge is telegraphed, a heavier one when it hits, and a buzz while
   * the line is near the red or in it. The screen shows everything without them (haptics are Android only).
   */
  lineFightFeedback(s: Extract<FishingState, { kind: 'fighting' }>, deltaMs: number): void {
    const line = s.line;
    if (!line) return;
    if (this.lineHaptic.phase === '') {
      this.lineFights++; // a new line fight
      this.lineHaptic.gold = inGold(line);
      this.lineHaptic.tickAge = 0;
    }
    const prev = this.lineHaptic.phase === '' ? 'calm' : this.lineHaptic.phase;
    this.lineHaptic.phase = line.phase;
    if (line.phase === 'warn' && prev !== 'warn') {
      vibrate(HAPTICS.lineWarn);
      sound.play('nibble');
    } else if (line.phase === 'run' && prev !== 'run') {
      vibrate(HAPTICS.lineSurge);
    }
    // A tiny tick when the needle enters or leaves the gold: it helps feathering without looking (rate-limited).
    this.lineHaptic.tickAge += deltaMs;
    const gold = inGold(line);
    if (gold !== this.lineHaptic.gold) {
      this.lineHaptic.gold = gold;
      if (this.lineHaptic.tickAge >= LINE_FIGHT_TUNING.tickGapMs) {
        this.lineHaptic.tickAge = 0;
        vibrate(LINE_FIGHT_TUNING.tickMs);
      }
    }
    this.lineHaptic.buzzAge += deltaMs;
    const lim = lineGearOf(this.h.ctx.barGear).snapLimit;
    if (line.tension >= lim - 0.08 && this.lineHaptic.buzzAge > (line.tension >= lim ? 110 : 220)) {
      this.lineHaptic.buzzAge = 0;
      vibrate(line.tension >= lim ? HAPTICS.lineRed : HAPTICS.lineStrain);
    }
  }

  /** The first fights' hint (slice 56): holding and letting go, then sliding against the pull, a few seconds each. */
  lineHintText(): string {
    if (this.h.flags.plainLine) return tr('common.lineHintHold');
    return Math.floor(this.h.stateAge / 2600) % 2 === 0 ? tr('common.lineHintHold') : tr('common.lineHintLean');
  }

  /** A held thumb that slides sideways leans the rod (slice 56; only a Line fight listens). */
  slideThumb(pointer: Phaser.Input.Pointer): void {
    const thumb = this.leanThumb;
    if (!thumb || thumb.id !== pointer.id || !pointer.isDown || this.h.state.kind !== 'fighting' || !this.h.state.line || this.h.flags.plainLine) return;
    const { origin, lean } = leanOfThumb(thumb.origin, pointer.worldX, W);
    thumb.origin = origin;
    this.h.send({ type: 'lean', lean });
  }

  drawPond(look: DayLook, tintFx: (c: number) => number): void {
    if (!this.h.pondView) return;
    const s = this.h.state;
    if (s.kind === 'jigging') this.hookDepth = Math.max(0.15, s.jig.depth);
    const c = this.h.companions.state;
    const still = c.mode !== 'bed' && c.mode !== 'play' && dogVisible(c) && c.dog.shape !== 'sleep' && c.dog.shape !== 'curl';
    this.h.pondView.draw({
      elapsed: this.h.elapsed,
      tint: tintFx,
      worldTint: look.worldTint,
      idle: s.kind === 'idle' && !this.h.panel,
      jig: s.kind === 'jigging' ? s.jig : null,
      fishDepth: s.kind === 'fighting' ? this.hookDepth * (s.line ? depthLeft(s.line) : Math.min(1, (1 - s.bar.progress) / (1 - CATCH_BAR_TUNING.startProgress))) : null,
      hole: s.kind === 'jigging' ? s.jig.hole : null,
      dog: still ? { x: c.dog.x, y: c.dog.y, face: c.dog.face } : null,
    });
  }

  addRipple(distanceM: number, big: boolean): void {
    if (this.h.loc.ice) return; // nothing ripples on ice
    const spot = this.driftSpot('drift' in this.h.state ? this.h.state.drift : undefined, 'aimX' in this.h.state ? this.h.state.aimX : undefined);
    this.ripples.push({ x: spot.x, y: distanceToY(distanceM) + spot.dy, age: 0, big });
  }

  /** Alex: breathing, glancing round, cranking, or holding up what she caught. */
  drawAlex(): void {
    // Angler: 2-frame breathing, and the head turns when she glances around.
    const breath = (Math.floor(this.h.elapsed / 900) % 2) as 0 | 1;
    const showingOff = this.h.state.kind === 'caught';
    const cranking = this.h.state.kind === 'spinning' && this.h.state.spin.holding;
    const head = this.h.lookOverride ?? this.h.look.dir;
    const gl = this.h.fishShadows.glassesOn();
    this.alexImg.setTexture(showingOff ? alexShowOffKey(breath, gl) : cranking ? alexCrankKey(head, crankFrame(this.h.elapsed), gl) : alexKey(head, breath, gl));
    this.showOffFish.setVisible(showingOff);
    this.showOffHands.setVisible(showingOff);
    if (this.h.state.kind === 'caught') {
      const { speciesId, lengthCm } = this.h.state.hooked;
      if (isHugged(speciesId)) {
        // Too big for the chest: she hugs its head end (the sprite turned head-up) and the tail drags down onto the dock.
        this.showOffFish.setTexture(fishHugKey(speciesId));
        const fw = this.showOffFish.width;
        // The Ironjaw is far too heavy: she strains under it, the whole fish trembling and sagging a pixel or two (slice 35e).
        const strain = speciesId === IRONJAW.speciesId ? Math.round(Math.sin(this.h.elapsed / 70) * 1.2) : 0;
        this.showOffFish.setPosition(ALEX_POS.x + SHOW_OFF_FISH_ANCHOR.x - Math.floor(fw / 2) + HUG_DX + strain, ALEX_POS.y + HUG_HEAD_Y + (speciesId === IRONJAW.speciesId ? 1 : 0));
      } else {
        this.showOffFish.setTexture(fishKey(speciesId, fishSizeClass(speciesId, lengthCm)));
        // Held level at chest height at its real size: whole pixels, centred on the anchor.
        const fw = this.showOffFish.width;
        const fh = this.showOffFish.height;
        this.showOffFish.setPosition(
          ALEX_POS.x + SHOW_OFF_FISH_ANCHOR.x - Math.floor(fw / 2),
          ALEX_POS.y + SHOW_OFF_FISH_ANCHOR.y - Math.floor(fh / 2),
        );
      }
    }
  }

  /** The catch bar or the line fight's gauge, whichever this.h fight uses. */
  drawFightBar(look: DayLook): void {
    const s = this.h.state;
    const barTint = lerpColor(0xffffff, look.worldTint, 0.35);
    if (s.kind === 'fighting' && s.line) {
      this.catchBar.hide();
      this.lineView.update(s.line, gearOfFight(s, this.h.ctx.barGear, undefined), barTint, this.h.elapsed, s.fish.slipAfterMs, this.fightAnchor(), s.treasure, coverKindOf(this.h.loc.background));
    } else if (s.kind === 'fighting') {
      this.lineView.hide();
      this.catchBar.update(s.bar, s.lucky ? luckyBarGear(gearOfFight(s, this.h.ctx.barGear, undefined)) : gearOfFight(s, this.h.ctx.barGear, undefined), barTint, s.hooked.speciesId, s.fish.slipAfterMs, s.treasure);
    } else {
      this.catchBar.hide();
      this.lineView.hide();
    }
  }
}
