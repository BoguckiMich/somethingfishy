import { curve, fin, inside, outline, OUTLINE, paintEye, paintFish, teeth, whisker, type FishSpec, type Pt } from './fishBrush';
import { bayer, Raster, rampDither } from './raster';
import { hash, valueNoise } from './snowArt';

/** Large pictures of the special fish for the catch card, drawn at the screen's own pixel size (the small sprites would be blown up there). Pure. */

/** The golden tench: deep and stout, tiny scales, round amber fins, a small red eye and a barbel at the mouth. Faces right. */
function goldenTench(): Raster {
  const r = new Raster(142, 80);
  const cy = 39;
  const X0 = 34;
  const X1 = 136;
  const TOP: Pt[] = [[0, 8], [0.12, 9], [0.35, 20], [0.55, 24], [0.75, 21], [0.9, 14], [0.97, 8], [1, 3]];
  const BOTTOM: Pt[] = [[0, 7], [0.12, 8], [0.35, 19], [0.55, 23], [0.75, 19], [0.9, 13], [0.97, 9], [1, 5]];
  const FIN = [0x6b3d12, 0x8f5716, 0xb5761d, 0xd19529, 0xe9b944];
  const BODY = [0x6e4a14, 0x8d6218, 0xb07f1e, 0xd09c28, 0xe8b838, 0xf6d257, 0xfde58a, 0xf9dc92, 0xefc77a, 0xd8a558];

  // Fins that stand behind the body.
  fin(r, [[42, 31], [28, 22], [13, 15], [6, 16], [4, 23], [6, 32], [7, 40], [6, 48], [4, 57], [6, 63], [14, 64], [28, 56], [42, 47]], [48, 39], FIN, 26, 44);
  fin(r, [[70, 21], [73, 9], [79, 3], [88, 2], [96, 6], [100, 12], [104, 20]], [90, 40], FIN, 34, 39);
  fin(r, [[50, 50], [47, 62], [51, 69], [59, 70], [66, 65], [68, 55]], [61, 40], FIN, 30, 30);
  fin(r, [[82, 59], [78, 68], [82, 75], [90, 75], [96, 69], [97, 58]], [93, 47], FIN, 30, 27);

  const GILL = 0.77;
  for (let x = X0; x <= X1; x++) {
    const u = (x - X0) / (X1 - X0);
    const top = cy - curve(TOP, u);
    const bottom = cy + curve(BOTTOM, u);
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const v = (y - top) / Math.max(1, bottom - top);
      // Light from above: the back is dark, the flank shines, the belly turns pale and then away.
      let t = v < 0.3 ? 0.6 + v * 18 : v < 0.62 ? 6 - (v - 0.3) * 4.5 : v < 0.86 ? 4.56 + (v - 0.62) * 11 : 7.2 + (v - 0.86) * 13;
      t -= 0.7;
      t -= 1.6 * Math.max(0, 0.16 - u) * 6;
      const gill = u - (GILL - 0.055 * (2 * v - 1) ** 2);
      if (gill < 0 && u > 0.02) {
        // Small scales in staggered rows, each with a lit middle and a shaded rim.
        const row = Math.floor(y / 3);
        const col = (x + (row % 2) * 2) & 3;
        const k = (y % 3) as 0 | 1 | 2;
        const rim = (col === 0 && k !== 1) || (col === 1 && k === 2);
        if (v > 0.06 && v < 0.84) t += rim ? -1.7 : col === 2 && k === 1 ? 0.8 : 0;
      } else if (gill >= 0) {
        t += gill < 0.012 ? -3 : gill < 0.03 ? 0.7 : 0;
        const cheek = Math.hypot((u - 0.865) * 100, (v - 0.62) * 34);
        if (cheek > 6.5 && cheek < 7.6 && u < 0.88) t -= 1.2;
      }
      r.set(x, y, rampDither(BODY, Math.min(BODY.length - 1, Math.max(0, t)), x, y));
    }
  }
  // The lateral line, and a few old dark flecks.
  for (let x = X0 + 4; x < X0 + (X1 - X0) * GILL - 3; x += 3) r.rect(x, Math.round(cy - 2 - 2 * Math.sin(((x - X0) / 80) * Math.PI)), 2, 1, 0x9a6c1c);
  for (const [x, y, w] of [[62, 24, 2], [75, 45, 2], [94, 23, 3], [84, 33, 2], [55, 40, 2], [103, 27, 2]]) {
    r.rect(x, y, w, 1, 0x7a4f16);
    r.set(x, y + 1, 0x7a4f16);
  }
  // A wet shine along the shoulder.
  for (let x = 66; x < 112; x++) {
    const y = Math.round(cy - curve(TOP, (x - X0) / (X1 - X0)) * 0.6);
    if (bayer(x, y) < 0.62) r.set(x, y, 0xfff4bc);
    if (x > 78 && x < 100) r.set(x, y + 1, 0xfff4bc, 130);
  }
  outline(r);

  // The breast fin lies on the flank, so it gets its own shade.
  const breast: Pt[] = [[111, 50], [104, 48], [95, 51], [89, 56], [91, 61], [99, 62], [107, 58]];
  fin(r, breast.map(([x, y]) => [x, y + 1.6] as const), [113, 52], [0x8d6218, 0x8d6218], 1, 26);
  fin(r, breast, [113, 50], FIN, 26, 25);

  // Eye.
  const ex = 124;
  const ey = 32;
  for (let y = -4; y <= 4; y++) {
    for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y);
      if (d < 4.3) r.set(ex + x, ey + y, d < 1.9 ? 0x1c0f12 : d < 3.3 ? (y < 0 ? 0xe2452c : 0xff7a3c) : 0x6b3d12);
    }
  }
  r.rect(ex + 1, ey - 2, 2, 1, 0xffffff);
  r.set(ex + 1, ey - 1, 0xffffff);
  // Mouth, lip and barbel.
  for (const [x, y] of [[136, 42], [135, 43], [134, 44], [133, 44], [132, 45]]) r.set(x, y, 0x5a3010);
  for (const [x, y] of [[135, 42], [134, 43], [133, 43]]) r.set(x, y, 0xf0b070);
  for (const [x, y] of [[131, 46], [131, 47], [130, 48], [130, 49], [129, 50]]) r.set(x, y, OUTLINE);
  // Nostril.
  r.set(131, 34, 0x5a3010);
  return r;
}

/** Without the empty rows above and below (one is kept on each side). */
function trimRows(r: Raster): Raster {
  const full = (y: number) => {
    for (let x = 0; x < r.width; x++) if (r.alphaAt(x, y) > 0) return true;
    return false;
  };
  let from = 0;
  let to = r.height - 1;
  while (from < to && !full(from + 1)) from++;
  while (to > from && !full(to - 1)) to--;
  const out = new Raster(r.width, to - from + 1);
  for (let y = from; y <= to; y++) for (let x = 0; x < r.width; x++) if (r.alphaAt(x, y) > 0) out.set(x, y - from, r.get(x, y), r.alphaAt(x, y));
  return out;
}

/** Round spots on a loose grid: how deep inside one this point is, 0 = outside. */
function spots(x: number, y: number, cell: number, size: number, seed = 0): number {
  const cx = Math.floor(x / cell);
  const cy = Math.floor(y / cell);
  const px = (cx + 0.3 + 0.4 * hash(cx + seed, cy)) * cell;
  const py = (cy + 0.3 + 0.4 * hash(cx, cy + seed + 7)) * cell;
  return Math.max(0, 1 - Math.hypot(x + 0.5 - px, y + 0.5 - py) / (size * (0.7 + 0.5 * hash(cx, cy + seed))));
}

/** Old Mossback: a carp so old that moss grows on its back. */
function mossback(): Raster {
  const f = paintFish({
    w: 158, h: 84, cy: 44, x0: 32, x1: 150,
    top: [[0, 8], [0.15, 11], [0.4, 25], [0.6, 27], [0.78, 21], [0.92, 13], [1, 4]],
    bottom: [[0, 7], [0.15, 9], [0.4, 21], [0.6, 24], [0.8, 19], [0.93, 13], [1, 6]],
    body: [0x2c2a1c, 0x55532e, 0x7c7844, 0x9c956a], fins: [0x302e1a, 0x5a5632], tail: { len: 26, up: 26, down: 25, fork: 10 },
    edges: [
      { side: 'top', from: 0.3, to: 0.68, h: [5, 7, 8, 9, 13, 11], lean: 7 },
      { side: 'bottom', from: 0.2, to: 0.34, h: [4, 11, 12, 5], lean: 6 },
      { side: 'bottom', from: 0.46, to: 0.6, h: [3, 11, 13, 5], lean: 7 },
    ],
    breast: { u: 0.76, v: 0.74, len: 21, drop: 13 }, scales: { w: 8, h: 6, k: 1.9 }, gill: 0.78,
    eye: { u: 0.89, v: 0.36, r: 4.2, iris: 0xe8c840 }, mouth: { len: 7, v: 0.72, slope: 0.35 }, outline: 0x15140c,
    mark: (u, v, x, y) => {
      const m = valueNoise(x / 9, y / 6) - v * 0.55;
      return u < 0.86 && m > 0.24 ? { c: hash(x, y) > 0.78 ? 0x9ccc58 : m > 0.4 ? 0x64a03c : 0x40782c, mix: 0.92 } : undefined;
    },
  });
  // Strands of it hang from the back fin and the shoulder.
  for (let i = 0; i < 17; i++) {
    const u = 0.3 + i * 0.026;
    const top = f.y(u, 0) - 5 + Math.round(4 * hash(i, 2));
    for (let k = 0; k < 4 + 8 * hash(i, 5); k++) f.r.set(f.x(u) + (k % 5 === 4 ? 1 : 0), top + k, k % 3 === 0 ? 0x7cb84a : 0x4a8a30);
  }
  whisker(f.r, [143, 53], [142, 58], [138, 61], 0x8c8a5c);
  whisker(f.r, [147, 51], [148, 56], [146, 59], 0x8c8a5c);
  return f.r;
}

/** The Silver ghost: a bleak nearly as clear as the water. */
function silverGhost(): Raster {
  return paintFish({
    w: 142, h: 56, cy: 27, x0: 32, x1: 134,
    top: [[0, 4], [0.2, 7], [0.5, 12], [0.8, 11], [0.93, 7], [1, 1]],
    bottom: [[0, 4], [0.2, 8], [0.5, 15], [0.8, 13], [0.93, 8], [1, 3]],
    body: [0x8fa6b8, 0xc8d6e0, 0xeaf2f7, 0xffffff], fins: [0xa8bccb, 0xe2ecf2], tail: { len: 25, up: 18, down: 20, fork: 16 },
    edges: [
      { side: 'top', from: 0.32, to: 0.46, h: [2, 6, 11, 4], lean: 6 },
      { side: 'bottom', from: 0.14, to: 0.42, h: [3, 4, 6, 10, 5], lean: 6 },
      { side: 'bottom', from: 0.54, to: 0.62, h: [2, 7, 3], lean: 5 },
    ],
    breast: { u: 0.77, v: 0.72, len: 15, drop: 7 }, scales: { w: 6, h: 4, k: 0.9 }, gill: 0.8,
    eye: { u: 0.905, v: 0.4, r: 5, iris: 0xf4f8fa, rim: 0x6f8798 }, mouth: { len: 5, v: 0.3, slope: 0.8 }, outline: 0x5c7488, shine: 0xffffff,
    mark: (_u, v, x, y) => (v > 0.2 && v < 0.7 && spots(x, y, 9, 2.2) > 0 ? { c: 0xa8e0f8, mix: 0.75 } : undefined),
  }).r;
}

/** The rainbow trout "Lantern": its spots glow in the dark. */
function lantern(): Raster {
  return paintFish({
    w: 154, h: 68, cy: 32, x0: 30, x1: 146,
    top: [[0, 7], [0.18, 9], [0.5, 17], [0.75, 15], [0.92, 9], [1, 2]],
    bottom: [[0, 7], [0.18, 9], [0.5, 18], [0.75, 16], [0.92, 10], [1, 4]],
    body: [0x2f5040, 0x6f9468, 0xc2d2c0, 0xf2f3e2], fins: [0x5a6e4e, 0xa0b088], tail: { len: 23, up: 20, down: 20, fork: 6 },
    edges: [
      { side: 'top', from: 0.42, to: 0.6, h: [6, 9, 14, 7], lean: 6 },
      { side: 'top', from: 0.13, to: 0.18, h: [4, 6, 2], lean: 5 },
      { side: 'bottom', from: 0.18, to: 0.32, h: [4, 9, 11, 4], lean: 5 },
      { side: 'bottom', from: 0.46, to: 0.56, h: [3, 10, 4], lean: 6 },
    ],
    breast: { u: 0.77, v: 0.76, len: 18, drop: 9 }, gill: 0.79, scales: { w: 4, h: 3, k: 0.7 },
    eye: { u: 0.905, v: 0.36, r: 4.4, iris: 0xe8c860 }, mouth: { len: 13, v: 0.62, slope: 0.25 }, outline: 0x1c2c24,
    mark: (u, v, x, y) => {
      const s = u < 0.86 && v < 0.72 ? spots(x, y, 8, 2.7) : 0;
      if (s > 0) return { c: s > 0.45 ? 0xf8ffd0 : s > 0.18 ? 0xd2ff7a : 0x8fcf5a };
      const band = 1 - Math.abs(v - 0.53) / 0.14;
      return band > 0 && u < 0.95 ? { c: 0xe8607c, mix: Math.min(0.85, band) } : undefined;
    },
  }).r;
}

/** The Barbel King: old bronze and a long white moustache. */
function barbelKing(): Raster {
  const f = paintFish({
    w: 176, h: 84, cy: 36, x0: 30, x1: 162,
    top: [[0, 6], [0.15, 8], [0.45, 17], [0.7, 17], [0.88, 11], [0.97, 5], [1, 0]],
    bottom: [[0, 6], [0.15, 7], [0.45, 13], [0.7, 14], [0.88, 11], [1, 8]],
    body: [0x4f4020, 0xa0843c, 0xd8b862, 0xf0e2b0], fins: [0x8a4c28, 0xd88848], tail: { len: 24, up: 21, down: 22, fork: 12 },
    edges: [
      { side: 'top', from: 0.42, to: 0.57, h: [3, 8, 17, 6], lean: 9, ramp: [0x3a2c14, 0x5a4a22, 0x7c6630, 0xa08840, 0xc0a456] },
      { side: 'bottom', from: 0.14, to: 0.23, h: [4, 13, 5], lean: 7 },
      { side: 'bottom', from: 0.42, to: 0.53, h: [3, 12, 5], lean: 7 },
    ],
    breast: { u: 0.76, v: 0.84, len: 20, drop: 11 }, scales: { w: 6, h: 4, k: 1.6 }, gill: 0.78, line: 0x6a5426,
    eye: { u: 0.89, v: 0.3, r: 3.6, iris: 0xe8b040 }, mouth: { len: 9, v: 0.94, slope: -0.05 }, outline: 0x2a2010, shine: 0xffeeb0,
    mark: (u, v, x, y) => (v < 0.4 && u < 0.76 && spots(x, y, 11, 2) > 0 ? { t: -1.8 } : undefined),
  });
  // The moustache, strand by strand.
  for (let i = 0; i < 6; i++) whisker(f.r, [155 - i, 43], [146 - i * 2, 53 + i], [128 - i * 2, 58 + i * 4], i % 3 === 2 ? 0xd0ccb8 : 0xfffdf4, 2);
  for (let i = 0; i < 5; i++) whisker(f.r, [158, 42 + (i >> 1)], [168, 45 + i * 2], [172 - i * 2, 58 + i * 4], i % 3 === 2 ? 0xd0ccb8 : 0xfffdf4, 2);
  return f.r;
}

/** The pikes' shape: a long body, the fins far back, a flat snout like a duck's bill. */
const PIKE: Pick<FishSpec, 'w' | 'h' | 'cy' | 'x0' | 'x1' | 'top' | 'bottom' | 'tail' | 'edges' | 'breast' | 'gill' | 'mouth'> = {
  w: 184, h: 66, cy: 31, x0: 28, x1: 177,
  top: [[0, 6], [0.12, 8], [0.35, 15], [0.6, 16], [0.75, 13], [0.86, 7], [0.95, 5], [1, 2]],
  bottom: [[0, 6], [0.12, 8], [0.35, 15], [0.6, 16], [0.75, 13], [0.88, 8], [0.97, 6], [1, 4]],
  tail: { len: 22, up: 20, down: 20, fork: 11 },
  edges: [
    { side: 'top', from: 0.1, to: 0.25, h: [6, 13, 15, 8], lean: 5 },
    { side: 'bottom', from: 0.1, to: 0.23, h: [6, 12, 13, 5], lean: 5 },
    { side: 'bottom', from: 0.42, to: 0.5, h: [3, 10, 4], lean: 6 },
  ],
  breast: { u: 0.7, v: 0.84, len: 17, drop: 10 }, gill: 0.72, mouth: { len: 30, v: 0.56, slope: 0.12 },
};

/** The Ferry pike: nearly black, pale bars, an amber eye. */
function ferryPike(): Raster {
  const f = paintFish({
    ...PIKE, body: [0x16211f, 0x2c4046, 0x4c666c, 0xa4aa98], fins: [0x26363a, 0x587074],
    eye: { u: 0.825, v: 0.24, r: 4.3, iris: 0xffb820 }, outline: 0x0a1012, scales: { w: 4, h: 3, k: 0.8 },
    mark: (u, v, x, y) => {
      if (u > 0.7) return u > 0.76 && v > 0.3 && v < 0.5 && spots(x, y, 7, 1.7) > 0 ? { c: 0xa89a5c, mix: 0.6 } : undefined;
      const bar = Math.sin(x / 3.6 + Math.sin(y / 3) * 0.9);
      return v > 0.14 && v < 0.74 && bar > 0.45 && valueNoise(x / 4, y / 3) > 0.34 ? { c: 0xcdb868, mix: 0.75 } : undefined;
    },
  });
  teeth(f.r, [150, 36], [172, 33], 7, 3, 1, 0xf0ead0);
  return f.r;
}

/** The Glass pike: the spine and the ribs show through. */
function glassPike(): Raster {
  const s: FishSpec = { ...PIKE, body: [0x86b0be, 0xb4d6de, 0xdcf0f4, 0xf2fbfb], fins: [0x90b8c4, 0xd4eaf0], eye: { u: 0.825, v: 0.24, r: 4.3, iris: 0xf6fcfc, rim: 0x4a6670 }, outline: 0x4e7684, shine: 0xffffff };
  const f = paintFish(s);
  for (let x = f.x(0.02); x < f.x(0.74); x++) {
    const u = (x - s.x0) / (s.x1 - s.x0);
    const y = f.y(u, 0.46);
    r2(f.r, x, y, x % 5 === 0 ? 0x3e6876 : 0x6a96a4);
    if (x % 5 === 0 && u > 0.05) {
      const long = Math.sin(Math.min(1, u / 0.74) * Math.PI) * 9;
      for (let k = 2; k < 3 + long; k++) {
        f.r.set(x - (k >> 2), y - k, 0x7ba6b4);
        if (u > 0.3) f.r.set(x - (k >> 1), y + k + 1, 0x7ba6b4);
      }
    }
  }
  teeth(f.r, [150, 36], [172, 33], 7, 3, 1, 0xffffff);
  return f.r;
}
function r2(r: Raster, x: number, y: number, c: number): void {
  r.rect(x, y, 1, 2, c);
}

/** The Frostjaw: ice hangs from its jaws. */
function frostjaw(): Raster {
  const f = paintFish({
    ...PIKE, h: 74, body: [0x5e7a9e, 0xa4bcd6, 0xdce8f4, 0xf8fbff], fins: [0x6c86a8, 0xb4cce4],
    eye: { u: 0.825, v: 0.24, r: 5, iris: 0x6ff0ff }, outline: 0x2e4262, scales: { w: 5, h: 4, k: 1 }, shine: 0xffffff,
    mark: (u, v, x, y) => (u < 0.72 && v < 0.74 && Math.sin(x / 4 + Math.sin(y / 3)) > 0.55 && valueNoise(x / 4, y / 3) > 0.36 ? { c: 0xf6fbff, mix: 0.85 } : undefined),
  });
  // Icicles along the jaw, frost on its back.
  for (let i = 0; i < 12; i++) {
    const x = 146 + i * 2.6;
    const len = 5 + Math.round(9 * hash(i, 3));
    for (let k = 0; k < len; k++) f.r.rect(Math.round(x), 35 + k - (i >> 2), k < len * 0.45 ? 2 : 1, 1, k === 0 ? 0xffffff : k < len / 2 ? 0xc4f0ff : 0x7accee);
  }
  for (let i = 0; i < 8; i++) f.r.rect(f.x(0.36 + i * 0.05), f.y(0.36 + i * 0.05, 0) - 1, 3, 2, 0xffffff);
  return f.r;
}

/** Old Copper: a huge orfe the colour of an old kettle. */
function oldCopper(): Raster {
  return paintFish({
    w: 156, h: 82, cy: 41, x0: 34, x1: 148,
    top: [[0, 8], [0.15, 11], [0.45, 24], [0.65, 24], [0.85, 16], [0.95, 9], [1, 2]],
    bottom: [[0, 8], [0.15, 10], [0.45, 23], [0.65, 23], [0.85, 16], [0.95, 10], [1, 5]],
    body: [0x8c3c14, 0xcc6e24, 0xf2a848, 0xf8dc98], fins: [0xa83818, 0xf07838], tail: { len: 28, up: 26, down: 26, fork: 14 },
    edges: [
      { side: 'top', from: 0.42, to: 0.6, h: [4, 9, 15, 7], lean: 8 },
      { side: 'bottom', from: 0.17, to: 0.33, h: [4, 9, 13, 5], lean: 7 },
      { side: 'bottom', from: 0.46, to: 0.57, h: [3, 12, 4], lean: 7 },
    ],
    breast: { u: 0.76, v: 0.76, len: 19, drop: 11 }, scales: { w: 8, h: 5, k: 2 }, gill: 0.78, line: 0x9a4818,
    eye: { u: 0.885, v: 0.38, r: 4.6, iris: 0xffd060 }, mouth: { len: 7, v: 0.6, slope: 0.5 }, outline: 0x3a1608, shine: 0xfff2b8,
    // Verdigris, like on any old copper.
    mark: (u, v, x, y) => (u < 0.77 && v < 0.5 && valueNoise(x / 7 + 4, y / 5) > 0.74 ? { c: 0x5ea088, mix: 0.6 } : undefined),
  }).r;
}

/** The Miner: a giant burbot with a lamp on its brow. */
function miner(): Raster {
  const f = paintFish({
    w: 180, h: 70, cy: 33, x0: 22, x1: 170,
    top: [[0, 4], [0.2, 8], [0.5, 14], [0.78, 20], [0.9, 17], [0.97, 10], [1, 4]],
    bottom: [[0, 4], [0.2, 8], [0.5, 15], [0.75, 20], [0.9, 16], [1, 9]],
    body: [0x231f15, 0x4e4529, 0x7a6e44, 0xa89c6c], fins: [0x2c281a, 0x5c5434], tail: { len: 17, up: 14, down: 14, fork: -1 },
    edges: [
      { side: 'top', from: 0.02, to: 0.5, h: [6, 8, 8, 9, 8, 6], lean: 5 },
      { side: 'top', from: 0.53, to: 0.62, h: [4, 9, 4], lean: 5 },
      { side: 'bottom', from: 0.02, to: 0.46, h: [6, 8, 8, 8, 5], lean: 5 },
    ],
    breast: { u: 0.7, v: 0.72, len: 22, drop: 13 }, gill: 0.72,
    eye: { u: 0.9, v: 0.32, r: 3.6, iris: 0xe8d070 }, mouth: { len: 22, v: 0.62, slope: 0.12 }, outline: 0x0e0c06,
    mark: (_u, v, x, y) => {
      const n = valueNoise(x / 6, y / 4) * 0.7 + valueNoise(x / 2.5, y / 2) * 0.3;
      return v < 0.8 && n > 0.56 ? { t: -2.2 } : v < 0.8 && n < 0.3 ? { t: 0.9 } : undefined;
    },
  });
  const { x, y } = PORTRAIT_LAMPS.miner;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const d = Math.hypot(dx / 8, dy / 6);
      if (d <= 1) f.r.set(x + dx, y + dy, d < 0.42 ? 0xffffff : d < 0.7 ? 0xfff8cc : bayer(dx + 8, dy + 8) > d - 0.35 ? 0xe8d890 : 0x8c8052);
    }
  }
  whisker(f.r, [160, 46], [161, 54], [156, 59], 0xb8ac78, 2);
  return f.r;
}

/** The Harbourmaster: the harbour's own cod, scarred and spotted. */
function harbourmaster(): Raster {
  const f = paintFish({
    w: 172, h: 88, cy: 42, x0: 28, x1: 163,
    top: [[0, 5], [0.15, 8], [0.45, 21], [0.7, 24], [0.87, 17], [0.96, 9], [1, 3]],
    bottom: [[0, 5], [0.15, 8], [0.45, 22], [0.68, 26], [0.86, 19], [0.96, 13], [1, 8]],
    body: [0x3e4a56, 0x788890, 0xb4bcb6, 0xeceadc], fins: [0x38424e, 0x7c8a94], tail: { len: 21, up: 19, down: 19, fork: 3 },
    edges: [
      { side: 'top', from: 0.09, to: 0.25, h: [3, 6, 11, 5], lean: 6 },
      { side: 'top', from: 0.29, to: 0.48, h: [3, 7, 13, 6], lean: 7 },
      { side: 'top', from: 0.52, to: 0.68, h: [3, 9, 15, 6], lean: 7 },
      { side: 'bottom', from: 0.09, to: 0.24, h: [3, 6, 10, 4], lean: 5 },
      { side: 'bottom', from: 0.28, to: 0.45, h: [3, 7, 11, 4], lean: 6 },
    ],
    breast: { u: 0.72, v: 0.66, len: 21, drop: 9 }, gill: 0.74,
    eye: { u: 0.88, v: 0.3, r: 5, iris: 0xf0e8a0 }, mouth: { len: 18, v: 0.66, slope: 0.22 }, outline: 0x1a222c,
    mark: (u, v, x, y) => {
      const line = 0.36 + 0.2 * Math.max(0, 0.62 - u);
      if (u < 0.74 && Math.abs(v - line) < 0.035) return { c: 0xf4f0e0, mix: 0.9 };
      return v < 0.62 && spots(x, y, 8, 2.8, 3) > 0 ? { t: -2 } : undefined;
    },
  });
  // Old scars, a hook left in the lip, and the beard on the chin.
  whisker(f.r, [80, 35], [90, 42], [98, 54], 0xf0d8cc, 2);
  whisker(f.r, [88, 32], [97, 39], [104, 49], 0xf0d8cc);
  whisker(f.r, [150, 58], [152, 66], [147, 71], 0xd8d4b8, 2);
  whisker(f.r, [157, 49], [164, 52], [160, 57], 0xc8a050);
  return f.r;
}

/** The Silver King: a great sea bass, all spines and mirror. */
function silverKing(): Raster {
  return paintFish({
    w: 166, h: 78, cy: 41, x0: 32, x1: 157,
    top: [[0, 7], [0.15, 9], [0.45, 20], [0.68, 21], [0.87, 13], [0.96, 7], [1, 1]],
    bottom: [[0, 7], [0.15, 9], [0.45, 18], [0.68, 20], [0.87, 14], [0.96, 9], [1, 5]],
    body: [0x2c4664, 0x86a4be, 0xe0ecf4, 0xffffff], fins: [0x47688a, 0x9cb8d0], tail: { len: 26, up: 25, down: 25, fork: 13 },
    edges: [
      { side: 'top', from: 0.42, to: 0.68, h: [5, 11, 16, 17, 9], lean: 6, spiny: true },
      { side: 'top', from: 0.17, to: 0.37, h: [4, 7, 12, 6], lean: 6 },
      { side: 'bottom', from: 0.17, to: 0.32, h: [3, 8, 12, 4], lean: 6 },
      { side: 'bottom', from: 0.54, to: 0.62, h: [3, 11, 4], lean: 6 },
    ],
    breast: { u: 0.74, v: 0.62, len: 19, drop: 9 }, scales: { w: 6, h: 4, k: 1.3 }, gill: 0.76, line: 0x48667e,
    eye: { u: 0.88, v: 0.34, r: 5, iris: 0xf4c848 }, mouth: { len: 16, v: 0.6, slope: 0.3 }, outline: 0x1c2c40, shine: 0xffffff,
    mark: (u, v) => (Math.hypot((u - 0.765) / 0.022, (v - 0.32) / 0.1) < 1 ? { c: 0x2c3a4a, mix: 0.6 } : u > 0.8 && v > 0.5 && v < 0.8 ? { c: 0xf0d070, mix: 0.3 } : undefined),
  }).r;
}

/** Old Flat: a flounder as big as a tray, both eyes on the sky side. */
function oldFlat(): Raster {
  const r = new Raster(172, 86);
  const cx = 94;
  const cy = 43;
  fin(r, [[34, 38], [22, 29], [8, 25], [5, 34], [4, 43], [5, 52], [8, 61], [22, 57], [34, 48]], [44, 43], [0x4a452c, 0x645c3c, 0x82795a, 0x9c9270], 24, 40);
  const tones = [0x3a3822, 0x5a5634, 0x7a7248, 0x988c5c, 0xb0a474];
  for (let y = 0; y < r.height; y++) {
    for (let x = 26; x < r.width; x++) {
      const dx = (x - cx) / 68;
      const dy = (y - cy) / 39;
      // An egg with a pointed nose; its rim is one long fin.
      const d = Math.hypot(dx, dy * (1 + 0.5 * Math.max(0, dx) ** 2 + 0.25 * Math.max(0, -dx) ** 3));
      const a = Math.atan2(dy, dx);
      if (d >= 1 || (d > 0.8 && Math.abs(a) < 0.35 && x > 160)) continue;
      if (d > 0.8) {
        const nose = Math.abs(a) < 0.5;
        const ray = Math.cos(a * 78) > 0.2;
        if (nose && d > 0.94) continue;
        r.set(x, y, nose ? tones[2] : ray ? 0x5a5236 : d > 0.95 ? 0x9c9270 : 0x7a7050);
        continue;
      }
      const n = valueNoise(x / 9, y / 7) * 0.65 + valueNoise(x / 3, y / 3) * 0.35;
      let t = 2.1 + (n - 0.5) * 4 - dy * 1.3 - (d > 0.72 ? 1 : 0);
      if ((x + (y >> 1)) % 4 === 0 && y % 3 === 0) t -= 0.6;
      const spot = d < 0.68 && x < 142 ? spots(x, y, 17, 3.6, 2) : 0;
      r.set(x, y, spot > 0.3 ? 0xf08040 : spot > 0 ? 0xa84c24 : rampDither(tones, Math.min(4, Math.max(0, t)), x, y));
    }
  }
  for (let x = 46; x < 136; x++) r.set(x, Math.round(cy - 1 - 7 * Math.max(0, (x - 108) / 28) ** 2), x % 3 === 0 ? 0xc4b888 : 0x4a452c);
  outline(r, 0x1e1a0e);
  for (let y = 24; y < 64; y++) r.set(Math.round(140 - ((y - 43) / 9) ** 2), y, 0x3a3822);
  whisker(r, [158, 47], [152, 49], [148, 55], 0x1e1a0e);
  paintEye(r, 148, 32, 5, 0xf0d040, 0x2a2418);
  paintEye(r, 153, 43, 5, 0xf0d040, 0x2a2418);
  return r;
}

/** The two elders of the deep share one shape: a tall old body, coins for scales, an eye too many. */
function elder(look: { body: FishSpec['body']; fins: FishSpec['fins']; iris: number; outline: number; first: boolean }): Raster {
  const f = paintFish({
    w: 184, h: 104, cy: 50, x0: 36, x1: 172,
    top: [[0, 10], [0.12, 13], [0.4, 31], [0.6, 33], [0.78, 27], [0.92, 17], [1, 5]],
    bottom: [[0, 10], [0.12, 13], [0.4, 30], [0.6, 33], [0.78, 28], [0.92, 21], [1, 11]],
    body: look.body, fins: look.fins, tail: { len: 32, up: 36, down: 36, fork: 17 },
    edges: [
      { side: 'top', from: 0.26, to: 0.72, h: look.first ? [6, 11, 5, 14, 15, 4, 13, 8] : [6, 10, 13, 14, 15, 14, 12, 7], lean: 9, spiny: true },
      { side: 'bottom', from: 0.17, to: 0.34, h: [5, 11, 15, 5], lean: 9 },
      { side: 'bottom', from: 0.52, to: 0.64, h: [4, 14, 5], lean: 9 },
    ],
    breast: { u: 0.7, v: 0.7, len: 27, drop: 15 }, scales: { w: 10, h: 7, k: 2.2 }, gill: 0.72,
    eye: { u: 0.84, v: 0.3, r: 6, iris: look.iris }, outline: look.outline,
    // Here and there a coin has gone dark, another still shines.
    mark: (u, _v, x, y) => {
      const row = Math.floor(y / 7);
      const n = hash(Math.floor((x + (row % 2) * 5) / 10), row);
      if (u < 0.7) return { t: n > 0.86 ? -1.6 : n < 0.12 ? 1.2 : 0 };
      // A gaunt, furrowed face.
      return u > 0.74 ? { t: (valueNoise(x / 5, y / 3) - 0.62) * 3.4 - 2.2 * Math.max(0, 1 - Math.hypot((x - 151) / 15, (y - 42) / 13)) } : undefined;
    },
  });
  paintEye(f.r, f.x(0.925), f.y(0.925, 0.36), 3.6, look.iris, look.outline);
  paintEye(f.r, f.x(0.8), f.y(0.8, 0.56), 2.8, look.iris, look.outline);
  // The jaw hangs open, with a comb of old teeth.
  const gape: Pt[] = [[136, 71], [152, 60], [174, 55], [174, 61], [156, 70]];
  for (let y = 52; y < 76; y++) for (let x = 134; x < 174; x++) if (inside(gape, x + 0.5, y + 0.5) && f.r.alphaAt(x, y) > 0) f.r.set(x, y, 0x161014);
  teeth(f.r, [146, 65], [169, 57], 8, 5, 1, 0xf4f0dc);
  teeth(f.r, [148, 71], [168, 63], 7, 4, -1, 0xf4f0dc);
  if (look.first) {
    // Spots of cave light, old scars and a beard of barbels.
    for (let i = 0; i < 22; i++) {
      const u = 0.08 + 0.66 * hash(i, 1);
      const x = f.x(u);
      const y = f.y(u, 0.14 + 0.66 * hash(i, 4));
      f.r.rect(x - 1, y, 3, 1, 0x4cc8b0);
      f.r.rect(x, y - 1, 1, 3, 0x4cc8b0);
      f.r.set(x, y, 0xe0fff4);
    }
    whisker(f.r, [92, 32], [101, 47], [112, 60], 0xe6dcc8, 2);
    whisker(f.r, [103, 31], [110, 44], [119, 54], 0xe6dcc8, 2);
    for (let i = 0; i < 7; i++) whisker(f.r, [142 + i * 4, 74 - i], [140 + i * 5, 84], [136 + i * 6 + (i % 2) * 3, 90 + ((i * 4) % 9)], i % 2 ? 0xb4bcae : 0xe2e4d2);
  }
  return f.r;
}

/** The Ferryman: a sturgeon with rows of bony plates and a pale W on its back. */
function ferryman(): Raster {
  const f = paintFish({
    w: 188, h: 74, cy: 36, x0: 32, x1: 182,
    top: [[0, 5], [0.12, 8], [0.4, 17], [0.62, 18], [0.78, 13], [0.88, 7], [0.96, 2], [1, -1]],
    bottom: [[0, 5], [0.12, 6], [0.4, 14], [0.62, 16], [0.78, 13], [0.88, 9], [0.96, 5], [1, 2]],
    body: [0x3e4a5c, 0x66788a, 0x98a8b2, 0xd8dace], fins: [0x343e50, 0x74849a], tail: { len: 28, up: 31, down: 14, fork: 17 },
    edges: [
      { side: 'top', from: 0.09, to: 0.21, h: [4, 9, 13, 5], lean: 8 },
      { side: 'bottom', from: 0.09, to: 0.18, h: [3, 10, 4], lean: 7 },
      { side: 'bottom', from: 0.25, to: 0.34, h: [3, 10, 4], lean: 7 },
    ],
    breast: { u: 0.7, v: 0.86, len: 24, drop: 10 }, gill: 0.74,
    eye: { u: 0.835, v: 0.34, r: 3.2, iris: 0xe8c840 }, outline: 0x1a2230,
    mark: (_u, v, x, y) => (v < 0.7 && hash(x, y) > 0.9 ? { t: 0.8 } : undefined),
  });
  // Bony plates: a row along the back, one along the flank, a small one low.
  const plate = (u: number, v: number, w: number, h: number) => {
    const x = f.x(u);
    const y = f.y(u, v);
    for (let dy = -h; dy <= h; dy++) {
      const half = Math.round(w * (1 - Math.abs(dy) / (h + 1)));
      f.r.rect(x - half, y + dy, half * 2 + 1, 1, dy < 0 ? 0xe0dcc4 : 0x9c987e);
    }
    f.r.rect(x - w, y + 1, 2, 1, 0x343e50);
  };
  for (let i = 0; i < 12; i++) plate(0.24 + i * 0.042, 0.02, 3, 3);
  for (let i = 0; i < 17; i++) plate(0.06 + i * 0.039, 0.47, 2, 3);
  for (let i = 0; i < 10; i++) plate(0.3 + i * 0.04, 0.86, 2, 1);
  const wx = f.x(0.45);
  const wy = f.y(0.45, 0.17);
  for (let k = 0; k < 7; k++) {
    const dx = k >> 1;
    for (const x of [wx + dx, wx + 6 - dx, wx + 6 + dx, wx + 12 - dx]) f.r.rect(x, wy + k, 2, 1, 0xf6f2de);
  }
  whisker(f.r, [158, 47], [157, 47], [150, 47], 0x1a2230);
  for (let i = 0; i < 4; i++) whisker(f.r, [164 + i * 3, 43], [164 + i * 3, 50], [160 + i * 3, 55], 0xe4e0c8);
  return f.r;
}

/** The Ironjaw: armour plates to the shoulder and blades of bone for teeth. */
function ironjaw(): Raster {
  const f = paintFish({
    w: 180, h: 98, cy: 47, x0: 34, x1: 168,
    top: [[0, 5], [0.15, 9], [0.4, 24], [0.55, 34], [0.7, 35], [0.85, 26], [0.95, 14], [1, 6]],
    bottom: [[0, 5], [0.15, 9], [0.4, 22], [0.55, 32], [0.75, 33], [0.9, 28], [1, 20]],
    body: [0x2e2824, 0x62543f, 0x948060, 0xaf9c7c], fins: [0x342c24, 0x6a5c48], tail: { len: 28, up: 30, down: 17, fork: 17 },
    edges: [
      { side: 'top', from: 0.2, to: 0.38, h: [4, 11, 13, 5], lean: 10 },
      { side: 'bottom', from: 0.25, to: 0.36, h: [4, 10, 4], lean: 8 },
    ],
    breast: { u: 0.52, v: 0.84, len: 24, drop: 13 }, gill: 0.46,
    eye: { u: 0.84, v: 0.3, r: 5.4, iris: 0xffb820, rim: 0xd8c490 }, outline: 0x14100c,
    mark: (u, _v, x, y) => (u > 0.46 ? { t: 0.7 + (valueNoise(x / 3, y / 3) - 0.5) * 2.4 } : { t: (valueNoise(x / 7, y / 3) - 0.5) * 2.6 }),
  });
  // The seams between the plates: a dark groove with a worn, lit edge; rivets of bone beside them.
  const seam = (points: readonly Pt[]) => {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay));
      for (let k = 0; k <= n; k++) {
        const x = Math.round(ax + ((bx - ax) * k) / n);
        const y = Math.round(ay + ((by - ay) * k) / n);
        if (f.r.alphaAt(x, y) === 0) continue;
        f.r.set(x, y, 0x14100c);
        f.r.set(x + 1, y + 1, 0xc4b080);
        if (k % 7 === 3) f.r.rect(x + 3, y, 2, 2, 0xd8c898);
      }
    }
  };
  seam([[96, 16], [92, 36], [95, 56], [101, 78]]);
  seam([[124, 13], [120, 34], [123, 55], [119, 79]]);
  seam([[93, 44], [121, 45]]);
  seam([[121, 40], [134, 36], [139, 46], [152, 50]]);
  seam([[125, 58], [140, 62]]);
  // The open jaws: a dark gape, blades above and below.
  const gape: Pt[] = [[142, 57], [172, 45], [172, 62], [160, 69], [148, 66]];
  for (let y = 40; y < 74; y++) for (let x = 138; x < 175; x++) if (inside(gape, x + 0.5, y + 0.5)) f.r.set(x, y, 0x1c0e0e);
  const blade = (x: number, y: number, w: number, len: number, dir: 1 | -1) => {
    for (let k = 0; k < len; k++) f.r.rect(x + Math.round((k * w) / len / 2), y + k * dir, Math.max(1, Math.round(w * (1 - k / len))), 1, k < 2 ? 0xc4b48c : 0xf6eed4);
  };
  blade(162, 47, 8, 15, 1);
  blade(154, 51, 6, 9, 1);
  blade(147, 54, 5, 6, 1);
  blade(157, 69, 7, 12, -1);
  blade(149, 67, 6, 7, -1);
  return trimRows(f.r);
}

/** The Other Angler: it fishes too, with a lantern of its own. */
function otherAngler(): Raster {
  const f = paintFish({
    w: 172, h: 104, cy: 58, x0: 26, x1: 146,
    top: [[0, 8], [0.15, 17], [0.4, 32], [0.62, 36], [0.82, 28], [0.94, 19], [1, 12]],
    bottom: [[0, 8], [0.15, 15], [0.4, 31], [0.62, 39], [0.82, 41], [0.94, 38], [1, 31]],
    body: [0x242e48, 0x46567a, 0x7084a8, 0x8a9cba], fins: [0x26304a, 0x566890], tail: { len: 20, up: 19, down: 19, fork: -1 },
    edges: [
      { side: 'top', from: 0.08, to: 0.26, h: [4, 9, 11, 5], lean: 6 },
      { side: 'bottom', from: 0.08, to: 0.24, h: [4, 8, 10, 4], lean: 6 },
    ],
    breast: { u: 0.44, v: 0.6, len: 18, drop: 15 }, gill: 0.5,
    eye: { u: 0.8, v: 0.17, r: 5, iris: 0xc8f4ff }, outline: 0x10162a,
    mark: (u, _v, x, y) => {
      const wart = spots(x, y, 12, 2, 5);
      return { t: (valueNoise(x / 6, y / 5) - 0.5) * 2.6 + (wart > 0 && u < 0.76 ? (wart > 0.4 ? 1.8 : -1.6) : 0) };
    },
  });
  // The mouth takes up half of it.
  const gape: Pt[] = [[104, 64], [120, 56], [138, 52], [150, 50], [151, 72], [146, 84], [134, 88], [118, 80]];
  for (let y = 46; y < 92; y++) for (let x = 100; x < 153; x++) if (inside(gape, x + 0.5, y + 0.5)) f.r.set(x, y, y > 74 && x > 118 ? 0x3a1a34 : 0x0c0814);
  whisker(f.r, [103, 64], [124, 52], [150, 49], 0x8a9cba, 2);
  whisker(f.r, [103, 65], [120, 88], [146, 86], 0x8a9cba, 2);
  teeth(f.r, [110, 62], [147, 51], 10, 15, 1, 0xeef2de);
  teeth(f.r, [116, 77], [146, 84], 8, 14, -1, 0xeef2de);
  // The rod on its brow, the line and the light.
  const { x, y } = PORTRAIT_LAMPS.otherAngler;
  whisker(f.r, [104, 25], [118, -4], [x, y - 6], 0x8a7c58, 2);
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const d = Math.hypot(dx / 5, dy / 6);
      if (d <= 1) f.r.set(x + dx, y + dy, d < 0.45 ? 0xffffff : d < 0.78 ? 0xfff0a0 : 0xf2b838);
    }
  }
  return f.r;
}

/** Where a fish carries a light of its own, in its picture (the catch card lets it glow). */
export const PORTRAIT_LAMPS = { miner: { x: 142, y: 18 }, otherAngler: { x: 153, y: 25 } } as const;

/** The species that have one: every trophy and every legendary. */
export const FISH_PORTRAITS: Readonly<Record<string, () => Raster>> = {
  goldenTench, mossback, silverGhost, lantern, barbelKing, ferryPike, oldCopper, glassPike, miner, harbourmaster, silverKing, oldFlat, ferryman, ironjaw, otherAngler, frostjaw,
  pale: () => elder({ body: [0x767a64, 0xb4ac86, 0xe8e0bc, 0xf2eed8], fins: [0x868a76, 0xd0d0bc], iris: 0xd4e868, outline: 0x3e3a34, first: false }),
  firstborn: () => elder({ body: [0x36484f, 0x728a8c, 0xb8c6ba, 0xe0e2d0], fins: [0x486066, 0x90b0b0], iris: 0xbff4ea, outline: 0x182224, first: true }),
};
export const portraitKey = (id: string): string => `fishportrait:${id}`;
