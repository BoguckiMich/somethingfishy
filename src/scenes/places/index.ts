import type { BackgroundId } from '../../core/location';
import { FrozenPondPlace } from './FrozenPond';
import { OldQuarryPlace } from './OldQuarry';
import type { Place, PlaceHost } from './Place';
import { QuietLakePlace } from './QuietLake';
import { RiverBendPlace } from './RiverBend';
import { SeaPierPlace } from './SeaPier';
import { UndergroundLakePlace } from './UndergroundLake';

const PLACES: Record<BackgroundId, new (h: PlaceHost) => Place> = {
  lake: QuietLakePlace,
  river: RiverBendPlace,
  quarry: OldQuarryPlace,
  sea: SeaPierPlace,
  pond: FrozenPondPlace,
  cave: UndergroundLakePlace,
};

/** The scene's side of a place. */
export const placeFor = (background: BackgroundId, h: PlaceHost): Place => new PLACES[background](h);
