import { TRANSPARENT, type Sprite } from './pixelGrid';

/**
 * Drawing Alex and Pajkel with shapes instead of single pixels. Pure: no Phaser, no canvas. A figure is a list of filled paths, lines and limbs in
 * UNITS of a third of a game pixel; `done()` turns it into pixels that are two units wide, so the people have 1.5 pixels for every pixel of the
 * world and every one of them is exactly two dots on a phone that draws the game at three dots a pixel. A pixel takes the colour most of it
 * has, never a mix: the picture stays pixel art with clean edges and its own few colours.
 */

/** Picture pixels per game pixel. */
export const PEOPLE_DENSITY = 1.5;
/** Units per game pixel, and units per picture pixel. */
export const UNITS = 3;
const TEXEL = 2;
/** Samples per picture pixel along one side. */
const SS = 4;
const K = SS / TEXEL;

/** The dark line round everything. */
export const INK = 0x2a1f2e;
const LINE_W = 2.7;

type Pt = readonly [number, number];
type Mat = readonly [number, number, number, number, number, number];
type Paint = number;

export interface Place {
  /** The point of the drawing that lands on `to`. */
  from: Pt;
  to: Pt;
  scale?: number;
  /** Degrees, clockwise. */
  turn?: number;
  /** Mirrored left to right about `from`. */
  flip?: boolean;
}

const parsed = new Map<string, Pt[][]>();

/** The corner points of a path (`M L H V C Q Z`, capitals only), curves cut into short pieces. */
function flatten(d: string): Pt[][] {
  const hit = parsed.get(d);
  if (hit) return hit;
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  let x = 0;
  let y = 0;
  for (const m of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const n = (m[2].match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (m[1] === 'Z') {
      if (cur.length) cur.push(cur[0]);
      continue;
    }
    const size = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4 }[m[1] as 'M'];
    for (let i = 0; i + size <= n.length; i += size) {
      const a = n.slice(i, i + size);
      if (m[1] === 'M' && i === 0) {
        cur = [];
        out.push(cur);
      }
      if (m[1] === 'C' || m[1] === 'Q') {
        const p = m[1] === 'C' ? [x, y, ...a] : [x, y, x + (2 / 3) * (a[0] - x), y + (2 / 3) * (a[1] - y), a[2] + (2 / 3) * (a[0] - a[2]), a[3] + (2 / 3) * (a[1] - a[3]), a[2], a[3]];
        for (let s = 1; s <= 8; s++) {
          const t = s / 8;
          const u = 1 - t;
          const at = (k: 0 | 1) => u * u * u * p[k] + 3 * u * u * t * p[2 + k] + 3 * u * t * t * p[4 + k] + t * t * t * p[6 + k];
          cur.push([at(0), at(1)]);
        }
        x = p[6];
        y = p[7];
        continue;
      }
      if (m[1] === 'H') x = a[0];
      else if (m[1] === 'V') y = a[0];
      else [x, y] = a;
      cur.push([x, y]);
    }
  }
  parsed.set(d, out);
  return out;
}

export class Ink {
  private readonly buf: Int32Array;
  private readonly sw: number;
  private readonly sh: number;
  private m: Mat;

  /** `w` x `h` in game pixels; the origin of the drawing sits `ox`, `oy` game pixels in (the margin of a hat). */
  constructor(
    private readonly w: number,
    private readonly h: number,
    ox = 0,
    oy = 0,
  ) {
    this.sw = w * PEOPLE_DENSITY * SS;
    this.sh = h * PEOPLE_DENSITY * SS;
    this.buf = new Int32Array(this.sw * this.sh).fill(TRANSPARENT);
    this.m = [K, 0, 0, K, ox * UNITS * K, oy * UNITS * K];
  }

  private map([x, y]: Pt): Pt {
    const [a, b, c, d, e, f] = this.m;
    return [a * x + c * y + e, b * x + d * y + f];
  }
  private get zoom(): number {
    return Math.sqrt(Math.abs(this.m[0] * this.m[3] - this.m[1] * this.m[2]));
  }

  /** Draws `fn` moved, scaled, turned or mirrored. */
  at(p: Place, fn: () => void): void {
    const old = this.m;
    const s = p.scale ?? 1;
    const t = ((p.turn ?? 0) * Math.PI) / 180;
    const fx = p.flip ? -1 : 1;
    const [a, b, c, d] = [Math.cos(t) * s * fx, Math.sin(t) * s * fx, -Math.sin(t) * s, Math.cos(t) * s];
    const e = p.to[0] - a * p.from[0] - c * p.from[1];
    const f = p.to[1] - b * p.from[0] - d * p.from[1];
    const [A, B, C, D, E, F] = old;
    this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
    fn();
    this.m = old;
  }

  /** Fills the inside of the polygons; `keep`: the dark lines already there stay whole. */
  private spans(polys: Pt[][], color: number, keep = false): void {
    let top = Infinity;
    let bottom = -Infinity;
    for (const p of polys) for (const [, y] of p) {
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(this.sh - 1, Math.ceil(bottom)); y++) {
      const c = y + 0.5;
      const xs: number[] = [];
      for (const p of polys) for (let i = 0; i < p.length; i++) {
        const [x0, y0] = p[i];
        const [x1, y1] = p[(i + 1) % p.length];
        if (y0 <= c !== y1 <= c) xs.push(x0 + ((c - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        if (!keep) this.run(y, xs[i], xs[i + 1], color);
        else for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(this.sw - 1, Math.floor(xs[i + 1] - 0.5)); x++) if (this.buf[y * this.sw + x] !== INK) this.buf[y * this.sw + x] = color;
      }
    }
  }

  /** A thick line through the points: a box for every piece and a disc at every point, so the ends and corners are round. */
  private stroke(polys: Pt[][], width: number, c: number): void {
    const r = width / 2;
    for (const p of polys) for (let i = 0; i < p.length; i++) {
      const [x0, y0] = p[i];
      for (let y = Math.max(0, Math.ceil(y0 - r - 0.5)); y <= Math.min(this.sh - 1, Math.floor(y0 + r - 0.5)); y++) {
        const half = Math.sqrt(Math.max(0, r * r - (y + 0.5 - y0) ** 2));
        this.run(y, x0 - half, x0 + half, c);
      }
      if (i + 1 === p.length) break;
      const [x1, y1] = p[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.5) continue;
      const nx = (-(y1 - y0) / len) * r;
      const ny = ((x1 - x0) / len) * r;
      const qx = [x0 + nx, x1 + nx, x1 - nx, x0 - nx];
      const qy = [y0 + ny, y1 + ny, y1 - ny, y0 - ny];
      for (let y = Math.max(0, Math.ceil(Math.min(...qy) - 0.5)); y <= Math.min(this.sh - 1, Math.floor(Math.max(...qy) - 0.5)); y++) {
        let a = Infinity;
        let b = -Infinity;
        for (let e = 0; e < 4; e++) {
          const f = (e + 1) % 4;
          if (qy[e] <= y + 0.5 === qy[f] <= y + 0.5) continue;
          const x = qx[e] + ((y + 0.5 - qy[e]) / (qy[f] - qy[e])) * (qx[f] - qx[e]);
          a = Math.min(a, x);
          b = Math.max(b, x);
        }
        if (a < b) this.run(y, a, b, c);
      }
    }
  }
  private run(y: number, a: number, b: number, c: number): void {
    const from = Math.max(0, Math.ceil(a - 0.5));
    const to = Math.min(this.sw - 1, Math.floor(b - 0.5));
    if (from <= to) this.buf.fill(c, y * this.sw + from, y * this.sw + to + 1);
  }

  private points(d: string): Pt[][] {
    return flatten(d).map((p) => p.map((q) => this.map(q)));
  }

  /** A filled shape with the dark line round it. */
  shape(d: string, c: Paint, line: number = INK, width = LINE_W): this {
    const polys = this.points(d);
    this.spans(polys, c);
    this.stroke(polys, width * K, line);
    return this;
  }
  /** A filled shape without a line (a shade, a highlight); the dark lines already there stay whole. */
  flat(d: string, c: Paint): this {
    this.spans(this.points(d), c, true);
    return this;
  }
  line(d: string, c: Paint, width = 1.5): this {
    this.stroke(this.points(d), width * this.zoom, c);
    return this;
  }
  private round(x: number, y: number, rx: number, ry: number): Pt[][] {
    return [Array.from({ length: 24 }, (_, i) => this.map([x + Math.cos((i / 12) * Math.PI) * rx, y + Math.sin((i / 12) * Math.PI) * ry]))];
  }
  dot(x: number, y: number, rx: number, ry: number, c: Paint): this {
    this.spans(this.round(x, y, rx, ry), c);
    return this;
  }
  ball(x: number, y: number, rx: number, ry: number, c: Paint): this {
    const polys = this.round(x, y, rx, ry);
    polys[0].push(polys[0][0]);
    this.spans(polys, c);
    this.stroke(polys, LINE_W * K, INK);
    return this;
  }
  /** Rounded limbs drawn as one: their common outline first, then the fills, so a hand never floats off its arm. */
  limbs(parts: readonly { pts: readonly Pt[]; w: number }[], c: Paint, shade?: Paint): this {
    const at = parts.map((p) => ({ pts: [p.pts.map((q) => this.map(q))], w: p.w * this.zoom }));
    for (const p of at) this.stroke(p.pts, p.w + 2 * LINE_W * K, INK);
    for (const p of at) this.stroke(p.pts, p.w, shade ?? c);
    if (shade !== undefined) for (const p of at) this.stroke([p.pts[0].map(([x, y]): Pt => [x - p.w * 0.13, y - p.w * 0.06])], p.w * 0.74, c);
    return this;
  }
  /** Gives every spot painted in a place holder (a number above any colour) its colour, by picture pixel (cloth patterns). */
  repaint(to: (c: number, x: number, y: number) => number): this {
    const { buf, sw } = this;
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] > 0xffffff) buf[i] = to(buf[i], Math.floor((i % sw) / SS), Math.floor(i / sw / SS));
    }
    return this;
  }

  done(): Sprite {
    const width = this.w * PEOPLE_DENSITY;
    const height = this.h * PEOPLE_DENSITY;
    const pixels = new Int32Array(width * height).fill(TRANSPARENT);
    const seen: number[] = [];
    const count: number[] = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      // Most pixels are one colour all through.
      const first = this.buf[y * SS * this.sw + x * SS];
      let same = true;
      for (let j = 0; same && j < SS; j++) for (let i = 0; i < SS; i++) if (this.buf[(y * SS + j) * this.sw + x * SS + i] !== first) {
        same = false;
        break;
      }
      if (same) {
        pixels[y * width + x] = first;
        continue;
      }
      seen.length = 0;
      count.length = 0;
      let empty = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
        const c = this.buf[(y * SS + j) * this.sw + x * SS + i];
        if (c === TRANSPARENT) {
          empty++;
          continue;
        }
        const k = seen.indexOf(c);
        // The dark line wins a close call, so it never breaks.
        const v = c === INK ? 1.15 : 1;
        if (k < 0) {
          seen.push(c);
          count.push(v);
        } else count[k] += v;
      }
      if (empty > (SS * SS) / 2) continue;
      let best = 0;
      for (let k = 1; k < seen.length; k++) if (count[k] > count[best]) best = k;
      pixels[y * width + x] = seen[best];
    }
    return { width, height, pixels };
  }
}
