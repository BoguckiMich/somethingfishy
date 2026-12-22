import { BOULDER_SIZES, weatheredPostSprite, type BoulderSize } from './riverSprites';
import { tentSprite, lightPoleSprite } from './campArt';
import { FEATURE_TEX, willowLimbSprite } from './featureArt';
import { W } from './layout';
import { PAL } from './palette';
import type { Sprite } from './pixelGrid';
import { quarryBoulderSeed, quarryBoulderSprite, quarryGateRaster, quarryNearShoreRaster, quarryReflectionRaster, quarryShelfRaster, quarryWallRaster, TERRACES, wallTopAt } from './quarryArt';
import { Raster } from './raster';
import { boulderTextureSprite, ferryRaster, ferrySignRaster, hutRaster, jettyRaster, riverFarBankRaster, riverFarReflectionRaster, riverLandingRaster, riverNearBankRaster, riverRightBankRaster, riverRightReflectionRaster, ropePostRaster } from './riverArt';
import { dockRaster, farShoreRaster, nearShoreRaster, reflectionRaster } from './scenery';
import { S, seaFarRaster, seaNearShoreRaster, seaPierRaster, seaPostRaster, seaReflectionRaster, seaRockSeed, seaRockSprite } from './seaArt';
import { drift, hash, snowCover } from './snowArt';
import { CRATE, LILY_A, LILY_B, NOTICE_BOARD, POST, REED } from './sprites';
import { XM } from './xmasArt';

/**
 * The winter look (slice 59), pure. Every picture of the scenery has a winter twin made by repainting the same pixels: silhouettes and layouts stay,
 * only colours change (greens to snow and blue-grey, snow on the tops of things, frosted lily pads, dry reeds, a little ice at the water's edge).
 * `WINTER_RECIPES` is keyed by texture key; the texture layer swaps the pictures in and out (`applyWinterTextures`).
 */

const SNOW = 0xeef4fa;
const SNOW_DARK = 0xc3d2e4;
const ICE = 0xdceef8;

const rgb = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b;
const lum = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b;
const mix = (a: number, b: number, t: number): number => {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return rgb(ch(16), ch(8), ch(0));
};

/** Green-ish: foliage, grass, hills (and their hazy or darkened mixes). Water, foam, sand and wood are not. */
export const isVegetation = (r: number, g: number, b: number): boolean => g > r + 6 && g >= b - 10 && lum(r, g, b) < 215;

/** Foliage on far things: dark cool boughs with pale, snowy lit sides (the sprites' own light tones become the snow). */
function foliageColor(l: number): number {
  if (l < 50) return 0x2a3d52;
  if (l < 75) return 0x3d5568;
  if (l < 100) return 0x5c788c;
  if (l < 125) return 0x8ba4b8;
  if (l < 150) return 0xb9cbdb;
  return SNOW;
}

/** The hills behind the trees: whole snow slopes, a little bluer in the distance. */
const HILLS = new Map<number, number>([
  [PAL.hill, 0xc6d6e6],
  [PAL.hillDark, 0xadc1d6],
  [PAL.hillFar, 0xd8e3ee],
  [PAL.hillFarDark, 0xc4d3e3],
]);

/** Plain grass on the ground is snow with faint blue mottling. */
const GROUND_GRASS = new Map<number, number>([
  [PAL.grass0, 0xb9cbdd],
  [PAL.grass1, 0xd4e0ec],
  [PAL.grass2, 0xe2ebf4],
  [PAL.grass3, 0xf0f5fb],
]);
/** Bush and tuft colours that stay foliage on the ground (not flat snow). */
const LEAVES: ReadonlySet<number> = new Set<number>([PAL.leafDeep, PAL.leafDark, PAL.leaf, PAL.leafLight, PAL.leafHi, PAL.pineDeep, PAL.pineDark, PAL.pine, PAL.pineLight]);
const FLOWERS: ReadonlySet<number> = new Set<number>([PAL.white, PAL.pink, PAL.gold, PAL.blueFlower, PAL.redLight]);

/** A copy of `src` with every opaque pixel passed through `paint` (its colour, or the same). Translucent pixels are left alone. */
function repaint(src: Raster, paint: (c: number, x: number, y: number) => number): Raster {
  const out = new Raster(src.width, src.height);
  out.data.set(src.data);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (src.alphaAt(x, y) < 200) continue;
      const c = src.get(x, y);
      const to = paint(c, x, y);
      if (to !== c) out.set(x, y, to, 255);
    }
  }
  return out;
}

const channels = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const solid = (r: Raster, x: number, y: number): boolean => r.alphaAt(x, y) >= 200;

/** Snow lying on the tops of things: every solid pixel with nothing above it, `depth` rows down, broken here and there. */
function caps(src: Raster, onto: Raster, depth = 2, share = 0.9): Raster {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (!solid(src, x, y) || solid(src, x, y - 1)) continue;
      if (hash(x, y) > share) continue;
      for (let k = 0; k < depth; k++) {
        if (!solid(src, x, y + k)) break;
        if (k > 0 && hash(x + 5, y + k) > 0.6) break;
        onto.set(x, y + k, k === 0 ? 0xffffff : SNOW_DARK);
      }
    }
  }
  return onto;
}

/** Trees, hills and banks seen from afar (and anything with greenery): snowy foliage and slopes, snow on the tree crests. */
export function winterScenery(src: Raster): Raster {
  const out = repaint(src, (c) => {
    const hill = HILLS.get(c);
    if (hill !== undefined) return hill;
    const [r, g, b] = channels(c);
    return isVegetation(r, g, b) ? foliageColor(lum(r, g, b)) : c;
  });
  // Snow on the crests: a dark foliage pixel under a clearly lighter one (the sky, or a snowy hill) catches it.
  for (let y = 1; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (!solid(src, x, y) || hash(x, y) > 0.8) continue;
      const [r, g, b] = channels(src.get(x, y));
      if (!isVegetation(r, g, b) || HILLS.has(src.get(x, y))) continue;
      const above = out.alphaAt(x, y - 1) < 200 ? 255 : lum(...channels(out.get(x, y - 1)));
      if (above > 150 && lum(...channels(out.get(x, y))) < 150) out.set(x, y, SNOW);
    }
  }
  return out;
}

/** Sand, gravel, paving and earth tracks: frosted, with drifts of snow lying on them. */
function frosted(c: number, x: number, y: number, cover: number): number {
  const d = drift(x, y);
  if (d > cover) return hash(x + 7, y + 3) > 0.9 ? XM.snowShade : XM.snow;
  if (d > cover - 0.06 && hash(x * 3, y * 5) > 0.5) return XM.snowShade;
  return mix(c, SNOW, 0.35);
}

/** Thin, broken ice along the water's edge of a ground picture: a few pale pixels above the first solid row of every column. */
function shoreIce(ground: Raster, out: Raster): void {
  for (let x = 0; x < ground.width; x++) {
    let edge = -1;
    for (let y = 0; y < ground.height; y++) {
      if (solid(ground, x, y)) {
        edge = y;
        break;
      }
    }
    if (edge < 1) continue;
    const reach = Math.round(1 + 5 * drift(x * 1.7, 3));
    for (let k = 1; k <= reach && edge - k >= 0; k++) {
      // Ragged and see-through, thinning outward, with gaps of open water.
      if (drift(x * 2.3, k * 1.9 + 11) > 0.66) continue;
      out.set(x, edge - k, k === reach ? 0xffffff : ICE, k === reach ? 130 : 185 - k * 14);
    }
  }
}

/**
 * The near shore in winter: grass turned to snow, flowers gone, bushes snowed on, frosty sand and gravel, and a thin rim of ice. `ice` is off at
 * the sea (salt water, and its edge moves with the tide).
 */
export function winterGround(src: Raster, ice = true, cover = 0.52): Raster {
  const out = repaint(src, (c, x, y) => {
    const grass = GROUND_GRASS.get(c);
    if (grass !== undefined) return grass;
    if (FLOWERS.has(c)) return 0xd4e0ec;
    const [r, g, b] = channels(c);
    if (LEAVES.has(c)) return foliageColor(lum(r, g, b) + 8);
    if (isVegetation(r, g, b)) return foliageColor(lum(r, g, b) + 60); // the dusty, lerped grass of the quarry and the sea's dune grass
    if (b > g && b > r + 20) return c; // water (rock pools)
    if (lum(r, g, b) > 215) return c; // foam
    return frosted(c, x, y, cover);
  });
  // The soft drifts of the Christmas snow on top, so the white is not flat.
  const drifts = snowCover(src);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) if (drifts.alphaAt(x, y) === 255 && solid(src, x, y)) out.set(x, y, drifts.get(x, y));
  }
  if (ice) shoreIce(src, out);
  return out;
}

/** Planks of a dock, a landing or a pier: snow drifted along the edges and lying at the back of each plank; the wood shows where they walk. */
export function winterDeck(src: Raster): Raster {
  const w = src.width;
  const out = repaint(src, (c, x, y) => {
    const up = src.get(x, y - 1);
    const onSeam = up === PAL.woodDeep || up === PAL.outline; // the first row of a plank
    const edge = Math.min(x, w - 1 - x);
    const d = drift(x, y);
    if (c === PAL.woodDeep || c === PAL.outline) return c; // the gaps and stringers stay
    if (onSeam && hash(x >> 1, y) < 0.7) return 0xffffff;
    if (edge < 12 && d > 0.3 + edge * 0.018) return hash(x, y) > 0.85 ? XM.snowShade : XM.snow;
    if (d > 0.66) return XM.snow;
    return mix(c, SNOW, 0.14);
  });
  return caps(src, out, 2, 0.8);
}

/** Posts, boulders, the hut, the gate, the ferry: the same things with snow on top. */
export function winterTops(src: Raster): Raster {
  const out = repaint(src, (c) => {
    const [r, g, b] = channels(c);
    return isVegetation(r, g, b) ? foliageColor(lum(r, g, b)) : c;
  });
  return caps(src, out, 3);
}

/** The quarry wall: snowy birches and ridge, and a lip of snow along the top of every terrace. */
export function winterQuarryWall(src: Raster): Raster {
  const out = winterScenery(src);
  TERRACES.forEach((t, i) => {
    for (let x = Math.max(0, t.x0); x < Math.min(W, t.x1); x++) {
      const edge = Math.min(x - t.x0, t.x1 - x);
      const top = wallTopAt(x, t) + (edge < 6 ? Math.round((6 - edge) * 1.3) : 0);
      const depth = 2 + (hash(x >> 2, i) > 0.6 ? 1 : 0);
      for (let k = 0; k < depth; k++) {
        const y = top + k;
        // Not where a nearer terrace covers this one.
        if (TERRACES.slice(i + 1).some((n) => x >= n.x0 && x < n.x1 && y >= wallTopAt(x, n))) continue;
        out.set(x, y, k === 0 ? 0xffffff : k === 1 ? SNOW : SNOW_DARK);
      }
    }
  });
  return out;
}

/** The quarry's rock shelf: snow drifted along its sides and lying in patches, the ledge joints still showing. */
export function winterRock(src: Raster): Raster {
  const out = repaint(src, (c, x, y) => {
    const d = drift(x * 1.3, y);
    const edge = Math.min(x, src.width - 1 - x);
    if (lum(...channels(c)) < 90) return c; // the joints and the outline
    if (d > 0.6 || (edge < 22 && d > 0.38)) return hash(x, y) > 0.85 ? XM.snowShade : XM.snow;
    return mix(c, SNOW, 0.18);
  });
  return caps(src, out, 3);
}

/** The sea's far shore: a snow cap on the headland, snowy ledges on its rock, and paler chalk cliffs with snow on their tops. */
export function winterSeaFar(src: Raster): Raster {
  const rock = new Set<number>([S.cliff0, S.cliff1, S.cliff2].map((c) => mix(c, S.haze, 0.1)));
  const grass = new Set<number>([S.grassTop, S.grassDark].map((c) => mix(c, S.haze, 0.1)));
  const chalk = new Set<number>([S.farCliff0, S.farCliff1, S.farCliff2]);
  const out = repaint(src, (c, x, y) => {
    if (grass.has(c) || c === S.grassTop || c === S.grassDark) return hash(x, y) > 0.8 ? SNOW_DARK : SNOW;
    if (rock.has(c)) return drift(x * 1.4, y * 2.2) > 0.6 ? SNOW_DARK : c;
    if (chalk.has(c)) return mix(c, SNOW, 0.3);
    return c;
  });
  return caps(src, out, 3, 1);
}

const PAD = new Map<number, number>([
  [PAL.lily, 0x6d8a72],
  [PAL.lilyDark, 0x35544c],
  [PAL.pink, 0x6d8a72], // the bloom is gone
]);

/** A lily pad in winter: dull, grey-green, frosted round its far rim, and no flower. Still plainly a pad. */
export function winterLily(src: Raster): Raster {
  const out = repaint(src, (c) => PAD.get(c) ?? c);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) if (solid(src, x, y) && !solid(src, x, y - 1) && hash(x, y) < 0.45) out.set(x, y, 0xe4eef4);
  }
  return out;
}

const STRAW = new Map<number, number>([
  [PAL.reed, 0xab9566],
  [PAL.reedLight, 0xcdb985],
  [PAL.reedDark, 0x7c6a4a],
]);

/** Dry, straw-coloured reeds with a touch of snow on the tips. */
export function winterReed(src: Raster): Raster {
  const out = repaint(src, (c) => STRAW.get(c) ?? c);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) if (solid(src, x, y) && !solid(src, x, y - 1) && hash(x, y) < 0.7) out.set(x, y, SNOW);
  }
  return out;
}

const of = (s: Sprite): Raster => Raster.fromSprite(s);
const empty = (): Raster => new Raster(1, 1);

/** Makes the winter picture for every texture key that has one. Each is built only when its place shows it. */
export function winterRecipes(): Record<string, () => Raster> {
  const memo = <T>(make: () => T): (() => T) => {
    let v: T | undefined;
    return () => (v ??= make());
  };
  const far = memo(() => winterScenery(farShoreRaster()));
  const bank = memo(() => winterScenery(riverFarBankRaster()));
  const right = memo(() => winterScenery(riverRightBankRaster()));
  const wall = memo(() => winterQuarryWall(quarryWallRaster()));
  const sea = memo(() => winterSeaFar(seaFarRaster()));
  const out: Record<string, () => Raster> = {
    farShore: far,
    nearShore: () => winterGround(nearShoreRaster()),
    dock: () => winterDeck(dockRaster()),
    post: () => winterTops(of(POST)),
    lilyA: () => winterLily(of(LILY_A)),
    lilyB: () => winterLily(of(LILY_B)),
    reed: () => winterReed(of(REED)),
    crate: () => winterTops(of(CRATE)),
    board: () => winterTops(of(NOTICE_BOARD)),
    'camp:tent': () => winterTops(of(tentSprite())),
    'camp:pole': () => winterTops(of(lightPoleSprite())),
    riverFarBank: bank,
    riverNearBank: () => winterGround(riverNearBankRaster()),
    riverRightBank: right,
    riverLanding: () => winterDeck(riverLandingRaster()),
    riverPost: () => winterTops(of(weatheredPostSprite(POST))),
    ropePost: () => winterTops(ropePostRaster()),
    hut: () => winterTops(hutRaster()),
    jetty: () => winterDeck(jettyRaster()),
    ferry: () => winterTops(ferryRaster()),
    ferrySign: () => winterTops(ferrySignRaster()),
    quarryWall: wall,
    quarryNearShore: () => winterGround(quarryNearShoreRaster()),
    quarryShelf: () => winterRock(quarryShelfRaster()),
    quarryGate: () => winterTops(quarryGateRaster()),
    seaFar: sea,
    seaNearShore: () => winterGround(seaNearShoreRaster(), false, 0.42),
    seaPier: () => winterDeck(seaPierRaster()),
    seaPost: () => winterTops(seaPostRaster()),
    [FEATURE_TEX.flower]: empty, // nothing blooms
    [FEATURE_TEX.willow]: () => winterScenery(of(willowLimbSprite())),
  };
  for (let i = 0; i < 3; i++) {
    out[`reflect${i}`] = () => reflectionRaster(far(), i);
    out[`riverReflect${i}`] = () => riverFarReflectionRaster(bank(), i);
    out[`riverRightReflect${i}`] = () => riverRightReflectionRaster(right(), i);
    out[`quarryReflect${i}`] = () => quarryReflectionRaster(wall(), i);
    out[`seaReflect${i}`] = () => seaReflectionRaster(sea(), i);
  }
  for (const size of Object.keys(BOULDER_SIZES) as BoulderSize[]) {
    out[`boulder:${size}`] = () => winterTops(of(boulderTextureSprite(size)));
    out[`qboulder:${size}`] = () => winterTops(of(quarryBoulderSprite(size, quarryBoulderSeed(size))));
    out[`sea:rock:${size}`] = () => winterTops(of(seaRockSprite(size, seaRockSeed(size))));
  }
  return out;
}

/** The average colour of a ground picture's bottom rows: what the letterbox band under the game is painted with. */
export function bottomColor(r: Raster, rows = 6): number {
  let n = 0;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (let y = Math.max(0, r.height - rows); y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (!solid(r, x, y)) continue;
      const [cr, cg, cb] = channels(r.get(x, y));
      sr += cr;
      sg += cg;
      sb += cb;
      n++;
    }
  }
  return n === 0 ? SNOW : rgb(Math.round(sr / n), Math.round(sg / n), Math.round(sb / n));
}
