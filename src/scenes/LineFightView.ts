import Phaser from 'phaser';
import { distanceToY, BOBBER_X } from '../art/layout';
import { PAL } from '../art/palette';
import { FONT, FS, textPad } from '../font';
import { LINE_FIGHT_TUNING as T } from '../core/data/lineFight';
import type { BarGear } from '../core/gear';
import { hintDir, inGold, lineGearOf, perfectOutlook, surgeLevel, warnLevel, type LineFightState } from '../core/lineFight';
import { STAR_ROWS, multiplyColor } from './CatchBarView';
import { chestBlinkHidden, treasureProgress, treasureVisible, type TreasureState } from '../core/treasure';
import { TEX } from '../art/textures';

/**
 * The "feel the line" fight on the lake (slice 28): the pure `LineFightState` in, pixels out. The fish is a splash and swirl at the end of
 * the taut line, on the water; the line itself and the rod bend are drawn by LakeScene (they are the scene's rod and line), which asks
 * `fishScreenPos` where the fish is. This view draws the splash, the telegraph, and the small curved tension gauge by Alex's reel.
 * The gauge never relies on colour alone: the zones differ in thickness, in dots (slack) and in teeth (red), and the needle's position says the rest.
 */

const DEPTH = 15.6;
/** The tension gauge: a half circle (slack at the left, red at the right), by the reel, clear of the line and of Alex's head. */
export const LINE_DIAL = { cx: 106, cy: 312, r: 46 };
/** On the ice the holes lie where the gauge usually is, so it sits higher, over the far shore. */
const ICE_DIAL_CY = 218;
const GOLD_DARK = 0xb98a2c;
const STEEL = 0x6f86a0;
/** The lean indicator (slice 56): a track with a knob that follows the thumb, right of the dock under the rod. */
export const LEAN_MARK = { x: 298, y: 398 };

/** What a big fish swims for, by place (slice 56). */
export type CoverKind = 'reeds' | 'rope' | 'rocks' | 'posts' | 'ice';
export const coverKindOf = (background: string | undefined): CoverKind => (background === 'river' ? 'rope' : background === 'pond' ? 'ice' : background === 'quarry' || background === 'cave' ? 'rocks' : background === 'sea' ? 'posts' : 'reeds');

/** Where the fight is centred: `BOBBER_X` at a lake; at the river the fish starts where the drifted bobber was (slice 25c) and the scene eases it back. `dy` is the band's bend offset. */
export interface FightAnchor {
  x: number;
  dy: number;
  /** Ice fishing: the y of the hole her line goes down. The fish then never comes along the ice: it circles under it and rises to the hole. */
  holeY?: number;
}

/** How much of the way up is left under the ice, 1 (as deep as it was hooked) to 0 (at the hole). */
export const depthLeft = (line: Pick<LineFightState, 'distanceM' | 'startM'>): number => Math.min(1, Math.max(0, line.distanceM / line.startM));

/** Where the fish is on screen: sideways by the lateral offset (wider farther out), up the water with the distance. */
export function fishScreenPos(line: LineFightState, elapsedMs: number, anchor: FightAnchor = { x: BOBBER_X, dy: 0 }): { x: number; y: number; scale: number } {
  const far = Math.min(1, line.distanceM / 24);
  const spread = 26 + 48 * far;
  const surge = surgeLevel(line);
  const tremble = surge > 0 ? Math.sin(elapsedMs / 38) * 1.5 * surge : 0;
  if (anchor.holeY !== undefined) {
    const deep = depthLeft(line);
    return { x: anchor.x + line.lateral * (6 + 44 * deep) + tremble, y: anchor.holeY + Math.sin(elapsedMs / 700) * 5 * deep, scale: 1.7 - 0.75 * deep };
  }
  return {
    x: anchor.x + line.lateral * spread + tremble,
    y: distanceToY(line.distanceM) + anchor.dy + (surge > 0 ? Math.cos(elapsedMs / 45) * 0.8 : 0),
    scale: 1 + 0.9 * (1 - far),
  };
}

export class LineFightView {
  private g: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  /** Which way the fish last swam (for the shadow): -1 left, 1 right. */
  private facing = 1;
  private lastLateral = 0;
  private dialCy = LINE_DIAL.cy;
  /** The treasure glint's chest, shown once it is grabbed (slice 53). */
  private chest: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH);
    this.label = scene
      .add.text(LINE_DIAL.cx, LINE_DIAL.cy + 5, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#fff6e0', stroke: '#241a2e', strokeThickness: 3, padding: textPad(2, 1) })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH + 0.1);
    this.chest = scene.add.image(0, 0, TEX.chestOpen).setDepth(DEPTH + 0.2);
    this.hide();
  }

  hide(): void {
    this.chest.setVisible(false);
    this.g.clear();
    this.label.setVisible(false);
  }

  /** `tint` dims everything a little at night. `foam` is the splash colour already tinted by the scene. */
  update(line: LineFightState, gear: BarGear, tint: number, elapsedMs: number, slipAfterMs?: number, anchor?: FightAnchor, treasure?: TreasureState, cover: CoverKind = 'reeds'): void {
    const g = this.g;
    g.clear();
    const t = (c: number) => multiplyColor(c, tint);
    const pos = fishScreenPos(line, elapsedMs, anchor);
    const hole = anchor?.holeY !== undefined ? { x: anchor.x, y: anchor.holeY } : undefined;
    this.dialCy = hole ? ICE_DIAL_CY : LINE_DIAL.cy;
    if (Math.abs(line.lateral - this.lastLateral) > 0.002) this.facing = line.lateral > this.lastLateral ? 1 : -1;
    this.lastLateral = line.lateral;
    this.drawCover(g, line, pos, t, elapsedMs, cover, anchor);
    this.drawFish(g, line, pos, t, elapsedMs, hole);
    if (!line.plain) this.drawLean(g, line, t, elapsedMs);
    this.drawDial(g, line, gear, t, elapsedMs, slipAfterMs !== undefined);
    this.drawGlint(g, line, hole ? { ...hole, scale: 1 } : pos, t, elapsedMs, treasure, tint);
    this.label.setVisible(true).setY(this.dialCy + 5).setText(`${Math.max(0, Math.ceil(line.distanceM))} m`);
  }

  /**
   * The treasure glint (slice 53): a small twinkling star drifting on the water near the fish with a ring that fills while the needle is in the gold; grabbed, it
   * turns into an open chest that bobs on the water for the rest of the fight. A miss costs nothing: the glint just sinks.
   */
  private drawGlint(g: Phaser.GameObjects.Graphics, line: LineFightState, fish: { x: number; y: number; scale: number }, t: (c: number) => number, ms: number, treasure: TreasureState | undefined, tint: number): void {
    if (!treasureVisible(treasure) || chestBlinkHidden(treasure, line.elapsedMs)) {
      this.chest.setVisible(false);
      return;
    }
    const sec = ms / 1000;
    const grabbed = treasure.phase === 'grabbed';
    // It drifts in a lazy figure of eight beside the fish, always on the water in front of the fish's spot.
    const side = treasure.drift < 0.5 ? -1 : 1;
    const cx = Math.round(fish.x + side * (30 + 8 * Math.sin(sec * 0.9 + treasure.drift * 6)));
    const cy = Math.round(fish.y + 18 + 5 * Math.sin(sec * 1.3 + treasure.drift * 9));
    const r = 11;
    const p = treasureProgress(treasure);
    if (grabbed) {
      this.chest.setVisible(true).setTint(tint).setPosition(cx, cy - 4 + Math.round(Math.sin(sec * 3)));
      this.ellipse(g, cx, cy + 4, 9, 2, t(PAL.foam), 0.55);
      for (let i = 0; i < 4; i++) {
        const a = sec * 3 + (i * Math.PI) / 2;
        g.fillStyle(PAL.gold, 0.9).fillRect(Math.round(cx + Math.cos(a) * 14), Math.round(cy - 4 + Math.sin(a) * 12), 2, 2);
      }
      return;
    }
    this.chest.setVisible(false);
    // The glint: a four-point star that twinkles, on a faint ring that fills clockwise with the gold time.
    const tw = 0.6 + 0.4 * Math.abs(Math.sin(sec * 5));
    const len = Math.round(2 + 3 * tw);
    g.fillStyle(t(PAL.gold), 0.9).fillRect(cx - 1, cy - len, 2, len * 2).fillRect(cx - len, cy - 1, len * 2, 2);
    g.fillStyle(PAL.white, 0.95).fillRect(cx - 1, cy - 1, 2, 2);
    this.ellipse(g, cx, cy + 3, 8, 2, t(PAL.foam), 0.5);
    g.lineStyle(3, t(PAL.outline), 0.7).beginPath().arc(cx, cy, r, 0, Math.PI * 2).strokePath();
    if (p > 0) g.lineStyle(2, t(PAL.gold), 1).beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p).strokePath();
    if (inGold(line)) g.lineStyle(1, t(PAL.white), 0.9).beginPath().arc(cx, cy, r + 2, 0, Math.PI * 2).strokePath();
  }

  /** The splash and swirl at the end of the line, the telegraph before a surge, and the spray and wake of the run. */
  private drawFish(g: Phaser.GameObjects.Graphics, line: LineFightState, p: { x: number; y: number; scale: number }, t: (c: number) => number, ms: number, hole?: { x: number; y: number }): void {
    let x = Math.round(p.x);
    let y = Math.round(p.y);
    let k = p.scale;
    const surge = surgeLevel(line);
    const warn = warnLevel(line);
    const hush = line.phase === 'hush';
    const sec = ms / 1000;
    const ring = (rx: number, ry: number, a: number, dx = 0, dy = 0) => this.ellipse(g, x + dx, y + dy, rx, ry, t(PAL.foam), a);

    // The fish itself, a dark shape just under the surface, pointing where it swims (bigger when it is nearer).
    const f = this.facing;
    const len = Math.max(5, Math.round(8 * k));
    const hgt = Math.max(2, Math.round(2.8 * k));
    // Under the ice it is faint while it is deep and darkens as it rises.
    const bodyAlpha = (hush ? 0.45 : 0.82) * (hole ? 1 - 0.4 * depthLeft(line) : 1);
    for (let i = -len; i <= len; i++) {
      const hh = Math.max(1, Math.round(hgt * Math.sqrt(1 - (i / (len + 1)) ** 2)));
      g.fillStyle(0x10233a, bodyAlpha).fillRect(x + i * f - (f < 0 ? 0 : 0), y - hh + 1, 1, hh * 2 - 1);
      g.fillStyle(t(PAL.shallow3), bodyAlpha * 0.55).fillRect(x + i * f, y - hh + 1, 1, 1); // a light back
    }
    for (let j = 1; j <= Math.max(3, Math.round(3.5 * k)); j++) {
      const th = Math.max(1, Math.round(j * 0.7));
      g.fillStyle(0x10233a, bodyAlpha).fillRect(x - (len + j) * f, y - th, 1, th * 2 + 1); // the tail fin, flared
    }
    g.fillStyle(PAL.white, hush ? 0.3 : 0.9).fillRect(x + Math.round(len * 0.55) * f, y - 1, 1, 1); // the eye

    // Through the ice only the hole has open water: the swirl, the splashes and the signs belong there, not over the shadow.
    if (hole) {
      x = hole.x;
      y = hole.y;
      k = 0.9;
    }

    // The swirl: foam flecks circling it, faster when it surges, still when it plays dead.
    const speed = hush ? 0.6 : 2.2 + 5 * surge + 3 * warn;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = sec * speed + (i / n) * Math.PI * 2;
      const rx = (7 + 2 * Math.sin(sec * 3 + i)) * k;
      g.fillStyle(t(PAL.foam), hush ? 0.4 : 0.9).fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * rx * 0.34), 1, 1);
    }
    ring(7 * k, 2.4 * k, 0.55);
    // A steady ripple, always.
    const ph = (sec * 0.9) % 1;
    ring((5 + ph * 12) * k, (1.6 + ph * 3.6) * k, (1 - ph) * 0.6);

    // The telegraph: the splash swells, a second and third ring spread, and spray lifts. It is the thing to read before the pull.
    if (warn > 0) {
      ring((8 + warn * 16) * k, (2.8 + warn * 6) * k, 0.95);
      ring((8 + warn * 16) * k + 1, (2.8 + warn * 6) * k + 1, 0.6);
      ring((5 + warn * 10) * k, (1.8 + warn * 4) * k, 0.9);
      const sprays = 6 + Math.round(warn * 8);
      for (let i = 0; i < sprays; i++) {
        const a = (i / sprays) * Math.PI * 2 + sec * 4;
        const lift = (3 + warn * 11) * k * (0.5 + 0.5 * Math.abs(Math.sin(a * 2.3 + sec * 9)));
        g.fillStyle(t(PAL.white), 0.95).fillRect(Math.round(x + Math.cos(a) * (6 + warn * 9) * k), Math.round(y - lift), 2, 2);
      }
      // A bold mark over it: it reads without colour.
      const bob = Math.round(Math.sin(sec * 30));
      const my = y - Math.round(20 * k) + bob;
      g.fillStyle(PAL.outline, 1).fillRect(x - 3, my - 2, 8, 13).fillRect(x - 2, my + 12, 6, 5);
      g.fillStyle(t(PAL.redLight), 1).fillRect(x - 1, my - 1, 4, 10).fillRect(x - 1, my + 13, 4, 3);
      g.fillStyle(t(PAL.white), 0.7).fillRect(x - 1, my - 1, 1, 10);
    }
    // A sideways cut is telegraphed: a big splash on the side it will dart to, and a big arrow pointing there (twice the first size).
    if (line.cutWarn > 0) {
      const dir = line.cutTarget >= line.lateral ? 1 : -1;
      const w = 1 - line.cutWarn / T.cutWarnS;
      const off = dir * Math.round(24 * k);
      const sx = x + off;
      if (!hole) ring((6 + w * 10) * k, (2.4 + w * 4) * k, 0.9, off, 0);
      if (!hole) ring((4 + w * 6) * k, (1.6 + w * 2.6) * k, 0.7, off, 0);
      for (let i = 0; i < (hole ? 0 : 6); i++) g.fillStyle(t(PAL.white), 0.9).fillRect(sx + (i - 3) * 4, y - 4 - Math.round(w * 8 + (i % 2) * 4), 2, 4);
      const ax = Math.min(345, Math.max(15, x + dir * Math.round(48 * k)));
      const on = Math.floor(ms / 90) % 2 === 0 ? 1 : 0.6;
      for (let s = 0; s <= 8; s++) {
        const px2 = ax - dir * (8 - s);
        g.fillStyle(PAL.outline, on).fillRect(px2 - 2, y - 10 + s - 2, 8, 8).fillRect(px2 - 2, y + 10 - s - 2, 8, 8);
      }
      for (let s = 0; s <= 8; s++) {
        const px2 = ax - dir * (8 - s);
        g.fillStyle(t(PAL.white), on).fillRect(px2, y - 10 + s, 4, 4).fillRect(px2, y + 10 - s, 4, 4);
      }
    }
    // The run: a big churn, a wake streaming behind the fish, and flying drops.
    if (surge > 0) {
      const big = 0.5 + 0.5 * surge;
      ring((10 + 9 * surge) * k, (3.4 + 3 * surge) * k, 0.95);
      ring((10 + 9 * surge) * k + 1, (3.4 + 3 * surge) * k + 1, 0.55);
      ring((6 + 4 * surge) * k, (2 + 1.5 * surge) * k, 0.9);
      for (let i = 1; i <= (hole ? 0 : 9); i++) {
        const lag = i * 4.5 * k;
        const wx = x - Math.round(lag) * f;
        g.fillStyle(t(PAL.white), (0.95 - i * 0.07) * big).fillRect(wx, y - 1 + (i % 2), 3, 2);
        g.fillStyle(t(PAL.foam), (0.7 - i * 0.06) * big).fillRect(wx - f * 3, y + 3 + i, 3, 1).fillRect(wx - f * 3, y - 4 - i, 3, 1);
      }
      // Chevrons point where it runs: the pull reads by shape and motion, not by colour.
      const dir = line.runDir;
      const pulse = Math.floor(sec * 8) % 3;
      for (let i = 0; i < 3; i++) {
        const cxv = Math.min(350, Math.max(10, x + dir * Math.round((16 + i * 7) * k)));
        const on = i === pulse ? 1 : 0.65;
        // The arms start behind and meet at the tip, which points the way it runs.
        for (let s = 0; s <= 6; s++) {
          const ax = cxv - dir * (6 - s);
          g.fillStyle(PAL.outline, on).fillRect(ax - 1, y - 7 + s - 1, 4, 4).fillRect(ax - 1, y + 7 - s - 1, 4, 4);
        }
        for (let s = 0; s <= 6; s++) {
          const ax = cxv - dir * (6 - s);
          g.fillStyle(t(PAL.white), on).fillRect(ax, y - 7 + s, 2, 2).fillRect(ax, y + 7 - s, 2, 2);
        }
      }
      for (let i = 0; i < 12; i++) {
        const a = Math.sin(sec * 17 + i * 2.1);
        const b = (sec * 5 + i * 0.31) % 1;
        g.fillStyle(t(PAL.white), 0.95 * (1 - b)).fillRect(Math.round(x + a * 15 * k), Math.round(y - 2 - Math.sin(b * Math.PI) * 15 * k), 2, 2);
      }
    }
  }

  /**
   * The cover a big fish swims for (slice 56): the patch on its side, flashing with a "!" while it is only telegraphed; during the swim a dotted trail from the
   * fish and a bar under the patch that fills as it gets there (leaning away empties it).
   */
  private drawCover(g: Phaser.GameObjects.Graphics, line: LineFightState, fish: { x: number; y: number }, t: (c: number) => number, ms: number, kind: CoverKind, anchor: FightAnchor = { x: BOBBER_X, dy: 0 }): void {
    const c = line.cover;
    if (!c) return;
    const onIce = anchor.holeY !== undefined;
    const spread = onIce ? 48 : 26 + 48 * Math.min(1, c.atM / 24);
    const x = Math.round(Math.min(334, Math.max(onIce ? 52 : 26, anchor.x + c.side * (spread + 14))));
    const y = Math.round(anchor.holeY ?? distanceToY(c.atM) + anchor.dy);
    const flash = c.stage === 'warn' && Math.floor(ms / 120) % 2 === 0;
    const px = (dx: number, dy: number, w: number, h: number, colour: number, a = 1) => g.fillStyle(flash ? PAL.white : t(colour), a).fillRect(x + dx, y + dy, w, h);
    this.ellipse(g, x, y + 3, 24, 6, t(PAL.foam), 0.8);
    if (kind === 'reeds') {
      for (let i = -6; i <= 6; i++) {
        const h = 12 + ((i * 7 + 42) % 11);
        const sway = Math.round(Math.sin(ms / 500 + i));
        px(i * 3, -h + 4, 1, h, i % 2 === 0 ? PAL.leaf : PAL.leafDark);
        px(i * 3 + sway, -h + 1, 1, 3, i % 2 === 0 ? PAL.leaf : PAL.leafDark);
        if (i % 3 === 0) px(i * 3 + sway - 1, -h - 1, 3, 6, PAL.wood);
      }
    } else if (kind === 'rope') {
      for (let dx = -26; dx <= 26; dx++) px(dx, -8 + Math.round(9 * (1 - (dx / 26) ** 2)), 1, 3, dx % 4 === 0 ? PAL.sandDark : PAL.sand);
      for (const dx of [-28, 25]) {
        px(dx, -18, 4, 22, PAL.wood);
        px(dx, -18, 4, 2, PAL.woodHi);
      }
    } else if (kind === 'ice') {
      // A ridge of broken ice with sharp edges: the line would rub on it.
      for (const [cx, hw, h] of [[-15, 7, 11], [14, 8, 13], [-3, 9, 20]] as const) {
        for (let row = 0; row < h; row++) {
          const w = Math.max(1, Math.round(hw * (1 - row / h)));
          px(cx - w - 1, 4 - row, w * 2 + 2, 1, PAL.outline);
          px(cx - w, 4 - row, w, 1, 0xf2faff);
          px(cx, 4 - row, w, 1, 0x7fa9cc);
        }
      }
    } else if (kind === 'rocks') {
      // Three rounded boulders: dark rim, a lit cap.
      for (const [cx, hw, h] of [[-14, 10, 12], [13, 8, 9], [0, 12, 18]] as const) {
        for (let row = 0; row < h; row++) {
          const w = Math.round(hw * Math.sqrt(1 - (row / h) ** 2));
          px(cx - w - 1, 4 - row, w * 2 + 2, 1, PAL.outline);
          px(cx - w, 4 - row, w * 2, 1, row > h * 0.65 ? PAL.stoneLight : row > h * 0.25 ? PAL.stone : PAL.stoneDark);
        }
        px(cx - 2, 4 - h, 4, 1, PAL.outline);
      }
    } else {
      for (const [dx, h] of [[-16, 20], [-3, 26], [11, 17]] as const) {
        px(dx, 4 - h, 6, h, PAL.wood);
        px(dx, 4 - h, 2, h, PAL.woodHi);
        px(dx - 1, 4 - h, 8, 2, PAL.woodHi);
        px(dx, -3, 6, 4, PAL.stoneLight);
      }
    }
    if (c.stage === 'warn') {
      const my = y - 44 + Math.round(Math.sin(ms / 40));
      g.fillStyle(PAL.outline, 1).fillRect(x - 4, my - 1, 9, 14).fillRect(x - 3, my + 13, 7, 6);
      g.fillStyle(t(PAL.gold), 1).fillRect(x - 2, my, 5, 11).fillRect(x - 2, my + 14, 5, 4);
    } else {
      for (let i = 1; i < 8; i++) {
        const k = (i + ((ms / 120) % 1)) / 8;
        g.fillStyle(t(PAL.gold), 0.9).fillRect(Math.round(fish.x + (x - fish.x) * k) - 1, Math.round(fish.y + (y - fish.y) * k) - 1, 2, 2);
      }
    }
    const w = 40;
    g.fillStyle(PAL.outline, 1).fillRect(x - w / 2 - 1, y + 9, w + 2, 6);
    g.fillStyle(t(PAL.outlineSoft), 1).fillRect(x - w / 2, y + 10, w, 4);
    g.fillStyle(t(PAL.redLight), 1).fillRect(x - w / 2, y + 10, Math.round(w * Math.min(1, Math.max(0, c.p))), 4);
  }

  /**
   * Which way to lean (slice 56): a small track whose knob follows the thumb, and, while the fish pulls to one side, a big double arrow pointing the other way.
   * The arrow blinks white until she leans that way, then stays gold.
   */
  private drawLean(g: Phaser.GameObjects.Graphics, line: LineFightState, t: (c: number) => number, ms: number): void {
    const { x, y } = LEAN_MARK;
    g.fillStyle(PAL.outline, 0.7).fillRect(x - 24, y - 3, 49, 7);
    g.fillStyle(t(PAL.outlineSoft), 1).fillRect(x - 22, y - 1, 45, 3);
    g.fillStyle(t(PAL.stoneLight), 1).fillRect(x, y - 2, 1, 5);
    const kx = x + Math.round(line.lean * 19);
    g.fillStyle(PAL.outline, 1).fillRect(kx - 4, y - 6, 9, 13);
    g.fillStyle(t(line.lean === 0 ? PAL.stoneLight : PAL.white), 1).fillRect(kx - 3, y - 5, 7, 11);
    const dir = hintDir(line);
    if (dir === 0) return;
    const to = -dir;
    const good = line.lean * to > 0.5;
    const colour = good ? PAL.gold : Math.floor(ms / 130) % 2 === 0 ? PAL.white : PAL.gold;
    const nudge = good ? 0 : Math.floor(ms / 130) % 2;
    for (let i = 0; i < 2; i++) {
      const tip = x + to * (38 + i * 11 + nudge * 2);
      for (let s = 0; s <= 8; s++) {
        const ax = tip - to * s - 2;
        g.fillStyle(PAL.outline, 1).fillRect(ax - 1, y - s - 1, 6, 5).fillRect(ax - 1, y + s - 2, 6, 5);
      }
      for (let s = 0; s <= 8; s++) {
        const ax = tip - to * s - 1;
        g.fillStyle(t(colour), 1).fillRect(ax, y - s, 3, 3).fillRect(ax, y + s - 1, 3, 3);
      }
    }
  }

  /** The tension gauge: slack · steady (gold) · red. */
  private drawDial(g: Phaser.GameObjects.Graphics, line: LineFightState, barGear: BarGear, t: (c: number) => number, ms: number, trophy: boolean): void {
    const gear = lineGearOf(barGear);
    const { cx, r } = LINE_DIAL;
    const cy = this.dialCy;
    const near = line.tension >= gear.snapLimit - 0.1;
    const shake = near ? Math.round(Math.sin(ms / 28)) : 0;
    const px = cx + shake;
    // Backing: a dark half disc so the gauge reads over any water.
    const outer = r + 10;
    g.fillStyle(PAL.outline, 0.5);
    for (let dy = 0; dy <= outer; dy++) {
      const w = Math.floor(Math.sqrt(outer * outer - dy * dy));
      g.fillRect(px - w, cy - dy, w * 2, 1);
    }
    const danger = line.redS > 0.04 || line.slackS > 0.08;
    g.fillRect(px - 32, cy + 1, 64, danger ? 46 : 28);

    const theta = (tt: number) => Math.PI * (1 + tt);
    const arc = (t0: number, t1: number, r0: number, r1: number, colour: number, every = 1, alpha = 1) => {
      const steps = Math.ceil((t1 - t0) * Math.PI * r * 1.6);
      let n = 0;
      let lx = NaN;
      let ly = NaN;
      for (let i = 0; i <= steps; i++) {
        const a = theta(t0 + ((t1 - t0) * i) / steps);
        for (let rr = r0; rr <= r1; rr++) {
          const x = Math.round(px + Math.cos(a) * rr);
          const y = Math.round(cy + Math.sin(a) * rr);
          if (x === lx && y === ly) continue;
          lx = x;
          ly = y;
          n++;
          if (n % every === 0) g.fillStyle(colour, alpha).fillRect(x, y, 1, 1);
        }
      }
    };
    const lim = gear.snapLimit;
    const gl = line.goldLo;
    const gh = line.goldHi;
    // Dim steel between the zones: the loose line below the gold and the strained line between the gold and the red.
    arc(T.slackFloor, gl, r - 2, r + 1, t(STEEL));
    arc(gh, lim, r - 2, r + 1, t(STEEL));
    // In the red the whole red zone flashes white, so it cannot be missed.
    if (line.tension >= lim && Math.floor(ms / 70) % 2 === 0) arc(lim, 1, r - 5, r + 4, t(PAL.white), 1, 0.85);
    // Slack: grey and dotted.
    arc(0, T.slackFloor, r - 2, r + 1, t(PAL.stoneLight), 2);
    // Steady: the thick gold band, exactly where the rules count it (it is narrower the harder the fish).
    arc(gl, gh, r - 5, r + 4, t(GOLD_DARK));
    arc(gl + 0.004, gh - 0.004, r - 4, r + 3, t(PAL.gold));
    // The lucky stone (slice 33): a faint 1 px pale outline round the (wider) gold band, so the charm is explained.
    if (line.lucky) {
      arc(gl, gh, r - 6, r - 6, t(PAL.cream), 1, 0.7);
      arc(gl, gh, r + 5, r + 5, t(PAL.cream), 1, 0.7);
      for (const tt of [gl, gh]) arc(tt, tt, r - 6, r + 5, t(PAL.cream), 1, 0.7);
    }
    // Red: with teeth pointing out.
    arc(lim, 1, r - 3, r + 2, t(PAL.redDark));
    arc(lim, 1, r - 2, r + 1, t(PAL.red));
    for (let i = 0; i <= 5; i++) {
      const tt = lim + ((1 - lim) * i) / 5;
      const a = theta(Math.min(1, tt));
      for (let rr = r + 3; rr <= r + 6 - (i % 2) * 2; rr++) g.fillStyle(t(PAL.redLight), 1).fillRect(Math.round(px + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    }
    // Ticks on the zone borders.
    for (const tt of [T.slackFloor, gl, gh, lim]) {
      const a = theta(tt);
      for (let rr = r - 7; rr <= r - 5; rr++) g.fillStyle(t(PAL.white), 0.85).fillRect(Math.round(px + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    }
    // The needle, with a dark rim, ending in a round tip.
    const a = theta(Math.min(1, Math.max(0, line.tension)));
    const len = r + 6;
    for (let s = 0; s <= len; s++) {
      const nx = Math.round(px + Math.cos(a) * s);
      const ny = Math.round(cy + Math.sin(a) * s);
      g.fillStyle(PAL.outline, 1).fillRect(nx - 1, ny - 1, 3, 3);
    }
    for (let s = 0; s <= len; s++) g.fillStyle(t(PAL.white), 1).fillRect(Math.round(px + Math.cos(a) * s), Math.round(cy + Math.sin(a) * s), 1, 1);
    const tx = Math.round(px + Math.cos(a) * len);
    const ty = Math.round(cy + Math.sin(a) * len);
    g.fillStyle(PAL.outline, 1).fillRect(tx - 2, ty - 2, 5, 5);
    g.fillStyle(t(line.tension >= lim ? PAL.redLight : inGold(line) ? PAL.gold : PAL.white), 1).fillRect(tx - 1, ty - 1, 3, 3);
    // The reel hub.
    g.fillStyle(PAL.outline, 1).fillRect(px - 5, cy - 4, 10, 8);
    g.fillStyle(t(PAL.stone), 1).fillRect(px - 4, cy - 3, 8, 6);
    g.fillStyle(t(PAL.stoneLight), 1).fillRect(px - 4, cy - 3, 4, 3);
    g.fillStyle(t(PAL.gold), 1).fillRect(px + 2, cy + 1, 2, 2);

    // How close the line is to going: a red bar (snap) and a grey bar (slip), under the distance, only when they matter.
    const snapShare = Math.min(1, line.redS / (gear.flexS * (trophy ? T.trophyFlex : 1)));
    const slackShare = Math.min(1, line.slackS / (trophy ? T.trophySlackS : T.slackS));
    const bar = (y: number, share: number, colour: number, label: 'snap' | 'slip') => {
      if (share < 0.04) return;
      const w = 64;
      const x0 = px - w / 2;
      g.fillStyle(PAL.outline, 1).fillRect(x0 - 1, y - 1, w + 2, 5);
      g.fillStyle(t(PAL.outlineSoft), 1).fillRect(x0, y, w, 3);
      g.fillStyle(t(colour), 1).fillRect(x0, y, Math.round(w * share), 3);
      // The kind of danger is in the shape too: the snap bar has a spike at its end, the slip bar a hole.
      if (label === 'snap') g.fillStyle(t(PAL.white), 1).fillRect(x0 + w, y - 2, 1, 7);
      else g.fillStyle(PAL.outline, 1).fillRect(x0 + w - 2, y + 1, 2, 1);
    };
    bar(cy + 31, snapShare, PAL.red, 'snap');
    bar(cy + 37, slackShare, PAL.stoneLight, 'slip');

    // The perfect-run star above the gauge: bright gold while the needle spends the fight in the gold, dimmer as the share falls toward the limit,
    // grey and cracked once a perfect catch is out of reach (or the line is in the red right now).
    const out = perfectOutlook(line);
    this.drawStar(g, px - 9, cy - r - 30, out.alive && line.tension < lim, out.glow, t);
  }

  /** `glow` 1 = full gold, falling to 0 = as dim as a star can be while it is still alive. */
  private drawStar(g: Phaser.GameObjects.Graphics, x0: number, y0: number, perfect: boolean, glow: number, t: (c: number) => number): void {
    const k = 2;
    const dim = (c: number): number => (glow >= 0.999 ? c : lerpRgb(PAL.stone, c, 0.35 + 0.65 * glow));
    const col = (c: string): number => {
      if (c === 'o') return perfect ? PAL.outline : PAL.stoneDark;
      if (c === 'h') return perfect ? dim(0xfff3a6) : PAL.stoneLight;
      return perfect ? dim(0xffc72c) : PAL.stone;
    };
    STAR_ROWS.forEach((row, ry) =>
      [...row].forEach((c, rx) => {
        if (c === '.') return;
        const crack = !perfect && rx === 4 + (ry % 2) - (ry > 4 ? 1 : 0) && ry >= 1 && ry <= 7;
        g.fillStyle(crack ? PAL.outline : t(col(c)), 1).fillRect(x0 + rx * k, y0 + ry * k, k, k);
      }),
    );
  }

  private ellipse(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number): void {
    g.fillStyle(color, alpha);
    const n = Math.max(12, Math.ceil((rx + ry) * 2.2));
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * rx);
      const y = Math.round(cy + Math.sin(a) * ry);
      if (x !== lx || y !== ly) g.fillRect(x, y, 1, 1);
      lx = x;
      ly = y;
    }
  }
}

/** Blends two 0xRRGGBB colours (k = 0 gives `a`, 1 gives `b`). */
function lerpRgb(a: number, b: number, k: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
