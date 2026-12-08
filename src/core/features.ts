import type { FishPool, Location } from './location';
import type { SpeciesLineTune } from './data/lineFight';

/**
 * Water features (slice 54, GAME_DESIGN -> "Slice 54"): the places in the water a fish likes, as data on the location. A bobber that LANDS inside a
 * feature (screen x + distance in metres, checked once at the landing) fishes that feature's pool: some species weigh more, the wait and the drift may
 * change, a snag may make the fish slip sooner. Pure; the art draws the same boxes (`art/featureArt.ts`).
 */

export type FeatureKind = 'lilyPads' | 'reedBed' | 'sunkenLog' | 'boulderEddy' | 'willow' | 'gravelRun';

export interface FeatureEffect {
  /** A multiplier on the species' pool weight (the band's own weight at a river). */
  weights: Readonly<Record<string, number>>;
  /**
   * The weight a species gets inside the feature when the band's own pool does not hold it at all (the river's gravel run brings grayling and
   * trout into the seam). Absent = a species the band lacks stays out.
   */
  base?: Readonly<Record<string, number>>;
  /** x on the first wait before the nibble (< 1: bites sooner). */
  waitMul?: number;
  /** x on the speed of the river drift (< 1: slower, the slack water behind a boulder). River only. */
  driftMul?: number;
  /** Chance (0..1) that the hooked fish is snagged: it slips the hook sooner. Never costs gear. */
  snag?: number;
}

export interface WaterFeature {
  id: string;
  kind: FeatureKind;
  /** `ellipse` is inscribed in the box. */
  shape: 'box' | 'ellipse';
  /** Screen x range and distance range (m) of the box. */
  x0: number;
  x1: number;
  fromM: number;
  toM: number;
  effect: FeatureEffect;
}

/** The snag of a sunken log (and any feature with `effect.snag`): how soon the fish slips. It only ever shortens the fight's patience. */
export const SNAG = {
  /** Classic: the fish may stay out of the green zone for this long (ms) before the hook slips. */
  slipMs: 3000,
  /** Line: x on how long the line may hang slack, and how long the thumb may stay up in the calm. */
  slackMul: 0.5,
  releasedMul: 0.5,
} as const;

/** Is the point (screen x, distance m) inside the feature? */
export function inFeature(f: WaterFeature, x: number, distanceM: number): boolean {
  if (x < f.x0 || x > f.x1 || distanceM < f.fromM || distanceM > f.toM) return false;
  if (f.shape === 'box') return true;
  const nx = (x - (f.x0 + f.x1) / 2) / ((f.x1 - f.x0) / 2);
  const ny = (distanceM - (f.fromM + f.toM) / 2) / ((f.toM - f.fromM) / 2);
  return nx * nx + ny * ny <= 1;
}

/** The feature a bobber landing at (x, distance) is in, or undefined (the open water). The first match wins; the boxes of a place do not overlap. */
export function featureAt(location: Pick<Location, 'features'>, x: number, distanceM: number): WaterFeature | undefined {
  return location.features?.find((f) => inFeature(f, x, distanceM));
}

/** The place's fish pool with the feature's weights on top. Species the pool lacks join with `effect.base`; every named species may bite here whatever its depth class. */
export function poolWithFeature(pool: FishPool, f: WaterFeature): FishPool {
  const species: Record<string, number> = { ...pool.species };
  const extra = [...(pool.extra ?? [])];
  for (const [id, mul] of Object.entries(f.effect.weights)) {
    const w = species[id] ?? f.effect.base?.[id];
    if (w === undefined) continue;
    species[id] = w * mul;
    if (!extra.includes(id)) extra.push(id);
  }
  return { ...pool, species, extra };
}

/** A fight's line tuning with the snag on: the hook slips from slack sooner. */
export function snagTune(tune: SpeciesLineTune | undefined): SpeciesLineTune {
  return { ...tune, slackMul: (tune?.slackMul ?? 1) * SNAG.slackMul, releasedMul: (tune?.releasedMul ?? 1) * SNAG.releasedMul };
}

/** Every feature (of any place) a species weighs more in, as place id and feature, for the Log's "Likes" line. */
export function likedFeatures(locations: readonly Pick<Location, 'id' | 'features'>[], speciesId: string): { placeId: string; feature: WaterFeature }[] {
  return locations.flatMap((l) => (l.features ?? []).filter((f) => (f.effect.weights[speciesId] ?? 0) > 1).map((feature) => ({ placeId: l.id, feature })));
}
