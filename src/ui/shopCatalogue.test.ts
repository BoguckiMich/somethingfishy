import { describe, expect, it } from 'vitest';
import { allCamp } from '../core/camp';
import { ALL_LOCATIONS } from '../core/data/locations';
import { withBundlesDone } from '../core/checklist/checklist';
import { newPlayer, type PlayerState } from '../core/inventory';
import { shopCatalogue, type ShopItem } from './shopCatalogue';

const PLACE_IDS = ALL_LOCATIONS.map((l) => l.id);
/** Every checklist bundle of every place finished: nothing is behind a gate. */
const unlocked = (p: PlayerState): PlayerState => PLACE_IDS.reduce((acc, id) => withBundlesDone(acc, 99, id), p);

const PLAYERS: Record<string, PlayerState> = {
  'a new player': newPlayer(),
  'a camp owner': { ...newPlayer(), camp: allCamp() },
  'everything unlocked': unlocked({ ...newPlayer(), camp: allCamp() }),
  'with the rods': unlocked({ ...newPlayer(), camp: allCamp(), rodId: 'carbon', spinRod: true }),
};
const items = (p: PlayerState, place: (typeof ALL_LOCATIONS)[number], today = '2027-02-01'): ShopItem[] => Object.values(shopCatalogue(p, place.shop, today)).flat().flatMap((s) => s.items);

describe.each(Object.entries(PLAYERS))('the shop shows %s only what it really sells', (_name, player) => {
  it.each(ALL_LOCATIONS.map((l) => [l.id, l] as const))('at %s', (_id, place) => {
    for (const item of items(player, place)) {
      expect(!!item.buy, `${item.id} has a price and a way to buy it, or neither`).toBe(item.price !== undefined);
      if (!item.buy || item.price === undefined) continue;
      const rich = item.buy({ ...player, coins: item.price });
      if (item.locked === undefined && item.blocked === undefined) {
        expect(rich.ok, `${item.id} can be bought`).toBe(true);
        expect(rich.state.coins, `${item.id} costs what the button says`).toBe(0);
        expect(item.buy({ ...player, coins: item.price - 1 }).ok, `${item.id} is not sold for less`).toBe(false);
      } else expect(rich.ok, `${item.id} is off: ${item.locked ?? item.blocked}`).toBe(false);
    }
  });
});

it('no item is shown twice in one shop', () => {
  for (const place of ALL_LOCATIONS) {
    const ids = items(PLAYERS['with the rods'], place).map((i) => i.id);
    expect(new Set(ids).size, place.id).toBe(ids.length);
  }
});

it('every item of the stock is on a shelf once everything is unlocked, except the tracks already climbed', () => {
  for (const place of ALL_LOCATIONS) {
    const shown = new Set(items(PLAYERS['everything unlocked'], place).map((i) => i.id));
    const { gear, ...rest } = place.shop;
    const lists = [...gear.filter((id) => !['carbon', 'fluoro', 'pro'].includes(id)), ...Object.values(rest).filter(Array.isArray).flat()] as string[];
    for (const id of lists) expect(shown.has(id), `${place.id}: ${id}`).toBe(true);
  }
});

it('the clothes hang in the shop locked until their first day', () => {
  const at = (today: string) => items(PLAYERS['a new player'], ALL_LOCATIONS[0], today).filter((i) => i.id === 'raincoat')[0];
  expect(at('2027-01-06').locked).toBeTruthy();
  expect(at('2027-01-07').locked).toBeUndefined();
});
