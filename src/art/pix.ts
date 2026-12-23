import { PAL } from './palette';
import { TRANSPARENT, type Sprite } from './pixelGrid';

/** A small canvas of palette colours that sprites are painted on. Pure: no Phaser. */
export class Pix {
  readonly px: Int32Array;
  /** Every painted y is moved down by this many rows (a taller canvas for a tall hat: the dance frames use it). */
  dy = 0;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Int32Array(w * h).fill(TRANSPARENT);
  }
  set(x: number, y: number, c: number): void {
    x = Math.round(x);
    y = Math.round(y) + this.dy;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  get(x: number, y: number): number {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : TRANSPARENT;
  }
  rect(x: number, y: number, w: number, h: number, c: number): void {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) this.set(x + xx, y + yy, c);
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: number | ((x: number, y: number) => number)): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, typeof c === 'number' ? c : c(x, y));
      }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  blit(s: Sprite, x: number, y: number): void {
    for (let yy = 0; yy < s.height; yy++) {
      for (let xx = 0; xx < s.width; xx++) {
        const c = s.pixels[yy * s.width + xx];
        if (c !== TRANSPARENT) this.set(x + xx, y + yy, c);
      }
    }
  }
  /** 1 px outline around everything painted so far. */
  outline(color: number = PAL.outline): this {
    const src = Int32Array.from(this.px);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x] !== TRANSPARENT) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < this.w && ny < this.h && src[ny * this.w + nx] !== TRANSPARENT) {
            this.px[y * this.w + x] = color;
            break;
          }
        }
      }
    }
    return this;
  }
  done(): Sprite {
    return { width: this.w, height: this.h, pixels: this.px };
  }
}

/** Tiny deterministic noise for messy hair / fur. */
export const noise = (x: number, y: number) => {
  const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return h - Math.floor(h);
};
