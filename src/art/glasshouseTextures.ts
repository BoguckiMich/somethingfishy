import type Phaser from 'phaser';
import type { BedKindId } from '../core/data/garden';
import {
  CORN_STAGES,
  WORM_LEVELS,
  canIconSprite,
  cornSprite,
  dropSprite,
  glasshouseBackdrop,
  glasshouseHudSprite,
  harvestIconSprite,
  hoeIconSprite,
  soilPlotSprite,
  sparkleSprite,
  wormBedSprite,
  type SoilState,
  type WormSoil,
} from './glasshouseArt';
import { bedRects } from './glasshouseLayout';
import { Raster } from './raster';
import { shopIconSprite } from './shopIconArt';
import { addRaster } from './textures';
import type { Sprite } from './pixelGrid';

/** Texture keys of the glasshouse (slice 47). The lake only needs the HUD icon; the interior is baked when its scene opens. */
export const GH_TEX = {
  hud: 'ui:glasshouse',
  drop: 'gh:drop',
  sparkle: 'gh:sparkle',
  back: (kinds: readonly BedKindId[]) => `gh:back:${kinds.join(',')}`,
  soil: (s: SoilState) => `gh:soil:${s}`,
  corn: (stage: number) => `gh:corn:${stage}`,
  worm: (soil: WormSoil, level: number) => `gh:worm:${soil}:${level}`,
  /** The tool icons (hoe, can, harvest drawn here; seeds, feed and the stock chips from the shop icons). */
  tool: (id: string) => `gh:tool:${id}`,
} as const;

/** Tool bar icon sprites: the three drawn for the glasshouse and the shop icons for seeds, feed (the fertiliser sack) and the compost chip. */
const TOOL_SPRITES: Record<string, () => Sprite> = {
  hoe: hoeIconSprite,
  can: canIconSprite,
  harvest: harvestIconSprite,
  seeds: () => shopIconSprite('seeds')!,
  feed: () => shopIconSprite('fertiliser')!,
  fertiliser: () => shopIconSprite('fertiliser')!,
  compost: () => shopIconSprite('compost')!,
};

/** The HUD button's icon (made with the lake's textures). */
export function createGlasshouseHudTexture(scene: Phaser.Scene): void {
  addRaster(scene, GH_TEX.hud, () => Raster.fromSprite(glasshouseHudSprite()));
}

/** Everything the interior draws, baked once (a second visit finds them there). `kinds` is the bed list the backdrop casts shadows for. */
export function createGlasshouseTextures(scene: Phaser.Scene, kinds: readonly BedKindId[]): void {
  addRaster(scene, GH_TEX.back(kinds), () => glasshouseBackdrop(bedRects(kinds)));
  for (const s of ['hard', 'dug', 'wet'] as const) addRaster(scene, GH_TEX.soil(s), () => Raster.fromSprite(soilPlotSprite(s)));
  for (let i = 0; i < CORN_STAGES; i++) addRaster(scene, GH_TEX.corn(i), () => Raster.fromSprite(cornSprite(i)));
  for (const soil of ['bare', 'rich', 'wet'] as const) for (let l = 0; l < WORM_LEVELS; l++) addRaster(scene, GH_TEX.worm(soil, l), () => Raster.fromSprite(wormBedSprite(soil, l)));
  addRaster(scene, GH_TEX.drop, () => Raster.fromSprite(dropSprite()));
  addRaster(scene, GH_TEX.sparkle, () => Raster.fromSprite(sparkleSprite()));
  for (const [id, make] of Object.entries(TOOL_SPRITES)) addRaster(scene, GH_TEX.tool(id), () => Raster.fromSprite(make()));
}
