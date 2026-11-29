import { describe, expect, it } from 'vitest';
import { withBundlesDone } from './checklist/checklist';
import { BAGS, SHOP_BAG_IDS } from './data/bags';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { sold } from './data/shopStock';
import { gateText, gearUnlocked } from './gearGates';
import { addCatch, buyBag, newPlayer, type BagFish, type PlayerState } from './inventory';
import { ackBagWarning, bagIsFull, bagOf, bagSlotsOf, newBagWarning, nextBag, shouldWarnAtCast, syncBagWarning } from './bags';
import { normalizeSave } from './save';

const fish: BagFish = { speciesId: 'roach', lengthCm: 20, weightG: 100, price: 10 };
const bagOfN = (n: number, p: Partial<PlayerState> = {}): PlayerState => ({ ...newPlayer(), bag: Array.from({ length: n }, () => fish), ...p });
const rich = (p: Partial<PlayerState> = {}): PlayerState => ({ ...newPlayer(), coins: 100_000, ...p });

describe('bag tiers', () => {
  it('are 10, 14, 18 and 24 slots at 0, 400, 1200 and 3000 coins', () => {
    expect(BAGS.map((b) => [b.id, b.slots, b.price])).toEqual([['starter', 10, 0], ['canvas', 14, 400], ['wicker', 18, 1200], ['keepnet', 24, 3000]]);
    expect(SHOP_BAG_IDS).toEqual(['canvas', 'wicker', 'keepnet']);
  });
  it('a player with no bagId (or an unknown one) has the starter bag', () => {
    expect(bagSlotsOf(newPlayer())).toBe(10);
    expect(bagOf({ bagId: 'nope' }).id).toBe('starter');
    expect(bagSlotsOf({ bagId: 'keepnet' })).toBe(24);
    expect(nextBag(newPlayer())?.id).toBe('canvas');
    expect(nextBag({ bagId: 'keepnet' })).toBeUndefined();
  });
  it('are sold at every place', () => {
    for (const place of [QUIET_LAKE, RIVER_BEND, OLD_QUARRY]) for (const id of SHOP_BAG_IDS) expect(sold(place.shop, id)).toBe(true);
  });
  it('addCatch uses the owned size', () => {
    const hooked = { speciesId: 'roach', lengthCm: 30, weightG: 300 };
    expect(addCatch(bagOfN(10), hooked).result).toBe('bagFull');
    expect(addCatch(bagOfN(10, { bagId: 'canvas' }), hooked).result).toBe('added');
    expect(addCatch(bagOfN(14, { bagId: 'canvas' }), hooked).result).toBe('bagFull');
  });
});

describe('gates', () => {
  it('the canvas creel is open, the wicker creel waits for one lake bundle, the keep net for three', () => {
    expect(gearUnlocked('canvas', newPlayer())).toBe(true);
    expect(gearUnlocked('wicker', newPlayer())).toBe(false);
    expect(gearUnlocked('wicker', withBundlesDone(newPlayer(), 1))).toBe(true);
    expect(gearUnlocked('keepnet', withBundlesDone(newPlayer(), 2))).toBe(false);
    expect(gearUnlocked('keepnet', withBundlesDone(newPlayer(), 3))).toBe(true);
    expect(gateText('wicker', newPlayer())).toContain('Quiet Lake checklist');
  });
});

describe('buyBag', () => {
  const lake = QUIET_LAKE.shop;
  it('buys the canvas creel and replaces the starter bag, keeping the fish', () => {
    const r = buyBag(bagOfN(10, { coins: 450 }), 'canvas', lake);
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(50);
    expect(r.state.bagId).toBe('canvas');
    expect(r.state.bag).toHaveLength(10);
    expect(bagSlotsOf(r.state)).toBe(14);
  });
  it('needs the coins, saying how many are missing', () => {
    const r = buyBag({ ...newPlayer(), coins: 399 }, 'canvas', lake);
    expect(r).toMatchObject({ ok: false, error: 'needCoins', missing: 1 });
  });
  it('is locked behind the checklist bundles', () => {
    expect(buyBag({ ...rich(), bagId: 'canvas' }, 'wicker', lake)).toMatchObject({ ok: false, error: 'locked' });
    expect(buyBag({ ...withBundlesDone(rich(), 1), bagId: 'canvas' }, 'wicker', lake).state.bagId).toBe('wicker');
    expect(buyBag({ ...withBundlesDone(rich(), 2), bagId: 'wicker' }, 'keepnet', lake)).toMatchObject({ ok: false, error: 'locked' });
  });
  it('only the next bag up can be bought (in order, 2026-11-29); it replaces the smaller one; a smaller or the same one is owned', () => {
    const three = withBundlesDone(rich(), 3);
    expect(buyBag(three, 'keepnet', lake)).toMatchObject({ ok: false, error: 'locked' });
    expect(buyBag(three, 'wicker', lake)).toMatchObject({ ok: false, error: 'locked' });
    expect(buyBag({ ...three, bagId: 'canvas' }, 'keepnet', lake)).toMatchObject({ ok: false, error: 'locked' });
    expect(buyBag(three, 'canvas', lake).state.bagId).toBe('canvas');
    expect(buyBag({ ...three, bagId: 'wicker' }, 'keepnet', lake).state.coins).toBe(100_000 - 3000);
    expect(buyBag({ ...three, bagId: 'wicker' }, 'canvas', lake)).toMatchObject({ ok: false, error: 'owned' });
    expect(buyBag({ ...three, bagId: 'canvas' }, 'canvas', lake)).toMatchObject({ ok: false, error: 'owned' });
  });
  it('refuses an unknown id and the starter bag', () => {
    expect(buyBag(rich(), 'starter', lake)).toMatchObject({ ok: false, error: 'notSoldHere' });
    expect(buyBag(rich(), 'nope', lake)).toMatchObject({ ok: false, error: 'notSoldHere' });
  });
  it('works at the river too', () => {
    expect(buyBag(rich(), 'canvas', RIVER_BEND.shop).state.bagId).toBe('canvas');
  });
});

describe('save', () => {
  const many = (n: number) => Array.from({ length: n }, () => fish);
  it('keeps a known bagId and nothing for the starter, unknown or missing', () => {
    expect(normalizeSave({ player: { bagId: 'wicker' } }).player.bagId).toBe('wicker');
    expect('bagId' in normalizeSave({ player: { bagId: 'starter' } }).player).toBe(false);
    expect('bagId' in normalizeSave({ player: { bagId: 'nope' } }).player).toBe(false);
    expect('bagId' in normalizeSave({ player: {} }).player).toBe(false);
  });
  it('keeps the fish up to the owned size: a bag longer than that is cut', () => {
    expect(normalizeSave({ player: { bag: many(30) } }).player.bag).toHaveLength(10);
    expect(normalizeSave({ player: { bagId: 'canvas', bag: many(30) } }).player.bag).toHaveLength(14);
    expect(normalizeSave({ player: { bagId: 'keepnet', bag: many(30) } }).player.bag).toHaveLength(24);
    expect(normalizeSave({ player: { bagId: 'nope', bag: many(14) } }).player.bag).toHaveLength(10);
  });
});

describe('the full-bag warning at the cast', () => {
  const full = bagOfN(10);
  const room = bagOfN(9);
  const lake = 'quiet-lake';

  it('asks at the first press with a full bag, never with room', () => {
    expect(bagIsFull(full)).toBe(true);
    expect(shouldWarnAtCast(newBagWarning(lake), full, lake)).toBe(true);
    expect(shouldWarnAtCast(newBagWarning(lake), room, lake)).toBe(false);
  });
  it('stays quiet after "Fish anyway" while the bag stays full', () => {
    const w = ackBagWarning(lake);
    expect(shouldWarnAtCast(w, full, lake)).toBe(false);
    expect(syncBagWarning(w, full, lake)).toBe(w);
  });
  it('asks again once the bag has had room and filled up again', () => {
    let w = ackBagWarning(lake);
    w = syncBagWarning(w, room, lake); // sold a fish
    expect(w.acked).toBe(false);
    expect(shouldWarnAtCast(w, full, lake)).toBe(true);
  });
  it('asks again after a place change', () => {
    const w = ackBagWarning(lake);
    expect(shouldWarnAtCast(w, full, 'river-bend')).toBe(true);
    expect(syncBagWarning(w, full, 'river-bend')).toEqual({ acked: false, placeId: 'river-bend' });
  });
  it('follows the owned size: a bigger bag is not full at 10', () => {
    expect(shouldWarnAtCast(newBagWarning(lake), bagOfN(10, { bagId: 'canvas' }), lake)).toBe(false);
    expect(shouldWarnAtCast(newBagWarning(lake), bagOfN(14, { bagId: 'canvas' }), lake)).toBe(true);
  });
});
