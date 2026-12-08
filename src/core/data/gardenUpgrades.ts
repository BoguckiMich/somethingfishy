/**
 * Glasshouse upgrades and decorations (slice 50). Pure data; the rules are in core/gardenUpgrades.ts and the growth effects in core/garden.ts.
 * Names and effects are in the i18n tables (`garden.up.<id>.name` / `.effect`, `garden.decor.<id>.name` / `.effect`).
 */
export type GardenUpgradeId = 'plot5' | 'plot6' | 'bigCan' | 'sprinkler' | 'soil';
export type DecorId = 'catCan' | 'fairyLights' | 'rocker' | 'radio' | 'cushion' | 'gnome';

export interface GardenUpgrade {
  id: GardenUpgradeId;
  price: number;
  /** Must be owned first (the second plot needs the first, the sprinkler needs the big can). */
  needs?: GardenUpgradeId;
  /** Buying it adds one more corn plot to the glasshouse. */
  plot?: boolean;
}

/** In the order the card shows them: more plots, the can and the sprinkler, then the soil. */
export const GARDEN_UPGRADES: readonly GardenUpgrade[] = [
  { id: 'plot5', price: 600, plot: true },
  { id: 'plot6', price: 900, plot: true, needs: 'plot5' },
  { id: 'bigCan', price: 500 },
  { id: 'sprinkler', price: 2000, needs: 'bigCan' },
  { id: 'soil', price: 1200 },
];
export const GARDEN_UPGRADE_IDS: readonly GardenUpgradeId[] = GARDEN_UPGRADES.map((u) => u.id);
export const gardenUpgradeById = (id: string): GardenUpgrade | undefined => GARDEN_UPGRADES.find((u) => u.id === id);

/** Better soil: every stage takes this share of its usual game minutes (25 % faster). */
export const SOIL_STAGE_MULT = 0.75;

export interface Decor {
  id: DecorId;
  price: number;
}

/** Cosmetic only (100-500 coins): bought once, then switched on and off from the same card. */
export const DECORATIONS: readonly Decor[] = [
  { id: 'gnome', price: 100 },
  { id: 'cushion', price: 200 },
  { id: 'catCan', price: 150 },
  { id: 'radio', price: 250 },
  { id: 'fairyLights', price: 300 },
  { id: 'rocker', price: 500 },
];
export const DECOR_IDS: readonly DecorId[] = DECORATIONS.map((d) => d.id);
export const decorById = (id: string): Decor | undefined => DECORATIONS.find((d) => d.id === id);
