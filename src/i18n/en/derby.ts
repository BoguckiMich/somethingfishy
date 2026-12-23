import type { Value } from '../types';

/** English, the weekend derby (slice 62b; merged into "words"). Pajkel's lines are 40 characters or fewer. */
export const derby = {
  'derby.title': 'Weekend derby',
  'derby.rules': 'Biggest {fish} by weight. Closes Sunday 18:00.',
  'derby.enter': 'Land one and you are in. No fee.',
  'derby.you': '{player} (you)',
  'derby.none': 'nothing yet',
  'derby.closed': 'Closed. Results in a moment.',
  'derby.ribbons': 'Derby ribbons ({n})',
  'derby.results': 'Derby results',
  'derby.placed': ['You won!', 'You came 2nd!', 'You came 3rd!', 'You came 4th!', 'You came 5th. You showed up!'],
  'derby.places': ['1st', '2nd', '3rd', '4th', '5th'],
  'derby.prize': '+{n} coins and a ribbon',
  'derby.ok': 'Lovely',
  'derby.entry': 'Derby entry: {fish}, {weight}',
  'derby.said': 'Derby weekend! Check the board.',
  'derby.pajkel': [
    "Champion! I'll tell everyone. Twice.",
    'Second! One worm short, I reckon.',
    "Third. That ribbon's your colour.",
    'Fourth. Still beats me, I never enter.',
    'Last fish, best smile. I checked.',
  ],
  'derby.name.zenon': 'Old Zenon',
  'derby.name.plum': 'Mrs. Plum',
  'derby.name.tosia': 'Tosia, age 9',
  'derby.name.gutek': 'Gus the postman',
  'derby.about.zenon': 'Naps between bites.',
  'derby.about.plum': 'Bakes first, fishes after.',
  'derby.about.tosia': 'Very small. Very loud.',
  'derby.about.gutek': 'Fishes on his lunch break.',
} satisfies Record<string, Value>;
