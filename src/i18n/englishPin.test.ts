import { describe, expect, it } from 'vitest';
import { slotBlockReason, checklistRewardText, bundlesOf } from '../core/checklist/checklist';
import { COOK_METHODS, SPICES } from '../core/data/kitchen';
import { SPECIES } from '../core/data/fish';
import { GEAR_GATES } from '../core/data/gearGates';
import { dishName } from '../core/cooking';
import { gateText } from '../core/gearGates';
import { newPlayer } from '../core/inventory';
import { questText, rewardText, QUEST_KINDS, QUEST_TIMES, type Quest } from '../core/quests/quests';
import { weeklyText, WEEKLY_KINDS } from '../core/quests/weekly';
import { compassLine, type CompassRow } from '../core/story/compass';
import { EN_STRINGS } from './en';

/**
 * Slice 44 (B1): English output of the grammar builders is pinned to a snapshot written BEFORE the refactor.
 * If this fails, an English string on screen changed: that is a bug, not a snapshot to update.
 */
const quest = (kind: Quest['kind'], target: number, extra: Partial<Quest['params']> = {}): Quest => ({
  kind, params: { target, ...extra }, progress: 0, done: false, claimed: false, reward: { coins: 1, worms: 1 },
});

describe('English output is pinned', () => {
  it('dish names: every species x method, with and without every spice', () => {
    const out: string[] = [];
    for (const sp of SPECIES) for (const m of COOK_METHODS) {
      out.push(dishName({ speciesId: sp.id, method: m }));
      for (const s of SPICES) out.push(dishName({ speciesId: sp.id, method: m, spice: s.id }));
    }
    expect(out).toMatchSnapshot();
  });
  it('quest texts', () => {
    const out: string[] = [];
    for (const sp of SPECIES) for (const n of [1, 2, 5]) out.push(questText(quest('catchSpecies', n, { speciesId: sp.id })));
    out.push(questText(quest('catchSpecies', 1)), questText(quest('catchSpecies', 3)));
    for (const k of QUEST_KINDS) for (const n of [1, 3, 100]) out.push(questText(quest(k, n)));
    for (const t of QUEST_TIMES) for (const n of [1, 3]) out.push(questText(quest('catchAtTime', n, { timeOfDay: t })));
    expect(out).toMatchSnapshot();
  });
  it('rewards', () => {
    const rewards = [
      { coins: 20, worms: 3 }, { coins: 1, worms: 1 }, { coins: 0, worms: 0 },
      ...['corn', 'maggots', 'strip', 'glow', 'worm', 'nope'].flatMap((id) => [{ coins: 20, worms: 3, bait: { id, n: 4 } }, { coins: 5, worms: 0, bait: { id, n: 1 } }, { coins: 0, worms: 2, bait: { id, n: 10 } }]),
    ];
    expect(rewards.map((r) => [rewardText(r), checklistRewardText(r)])).toMatchSnapshot();
  });
  it('weekly texts', () => {
    expect(WEEKLY_KINDS.flatMap((k) => [1, 2, 6, 35].map((n) => weeklyText({ kind: k, target: n, progress: 0, done: false, claimed: false, reward: { coins: 1, worms: 1 } })))).toMatchSnapshot();
  });
  it('gate texts: every gated item and an ungated one', () => {
    expect([...Object.keys(GEAR_GATES), 'bamboo'].map((id) => [id, gateText(id, newPlayer())])).toMatchSnapshot();
  });
  it('slot block reasons', () => {
    const p = newPlayer();
    const out: string[] = [];
    for (const place of [undefined, 'river-bend', 'old-quarry']) for (const b of bundlesOf(place)) b.slots.forEach((_, i) => out.push(`${b.id}/${i}: ${slotBlockReason(p, b.id, i)}`));
    expect(out).toMatchSnapshot();
  });
  it('compass lines', () => {
    const name = (id: string) => id;
    const rows: CompassRow[] = [];
    for (const status of ['done', 'locked', 'ready', 'tomorrow'] as const) for (const here of [true, false]) for (const cap of [1, 2, 3, 4, 5, 6]) {
      rows.push({ place: 'quiet-lake', status, chapterId: 'Q1', here, cap }, { place: 'old-quarry', status, chapterId: null, here, cap });
    }
    for (const id of Object.keys(EN_STRINGS).filter((k) => k.startsWith('compass.hint.')).map((k) => k.slice(13))) rows.push({ place: 'quiet-lake', status: 'locked', chapterId: id, here: true, cap: 2 });
    expect(rows.map((r) => compassLine(r, name))).toMatchSnapshot();
  });
});
