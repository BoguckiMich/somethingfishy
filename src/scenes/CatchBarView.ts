import Phaser from 'phaser';
import { BAR_BORDER, BAR_INNER, STRIP_INNER } from '../art/catchBarArt';
import { lerpColor } from '../art/dayCycle';
import { W } from '../art/layout';
import { PAL } from '../art/palette';
import { fishIconKey } from '../art/fishArt';
import { TEX } from '../art/textures';
import { coreHalf, type CatchBarState } from '../core/catchBar';
import type { BarGear } from '../core/gear';
import { chestBlinkHidden, treasureProgress, treasureVisible, type TreasureState } from '../core/treasure';

/** Screen layout of the catch bar: right edge, clear of the bobber column. The top right is free (slice 22c), so it starts higher. */
const BAR_FRAME = { x: W - 8 - (BAR_INNER.w + BAR_BORDER * 2), y: 50 };
const STRIP_BORDER = 3;
const STRIP_FRAME = { x: BAR_FRAME.x - 3 - (STRIP_INNER.w + STRIP_BORDER * 2), y: BAR_FRAME.y + (BAR_BORDER - STRIP_BORDER) };
/** Inner windows (where things move), in screen pixels. */
export const BAR_WINDOW = { x: BAR_FRAME.x + BAR_BORDER, y: BAR_FRAME.y + BAR_BORDER, w: BAR_INNER.w, h: BAR_INNER.h };
const STRIP_WINDOW = { x: STRIP_FRAME.x + STRIP_BORDER, y: STRIP_FRAME.y + STRIP_BORDER, w: STRIP_INNER.w, h: STRIP_INNER.h };

const DEPTH = 30;
/** The perfect-run star (the same shape as the size stars). */
export const STAR_ROWS = ['....o....', '...ofo...', '..ofhfo..', 'ooofhfooo', 'offfffffo', '.offfffo.', '.offoffo.', '.ofo.ofo.', '..o...o..'];
/** A 9 x 9 fish above the progress strip (what you are after) and a net below it (what fills up), centred on the strip. */
const ICON_GAP = 2;

/** Multiplies two 0xRRGGBB colours (what setTint does on the GPU). */
export function multiplyColor(a: number, b: number): number {
  const ch = (s: number) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Progress colour: red when nearly empty, yellow in the middle, green when nearly full. */
export function progressColor(progress: number): number {
  return progress < 0.5 ? lerpColor(PAL.red, PAL.gold, progress / 0.5) : lerpColor(PAL.gold, PAL.leafLight, (progress - 0.5) / 0.5);
}

/** Phaser layer for the catch bar: the pure `CatchBarState` in, pixels out. */
export class CatchBarView {
  private bg: Phaser.GameObjects.Graphics;
  private dyn: Phaser.GameObjects.Graphics;
  private frame: Phaser.GameObjects.Image;
  private strip: Phaser.GameObjects.Image;
  private fishIcon: Phaser.GameObjects.Image;
  private stripTop: Phaser.GameObjects.Image;
  private stripBottom: Phaser.GameObjects.Image;
  /** The treasure chest riding on the bar (slice 53). */
  private chest: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.bg = scene.add.graphics().setDepth(DEPTH - 1);
    this.dyn = scene.add.graphics().setDepth(DEPTH);
    this.frame = scene.add.image(BAR_FRAME.x, BAR_FRAME.y, TEX.barFrame).setOrigin(0, 0).setDepth(DEPTH + 0.2);
    this.strip = scene.add.image(STRIP_FRAME.x, STRIP_FRAME.y, TEX.stripFrame).setOrigin(0, 0).setDepth(DEPTH + 0.2);
    this.fishIcon = scene.add.image(0, 0, fishIconKey('perch')).setDepth(DEPTH + 0.1);
    const cx = STRIP_FRAME.x + Math.floor((STRIP_INNER.w + STRIP_BORDER * 2) / 2);
    const stripH = STRIP_INNER.h + STRIP_BORDER * 2;
    this.stripTop = scene.add.image(cx, STRIP_FRAME.y - ICON_GAP, TEX.stripFish).setOrigin(0.5, 1).setDepth(DEPTH + 0.2);
    this.stripBottom = scene.add.image(cx, STRIP_FRAME.y + stripH + ICON_GAP, TEX.stripNet).setOrigin(0.5, 0).setDepth(DEPTH + 0.2);
    this.chest = scene.add.image(0, 0, TEX.chestClosed).setDepth(DEPTH + 0.3);
    this.hide();
  }

  hide(): void {
    this.bg.clear();
    this.dyn.clear();
    this.frame.setVisible(false);
    this.strip.setVisible(false);
    this.fishIcon.setVisible(false);
    this.stripTop.setVisible(false);
    this.stripBottom.setVisible(false);
    this.chest.setVisible(false);
  }

  /** `tint` dims everything a little at night (a gentler version of the world tint). */
  update(bar: CatchBarState, gear: BarGear, tint: number, speciesId: string, slipAfterMs?: number, treasure?: TreasureState): void {
    const t = (c: number) => multiplyColor(c, tint);
    const { bg, dyn } = this;
    bg.clear();
    dyn.clear();
    this.frame.setVisible(true).setTint(tint);
    this.strip.setVisible(true).setTint(tint);
    this.stripTop.setVisible(true).setTint(tint);
    this.stripBottom.setVisible(true).setTint(tint);

    const win = BAR_WINDOW;
    const toY = (pos: number) => win.y + (1 - pos) * win.h;

    // Backdrop: dark water with faint ruler ticks, so the bar reads over any part of the lake.
    bg.fillStyle(t(PAL.barWater), 0.66).fillRect(win.x, win.y, win.w, win.h);
    bg.fillStyle(t(PAL.shallow3), 0.16);
    for (let i = 1; i < 10; i++) bg.fillRect(win.x + (i % 5 === 0 ? 0 : win.w - 5), Math.round(toY(i / 10)), i % 5 === 0 ? win.w : 5, 1);
    bg.fillStyle(t(PAL.barWater), 0.66).fillRect(STRIP_WINDOW.x, STRIP_WINDOW.y, STRIP_WINDOW.w, STRIP_WINDOW.h);

    // The catch zone: a translucent green band, brighter while the thumb is down.
    const half = gear.zoneSize / 2;
    const top = Math.round(toY(bar.zone + half));
    const bottom = Math.round(toY(bar.zone - half));
    dyn.fillStyle(t(PAL.leafLight), bar.holding ? 0.62 : 0.5).fillRect(win.x, top, win.w, bottom - top);
    dyn.fillStyle(t(PAL.leafHi), 0.95).fillRect(win.x, top, win.w, 2).fillRect(win.x, bottom - 2, win.w, 2);
    dyn.fillStyle(t(PAL.leafHi), 0.35).fillRect(win.x, top + 2, 2, bottom - top - 4).fillRect(win.x + win.w - 2, top + 2, 2, bottom - top - 4);

    // The sweet spot (slice 23f): a red core inside the green band, riding with it. The fish in it fills progress faster.
    const core = coreHalf(gear);
    if (core > 0) {
      const cTop = Math.round(toY(bar.zone + core));
      const cBottom = Math.max(cTop + 3, Math.round(toY(bar.zone - core)));
      dyn.fillStyle(t(PAL.redDark), 1).fillRect(win.x + 3, cTop, win.w - 6, cBottom - cTop);
      dyn.fillStyle(t(PAL.red), 1).fillRect(win.x + 4, cTop + 1, win.w - 8, cBottom - cTop - 2);
      dyn.fillStyle(PAL.white, 0.35).fillRect(win.x + 4, cTop + 1, win.w - 8, 1);
      // A high-contrast edge so the sweet spot reads without telling red from green: a white top and bottom line and dashed white sides.
      const ex = win.x + 3;
      const ew = win.w - 6;
      dyn.fillStyle(t(PAL.white), 1).fillRect(ex, cTop, ew, 1).fillRect(ex, cBottom - 1, ew, 1);
      for (let y = cTop + 1; y < cBottom - 1; y += 4) {
        const h = Math.min(2, cBottom - 1 - y);
        dyn.fillRect(ex, y, 1, h).fillRect(ex + ew - 1, y, 1, h);
      }
    }

    // The live perfect-catch cue (A3): a gold star above the bar while the run is still perfect; it greys and cracks the moment she leaves the green.
    this.drawPerfectStar(dyn, !bar.leftZone, tint);

    // The fish, a little shaken when it is moving fast.
    const shake = Math.abs(bar.fishVel) > 0.5 ? Math.round(Math.sin(bar.elapsedMs / 35)) : 0;
    this.fishIcon
      .setTexture(fishIconKey(speciesId))
      .setVisible(true)
      .setTint(tint)
      .setPosition(Math.round(win.x + win.w / 2) + shake, Math.round(toY(bar.fish)));

    // A trophy slips away when it stays out of the green too long (slice 23d): a red meter along the top inside edge of the bar fills while it is outside.
    if (slipAfterMs !== undefined && bar.outsideMs > 0) {
      const share = Math.min(1, bar.outsideMs / slipAfterMs);
      dyn.fillStyle(PAL.outline, 0.85).fillRect(win.x, win.y, win.w, 6);
      dyn.fillStyle(t(PAL.red), 1).fillRect(win.x + 1, win.y + 1, Math.round((win.w - 2) * share), 4);
    }

    // The treasure chest (slice 53): a small chest on the bar with a ring that fills while the green zone covers it. Missing it costs nothing.
    this.drawChest(dyn, treasure, bar, gear, toY, tint);

    // Progress strip: fills from the bottom, red -> yellow -> green.
    const fillH = Math.round(bar.progress * STRIP_WINDOW.h);
    const color = t(progressColor(bar.progress));
    dyn.fillStyle(color).fillRect(STRIP_WINDOW.x, STRIP_WINDOW.y + STRIP_WINDOW.h - fillH, STRIP_WINDOW.w, fillH);
    dyn.fillStyle(PAL.white, 0.4).fillRect(STRIP_WINDOW.x, STRIP_WINDOW.y + STRIP_WINDOW.h - fillH, 2, fillH);
  }

  /** The chest on the bar: it hops a little, a gold ring around it fills with the time the zone has covered it, it blinks before it sinks and opens when grabbed. */
  private drawChest(g: Phaser.GameObjects.Graphics, t: TreasureState | undefined, bar: CatchBarState, gear: BarGear, toY: (pos: number) => number, tint: number): void {
    if (!treasureVisible(t) || chestBlinkHidden(t, bar.elapsedMs)) {
      this.chest.setVisible(false);
      return;
    }
    const win = BAR_WINDOW;
    const grabbed = t.phase === 'grabbed';
    const hop = grabbed ? 0 : Math.round(Math.sin(bar.elapsedMs / 260) * 1);
    const cx = Math.round(win.x + 11);
    const cy = Math.round(toY(t.pos)) + hop;
    const covered = Math.abs(t.pos - bar.zone) <= gear.zoneSize / 2;
    this.chest.setTexture(grabbed ? TEX.chestOpen : TEX.chestClosed).setVisible(true).setTint(tint).setPosition(cx, cy);
    // The ring: a dark track, the gold part that has been earned, and a bright rim while the zone is on it.
    const r = 11;
    const p = treasureProgress(t);
    g.lineStyle(3, multiplyColor(PAL.outline, tint), 0.8).beginPath().arc(cx, cy, r, 0, Math.PI * 2).strokePath();
    if (p > 0) g.lineStyle(2, multiplyColor(grabbed ? PAL.white : PAL.gold, tint), 1).beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p).strokePath();
    if (covered && !grabbed) g.lineStyle(1, multiplyColor(PAL.white, tint), 0.9).beginPath().arc(cx, cy, r + 2, 0, Math.PI * 2).strokePath();
    if (grabbed) {
      // A few sparks round the open chest.
      for (let i = 0; i < 4; i++) {
        const a = bar.elapsedMs / 300 + (i * Math.PI) / 2;
        g.fillStyle(PAL.gold, 0.9).fillRect(Math.round(cx + Math.cos(a) * 14), Math.round(cy + Math.sin(a) * 14), 2, 2);
      }
    }
  }

  /** 9 x 9 star (drawn at 2x) above the bar (x centred on the bar frame). Gold and glinting while perfect; grey with a dark crack once broken. */
  private drawPerfectStar(g: Phaser.GameObjects.Graphics, perfect: boolean, tint: number): void {
    const k = 2; // drawn at 2x so it reads on a phone
    const x0 = BAR_FRAME.x + Math.floor((BAR_INNER.w + BAR_BORDER * 2 - STAR_ROWS[0].length * k) / 2);
    const y0 = BAR_FRAME.y - STAR_ROWS.length * k - 2;
    const col = (c: string): number => {
      if (c === 'o') return perfect ? PAL.outline : PAL.stoneDark;
      if (c === 'h') return perfect ? 0xfff3a6 : PAL.stoneLight;
      return perfect ? 0xffc72c : PAL.stone;
    };
    STAR_ROWS.forEach((row, ry) =>
      [...row].forEach((c, rx) => {
        if (c === '.') return;
        // The crack: a dark zig-zag down the middle once the run is broken.
        const crack = !perfect && (rx === 4 + (ry % 2) - (ry > 4 ? 1 : 0)) && ry >= 1 && ry <= 7;
        g.fillStyle(crack ? PAL.outline : multiplyColor(col(c), tint), 1).fillRect(x0 + rx * k, y0 + ry * k, k, k);
      }),
    );
  }
}
