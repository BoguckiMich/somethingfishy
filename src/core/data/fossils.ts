/**
 * The fossil collection of the Old quarry (slice 35d, docs/OLD_QUARRY.md section 7). Six fossils in a fixed order: the fish with one
 * eye too many is always the first (it is O3's, told in the story), the rest come from the "fossil glint" moment one at a time.
 * Ids are saved: never rename. Facts are one warm or funny line, plain ASCII, short enough for the log's card at 360 px.
 */
export interface FossilDef {
  id: string;
  name: string;
  /** One line. */
  fact: string;
}

export const FOSSILS: readonly FossilDef[] = [
  { id: 'eyeFish', name: 'Third-eye fish', fact: 'It had one eye too many. It saw everything coming.' },
  { id: 'ammonite', name: 'Ammonite', fact: 'A curly shell. Nobody asked it to be this old.' },
  { id: 'trilobite', name: 'Trilobite', fact: 'Looks like a woodlouse. Do not tell it.' },
  { id: 'fern', name: 'Fern frond', fact: 'From before flowers. It kept very quiet about it.' },
  { id: 'sharkTooth', name: 'Shark tooth', fact: 'Lost in a sea that is now a quarry. Not its fault.' },
  { id: 'dinoFish', name: 'Dino-fish jaw', fact: 'Tiny jaw, huge attitude. It is NOT a dinosaur.' },
];

export const fossilById = (id: string): FossilDef | undefined => FOSSILS.find((f) => f.id === id);

export const FOSSIL_TUNING = {
  /** Once all six are found, the glint still gives a few coins instead: uniform in [min, max]. */
  extraCoins: { min: 8, max: 20 },
  /** A second way to find one (2026-12-08): a quarry catch brings a missing fossil up on the hook with this chance. */
  catchChance: 0.1,
} as const;
