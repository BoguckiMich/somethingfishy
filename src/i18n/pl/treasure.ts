import type { Value } from '../types';

/** Polish, area "treasure" (slice 53): the chest card. B5: proofread. Names are never inflected. */
export const treasure = {
  'treasure.title': 'Skarb!',
  'treasure.flavour': ['Był zaplątany w żyłkę.', 'Ryba tylko go niosła.', 'Ktoś to zgubił dawno temu.', 'Cięższy, niż wygląda.'],
  'treasure.coins': '{n} monet',
  'treasure.coinsBig': 'Cała kupka: {n} monet!',
  'treasure.bait': '{name}, {n} szt.',
  'treasure.treats': 'Smakołyki dla psa x{n}',
  'treasure.lucky': 'Szczęśliwy kamień! Następne {n} holowań będzie spokojniejsze.',
  'treasure.fossil': 'Skamielina: {name}',
  'treasure.found': 'Znalezione skrzynie: {n}',
  'treasure.close': 'Super!',
  'treasure.pajkelFirst': 'Czy to... SKRZYNIA? W rybie?!',
} satisfies Record<string, Value>;
