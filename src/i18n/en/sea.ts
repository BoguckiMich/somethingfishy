import type { Value } from '../types';

/**
 * English, area "sea" (slice 51a): the Sea pier's tide line, Pajkel's first-arrival line about the tide and the road map's wall.
 * `{state}` is the tide's word (`tide.rising`...); `{done}` and `{total}` are the Old quarry checklist's bundles.
 */
export const sea = {
  /** The small line in the HUD at the sea only. */
  'tide.line': 'Tide: {state}',
  'tide.rising': 'rising',
  'tide.high': 'high',
  'tide.falling': 'falling',
  'tide.low': 'low',
  /** Pajkel, once, on her first arrival at the sea: the line fits the tide it is right then. */
  'tide.first.rising': "Tide's coming in. Fish ride it in like a bus.",
  'tide.first.high': 'High tide. The sea is showing off.',
  'tide.first.falling': "Tide's going out. Fish ride it out, like a bus.",
  'tide.first.low': 'Low tide. The sea popped out for a snack.',
  /** The road map's line for the Sea pier before the Old quarry checklist is done. */
  'map.seaPier.locked': 'Past the Old quarry, where the road runs out. Finish the Old quarry checklist ({done}/{total}).',
} satisfies Record<string, Value>;
