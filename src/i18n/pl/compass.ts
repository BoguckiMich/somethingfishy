import type { Value } from '../types';

/** Polish, area "compass". Place names inside a hint are written in the case the sentence needs (they are fixed text, not placeholders). B5: proofread. */
export const compass = {
  'compass.hint.Q1': 'Złów swoją pierwszą rybę.',
  'compass.hint.Q2': 'Odbierz zlecenie z tablicy ogłoszeń.',
  'compass.hint.Q3': 'Złów rybę na głębokiej wodzie, za 15 m. Sięga tam wędka z włókna szklanego.',
  'compass.hint.Q4': 'Zostań po zmroku, od 21:00. Albo wypełnij trzy zestawy.',
  'compass.hint.Q5': 'Wypełnij pierwszy zestaw z listy.',
  'compass.hint.Q6': 'Zdobądź węglową wędkę. Sklep sprzedaje ją po dwóch zestawach.',
  'compass.hint.Q7': 'Wypełnij pięć zestawów z listy.',
  'compass.hint.R1': 'Pojedź do Zakola Rzeki.',
  'compass.hint.R2': 'Złów rybę w rzece.',
  'compass.hint.R3': 'Złów rybę w nurcie, tam gdzie szybka woda spotyka wolną.',
  'compass.hint.R4': 'Łów w rzece o zmierzchu. Albo po prostu łów dalej.',
  'compass.hint.R5': 'Wypełnij zestaw w Zakolu Rzeki.',
  'compass.hint.R6': 'Skończ listę Zakola Rzeki.',
  'compass.hint.O1': 'Pojedź do Starego Kamieniołomu.',
  'compass.hint.O2': 'Złów rybę w kamieniołomie.',
  'compass.hint.O3': 'Wypatruj błysku na skale. Albo po prostu łów dalej.',
  'compass.hint.O4': 'Bądź w kamieniołomie około południa (11:00-13:00). Albo po prostu łów dalej.',
  'compass.hint.O5': 'Wypełnij zestaw z kamieniołomu.',
  'compass.hint.O6': 'Wypełnij drugi zestaw z kamieniołomu.',
  'compass.hint.S1': 'Jedź na molo.',
  'compass.hint.S2': 'Wróć nad morze innego dnia. Albo po prostu łów dalej.', // B5: proofread
  'compass.hint.S3': 'Jeszcze jeden dzień na molo. Albo po prostu łów dalej.', // B5: proofread
  'compass.hint.S4': 'Skończ zestaw z listy morza.', // B5: proofread
  'compass.hint.S5': 'Skończ listę morza i bądź na molo o świcie (5:00-7:00).', // B5: proofread
  'compass.hint.O7': 'Skończ listę kamieniołomu.',

  'compass.title': 'Co dalej',
  'compass.next': 'Dalej: ',
  'compass.readyHere': 'Zapieczętowana kartka czeka tutaj. Zajrzyj do wody albo na tablicę.',
  // {target} is the place name as it is shown (nominative), so the sentence is built around it.
  'compass.readyElsewhere': 'Coś na ciebie czeka. Miejsce: {target}.',
  'compass.tomorrow': 'Notatki W. przypływają powoli: {n} dziennie. Następna jutro.',
  'compass.seaDoneChecklist': 'Lista skończona. Teraz tylko świt.', // B5: proofread
  'compass.seaTold': 'Historia opowiedziana. Nic się jednak nie kończy: przypływ wciąż wraca, butelki wciąż płyną, ryby wciąż biorą. Łów dalej.', // B5: proofread
  'compass.seaReady': 'Morze nie śpi. Patrz na wodę.', // B5: proofread
  'compass.done': 'Wszystkie kartki tutaj są przeczytane.',
  'compass.quarryDone': 'Droga kończy się nad morzem. Czeka tam W.',
  // Feminine, to agree with "notatki".
  'compass.numberWords': ['jedna', 'dwie', 'trzy', 'cztery', 'pięć'],

  'baitBox.day': 'Dzień {n} z {max}',
  'baitBox.topHint': 'Dzień 5: duże pudełko. Jutro zaczyna się nowa runda.',
} satisfies Record<string, Value>;
