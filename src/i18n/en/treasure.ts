import type { Value } from '../types';

/** English, area "treasure" (slice 53): the chest card after a fight that held one, and Pajkel's line for the very first. */
export const treasure = {
  'treasure.title': 'Treasure!',
  /** One line under the chest on the card, picked at random. */
  'treasure.flavour': ['It was tangled in the line.', 'The fish was only carrying it.', 'Somebody lost this a long time ago.', 'Heavier than it looks.'],
  'treasure.coins': '{n} coins',
  'treasure.coinsBig': 'A big pile: {n} coins!',
  'treasure.bait': '{name} x{n}',
  'treasure.treats': 'Dog treats x{n}',
  'treasure.lucky': 'A lucky stone! The next {n} fights go steadier.',
  'treasure.fossil': 'A fossil: {name}',
  'treasure.found': 'Chests found: {n}',
  'treasure.close': 'Nice!',
  /** {companion} the first time she ever finds one. */
  'treasure.pajkelFirst': 'Is that... a CHEST? In a fish?!',
} satisfies Record<string, Value>;
