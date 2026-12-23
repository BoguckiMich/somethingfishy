import type { Value } from '../types';

/** Polish, the weekend derby (slice 62b; merged into "words"). B5: proofread. */
export const derby = {
  'derby.title': 'Zawody weekendowe',
  'derby.rules': 'Liczy się waga: {fish}. Do niedzieli 18:00.',
  'derby.enter': 'Złów tę rybę i grasz. Bez wpisowego.',
  'derby.you': '{player} (ty)',
  'derby.none': 'jeszcze nic',
  'derby.closed': 'Koniec. Zaraz wyniki.',
  'derby.ribbons': 'Wstążki z zawodów ({n})',
  'derby.results': 'Wyniki zawodów',
  'derby.placed': ['Wygrana!', 'Drugie miejsce!', 'Trzecie miejsce!', 'Czwarte miejsce!', 'Piąte miejsce. Liczy się udział!'],
  'derby.places': ['1.', '2.', '3.', '4.', '5.'],
  'derby.prize': '+{n} monet i wstążka',
  'derby.ok': 'Super',
  'derby.entry': 'Zgłoszenie: {fish}, {weight}',
  'derby.said': 'Zawody w weekend! Zerknij na tablicę.',
  'derby.pajkel': [
    'Mistrzostwo! Powiem wszystkim. 2 razy.',
    'Drugie! Zabrakło jednego robaka.',
    'Trzecie. Ta wstążka pasuje.',
    'Czwarte. I tak lepiej niż ja.',
    'Ostatnie, ale uśmiech pierwszy.',
  ],
  'derby.name.zenon': 'Stary Zenon',
  'derby.name.plum': 'Pani Śliwka',
  'derby.name.tosia': 'Tosia, lat 9',
  'derby.name.gutek': 'Listonosz Gutek',
  'derby.about.zenon': 'Drzemie między braniami.',
  'derby.about.plum': 'Najpierw ciasto, potem ryby.',
  'derby.about.tosia': 'Bardzo mała. Bardzo głośna.',
  'derby.about.gutek': 'Łowi w przerwie na obiad.',
} satisfies Record<string, Value>;
