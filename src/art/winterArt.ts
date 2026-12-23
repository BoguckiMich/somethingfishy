import { BOULDER_SIZES, weatheredPostSprite, type BoulderSize } from './riverSprites';
import { tentSprite, lightPoleSprite } from './campArt';
import { FEATURE_TEX, willowLimbSprite } from './featureArt';
import { lakeShoreRaster, snowyShore } from './groundArt';
import { NEAR_SHORE_TOP, W } from './layout';
import { PAL } from './palette';
import type { Sprite } from './pixelGrid';
import { Q, quarryBoulderSeed, quarryBoulderSprite, quarryGateRaster, quarryNearShoreRaster, quarryReflectionRaster, quarryShelfRaster, quarryWallRaster, TERRACES, wallTopAt } from './quarryArt';
import { Raster } from './raster';
import { boulderTextureSprite, ferryRaster, ferrySignRaster, hutRaster, jettyRaster, riverFarBankRaster, riverFarReflectionRaster, onDirtTrack, riverLandingRaster, riverNearBankRaster, riverRightBankRaster, riverRightReflectionRaster, ropePostRaster } from './riverArt';
import { dockRaster, farShoreRaster, reflectionRaster } from './scenery';
import { S, seaFarRaster, seaNearShoreRaster, seaPierRaster, seaPostRaster, seaReflectionRaster, seaRockSeed, seaRockSprite } from './seaArt';
import { drift, hash } from './snowArt';
import { caps, channels, foliageColor, isVegetation, lum, mix, repaint, rgb, SNOW, SNOW_DARK, solid, winterTops } from './snowBrush';
import { CRATE, LILY_A, LILY_B, NOTICE_BOARD, POST, REED } from './sprites';
import { XM } from './xmasArt';

/**
 * The winter look (slice 59), pure. Every picture of the scenery has a winter twin made by repainting the same pixels: silhouettes and layouts stay,
 * only colours change (greens to snow and blue-grey, snow on the tops of things, frosted lily pads, dry reeds, a little ice at the water's edge).
 * `WINTER_RECIPES` is keyed by texture key; the texture layer swaps the pictures in and out (`applyWinterTextures`).
 */

/** The hills behind the trees: whole snow slopes, a little bluer in the distance. */
const HILLS = new Map<number, number>([
  [PAL.hill, 0xc6d6e6],
  [PAL.hillDark, 0xadc1d6],
  [PAL.hillFar, 0xd8e3ee],
  [PAL.hillFarDark, 0xc4d3e3],
]);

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

/** What the tide washes, and the promenade: no drifts lie on them. */
const SEA_WET: ReadonlySet<number> = new Set<number>([S.wet0, S.wet1, S.wet2, S.weed0, S.weed1, S.weed2, S.weedBrown, S.w4, S.w6, S.w7, S.w8, S.rock1]);
const SEA_PAVED: ReadonlySet<number> = new Set<number>([S.pave0, S.pave1, S.pave2, S.kerb, S.kerbDark]);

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
    nearShore: () => lakeShoreRaster(true),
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
    riverNearBank: () => snowyShore(riverNearBankRaster(), { bare: 0.3, beach: 7, frost: (c, x, y) => (onDirtTrack(c, x, y + NEAR_SHORE_TOP) ? 0.45 : undefined) }),
    riverRightBank: right,
    riverLanding: () => winterDeck(riverLandingRaster()),
    riverPost: () => winterTops(of(weatheredPostSprite(POST))),
    ropePost: () => winterTops(ropePostRaster()),
    hut: () => winterTops(hutRaster()),
    jetty: () => winterDeck(jettyRaster()),
    ferry: () => winterTops(ferryRaster()),
    ferrySign: () => winterTops(ferrySignRaster()),
    quarryWall: wall,
    quarryNearShore: () => snowyShore(quarryNearShoreRaster(), { bare: 0.36, beach: 5, frost: (c) => (c === Q.gravel0 ? 0.4 : undefined) }),
    quarryShelf: () => winterRock(quarryShelfRaster()),
    quarryGate: () => winterTops(quarryGateRaster()),
    seaFar: sea,
    seaNearShore: () => snowyShore(seaNearShoreRaster(), { bare: 0.42, beach: 12, frost: (c) => (SEA_WET.has(c) ? 0.04 : SEA_PAVED.has(c) ? 0.5 : undefined) }),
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
