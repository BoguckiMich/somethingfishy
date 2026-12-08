import type { Value } from '../types';

const fish = (one: string, few: string, many: string) => ({ one, few, many, other: few });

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
  'sea.gripLine': 'Ten ołów trzyma się dna. Niech morze sobie pcha.',
  'sea.digSpotLine': 'Małe kopczyki w mokrym piasku. Pierścienice. Kop!',
  'sea.digDoneLine': 'Pierścienice. Ryby oszaleją.',
  'sea.dug': fish('Wykopano {n} pierścienicę', 'Wykopano {n} pierścienice', 'Wykopano {n} pierścienic'),
  'finale.worn': 'Blada Łuska wisi Ci teraz na szyi.', // B5: proofread
  'story.fact.pale2': '{player} złowiła ją dwa razy. Pamięta ją.', // B5: proofread (the verb agrees with the default name)
  'map.seaPier.locked': 'Za Starym Kamieniołomem, tam gdzie kończy się droga. Skończ jego listę ({done}/{total}).',
} satisfies Record<string, Value>;
