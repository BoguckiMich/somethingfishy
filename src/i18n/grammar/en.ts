import { baitById } from '../../core/data/baits';
import { speciesById } from '../../core/data/fish';
import { COOK, spiceById } from '../../core/data/kitchen';
import { article } from '../index';
import type { Grammar } from './types';

const BAIT_WORDS: Record<string, string> = { strip: 'fish strip', glow: 'glow bait', corn: 'corn', maggots: 'maggots' };

/** English: the grammar the builders always had, moved here unchanged (a snapshot test pins every output). */
export const EN_GRAMMAR: Grammar = {
  dishName(d) {
    const fish = (speciesById(d.speciesId)?.name ?? d.speciesId).toLowerCase();
    const spice = spiceById(d.spice);
    return `${COOK[d.method].verb} ${fish}${spice ? ` with ${spice.name.toLowerCase()}` : ''}`;
  },
  speciesPhrase(speciesId, n) {
    const sp = speciesById(speciesId);
    const one = (sp?.name ?? 'fish').toLowerCase();
    const many = (sp?.plural ?? sp?.name ?? 'fish').toLowerCase();
    return n === 1 ? `${article(one)} ${one}` : many;
  },
  baitInReward(id, n) {
    const bait = baitById(id);
    return bait ? `+${n} ${bait.name.toLowerCase()}` : undefined;
  },
  baitInChecklist: (id, n) => `+${n} ${BAIT_WORDS[id] ?? id}`,
};
