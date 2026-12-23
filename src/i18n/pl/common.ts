import type { Value } from '../types';
import { morningFind } from './morningFind';

/** Polish, area "common". B5: proofread. */
export const common = {
  ...morningFind,
  'common.releasedBack': 'Wpuszczono z powrotem do {water:gen}',
  'common.noonToast': 'Coś szumi w głębi...',
  'common.lanternToast': 'Słabe światełko, daleko pod wodą...',
  'common.noPagesYet': 'Jeszcze żadnych kartek. Wypatruj butelek i dziwnych rzeczy na {water:loc}.',
  'common.roadFixedLines': ['Droga do rzeki jest naprawiona.', '{companion} pakuje auto.', '{dog} pakuje patyk.'],
  'common.newRecord': 'Nowy rekord!',
  'common.lineHintHold': 'Trzymaj, by zwijać · puść, gdy ciągnie',
  'common.lineHintLean': 'Przesuń palec w bok, przeciw rybie',
  'common.newGearInShop': 'Nowy sprzęt w sklepie!',
  'common.reelInForBait': 'Zwiń żyłkę, żeby zmienić przynętę',
  'common.reelInFirstStory': 'Najpierw zwiń żyłkę, potem historia',
  'common.feedNoTreats': 'Skończyły się smakołyki. Są w sklepie.',
  'common.feedFull': 'Najedzona. Zobacz ten brzuszek.',
  'common.feedAsleep': '{dog} śpi.',
  'common.feedBedtime': 'Najpierw pora spać.',
  'common.feedAfter': '{dog} zje po tej rybie.',
  // The dog's name stays in the nominative, so the line is built around it ("Dla psa: Bestia").
  'common.feedHeading': 'Dla psa: {dog}',
  // B5: proofread. The bar says "Wór" (short, to fit); the cards say "Torba".
  'common.bagWarnTitle': 'Torba pełna',
  'common.bagWarnText': 'Każda nowa ryba musi się z czymś zamienić albo wraca do wody.',
  'common.bagWarnSell': 'Sprzedaj w sklepie',
  'common.bagWarnAnyway': 'Łów mimo to',
  'common.bagsHeading': 'Torby',
  'common.spinNoteW': 'Szybko na pstrągi i bolenie, wolno na szczupaki. Biorą, gdy staniesz. Nie dawaj mu leżeć na korzeniach. - W.',
} satisfies Record<string, Value>;
