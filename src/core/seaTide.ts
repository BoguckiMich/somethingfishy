import type { TimeOfDay } from './clock';
import { speciesById } from './data/fish';
import type { WaterFeature } from './features';
import { poolAt, zoneAt, type FishPool, type Location } from './location';
import type { TideState } from './tide';

/**
 * What the tide does to the bites at the Sea pier (slice 51b, docs/SEA_PIER.md section 4). Pure. The tide only shifts odds: nothing is stranded, nothing fails.
 * Every function takes the tide state the player sees (the scene's `tideNow()`, which `?tide=` holds) and gives back exactly what it was given for any other place or
 * for no tide, so the lake, the river and the quarry never read it (a test pins that their pools are the very same objects).
 */
export const SEA_TIDE = {
  /** The only place the tide acts. */
  placeId: 'sea-pier',
  /** Rising: the bite countdown runs this much faster in the surf and at the posts ("the fish come in with the tide"). */
  risingBiteMul: 1.3,
  risingBands: ['surf', 'posts'] as readonly string[],
  /** Rising: these species join the surf's pool (id -> weight multiplier on the rarity weight). */
  risingSurfPool: { seabass: 1 } as Readonly<Record<string, number>>,
  /** High: the posts also roll from the open sea's pool, at this weight on top of the open sea's own. */
  highPostsBand: 'posts',
  highOpenBand: 'open',
  highOpenWeight: 0.5,
  /** High: sizes skew up in every sea band: the length roll's exponent is divided by this (x1.15 less skew toward small fish). */
  highSizeSkew: 1.15,
  /** Low: the surf is thin (the bite countdown runs at this speed) and the flounder like it (their weight is multiplied). */
  lowSurfBiteMul: 0.8,
  lowSurfBand: 'surf',
  lowFlounderWeight: 1.5,
} as const;

const atSea = (location: Location): boolean => location.id === SEA_TIDE.placeId;

/** The hours a species bites at in a pool (the band's own, else the species'). */
const hoursIn = (pool: FishPool, id: string): readonly TimeOfDay[] => pool.times?.[id] ?? speciesById(id)?.times ?? [];

/**
 * The pool of the band a cast lands in, with the tide's say. The same object `poolAt` gives when the tide changes nothing here (no tide, another place, falling, or a band it
 * does not touch).
 */
export function tidePoolAt(location: Location, distanceM: number, tide: TideState | undefined, feature?: WaterFeature): FishPool {
  const base = poolAt(location, distanceM, feature);
  if (!tide || !atSea(location)) return base;
  const band = zoneAt(location, distanceM).id;
  if (tide === 'rising' && band === SEA_TIDE.lowSurfBand) {
    const species = { ...base.species };
    for (const [id, w] of Object.entries(SEA_TIDE.risingSurfPool)) species[id] = (species[id] ?? 0) + w;
    return { ...base, species };
  }
  if (tide === 'low' && band === SEA_TIDE.lowSurfBand && base.species.flounder !== undefined) {
    return { ...base, species: { ...base.species, flounder: base.species.flounder * SEA_TIDE.lowFlounderWeight } };
  }
  if (tide === 'high' && band === SEA_TIDE.highPostsBand) {
    const open = location.zones.find((z) => z.id === SEA_TIDE.highOpenBand);
    if (!open?.fishPool) return base;
    const species = { ...base.species };
    const times: Record<string, readonly TimeOfDay[]> = { ...base.times };
    const sizeSkew: Record<string, number> = { ...base.sizeSkew };
    for (const [id, w] of Object.entries(open.fishPool)) {
      const mine = hoursIn(base, id);
      const theirs = open.times?.[id] ?? speciesById(id)?.times ?? [];
      if (species[id] !== undefined) times[id] = [...new Set([...mine, ...theirs])];
      else times[id] = theirs;
      species[id] = (species[id] ?? 0) + w * SEA_TIDE.highOpenWeight;
      const skew = open.sizeSkew?.[id];
      if (skew !== undefined && sizeSkew[id] === undefined) sizeSkew[id] = skew;
    }
    return { ...base, species, times, sizeSkew };
  }
  return base;
}

/** The speed of the bite countdown from the tide: x1.3 in the surf and at the posts while it rises, x0.8 in the surf at low water, 1 anywhere else. */
export function tideBiteMul(location: Location, distanceM: number, tide: TideState | undefined): number {
  if (!tide || !atSea(location)) return 1;
  const band = zoneAt(location, distanceM).id;
  if (tide === 'rising' && SEA_TIDE.risingBands.includes(band)) return SEA_TIDE.risingBiteMul;
  if (tide === 'low' && band === SEA_TIDE.lowSurfBand) return SEA_TIDE.lowSurfBiteMul;
  return 1;
}

/** The multiplier on the length roll's skew (below 1 = bigger fish): the high tide brings bigger fish at the sea, 1 anywhere else. */
export function tideSizeMul(location: Location, tide: TideState | undefined): number {
  return tide === 'high' && atSea(location) ? 1 / SEA_TIDE.highSizeSkew : 1;
}
