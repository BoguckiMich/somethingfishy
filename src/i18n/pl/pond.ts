import type { Value } from '../types';

/** Polish, area "pond" (slice 60): the Frozen pond. Drafts (B5: proofread); Pajkel's bubbles are 40 characters or fewer. */
export const pond = {
  'pond.tab': 'Staw',
  'pond.idle': 'Stuknij w przerębel',
  'pond.lower': 'Trzymaj: w dół · stukaj: drgaj',
  'pond.pullUp': 'Wyciągnij',
  'pond.band.under': 'Pod lodem',
  'pond.band.middle': 'W połowie',
  'pond.band.bottom': 'Przy dnie',
  'pond.boardTitle': 'Trofea ze stawu',
  'pond.map.thawed': 'Lód będzie dopiero zimą.',
  'pond.map.winterOnly': 'Tylko zimą',
  'pond.map.frozenTag': 'Zamarza zimą',
  'pond.map.buy': 'Kup świder ({n} monet)',
  'pond.map.needDrill': 'Potrzebny świder do lodu.',
  'pond.map.needCoins': 'Za mało monet',
  'pond.drillBought': 'Świder kupiony!',
  'pond.arrive': 'Trzy przeręble. Palców u nóg: zero.',
  'pond.jigLine': 'Delikatnie. Ryby są ciekawskie.',
  'pond.spooked': 'Spokojnie! Straszysz sąsiadów.',
  'pond.thawed': 'Lód zniknął. Wracamy nad jezioro.',
  'pond.hint': ['Wielki cień. Tylko po zmroku.', 'Lubi, gdy przynęta tańczy. Powoli.', 'W połowie głębokości. Nie przy dnie.', 'Lodowe zęby. Widziałem. Chyba.'],
  'pond.caught': 'Ta ryba ma szron na PYSKU.',
  'pond.chat': ['Bałwan potrzebuje czapki. Albo pracy.', 'Termos: prawdziwa legenda.', 'Ta plama nigdy nie zamarza. Dziwne.', '{dog}, nie jedz śniegu.'],
} satisfies Record<string, Value>;
