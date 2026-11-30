import { speciesById } from '../../core/data/fish';
import { pluralForm } from '../index';
import { PL_BAITS, PL_METHODS, PL_SPECIES, PL_SPICES_INST, type Noun } from '../pl/nouns';
import type { Grammar } from './types';

/** The noun of a species (the English name when a species has no Polish entry yet: a test makes sure none is missing). */
const nounOf = (speciesId: string): Noun | undefined => PL_SPECIES[speciesId];

const lowerFirst = (s: string): string => (s === '' ? s : s[0].toLocaleLowerCase('pl') + s.slice(1));

const counted = (c: { one: string; few: string; many: string }, n: number): string => {
  const form = pluralForm({ one: c.one, few: c.few, many: c.many, other: c.few }, n, 'pl');
  return form;
};

/** Polish: nouns by gender and case from `pl/nouns.ts`; the player's names are never inflected (see `pl/index.ts`). */
export const PL_GRAMMAR: Grammar = {
  dishName(d) {
    const noun = nounOf(d.speciesId);
    if (!noun) return `${speciesById(d.speciesId)?.name ?? d.speciesId} (${d.method})`;
    const adj = PL_METHODS[d.method]?.[noun.g] ?? d.method;
    const spice = d.spice ? PL_SPICES_INST[d.spice] : undefined;
    return `${adj} ${lowerFirst(noun.nom)}${spice ? ` z ${spice}` : ''}`;
  },
  speciesPhrase(speciesId, n) {
    const noun = nounOf(speciesId);
    if (!noun) return speciesById(speciesId)?.name.toLowerCase() ?? 'ryba';
    const cat = pluralForm({ one: 'one', few: 'few', many: 'many', other: 'many' }, n, 'pl');
    return lowerFirst(cat === 'one' ? noun.acc : cat === 'few' ? noun.few : noun.many);
  },
  baitInReward(id, n) {
    const bait = PL_BAITS[id];
    return bait ? `+${n} ${counted(bait, n)}` : undefined;
  },
  baitInChecklist(id, n) {
    const bait = PL_BAITS[id];
    return bait ? `+${n} ${counted(bait, n)}` : `+${n} ${id}`;
  },
};
