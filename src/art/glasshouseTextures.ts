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
import { DECOR_SPRITES, SPOT_DECOR, cushionSprite, fairyLightsSprite, sprinklerSprite, upgradeIconSprite } from './glasshouseDecorArt';
import { bubbleSprite, flyBoxSprite, frySprite, tankFishSprite, tankSprite } from './baitFarmArt';
import { TANK_FISH } from '../core/data/garden';
import { Raster } from './raster';
import { shopIconSprite } from './shopIconArt';
import { addRaster } from './textures';
import type { Sprite } from './pixelGrid';

/** Texture keys of the glasshouse (slice 47). The lake only needs the HUD icon; the interior is baked when its scene opens. */
export const GH_TEX = {
  hud: 'ui:glasshouse',
  /** Slice 50: the upgrades button's icon, the decorations, Bestia asleep on her cushion, the fairy lights and a sprinkler head. */
  upgrade: 'gh:upgrade',
  decor: (id: string) => `gh:decor:${id}`,
  cushionDog: 'gh:decor:cushionDog',
  fairy: 'gh:fairy',
  sprinkler: 'gh:sprinkler',
  drop: 'gh:drop',
  sparkle: 'gh:sparkle',
  back: (kinds: readonly BedKindId[]) => `gh:back:${kinds.join(',')}`,
  soil: (s: SoilState) => `gh:soil:${s}`,
  corn: (stage: number) => `gh:corn:${stage}`,
  worm: (soil: WormSoil, level: number) => `gh:worm:${soil}:${level}`,
  /** The bait farm (slice 49): the fly box, the tank, the fish and fry in it and a bubble. */
  fly: (soil: WormSoil, level: number) => `gh:fly:${soil}:${level}`,
  tank: (water: 'low' | 'full') => `gh:tank:${water}`,
  fish: (id: string) => `gh:fish:${id}`,
  fry: 'gh:fry',
  bubble: 'gh:bubble',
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
  fishfood: () => shopIconSprite('fishfood')!,
};

/** The HUD button's icon (made with the lake's textures). */
export function createGlasshouseHudTexture(scene: Phaser.Scene): void {
  addRaster(scene, GH_TEX.hud, () => Raster.fromSprite(glasshouseHudSprite()));
}

/** The backdrop of one bay: the glass house with the shadows of `kinds` (the beds and the beds for sale standing in it). */
export function ensureBackdrop(scene: Phaser.Scene, kinds: readonly BedKindId[]): void {
  addRaster(scene, GH_TEX.back(kinds), () => glasshouseBackdrop(bedRects(kinds)));
}

/** Everything else the interior draws, baked once (a second visit finds them there). */
export function createGlasshouseTextures(scene: Phaser.Scene): void {
  for (const s of ['hard', 'dug', 'wet'] as const) addRaster(scene, GH_TEX.soil(s), () => Raster.fromSprite(soilPlotSprite(s)));
  for (let i = 0; i < CORN_STAGES; i++) addRaster(scene, GH_TEX.corn(i), () => Raster.fromSprite(cornSprite(i)));
  for (const soil of ['bare', 'rich', 'wet'] as const) for (let l = 0; l < WORM_LEVELS; l++) addRaster(scene, GH_TEX.worm(soil, l), () => Raster.fromSprite(wormBedSprite(soil, l)));
  for (const soil of ['bare', 'rich', 'wet'] as const) for (let l = 0; l < WORM_LEVELS; l++) addRaster(scene, GH_TEX.fly(soil, l), () => Raster.fromSprite(flyBoxSprite(soil, l)));
  for (const w of ['low', 'full'] as const) addRaster(scene, GH_TEX.tank(w), () => Raster.fromSprite(tankSprite(w)));
  for (const id of TANK_FISH) addRaster(scene, GH_TEX.fish(id), () => Raster.fromSprite(tankFishSprite(id)));
  addRaster(scene, GH_TEX.fry, () => Raster.fromSprite(frySprite()));
  addRaster(scene, GH_TEX.bubble, () => Raster.fromSprite(bubbleSprite()));
  addRaster(scene, GH_TEX.drop, () => Raster.fromSprite(dropSprite()));
  addRaster(scene, GH_TEX.sparkle, () => Raster.fromSprite(sparkleSprite()));
  addRaster(scene, GH_TEX.upgrade, () => Raster.fromSprite(upgradeIconSprite()));
  for (const id of SPOT_DECOR) addRaster(scene, GH_TEX.decor(id), () => Raster.fromSprite(DECOR_SPRITES[id]()));
  addRaster(scene, GH_TEX.cushionDog, () => Raster.fromSprite(cushionSprite(true)));
  addRaster(scene, GH_TEX.fairy, () => Raster.fromSprite(fairyLightsSprite()));
  addRaster(scene, GH_TEX.sprinkler, () => Raster.fromSprite(sprinklerSprite()));
  for (const [id, make] of Object.entries(TOOL_SPRITES)) addRaster(scene, GH_TEX.tool(id), () => Raster.fromSprite(make()));
}
