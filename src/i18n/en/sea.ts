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
  'tide.first.falling': "Tide's going out. The fish go with it.",
  'tide.first.low': "Low tide. The sea's out for a snack.",
  /** Sea tackle (slice 51e). Pajkel's first cast into the open sea with the grip lead; the first time the dig spot glints; the first dig; the toast after every dig. */
  'sea.gripLine': 'That lead grips the bottom. The sea can push all it likes.',
  'sea.digSpotLine': 'Little coils in the wet sand. Lugworms. Dig!',
  'sea.digDoneLine': 'Lugworms. The fish will go mad for them.',
  'sea.dug': { one: 'Dug up {n} lugworm', other: 'Dug up {n} lugworms' },
  /** The finale (slice 51f): the toast when the Pale Scale goes round her neck, and the Pale One's page after the epilogue ({player} is her own name). */
  'finale.worn': 'The Pale Scale is round your neck now.',
  'story.fact.pale2': '{player} caught it twice. It remembers her.',
  /** The road map's line for the Sea pier before the Old quarry checklist is done. */
  'map.seaPier.locked': 'Past the Old quarry, where the road runs out. Finish the Old quarry checklist ({done}/{total}).',
} satisfies Record<string, Value>;
