import { lerpColor } from './dayCycle';
import { bayer, Raster, rampDither } from './raster';

/** The brushes for the large fish pictures of the catch card (fishPortrait.ts). Pure. */

export type Pt = readonly [number, number];

/** A smooth curve through control values at u = 0..1. */
export function curve(points: readonly Pt[], u: number): number {
  const i = Math.max(1, points.findIndex((p) => p[0] >= u));
  const [u0, v0] = points[i - 1];
  const [u1, v1] = points[i];
  const m = (j: number) => {
    const a = points[Math.max(0, j - 1)];
    const b = points[Math.min(points.length - 1, j + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const d = u1 - u0;
  const t = Math.min(1, Math.max(0, (u - u0) / d));
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * d * m(i - 1) + (3 * t2 - 2 * t3) * v1 + (t3 - t2) * d * m(i);
}

export function inside(poly: readonly Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** A fin: rays fan out from `root`, thin and lit toward the edge. */
export function fin(r: Raster, poly: readonly Pt[], root: Pt, ramp: readonly number[], rays: number, reach: number): void {
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (!inside(poly, x + 0.5, y + 0.5)) continue;
      const a = Math.atan2(y - root[1], x - root[0]);
      const out = Math.min(1, Math.hypot(x - root[0], y - root[1]) / reach);
      const ray = Math.cos(a * rays) > 0.35;
      r.set(x, y, rampDither(ramp, (0.25 + 0.6 * out) * (ramp.length - 1) - (ray ? 1.1 : 0), x, y));
    }
  }
}

export const OUTLINE = 0x3a2412;

export function outline(r: Raster, color = OUTLINE): void {
  const edge: Pt[] = [];
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (r.alphaAt(x, y) === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => r.alphaAt(x + dx, y + dy) > 0)) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) r.set(x, y, color);
}


/** What a pattern does to one pixel of the body: shifts it along the ramp, or gives it a colour of its own. */
export type Mark = { t?: number; c?: number; mix?: number } | undefined;

/** A fin along the back or the belly. `h` is its height from its rear end to its front, in px; it leans back by `lean` px at full height. */
export interface EdgeFin {
  side: 'top' | 'bottom';
  from: number;
  to: number;
  h: readonly number[];
  lean?: number;
  ramp?: readonly number[];
  /** Spines that stick out of the membrane. */
  spiny?: boolean;
}

export interface Tail {
  len: number;
  up: number;
  down: number;
  /** How deep the notch is; below 0 the tail is round. */
  fork: number;
}

/** A fish as numbers: the body runs from `x0` (the root of the tail) to `x1` (the snout) round the line `cy`; it faces right. */
export interface FishSpec {
  w: number;
  h: number;
  cy: number;
  x0: number;
  x1: number;
  top: readonly Pt[];
  bottom: readonly Pt[];
  /** Back, flank, shine, belly. */
  body: readonly [number, number, number, number];
  /** Fin colours, dark to light. */
  fins: readonly [number, number];
  tail?: Tail;
  edges: readonly EdgeFin[];
  /** The breast fin: root (u, v), length and how far it hangs down. */
  breast?: { u: number; v: number; len: number; drop: number };
  /** Scale size and how clearly they show. */
  scales?: { w: number; h: number; k: number };
  /** Where the gill cover ends (u). */
  gill: number;
  eye: { u: number; v: number; r: number; iris: number; rim?: number };
  /** The mouth runs back from the snout: length, height (v at the snout) and slope. */
  mouth?: { len: number; v: number; slope: number };
  line?: number;
  outline?: number;
  /** The lit streak along the shoulder. */
  shine?: number;
  mark?(u: number, v: number, x: number, y: number): Mark;
}

/** Where things are on a painted fish. */
export interface Fish {
  r: Raster;
  x(u: number): number;
  y(u: number, v: number): number;
}

const finRamp = ([dark, light]: readonly [number, number]): number[] => [lerpColor(dark, 0x000000, 0.25), dark, lerpColor(dark, light, 0.5), light, lerpColor(light, 0xffffff, 0.22)];

function bodyRamp([back, flank, shine, belly]: FishSpec['body']): number[] {
  return [lerpColor(back, 0x000000, 0.28), back, lerpColor(back, flank, 0.5), flank, lerpColor(flank, shine, 0.5), shine, lerpColor(shine, 0xffffff, 0.35), lerpColor(shine, belly, 0.6), belly, lerpColor(belly, back, 0.28)];
}

export function paintFish(s: FishSpec): Fish {
  const r = new Raster(s.w, s.h);
  const span = s.x1 - s.x0;
  const topAt = (u: number) => s.cy - curve(s.top, u);
  const bottomAt = (u: number) => s.cy + curve(s.bottom, u);
  const at: Fish = { r, x: (u) => Math.round(s.x0 + u * span), y: (u, v) => Math.round(topAt(u) + v * (bottomAt(u) - topAt(u))) };
  const fins = finRamp(s.fins);

  if (s.tail) {
    const { len, up, down, fork } = s.tail;
    const root = Math.max(4, curve(s.top, 0) * 0.9);
    const end = s.x0 - len;
    const poly: Pt[] =
      fork < 0
        ? [[s.x0 + 8, s.cy - root], [s.x0 - len * 0.45, s.cy - up], [end + 2, s.cy - up * 0.6], [end, s.cy], [end + 2, s.cy + down * 0.6], [s.x0 - len * 0.45, s.cy + down], [s.x0 + 8, s.cy + root]]
        : [[s.x0 + 8, s.cy - root], [s.x0 - len * 0.5, s.cy - up * 0.72], [end + 4, s.cy - up], [end, s.cy - up * 0.9], [end + fork * 0.7, s.cy - up * 0.35], [end + fork, s.cy], [end + fork * 0.7, s.cy + down * 0.35], [end, s.cy + down * 0.9], [end + 4, s.cy + down], [s.x0 - len * 0.5, s.cy + down * 0.72], [s.x0 + 8, s.cy + root]];
    fin(r, poly, [s.x0 + 14, s.cy], fins, 26, len + 14);
  }

  for (const f of s.edges) {
    const ramp = f.ramp ?? fins;
    const high = Math.max(...f.h);
    const lean = f.lean ?? high * 0.5;
    const sign = f.side === 'top' ? -1 : 1;
    const edge = f.side === 'top' ? topAt : bottomAt;
    const xa = s.x0 + f.from * span;
    const xb = s.x0 + f.to * span;
    const profile = f.h.map((h, i): Pt => [i / (f.h.length - 1), h]);
    for (let x = Math.floor(xa - lean); x <= xb; x++) {
      for (let d = -5; d <= high; d++) {
        const p = x + (lean * Math.max(0, d)) / high;
        if (p < xa || p > xb) continue;
        const k = (p - xa) / (xb - xa);
        const ray = ((p % 4) + 4) % 4 < 1.3;
        const reach = curve(profile, k) - (f.spiny && !ray ? 3 : 0);
        if (d > reach) continue;
        const base = edge(Math.min(1, Math.max(0, (x - s.x0) / span)));
        r.set(x, Math.round(base + sign * d), rampDither(ramp, (0.3 + 0.6 * Math.max(0, d / Math.max(1, reach))) * 4 - (ray ? 1.2 : 0), x, d + 8));
      }
    }
  }

  const ramp = bodyRamp(s.body);
  for (let x = s.x0; x <= s.x1; x++) {
    const u = (x - s.x0) / span;
    const top = topAt(u);
    const bottom = bottomAt(u);
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const v = (y - top) / Math.max(1, bottom - top);
      let t = (v < 0.3 ? 0.4 + v * 16.5 : v < 0.62 ? 5.35 - (v - 0.3) * 4.5 : v < 0.86 ? 3.9 + (v - 0.62) * 14 : 7.3 + (v - 0.86) * 12) - 9 * Math.max(0, 0.14 - u);
      const gill = u - (s.gill - 0.05 * (2 * v - 1) ** 2);
      if (gill < 0 && s.scales && u > 0.02 && v > 0.05 && v < 0.88) {
        const { w, h, k } = s.scales;
        const row = Math.floor(y / h);
        const a = (((x + (row % 2) * (w / 2)) % w) + w) % w;
        const b = y - row * h;
        const rim = Math.abs(a - w / 2) / (w / 2) + (b / h) * 0.55 > 1.02 || (b === h - 1 && a < 1);
        t += rim ? -k : b < h / 2 && Math.abs(a - w / 2) < w / 4 ? k * 0.5 : 0;
      } else if (gill >= 0) t += gill < 0.012 ? -2.8 : gill < 0.03 ? 0.7 : 0;
      const m = s.mark?.(u, v, x, y);
      let c = rampDither(ramp, Math.min(9, Math.max(0, t + (m?.t ?? 0))), x, y);
      if (m?.c !== undefined) c = lerpColor(c, m.c, m.mix ?? 1);
      r.set(x, y, c);
    }
  }
  if (s.line !== undefined) for (let u = 0.03; u < s.gill - 0.02; u += 3 / span) r.rect(at.x(u), at.y(u, 0.42 + 0.06 * Math.cos(u * 5)), 2, 1, s.line);
  if (s.shine !== undefined) {
    for (let x = at.x(0.32); x < at.x(s.gill); x++) {
      const y = at.y((x - s.x0) / span, 0.2);
      if (bayer(x, y) < 0.6) r.set(x, y, s.shine);
    }
  }
  outline(r, s.outline);

  if (s.breast) {
    const { u, v, len, drop } = s.breast;
    const x = at.x(u);
    const y = at.y(u, v);
    const poly: Pt[] = [[x + 2, y - 2], [x - len * 0.4, y - 2], [x - len, y + drop * 0.55], [x - len * 0.85, y + drop], [x - len * 0.4, y + drop * 0.95], [x + 1, y + 4]];
    const shade = lerpColor(s.fins[0], s.outline ?? OUTLINE, 0.6);
    fin(r, poly.map(([px, py]): Pt => [px - 1, py + 1.6]), [x, y], [shade, shade], 1, len);
    fin(r, poly, [x + 3, y], fins, 24, len + 2);
  }
  if (s.mouth) {
    for (let k = 0; k < s.mouth.len; k++) {
      const x = s.x1 - k;
      const y = Math.round(at.y((x - s.x0) / span, s.mouth.v) + k * s.mouth.slope);
      r.set(x, y, s.outline ?? OUTLINE);
      if (k > 0) r.set(x, y + 1, lerpColor(s.body[3], s.body[1], 0.3));
    }
  }
  paintEye(r, at.x(s.eye.u), at.y(s.eye.u, s.eye.v), s.eye.r, s.eye.iris, s.eye.rim ?? lerpColor(s.body[0], 0x000000, 0.3));
  return at;
}

export function paintEye(r: Raster, ex: number, ey: number, size: number, iris: number, rim: number): void {
  const n = Math.ceil(size);
  for (let y = -n; y <= n; y++) {
    for (let x = -n; x <= n; x++) {
      const d = Math.hypot(x, y);
      if (d < size) r.set(ex + x, ey + y, d < size * 0.46 ? 0x120e18 : d < size * 0.78 ? lerpColor(iris, y < 0 ? 0x000000 : 0xffffff, 0.14) : rim);
    }
  }
  r.set(ex + 1, ey - Math.max(1, Math.round(size * 0.4)), 0xffffff);
  if (size > 4) r.rect(ex + 1, ey - 2, 2, 1, 0xffffff);
}

/** A whisker: from a point through a bend to its end. */
export function whisker(r: Raster, a: Pt, bend: Pt, end: Pt, color: number, thick = 1): void {
  const n = Math.ceil(Math.hypot(end[0] - a[0], end[1] - a[1]) * 2);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * bend[0] + t * t * end[0];
    const y = (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * bend[1] + t * t * end[1];
    r.rect(Math.round(x), Math.round(y), t < 0.6 ? thick : 1, 1, color);
  }
}

/** Pointed teeth along a line; `dir` 1 = they point down. */
export function teeth(r: Raster, from: Pt, to: Pt, count: number, size: number, dir: 1 | -1, color: number): void {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    const x = Math.round(from[0] + (to[0] - from[0]) * t);
    const y = Math.round(from[1] + (to[1] - from[1]) * t);
    const len = i % 2 === 0 ? size : Math.ceil(size * 0.6);
    for (let k = 0; k < len; k++) r.rect(x, y + k * dir, k < len / 2 ? 2 : 1, 1, color);
  }
}
