import { describe, expect, it } from 'vitest';
import { claimedFish, fittingSlots, withBundlesDone } from './checklist/checklist';
import { SPECIES, isUnique, speciesById } from './data/fish';
import { lengthForStar } from './data/stars';
import { newPlayer, sellAll, toBagFish, type BagFish, type PlayerState } from './inventory';
import { cheapestSwappable, swapForCheapestOrdinary, keeperReason, ordinaryIndexes, ordinaryValue, sellAllOrdinary } from './keepers';
import type { QuestsState } from './quests/quests';

const mk = (speciesId: string, lengthCm: number, perfect = false): BagFish => toBagFish({ speciesId, lengthCm, weightG: 100 }, undefined, perfect);
const small = (id: string): BagFish => mk(id, lengthForStar(speciesById(id)!, 'none'));
const gold = (id: string): BagFish => mk(id, lengthForStar(speciesById(id)!, 'gold'));
/** Every checklist bundle done, so nothing "fits" and only the star rules keep a fish. */
const closed = (bag: BagFish[]): PlayerState => withBundlesDone({ ...newPlayer(), coins: 5, bag }, 99);

describe('keepers: one fish per open slot', () => {
  it('four roach for one roach slot: exactly one keeper, Sell all sells the rest', () => {
    const p = { ...newPlayer(), bag: [small('roach'), small('roach'), small('roach'), small('roach')] };
    const slots = p.bag.filter((f) => keeperReason(p, f) === 'checklist').length;
    expect(slots).toBe(1);
    expect(ordinaryIndexes(p)).toHaveLength(3);
    expect(sellAllOrdinary(p).ok).toBe(true);
  });
  const multi = SPECIES.find((sp) => !isUnique(sp) && fittingSlots(newPlayer(), small(sp.id)).length >= 2);
  it('a fish that fits two slots counts once; two such fish fill both', () => {
    expect(multi).toBeDefined();
    const one = { ...newPlayer(), bag: [small(multi!.id)] };
    expect(one.bag.filter((f) => keeperReason(one, f) === 'checklist')).toHaveLength(1);
    expect(claimedFish(one).size).toBe(1);
    const two = { ...newPlayer(), bag: [small(multi!.id), small(multi!.id), small(multi!.id)] };
    const n = fittingSlots(two, two.bag[0]).length;
    expect(two.bag.filter((f) => keeperReason(two, f) === 'checklist')).toHaveLength(Math.min(3, n));
  });
});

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
  it('a trophy and the legendary are keepers; gold-star and medal fish are not (2026-12-07)', () => {
    const perfectGold = mk('perch', lengthForStar(speciesById('perch')!, 'gold'), true);
    const p = closed([gold('perch'), perfectGold, mk('goldenTench', 50), mk('ironjaw', 150)]);
    expect(p.bag.map((f) => keeperReason(p, f))).toEqual([undefined, undefined, 'trophy', 'trophy']);
  });
  it('Sell all sells gold fish with the ordinary ones and keeps the trophies', () => {
    const p = closed([small('perch'), gold('perch'), mk('goldenTench', 50), small('pike')]);
    const want = p.bag[0].price + p.bag[1].price + p.bag[3].price;
    expect(ordinaryValue(p)).toBe(want);
    const r = sellAllOrdinary(p);
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(5 + want);
    expect(r.state.bag).toEqual([p.bag[2]]);
  });
  it('Sell all with only keepers (or nothing) fails and changes nothing', () => {
    const p = closed([mk('goldenTench', 50)]);
    const r = sellAllOrdinary(p);
    expect(r).toMatchObject({ ok: false, error: 'onlyKeepers' });
    expect(r.state).toBe(p);
    expect(sellAllOrdinary(closed([]))).toMatchObject({ ok: false, error: 'emptyBag' });
  });
  it('the sale counts for the sell-coins quests', () => {
    const base = closed([small('perch'), mk('goldenTench', 50)]);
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

describe('the bag-full swap', () => {
  it('gives up the cheapest ordinary fish, not a cheaper keeper', () => {
    const p = closed([mk('goldenTench', 50), small('pike'), small('perch')]);
    const cheapGold = { ...p.bag[0], price: 1 };
    const q = { ...p, bag: [cheapGold, p.bag[1], p.bag[2]] };
    const r = cheapestSwappable(q);
    expect(r.keeper).toBe(false);
    expect(q.bag[r.index]).not.toBe(cheapGold);
    const s = swapForCheapestOrdinary(q, small('roach'));
    expect(s.state.bag).toContain(cheapGold);
    expect(s.state.bag).toHaveLength(3);
  });
  it('falls back to the cheapest keeper, and says so, when every fish is a keeper', () => {
    const p = closed([mk('goldenTench', 50), mk('ironjaw', 150)]);
    const r = cheapestSwappable(p);
    expect(r.keeper).toBe(true);
    expect(p.bag[r.index].price).toBe(Math.min(p.bag[0].price, p.bag[1].price));
  });
});
