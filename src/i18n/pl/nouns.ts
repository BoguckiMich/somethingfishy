/**
 * Polish nouns for the grammar builders (dish names, quest texts, reward lines). B5: proofread every entry.
 * Only the forms the builders use are listed:
 *   nom  nominative singular ("płoć")           acc   accusative singular ("Złów płoć")
 *   few  nominative plural, for 2-4 ("2 płocie")  many  genitive plural, for 5+ ("5 płoci")
 * Gender (`g`) picks the adjective of a dish: m "Grillowany okoń", f "Grillowana płoć", n "Grillowane ...", pl "Grillowane ..." (plural-only).
 */
export type Gender = 'm' | 'f' | 'n' | 'pl';

export interface Noun {
  g: Gender;
  nom: string;
  acc: string;
  few: string;
  many: string;
}

const m = (nom: string, acc: string, few: string, many: string): Noun => ({ g: 'm', nom, acc, few, many });
const f = (nom: string, acc: string, few: string, many: string): Noun => ({ g: 'f', nom, acc, few, many });

/** Every species id of `src/core/data/fish.ts` (a test checks none is missing). */
export const PL_SPECIES: Record<string, Noun> = {
  roach: f('płoć', 'płoć', 'płocie', 'płoci'),
  rudd: f('wzdręga', 'wzdręgę', 'wzdręgi', 'wzdręg'),
  bleak: f('ukleja', 'ukleję', 'ukleje', 'ukleii'),
  perch: m('okoń', 'okonia', 'okonie', 'okoni'),
  crucian: m('karaś', 'karasia', 'karasie', 'karasi'),
  eel: m('węgorz', 'węgorza', 'węgorze', 'węgorzy'),
  ide: m('jaź', 'jazia', 'jazie', 'jazi'),
  asp: m('boleń', 'bolenia', 'bolenie', 'boleni'),
  bream: m('leszcz', 'leszcza', 'leszcze', 'leszczy'),
  tench: m('lin', 'lina', 'liny', 'linów'),
  carp: m('karp', 'karpia', 'karpie', 'karpi'),
  pike: m('szczupak', 'szczupaka', 'szczupaki', 'szczupaków'),
  zander: m('sandacz', 'sandacza', 'sandacze', 'sandaczy'),
  burbot: m('miętus', 'miętusa', 'miętusy', 'miętusów'),
  catfish: m('sum', 'suma', 'sumy', 'sumów'),
  trout: m('pstrąg potokowy', 'pstrąga potokowego', 'pstrągi potokowe', 'pstrągów potokowych'),
  grayling: m('lipień', 'lipienia', 'lipienie', 'lipieni'),
  nase: f('podustwa', 'podustwę', 'podustwy', 'podustew'),
  chub: m('kleń', 'klenia', 'klenie', 'kleni'),
  barbel: f('brzana', 'brzanę', 'brzany', 'brzan'),
  vimba: f('certa', 'certę', 'certy', 'cert'),
  orfe: m('jaź złocisty', 'jazia złocistego', 'jazie złociste', 'jazi złocistych'),
  ruffe: m('jazgarz', 'jazgarza', 'jazgarze', 'jazgarzy'),
  vendace: f('sielawa', 'sielawę', 'sielawy', 'sielaw'),
  whitefish: f('sieja', 'sieję', 'sieje', 'sieji'),
  lamprey: m('minóg', 'minoga', 'minogi', 'minogów'),
  herring: m('śledź', 'śledzia', 'śledzie', 'śledzi'),
  mackerel: f('makrela', 'makrelę', 'makrele', 'makreli'),
  flounder: f('flądra', 'flądrę', 'flądry', 'flądr'),
  garfish: f('belona', 'belonę', 'belony', 'belon'),
  seabass: m('labraks', 'labraksa', 'labraksy', 'labraksów'),
  cod: m('dorsz', 'dorsza', 'dorsze', 'dorszy'),
  conger: m('konger', 'kongera', 'kongery', 'kongerów'),
  // The game's invented trophy and legendary fish: translated by meaning. B5: proofread (all of them).
  goldenTench: m('złoty lin', 'złotego lina', 'złote liny', 'złotych linów'),
  mossback: m('Stary Mszak', 'Starego Mszaka', 'Starzy Mszacy', 'Starych Mszaków'),
  silverGhost: m('Srebrny Duch', 'Srebrnego Ducha', 'Srebrne Duchy', 'Srebrnych Duchów'),
  lantern: m('pstrąg tęczowy „Latarnia”', 'pstrąga tęczowego „Latarnię”', 'pstrągi tęczowe „Latarnie”', 'pstrągów tęczowych „Latarni”'),
  barbelKing: m('Król Brzan', 'Króla Brzan', 'Królowie Brzan', 'Królów Brzan'),
  ferryPike: m('szczupak z przeprawy', 'szczupaka z przeprawy', 'szczupaki z przeprawy', 'szczupaków z przeprawy'),
  oldCopper: f('Stara Miedź', 'Starą Miedź', 'Stare Miedzie', 'Starych Miedzi'),
  glassPike: m('szklany szczupak', 'szklanego szczupaka', 'szklane szczupaki', 'szklanych szczupaków'),
  miner: m('Górnik', 'Górnika', 'Górnicy', 'Górników'),
  pale: m('Blady', 'Bladego', 'Bladzi', 'Bladych'),
  ferryman: m('Przewoźnik', 'Przewoźnika', 'Przewoźnicy', 'Przewoźników'),
  ironjaw: f('Żelazna Szczęka', 'Żelazną Szczękę', 'Żelazne Szczęki', 'Żelaznych Szczęk'),
  // The sea's (slice 51d): the three trophies and the legendary.
  harbourmaster: m('Kapitan Portu', 'Kapitana Portu', 'Kapitanowie Portu', 'Kapitanów Portu'),
  silverKing: m('Srebrny Król', 'Srebrnego Króla', 'Srebrni Królowie', 'Srebrnych Królów'),
  oldFlat: f('Stara Flądra', 'Starą Flądrę', 'Stare Flądry', 'Starych Flądr'),
  otherAngler: m('Inny Wędkarz', 'Innego Wędkarza', 'Inni Wędkarze', 'Innych Wędkarzy'),
  // The Frozen pond (slice 60).
  frostjaw: f('Mroźna Paszcza', 'Mroźną Paszczę', 'Mroźne Paszcze', 'Mroźnych Paszcz'),
  // The Underground lake (slice 61).
  blindCrucian: m('ślepy karaś', 'ślepego karasia', 'ślepe karasie', 'ślepych karasi'),
  glowGudgeon: m('świecący kiełb', 'świecącego kiełbia', 'świecące kiełbie', 'świecących kiełbi'),
  caveCatfish: m('sum jaskiniowy', 'suma jaskiniowego', 'sumy jaskiniowe', 'sumów jaskiniowych'),
  firstborn: m('Pierworodny', 'Pierworodnego', 'Pierworodni', 'Pierworodnych'),
};

/** Baits as they read after a number in a reward line ("+4 kukurydzy"): the form for 1, 2-4 and 5+ (a mass noun repeats one form). */
export interface Counted {
  one: string;
  few: string;
  many: string;
}

/** Every bait id of `src/core/data/baits.ts`, and the plain worm (`worm`). */
export const PL_BAITS: Record<string, Counted> = {
  worm: { one: 'robak', few: 'robaki', many: 'robaków' },
  corn: { one: 'kukurydzy', few: 'kukurydzy', many: 'kukurydzy' },
  maggots: { one: 'biały robak', few: 'białe robaki', many: 'białych robaków' },
  strip: { one: 'pasek ryby', few: 'paski ryby', many: 'pasków ryby' },
  live: { one: 'żywiec', few: 'żywce', many: 'żywców' },
  lugworm: { one: 'pierścienica', few: 'pierścienice', many: 'pierścienic' },
  glow: { one: 'świecąca przynęta', few: 'świecące przynęty', many: 'świecących przynęt' },
};

/** Spices in the instrumental, after "z" ("z jałowcem"). Every spice id of `src/core/data/kitchen.ts`. */
export const PL_SPICES_INST: Record<string, string> = {
  salt: 'solą i pieprzem',
  dill: 'koprem',
  lemon: 'cytryną',
  garlic: 'czosnkiem',
  paprika: 'papryką',
  juniper: 'jałowcem',
  chilli: 'wędzoną papryczką chilli',
  seasalt: 'solą morską',
};

/** The cook methods as adjectives ("Grillowany okoń"), by the fish's gender. Every method id of `COOK_METHODS`. */
export const PL_METHODS: Record<string, Record<Gender, string>> = {
  grill: { m: 'Grillowany', f: 'Grillowana', n: 'Grillowane', pl: 'Grillowane' },
  smoker: { m: 'Wędzony', f: 'Wędzona', n: 'Wędzone', pl: 'Wędzone' },
};
