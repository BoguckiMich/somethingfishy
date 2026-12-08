import type { Value } from '../types';

/** Polish, area "sea" (slice 51a): the tide line, Pajkel's first line about the tide and the road map's wall. B5: proofread. */
export const sea = {
  'tide.line': 'Pływy: {state}',
  'tide.rising': 'przybywa wody',
  'tide.high': 'przypływ',
  'tide.falling': 'ubywa wody',
  'tide.low': 'odpływ',
  'tide.first.rising': 'Woda przybywa. Ryby płyną z nią jak autobusem.',
  'tide.first.high': 'Pełny przypływ. Morze się popisuje.',
  'tide.first.falling': 'Woda ucieka. Ryby jadą nią jak autobusem.',
  'tide.first.low': 'Odpływ. Morze wyskoczyło na przekąskę.',
  'map.seaPier.locked': 'Za Starym Kamieniołomem, tam gdzie kończy się droga. Skończ jego listę ({done}/{total}).',
} satisfies Record<string, Value>;
