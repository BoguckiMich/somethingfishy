import Phaser from 'phaser';
import { FONT, FS, textPad } from '../font';
import { tr } from '../i18n';
import { W } from '../art/layout';
import { Z } from './layers';

/** Where the button sits: under Alex and the longest fish she hugs, above "Tap to continue". */
const Y = 528;
const H = 40;
/** A second tap right after the photo is swallowed, so a double tap does not skip the show-off. */
const ECHO_MS = 600;

const LABEL = { none: 'album.take', taken: 'album.taken', auto: 'album.auto', full: 'album.full' } as const;
export type PhotoState = keyof typeof LABEL;

/** The show-off's "Take a photo" button (slice 58), which turns into a quiet note once the catch has its photo. */
export class PhotoButton {
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private shown: PhotoState | null = null;
  private width = 0;
  private sinceTake = Infinity;

  constructor(scene: Phaser.Scene) {
    this.back = scene.add.graphics().setDepth(Z.uiText).setVisible(false);
    this.label = scene.add
      .text(W / 2, Y, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: '#f3e3bf', padding: textPad(0, 0) })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
  }

  reset(): void {
    this.sinceTake = Infinity;
  }

  /** True when this tap is the button's (`live` = it still takes a photo). */
  tap(x: number, y: number, live: boolean): boolean {
    if (!this.shown || Math.abs(x - W / 2) > this.width / 2 + 6 || Math.abs(y - Y) > H / 2 + 6) return false;
    if (!live) return this.sinceTake < ECHO_MS;
    this.sinceTake = 0;
    return true;
  }

  update(state: PhotoState | null, deltaMs: number): void {
    this.sinceTake += deltaMs;
    this.back.setVisible(state !== null);
    this.label.setVisible(state !== null);
    if (state === this.shown) return;
    this.shown = state;
    if (state === null) return;
    this.label.setText(tr(LABEL[state]));
    this.width = Math.round(this.label.width) + (state === 'none' ? 36 : 20);
    const h = state === 'none' ? H : 28;
    const x = Math.round(W / 2 - this.width / 2);
    const top = Y - h / 2;
    // A gold rim for the button, a plain dark tag for the note.
    this.back
      .clear()
      .fillStyle(0x241a2e, 1)
      .fillRect(x - 3, top - 3, this.width + 6, h + 6)
      .fillStyle(state === 'none' ? 0xcb9c5a : 0x5c3a22, 1)
      .fillRect(x, top, this.width, h)
      .fillStyle(state === 'none' ? 0x5c3a22 : 0x3a2318, 1)
      .fillRect(x + 3, top + 3, this.width - 6, h - 6);
  }
}
