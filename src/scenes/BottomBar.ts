import Phaser from 'phaser';
import { W } from '../art/layout';
import { PAL } from '../art/palette';
import { TEX, baitIconKey, lureIconKey } from '../art/textures';
import type { RigChipView } from './RigChip';
import { FONT, FS, textPad } from '../font';
import { drawFrame } from './frameDraw';
import { BAR, barWidths, worstCaseLabels } from '../ui/barLayout';
import { tr } from '../i18n';

export type BarButton = 'bag' | 'shop' | 'log' | 'bait' | 'settings';

/** The buttons draw 34 px tall (y 600-634) but hit 44 px tall (y 596-640, the canvas edge); each gap belongs to the nearer button. */
const BTN = { y: 600, h: 34, gap: 4, hitY: 596, hitH: 44 };
const ORDER: BarButton[] = ['bag', 'shop', 'log', 'bait', 'settings'];
/**
 * Widths in ORDER; the gear is square. Bag, Shop and Log come from `barLayout.ts` (they fit the labels of the current language; VT323
 * is ~10 px per letter), the bait chip holds a 16 px icon and up to three digits. Together with the 4 px gaps they span 352 of the 360 px.
 * Computed when the bar is built (the language is set before the scene is created and only changes with a page reload).
 */
let WIDTHS: number[] = [98, 52, 98, BAR.bait, BAR.gear];
let X0 = 4;

function layoutBar(): void {
  const w = barWidths(worstCaseLabels());
  WIDTHS = [w.bag, w.shop, w.log, BAR.bait, BAR.gear];
  X0 = Math.round((W - (WIDTHS.reduce((a, b) => a + b, 0) + BTN.gap * (WIDTHS.length - 1))) / 2);
}

const rectOf = (i: number) => {
  const x = X0 + WIDTHS.slice(0, i).reduce((a, b) => a + b + BTN.gap, 0);
  return new Phaser.Geom.Rectangle(x, BTN.y, WIDTHS[i], BTN.h);
};

/** What a finger may hit: the button widened by half a gap on each side and 44 px tall. */
const hitRectOf = (i: number) => {
  const r = rectOf(i);
  const pad = BTN.gap / 2;
  return new Phaser.Geom.Rectangle(r.x - pad, BTN.hitY, r.width + pad * 2, BTN.hitH);
};

/** The rig chip's rectangle, for the "-1" cue that floats up from it. */
export const baitChipRect = (): Phaser.Geom.Rectangle => rectOf(ORDER.indexOf('bait'));

/** The lucky stone pip's size (px). */
export const LUCKY_PIP = { w: 30, h: 17 };

/** Top edge of the bar, so the hint can sit just above it. */
export const BAR_TOP = BTN.y;

export interface BarView {
  /** Buttons work only while idle with no panel open. */
  enabled: boolean;
  bagCount: number;
  bagSlots: number;
  /** The rig chip (slice 15c, rig in slice 32): the bait on the hook or the lure on the line, and how many are left. */
  chip: RigChipView;
  /** The fish log: species found and how many there are (the label reads "Log 6/13"). */
  logFound: number;
  logTotal: number;
  /** A small dot on the Shop button: new gear is waiting there (A3). */
  shopDot?: boolean;
  /** Lucky stone charges left (slice 33, 1..5): a small pebble pip with the count sits on the rig chip's top edge; 0 or missing = hidden. */
  lucky?: number;
  /** Where the pip's top-left goes (beside the coin panel, clear of the hint line); missing = on the rig chip's top edge. */
  luckyAt?: { x: number; y: number };
}

/** The bottom bar: Bag (n/10), Shop, Log, the bait chip and the gear (settings). Drawn with Phaser; taps come from the scene. */
export class BottomBar {
  private labels: Phaser.GameObjects.Text[];
  private labelColors: string[] = [];
  private gear: Phaser.GameObjects.Image;
  private baitIcon: Phaser.GameObjects.Image;
  private luckyLabel: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, depth: number) {
    layoutBar();
    const gearRect = rectOf(ORDER.indexOf('settings'));
    this.gear = scene.add.image(gearRect.centerX, gearRect.centerY, TEX.gear).setDepth(depth);
    const chip = rectOf(ORDER.indexOf('bait'));
    this.baitIcon = scene.add.image(chip.x + 6, chip.centerY - 8, TEX.worm).setOrigin(0, 0).setDepth(depth);
    this.labels = ORDER.map((_, i) => {
      const r = rectOf(i);
      // The chip's number sits right of its icon.
      const cx = ORDER[i] === 'bait' ? r.x + 26 + (r.width - 26 - 4) / 2 : r.centerX;
      return scene.add
        .text(cx, r.centerY, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: '#fff6e4', padding: textPad(0, 2) })
        .setOrigin(0.5)
        .setDepth(depth);
    });
    this.luckyLabel = scene.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#fff6e4', padding: textPad(0, 1) })
      .setOrigin(0.5)
      .setDepth(depth + 0.1)
      .setVisible(false);
  }

  /** Which button is under (x, y), or null. Every button counts as a hit so the tap never casts. */
  hit(x: number, y: number): BarButton | null {
    const i = ORDER.findIndex((_, k) => hitRectOf(k).contains(x, y));
    return i < 0 ? null : ORDER[i];
  }

  /** True when the pointer is over the bar strip at all (so a near-miss never casts). */
  covers(_x: number, y: number): boolean {
    return y >= BTN.hitY;
  }

  /** The lucky stone pip (slice 33): a small flat pebble and the fights left, on the chip's top edge, right side. */
  private drawLucky(g: Phaser.GameObjects.Graphics, chip: Phaser.Geom.Rectangle, n: number, at?: { x: number; y: number }): void {
    this.luckyLabel.setVisible(n > 0);
    if (n <= 0) return;
    const bx = Math.round(at ? at.x : chip.right - LUCKY_PIP.w);
    const by = Math.round(at ? at.y : chip.y - LUCKY_PIP.h + 2);
    g.fillStyle(PAL.outline).fillRect(bx, by, LUCKY_PIP.w, LUCKY_PIP.h);
    g.fillStyle(PAL.woodDark).fillRect(bx + 1, by + 1, LUCKY_PIP.w - 2, LUCKY_PIP.h - 2);
    // The pebble: a flat grey oval with a white glint, left of the number.
    g.fillStyle(PAL.stoneLight).fillRect(bx + 3, by + 6, 10, 5).fillRect(bx + 4, by + 5, 8, 1).fillRect(bx + 4, by + 11, 8, 1);
    g.fillStyle(PAL.stoneDark).fillRect(bx + 4, by + 10, 8, 1);
    g.fillStyle(PAL.white).fillRect(bx + 5, by + 6, 3, 1);
    this.luckyLabel.setText(String(n)).setPosition(bx + 22, by + LUCKY_PIP.h / 2 + 2);
  }

  draw(g: Phaser.GameObjects.Graphics, v: BarView): void {
    ORDER.forEach((id, i) => {
      const r = rectOf(i);
      // Disabled: the frame is shaded and the label stays readable at 85 % (over dark night grass too).
      const a = v.enabled ? 1 : 0.85;
      // Always opaque (a see-through frame lets the grass show through as stains); disabled = shaded.
      drawFrame(g, r.x, r.y, r.width, r.height, 'buttonWood');
      if (!v.enabled) g.fillStyle(PAL.outline, 0.4).fillRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2);
      const label = this.labels[i];
      // Amber from 8 of 10 on, so the warning comes before the bag-full card.
      const full = id === 'bag' && v.bagCount >= v.bagSlots - 2;
      label.setText(id === 'bag' ? tr('bar.bag', { n: v.bagCount, m: v.bagSlots }) : id === 'shop' ? tr('bar.shop') : id === 'log' ? tr('bar.log', { n: v.logFound, m: v.logTotal }) : id === 'bait' ? String(v.chip.count) : '');
      if (id === 'settings') this.gear.setAlpha(a);
      if (id === 'bait') this.baitIcon.setTexture(v.chip.rig === 'spin' ? lureIconKey(v.chip.id) : baitIconKey(v.chip.id)).setAlpha(a);
      // setColor re-rasterises the text every call: only when the colour changed.
      const color = full ? '#ffb347' : '#fff6e4';
      if (this.labelColors[i] !== color) {
        this.labelColors[i] = color;
        label.setColor(color);
      }
      label.setAlpha(a);
      if (id === 'shop' && v.shopDot) {
        // A gold dot on the button's top right corner, breathing a little.
        const bx = r.right - 9;
        const by = r.y - 3;
        g.fillStyle(PAL.outline).fillRect(bx, by, 12, 12).fillStyle(PAL.gold).fillRect(bx + 1, by + 1, 10, 10).fillStyle(PAL.white, 0.8).fillRect(bx + 2, by + 2, 3, 3);
      }
      if (id === 'bait') this.drawLucky(g, r, v.lucky ?? 0, v.luckyAt);
    });
  }
}
