import { ALL_LOCATIONS, LOCATIONS, QUIET_LAKE, isSidePlace, locationById } from './data/locations';
import { allDone as checklistAllDone } from './checklist/checklist';
import type { Location } from './location';
import type { PlayerState } from './inventory';

/** Anything saved -> a known place id; unknown or missing is Quiet Lake. */
export function normalizePlace(v: unknown): string {
  return typeof v === 'string' && ALL_LOCATIONS.some((l) => l.id === v) ? v : QUIET_LAKE.id;
}

export const placeOf = (p: PlayerState): string => normalizePlace(p.place);
export const locationOf = (p: PlayerState): Location => locationById(placeOf(p));

/**
 * The story place that stands for where she is: a side place (the Frozen pond) counts as Quiet Lake, so quests and the fish of the
 * day never ask for something that needs it.
 */
export const chainLocation = (id: string | undefined): Location => (isSidePlace(id) ? QUIET_LAKE : locationById(id));

/**
 * The furthest place she has unlocked (slice 55): the road map's rule (ui/mapPanel.ts). A place opens when the checklist of the one before it is
 * done; the place she stands at is open too. Locations are listed in the order the road opens them.
 */
export function furthestPlace(p: PlayerState): string {
  const here = placeOf(p);
  for (let i = LOCATIONS.length - 1; i > 0; i--) {
    if (LOCATIONS[i].id === here || checklistAllDone(p, LOCATIONS[i - 1].id)) return LOCATIONS[i].id;
  }
  return QUIET_LAKE.id;
}

/** The player, moved to a place (Quiet Lake is stored as no key, like a new game). */
export function withPlace(p: PlayerState, id: string): PlayerState {
  const place = normalizePlace(id);
  const { place: _old, ...rest } = p;
  return place === QUIET_LAKE.id ? rest : { ...rest, place };
}

/** Driving takes this long on the in-game clock. */
export const TRAVEL_MINUTES = 30;

/** Facts for "can she drive now": the scene reads its own state into these. */
export interface TravelFacts {
  fishing: string;
  panelOpen: boolean;
  fading: boolean;
  /** A show-off, a card, the road itself or a sleep sequence is running. */
  busy: boolean;
}

/** Travel only with Alex idle (no line in the water) and nothing else up. */
export const canTravel = (f: TravelFacts): boolean => f.fishing === 'idle' && !f.panelOpen && !f.fading && !f.busy;
