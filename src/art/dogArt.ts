import { PAL } from './palette';
import { Pix } from './pix';
import { TRANSPARENT, type Sprite } from './pixelGrid';

/**
 * Bestia: small, ginger, short-haired, folded ears, yellow harness. Every shape is put together from the same parts (body, legs, head, tail),
 * so she is the same dog lying, sitting and galloping: the coat is lit from above (a light back, a dark belly line), the chest is deep, the
 * waist tucked up, and the legs have a thigh, a joint that bends the right way and a paw.
 */

export const DOG_SIZE = { w: 32, h: 24 };
export type DogShape = 'lie' | 'sleep' | 'sit' | 'stand' | 'run' | 'bow' | 'curl' | 'eat';
/** The gallop's frames are run steps 0..5, the trot's (she keeps pace with somebody walking) 6..9. */
export const DOG_GALLOP_FRAMES = 6;
export const DOG_TROT_FRAMES = 4;
export const DOG_RUN_FRAMES = DOG_GALLOP_FRAMES + DOG_TROT_FRAMES;
export interface DogFrame {
  shape: DogShape;
  /** Tail wag frame 0..2 (lie), 0..1 (sit/stand). */
  tail: number;
  perked: boolean;
  /** Run: 0..5 gallop, 6..9 trot. */
  step: number;
  /** Carrying the stick: head up (run only). */
  carry?: boolean;
}

export function dogKey(f: DogFrame): string {
  return `dog:${f.shape}:${f.tail}:${f.perked ? 'p' : 'f'}:${f.step}${f.carry ? ':c' : ''}`;
}

type Pt = readonly [number, number];
type Ell = readonly [cx: number, cy: number, rx: number, ry: number];

const inEll = (x: number, y: number, [cx, cy, rx, ry]: Ell) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** One lump of coat made of ellipses, lit as a whole: light along its upper edge, dark along its lower one. */
function coat(p: Pix, parts: readonly Ell[]): void {
  const inside = (x: number, y: number) => parts.some((e) => inEll(x, y, e));
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!inside(x, y)) continue;
      const top = !inside(x, y - 1);
      const low = !inside(x, y + 1) || (!inside(x, y + 2) && (x + y) % 2 === 0);
      p.set(x, y, low ? PAL.gingerDark : top ? PAL.gingerLight : PAL.ginger);
    }
  }
}

/** A leg down its joints: `thick` px at the top, 2 px from the middle joint down, and a paw that points forward. */
function leg(p: Pix, pts: readonly Pt[], near: boolean, thick = 3): void {
  const col = near ? PAL.ginger : PAL.gingerDark;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2 || 1;
    for (let k = 0; k <= n; k++) {
      const x = Math.round(ax + ((bx - ax) * k) / n);
      const y = Math.round(ay + ((by - ay) * k) / n);
      const w = i === 0 && k < n * 0.7 ? thick : 2;
      p.rect(x, y, w, 2, col);
      if (near && w === 3) p.set(x, y, PAL.gingerDark); // the thigh stands out from the body
    }
  }
  const [px, py] = pts[pts.length - 1];
  p.rect(px, py + 1, 3, 1, near ? PAL.gingerLight : PAL.ginger);
}

/** The head: a round skull, a step down to a tapering snout, a big dark eye with a light in it, a nose and the ears. */
function head(p: Pix, hx: number, hy: number, o: { perked?: boolean; closed?: boolean; earLift?: number; open?: boolean } = {}): void {
  coat(p, [[hx, hy, 4.4, 4]]);
  p.rect(hx + 3, hy, 4, 2, PAL.gingerLight); // snout
  p.rect(hx + 2, hy + 2, 4, 1, PAL.gingerLight);
  p.rect(hx + 1, hy + 3, 3, 1, PAL.ginger);
  p.rect(hx + 6, hy, 1, 2, PAL.outline); // the nose: small, the outline round it does the rest
  p.rect(hx + 4, hy + 2, 2, 1, PAL.gingerDark); // the mouth
  if (o.open) p.rect(hx + 3, hy + 3, 2, 1, PAL.heart); // the tongue
  if (o.closed) p.rect(hx + 1, hy, 2, 1, PAL.outline);
  else {
    p.rect(hx + 1, hy - 2, 2, 2, PAL.outline);
    p.set(hx + 1, hy - 2, PAL.white);
  }
  if (o.perked) {
    p.rect(hx - 3, hy - 5, 3, 3, PAL.gingerDark);
    p.rect(hx - 3, hy - 7, 2, 2, PAL.gingerDark);
    p.rect(hx - 2, hy - 5, 1, 2, PAL.gingerLight);
  } else {
    // A folded ear: hinged at the top of the skull, hanging back over the cheek; at a gallop it lifts.
    const e = o.earLift ?? 0;
    p.rect(hx - 3, hy - 4, 3, 2, PAL.gingerDark);
    if (e <= 0) {
      p.rect(hx - 4, hy - 3, 3, 4 + e, PAL.gingerDark);
      p.rect(hx - 4, hy + 1 + e, 2, 1, PAL.gingerDark);
    } else {
      p.rect(hx - 5, hy - 3 - (e >> 1), 3, 2, PAL.gingerDark);
      p.rect(hx - 6 - (e >> 1), hy - 2 - e, 3, 2, PAL.gingerDark);
    }
  }
}

/** Her tail: thin at the root, then a plume, dark brown on its outer side and ginger on the inner one, with a light tip. */
function tail(p: Pix, root: Pt, bend: Pt, tip: Pt): void {
  const n = 16;
  const at = (t: number, k: 0 | 1) => Math.round((1 - t) ** 2 * root[k] + 2 * t * (1 - t) * bend[k] + t * t * tip[k]);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = at(t, 0);
    const y = at(t, 1);
    p.rect(x, y, 2, 2, t > 0.85 ? PAL.gingerLight : PAL.ginger);
    if (t > 0.35 && t < 0.95) p.rect(x - 1, y, 1, 2, PAL.beardDark);
  }
}

/** The yellow harness: a band round the chest and a strap along the back, both following the body under them. */
function harness(p: Pix, x: number, y0: number, y1: number, strap: number): void {
  const onCoat = (xx: number, y: number) => {
    const c = p.get(xx, y);
    return c === PAL.ginger || c === PAL.gingerLight || c === PAL.gingerDark;
  };
  for (let y = y0; y <= y1; y++) for (const xx of [x, x + 1]) if (onCoat(xx, y)) p.set(xx, y, y >= y1 - 1 ? PAL.harnessDark : PAL.harness);
  for (let xx = x - strap; xx < x; xx++) {
    for (let y = y0; y <= y1; y++) if (onCoat(xx, y)) {
      p.set(xx, y, PAL.harness);
      break;
    }
  }
}

/** Bestia across Pajkel's arm (his carry frames): the body on his front, a hind leg and the tail hanging, the head out over his forearm. */
export function paintCarriedBody(p: Pix, bob: number): void {
  coat(p, [[18, 27 + bob, 6.8, 3.6]]);
  p.rect(12, 29 + bob, 2, 4, PAL.ginger);
  tail(p, [10, 26 + bob], [8, 27 + bob], [9, 31 + bob]);
  p.rect(21, 23 + bob, 2, 8, PAL.harness);
  p.set(21, 23 + bob, PAL.harnessDark);
  coat(p, [[26, 24 + bob, 3.6, 3.2]]);
  p.rect(28, 24 + bob, 3, 2, PAL.gingerLight); // snout
  p.set(31, 24 + bob, PAL.outline); // nose
  p.rect(27, 22 + bob, 1, 2, PAL.outline); // eye
  p.rect(23, 21 + bob, 2, 4, PAL.gingerDark); // a folded ear
}

interface Stride {
  /** The body's height: smaller = higher. */
  y: number;
  /** How much the back arches up (gathered) or sinks (stretched). */
  arch: number;
  /** Half the body's extra length. */
  long: number;
  /** Near front and hind leg, then the far ones: joint, paw (the shoulder and hip are the body's). */
  nf: readonly Pt[];
  nh: readonly Pt[];
  ff: readonly Pt[];
  fh: readonly Pt[];
  ear: number;
  tail: readonly [Pt, Pt];
}

/** Paws on the ground sit at y 21 (the sole a row below). Joints: the elbow bends back, the hock points back. */
const STRIDES: readonly Stride[] = [
  // Gallop 0, gathered: all four under her, nothing on the ground, the back arched.
  { y: 10, arch: 1.4, long: -1, nf: [[18, 15], [14, 18]], nh: [[12, 15], [15, 19]], ff: [[20, 15], [16, 19]], fh: [[13, 16], [18, 19]], ear: 0, tail: [[0, 6], [5, 2]] },
  // 1, the hind paws land far forward, the front ones fold up.
  { y: 11, arch: 0.8, long: -0.5, nf: [[21, 15], [21, 18]], nh: [[7, 16], [12, 21]], ff: [[23, 14], [23, 17]], fh: [[9, 17], [15, 21]], ear: 0, tail: [[0, 7], [4, 2]] },
  // 2, the push: hind legs drive back, front legs reach.
  { y: 10, arch: 0, long: 0.5, nf: [[22, 14], [26, 17]], nh: [[5, 16], [3, 21]], ff: [[23, 13], [28, 15]], fh: [[7, 17], [6, 21]], ear: 1, tail: [[0, 8], [1, 3]] },
  // 3, flight: stretched out flat.
  { y: 9, arch: -0.4, long: 1.2, nf: [[23, 13], [27, 15]], nh: [[4, 14], [0, 17]], ff: [[23, 14], [28, 17]], fh: [[5, 15], [2, 19]], ear: 2, tail: [[0, 7], [1, 3]] },
  // 4, the front paws land.
  { y: 10, arch: 0, long: 0.5, nf: [[20, 16], [22, 21]], nh: [[4, 15], [2, 18]], ff: [[22, 15], [25, 20]], fh: [[6, 15], [5, 19]], ear: 1, tail: [[0, 6], [4, 1]] },
  // 5, the front legs pull her over themselves, the hind legs swing in.
  { y: 10, arch: 0.8, long: -0.5, nf: [[18, 16], [15, 21]], nh: [[8, 15], [8, 19]], ff: [[19, 16], [18, 21]], fh: [[10, 15], [11, 19]], ear: 0, tail: [[0, 6], [5, 1]] },
  // Trot 0..3: diagonal pairs, one pair on the ground, the other swinging through.
  { y: 10, arch: 0, long: 0, nf: [[21, 16], [23, 21]], nh: [[6, 16], [4, 20]], ff: [[18, 16], [16, 20]], fh: [[9, 17], [11, 21]], ear: 0, tail: [[0, 6], [5, 1]] },
  { y: 9, arch: 0, long: 0, nf: [[19, 16], [19, 21]], nh: [[7, 16], [8, 18]], ff: [[20, 14], [18, 18]], fh: [[7, 16], [8, 21]], ear: 1, tail: [[0, 5], [5, 1]] },
  { y: 10, arch: 0, long: 0, nf: [[18, 16], [16, 20]], nh: [[8, 17], [11, 21]], ff: [[21, 16], [23, 21]], fh: [[6, 16], [4, 20]], ear: 0, tail: [[0, 6], [4, 1]] },
  { y: 9, arch: 0, long: 0, nf: [[20, 14], [18, 18]], nh: [[6, 16], [7, 21]], ff: [[19, 16], [20, 21]], fh: [[8, 15], [9, 18]], ear: 1, tail: [[0, 5], [4, 1]] },
];

function run(p: Pix, f: DogFrame): void {
  const s = STRIDES[((f.step % DOG_RUN_FRAMES) + DOG_RUN_FRAMES) % DOG_RUN_FRAMES];
  const hip: Pt = [8 - s.long, s.y];
  const chest: Pt = [18 + s.long, s.y + 0.3];
  const from = (a: Pt, dx: number): Pt => [Math.round(a[0]) - 1 + dx, Math.round(a[1]) + 1];
  leg(p, [from(hip, 1), ...s.fh], false);
  leg(p, [from(chest, 1), ...s.ff], false, 2);
  tail(p, [Math.round(hip[0]) - 4, s.y - 2], ...s.tail);
  const hy = (f.carry ? 7 : 8) + (s.y > 10 ? 1 : 0);
  coat(p, [
    [hip[0], hip[1], 4, 3.6],
    [chest[0], chest[1], 4.4, 4.2],
    [(hip[0] + chest[0]) / 2, s.y - 0.6 - s.arch, 6 + s.long, 2.8],
    [chest[0] + 3, s.y - 1.5, 3, 3], // the neck
  ]);
  harness(p, Math.round(chest[0]) - 1, s.y - 6, s.y + 5, 6);
  leg(p, [from(hip, -1), ...s.nh], true);
  leg(p, [from(chest, 0), ...s.nf], true, 2);
  head(p, 24, hy, { earLift: s.ear, open: !f.carry && f.step < DOG_GALLOP_FRAMES });
}

/** Four legs she stands on (standing, eating). */
function standing(p: Pix, f: DogFrame): void {
  leg(p, [[9, 13], [7, 17], [9, 21]], false);
  leg(p, [[19, 13], [20, 17], [20, 21]], false, 2);
  if (f.tail === 1) tail(p, [4, 9], [0, 6], [5, 2]);
  else tail(p, [4, 9], [1, 7], [2, 2]);
  coat(p, [[8, 11.5, 4.2, 3.8], [18, 11.8, 4.6, 4.6], [13, 10.6, 6, 3]]);
}
function standingFront(p: Pix): void {
  harness(p, 17, 5, 17, 6);
  leg(p, [[6, 13], [4, 17], [5, 21]], true);
  leg(p, [[16, 14], [17, 17], [17, 21]], true, 2);
}

/** Asleep curled up in her bed (slice 27): a small round bundle, the head on her paws at the front, the tail wrapped round. `step` 1 lifts the back 1 px. */
function curl(p: Pix, f: DogFrame): void {
  const b = f.step % 2;
  const cy = 20 - b * 0.5;
  const ry = 3.3 + b * 0.5;
  const top = Math.round(cy - ry);
  coat(p, [[14.5, cy, 7.4, ry]]);
  // A line of warm lamp-light along her back, so the bundle keeps its shape against the dark bed at night.
  for (let x = 8; x <= 21; x++) for (let y = 0; y < 24; y++) if (p.get(x, y) !== TRANSPARENT) {
    p.set(x, y, 0xffd9a0);
    break;
  }
  p.rect(12, top, 2, 4, PAL.harness); // the strap over her back
  p.set(12, top, PAL.harnessDark);
  tail(p, [6, 19], [7, 23], [12, 22]); // round her bottom and along her front
  p.set(13, 22, 0xffd9a0);
  p.ell(20.5, 20.5, 3.6, 3, PAL.gingerDark); // the head, resting low, its edge dark against the body
  p.ell(21.7, 20.6, 3.2, 2.7, PAL.ginger);
  p.rect(20, 18, 3, 1, PAL.gingerLight);
  p.rect(23, 21, 3, 2, PAL.gingerLight); // snout
  p.set(25, 21, PAL.outline);
  p.rect(20, 20, 3, 1, PAL.outline); // the closed eye
  p.rect(18, 18, 2, 3, PAL.gingerDark); // the ear, one corner up
  p.rect(19, 17, 2, 1, PAL.gingerDark);
  p.rect(19, 23, 5, 1, PAL.gingerLight); // paws under her chin
}

export function dogSprite(f: DogFrame): Sprite {
  const p = new Pix(DOG_SIZE.w, DOG_SIZE.h);
  const { perked } = f;
  if (f.shape === 'lie' || f.shape === 'sleep') {
    const asleep = f.shape === 'sleep';
    if (asleep || f.tail === 2) tail(p, [5, 19], [3, 20], [1, 20]);
    else if (f.tail === 1) tail(p, [5, 16], [2, 18], [0, 16]);
    else tail(p, [5, 16], [2, 16], [1, 11]);
    coat(p, [[10, 17.8, 5.6, 4.6], [17, 17.6, 5, 4.8]]);
    harness(p, 16, 11, 21, 6);
    p.line(7, 17, 10, 15, PAL.gingerDark); // the folded thigh
    p.line(10, 15, 13, 18, PAL.gingerDark);
    p.rect(9, 21, 5, 1, PAL.gingerLight); // hind paw
    head(p, 22, asleep ? 17 : 14, { perked: perked && !asleep, closed: asleep });
    p.rect(18, 21, 8, 1, PAL.gingerLight); // front paws
    p.rect(18, 20, 5, 1, PAL.ginger);
  } else if (f.shape === 'sit') {
    if (f.tail === 1) tail(p, [5, 19], [2, 20], [0, 17]);
    else tail(p, [5, 20], [2, 21], [0, 20]);
    p.rect(18, 13, 2, 9, PAL.gingerDark); // far front leg
    p.rect(18, 22, 3, 1, PAL.ginger);
    coat(p, [[9.5, 17.8, 5, 4.8], [14.5, 13.5, 4.6, 5.6], [17, 9, 3.4, 4]]);
    harness(p, 15, 8, 18, 4);
    p.line(8, 16, 12, 17, PAL.gingerDark); // the haunch
    p.line(12, 17, 13, 20, PAL.gingerDark);
    p.rect(9, 22, 6, 1, PAL.gingerLight);
    p.rect(16, 15, 2, 7, PAL.ginger); // near front leg
    p.rect(16, 22, 3, 1, PAL.gingerLight);
    head(p, 19, 6, { perked });
  } else if (f.shape === 'stand') {
    standing(p, f);
    coat(p, [[20.5, 9.5, 3.4, 3.4]]);
    standingFront(p);
    head(p, 23, 7, { perked });
  } else if (f.shape === 'eat') {
    // The head down in her bowl; `step` 1 is the munch.
    const m = f.step % 2;
    standing(p, f);
    coat(p, [[21, 14, 3.4, 3.6]]);
    standingFront(p);
    head(p, 24, 17 + m, { open: m === 1 });
  } else if (f.shape === 'bow') {
    // The play-bow: rump up, chest on the grass, front legs stretched out, ears up.
    leg(p, [[8, 13], [6, 17], [8, 21]], false);
    if (f.tail === 1) tail(p, [4, 8], [0, 6], [1, 1]);
    else tail(p, [4, 8], [2, 4], [5, 1]);
    p.rect(20, 20, 9, 2, PAL.gingerDark);
    coat(p, [[8, 11.5, 4.4, 4], [12.5, 14, 5, 3.6], [17, 17, 4.6, 3.8]]);
    harness(p, 15, 10, 20, 5);
    leg(p, [[5, 13], [3, 17], [4, 21]], true);
    p.rect(17, 21, 10, 1, PAL.ginger);
    p.rect(18, 22, 10, 1, PAL.gingerLight);
    head(p, 24, 16, { perked: true });
  } else if (f.shape === 'curl') curl(p, f);
  else run(p, f);
  return p.outline().done();
}

export function allDogFrames(): DogFrame[] {
  const out: DogFrame[] = [];
  for (const perked of [false, true]) for (const tail of [0, 1, 2]) out.push({ shape: 'lie', tail, perked, step: 0 });
  out.push({ shape: 'sleep', tail: 0, perked: false, step: 0 });
  for (const tail of [0, 1]) {
    for (const perked of [false, true]) {
      out.push({ shape: 'sit', tail, perked, step: 0 });
      out.push({ shape: 'stand', tail, perked, step: 0 });
    }
  }
  for (const tail of [0, 1]) out.push({ shape: 'bow', tail, perked: false, step: 0 });
  for (const step of [0, 1]) out.push({ shape: 'curl', tail: 0, perked: false, step });
  for (const tail of [0, 1]) for (const step of [0, 1]) out.push({ shape: 'eat', tail, perked: false, step });
  for (const carry of [false, true]) for (let step = 0; step < DOG_RUN_FRAMES; step++) out.push(carry ? { shape: 'run', tail: 0, perked: false, step, carry } : { shape: 'run', tail: 0, perked: false, step });
  return out;
}
