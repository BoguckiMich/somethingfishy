import { describe, expect, it } from 'vitest';
import { withBundlesDone } from './checklist/checklist';
import { speciesById } from './data/fish';
import { lengthForStar } from './data/stars';
import { newPlayer, sellAll, toBagFish, type BagFish, type PlayerState } from './inventory';
import { keeperReason, ordinaryValue, sellAllOrdinary } from './keepers';
import type { QuestsState } from './quests/quests';

const mk = (speciesId: string, lengthCm: number, perfect = false): BagFish => toBagFish({ speciesId, lengthCm, weightG: 100 }, undefined, perfect);
const small = (id: string): BagFish => mk(id, lengthForStar(speciesById(id)!, 'none'));
const gold = (id: string): BagFish => mk(id, lengthForStar(speciesById(id)!, 'gold'));
/** Every checklist bundle done, so nothing "fits" and only the star rules keep a fish. */
const closed = (bag: BagFish[]): PlayerState => withBundlesDone({ ...newPlayer(), coins: 5, bag }, 99);

describe('keepers', () => {
  it('a plain fish with no open slot is not a keeper', () => {
    const p = closed([small('perch')]);
    expect(keeperReason(p, p.bag[0])).toBeUndefined();
  });
  it('a fish that fits an open checklist slot is a keeper, until the slot is done', () => {
    const p = { ...newPlayer(), bag: [small('roach')] }; // Dawn Chorus wants a roach
    expect(keeperReason(p, p.bag[0])).toBe('checklist');
    expect(keeperReason(closed(p.bag), p.bag[0])).toBeUndefined();
  });
  it('gold-star and medal fish are keepers, a trophy and the legendary too', () => {
    const perfectGold = mk('perch', lengthForStar(speciesById('perch')!, 'gold'), true);
    const p = closed([gold('perch'), perfectGold, mk('goldenTench', 50), mk('ironjaw', 150)]);
    expect(p.bag.map((f) => keeperReason(p, f))).toEqual(['gold', 'medal', 'trophy', 'trophy']);
  });
  it('Sell all sells only the ordinary fish and keeps the rest', () => {
    const p = closed([small('perch'), gold('perch'), small('pike')]);
    const want = p.bag[0].price + p.bag[2].price;
    expect(ordinaryValue(p)).toBe(want);
    const r = sellAllOrdinary(p);
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(5 + want);
    expect(r.state.bag).toEqual([p.bag[1]]);
  });
  it('Sell all with only keepers (or nothing) fails and changes nothing', () => {
    const p = closed([gold('perch')]);
    const r = sellAllOrdinary(p);
    expect(r).toMatchObject({ ok: false, error: 'onlyKeepers' });
    expect(r.state).toBe(p);
    expect(sellAllOrdinary(closed([]))).toMatchObject({ ok: false, error: 'emptyBag' });
  });
  it('the sale counts for the sell-coins quests', () => {
    const base = closed([small('perch'), gold('perch')]);
    const price = base.bag[0].price;
    const quests: QuestsState = {
      date: '2026-11-29', rerollUsed: false,
      list: [{ kind: 'sellCoins', params: { target: price }, progress: 0, done: false, claimed: false, reward: { coins: 30, worms: 4 } }],
    };
    const r = sellAllOrdinary({ ...base, quests });
    expect(r.ok && r.state.quests!.list[0]).toMatchObject({ progress: price, done: true });
  });
  it('the old full-bag sell still empties everything (the economy sim uses it)', () => {
    expect(sellAll(closed([small('perch'), gold('perch')])).state.bag).toEqual([]);
  });
});
