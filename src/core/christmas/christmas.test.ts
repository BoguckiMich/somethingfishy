import { describe, expect, it } from 'vitest';
import { fishOfTheDay } from '../daily/fotd';
import { newPlayer, type PlayerState } from '../inventory';
import { RODS } from '../data/rods';
import { normalizeSave } from '../save';
import { DOORS, REPEAT_COINS, calendarUp, doorStates, doorsReady, openDoor } from './advent';
import { BDAY, blowOut, candlesLit, startBirthday, tickBirthday, type BdayRun } from './birthdayRun';
import { fireworksPlan, showLengthMs } from './fireworks';
import { ADVENT_ITEM_IDS, CLOTHES, CLOTHES_FROM, ITEM_IDS, itemById } from './items';
import { birthdayDue, fireworksDue, markBirthday, markFireworks } from './moments';
import { adventDay, birthdayOn, crossedNewYear, inSeason, isChristmasEve, seasonYear, snowfall } from './season';
import { buyClothes, christmasOf, giveItem, isOwned, isWorn, normalizeChristmas, ownEverything, setWorn } from './state';

const p0 = newPlayer();

describe('season', () => {
  it('runs Dec 1 to Jan 6', () => {
    expect(inSeason('2026-11-30')).toBe(false);
    expect(inSeason('2026-12-01')).toBe(true);
    expect(inSeason('2027-01-06')).toBe(true);
    expect(inSeason('2027-01-07')).toBe(false);
    expect(inSeason('nonsense')).toBe(false);
  });
  it('belongs to the December year', () => {
    expect(seasonYear('2027-01-03')).toBe(2026);
    expect(seasonYear('2026-12-10')).toBe(2026);
    expect(seasonYear('2026-07-10')).toBe(0);
  });
  it('knows the advent day, the eve, the birthdays and the midnight', () => {
    expect(adventDay('2026-12-09')).toBe(9);
    expect(adventDay('2026-12-24')).toBe(24);
    expect(adventDay('2026-12-25')).toBe(24);
    expect(adventDay('2027-01-06')).toBe(24);
    expect(adventDay('2027-01-07')).toBe(0);
    expect(adventDay('2026-11-30')).toBe(0);
    expect(isChristmasEve('2026-12-24')).toBe(true);
    expect(birthdayOn('2026-12-30')).toBe('alex');
    expect(birthdayOn('2027-01-01')).toBe('pajkel');
    expect(birthdayOn('2026-12-31')).toBeNull();
    expect(crossedNewYear('2026-12-31', '2027-01-01')).toBe(true);
    expect(crossedNewYear('2026-12-30', '2026-12-31')).toBe(false);
  });
  it('snowfall stays in 0..1 and comes in gentle spells', () => {
    let some = 0;
    for (let ms = 0; ms < 400000; ms += 500) {
      const a = snowfall(ms, false);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(0.55 + 1e-9);
      if (a > 0.05) some++;
    }
    expect(some).toBeGreaterThan(0);
    expect(snowfall(1000, true)).toBe(1);
  });
});

describe('advent calendar', () => {
  it('has 24 doors and door 24 is the camp lights', () => {
    expect(DOORS).toHaveLength(24);
    expect(DOORS[23]).toEqual({ kind: 'item', id: 'campLights' });
    for (const d of DOORS) if (d.kind === 'item') expect(itemById(d.id)).toBeDefined();
  });
  it('opens only doors up to today, once each', () => {
    expect(openDoor(p0, '2026-12-05', 6)).toBeNull();
    expect(openDoor(p0, '2026-11-30', 1)).toBeNull();
    expect(openDoor(p0, '2027-01-07', 1)).toBeNull();
    const r = openDoor(p0, '2026-12-05', 1)!;
    expect(r.gift).toEqual({ kind: 'item', id: 'santaHat' });
    expect(isOwned(r.player, 'santaHat')).toBe(true);
    expect(isWorn(r.player, 'santaHat')).toBe(true);
    expect(openDoor(r.player, '2026-12-05', 1)).toBeNull();
  });
  it('lets missed doors be opened later', () => {
    const states = doorStates(p0, '2026-12-05');
    expect(states.slice(0, 5)).toEqual(Array(5).fill('ready'));
    expect(states[5]).toBe('locked');
    expect(doorsReady(p0, '2026-12-05')).toBe(5);
    const r = openDoor(p0, '2026-12-20', 3)!;
    expect(r.gift).toEqual({ kind: 'item', id: 'antlers' });
  });
  it('keeps missed doors open until Jan 6, in the same season', () => {
    const r = openDoor(p0, '2026-12-25', 24)!;
    expect(r.gift).toEqual({ kind: 'item', id: 'campLights' });
    expect(openDoor(r.player, '2027-01-06', 24)).toBeNull();
    expect(doorsReady(r.player, '2027-01-06')).toBe(23);
    expect(openDoor(r.player, '2027-01-06', 1)).not.toBeNull();
  });
  it('leaves the crate after Christmas Eve once every door is open', () => {
    let p = p0;
    for (let n = 1; n <= 23; n++) p = openDoor(p, '2026-12-24', n)!.player;
    expect(calendarUp(p, '2026-12-25')).toBe(true);
    p = openDoor(p, '2026-12-25', 24)!.player;
    expect(calendarUp(p, '2026-12-24')).toBe(true);
    expect(calendarUp(p, '2026-12-25')).toBe(false);
    expect(calendarUp(p0, '2027-01-06')).toBe(true);
    expect(calendarUp(p0, '2027-01-07')).toBe(false);
    expect(calendarUp(p0, '2026-11-30')).toBe(false);
  });
  it('gives coins for a cosmetic already owned', () => {
    const owned = giveItem(p0, 'santaHat');
    const r = openDoor(owned, '2026-12-05', 1)!;
    expect(r.repeat).toBe(true);
    expect(r.gift).toEqual({ kind: 'coins', n: REPEAT_COINS });
    expect(r.player.coins).toBe(owned.coins + REPEAT_COINS);
  });
  it('keeps each year apart', () => {
    const r = openDoor(p0, '2026-12-05', 1)!;
    const next = openDoor({ ...r.player, xmas: { ...christmasOf(r.player), owned: [], worn: [] } }, '2027-12-05', 1);
    expect(next).not.toBeNull();
  });
});

describe('wardrobe state', () => {
  it('wears, takes off and keeps one hat per slot', () => {
    let p = giveItem(giveItem(p0, 'santaHat'), 'partyAlex');
    expect(isWorn(p, 'partyAlex')).toBe(true);
    expect(isWorn(p, 'santaHat')).toBe(false);
    p = setWorn(p, 'santaHat', true);
    expect(isWorn(p, 'partyAlex')).toBe(false);
    p = setWorn(p, 'santaHat', false);
    expect(isWorn(p, 'santaHat')).toBe(false);
    expect(isOwned(p, 'santaHat')).toBe(true);
    expect(isWorn(setWorn(p0, 'sweater', true), 'sweater')).toBe(false); // not owned
  });
  it('normalizes junk', () => {
    const s = normalizeChristmas({ owned: ['santaHat', 'nope', 7], worn: ['santaHat', 'tree'], doors: { '2026': [3, 3, 99, 'x'] }, birthdays: ['alex-2026', 4], fireworks: 'a' });
    expect(s.owned).toEqual(['santaHat']);
    expect(s.worn).toEqual(['santaHat']);
    expect(s.doors['2026']).toEqual([3]);
    expect(s.birthdays).toEqual(['alex-2026']);
    expect(s.fireworks).toBe(0);
    expect(normalizeChristmas(undefined).owned).toEqual([]);
  });
  it('ownEverything owns all items and opens all doors', () => {
    const p = ownEverything(p0, 2026);
    for (const id of ITEM_IDS) expect(isOwned(p, id)).toBe(true);
    expect(christmasOf(p).doors['2026']).toHaveLength(24);
  });
  it('is saved and reloaded, and left out when empty', () => {
    const p: PlayerState = giveItem(p0, 'tree');
    const back = normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: p, clock: { day: 1, minute: 720 } })));
    expect(isOwned(back.player, 'tree')).toBe(true);
    const plain = normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: p0, clock: { day: 1, minute: 720 } })));
    expect('xmas' in plain.player).toBe(false);
  });
});

describe('moments', () => {
  it('plays a birthday once per date per year and gives the party hat unworn', () => {
    expect(birthdayDue(p0, '2026-12-30')).toBe('alex');
    expect(birthdayDue(p0, '2026-12-29')).toBeNull();
    const p = markBirthday(p0, 'alex', '2026-12-30');
    expect(birthdayDue(p, '2026-12-30')).toBeNull();
    expect(birthdayDue(p, '2027-12-30')).toBe('alex');
    expect(isOwned(p, 'partyAlex')).toBe(true);
    expect(isWorn(p, 'partyAlex')).toBe(false);
    expect(birthdayDue(p, '2027-01-01')).toBe('pajkel');
  });
  it('fireworks: midnight when open across it, a burst on the first Jan 1 open', () => {
    expect(fireworksDue(p0, '2026-12-31', '2027-01-01')).toBe('midnight');
    expect(fireworksDue(p0, null, '2027-01-01')).toBe('burst');
    expect(fireworksDue(markFireworks(p0, '2027-01-01'), null, '2027-01-01')).toBeNull();
    expect(fireworksDue(p0, null, '2026-12-31')).toBeNull();
  });
});

describe('birthday run', () => {
  it('goes arrive, wait for the breath, cake, leave, done', () => {
    let { run } = startBirthday('pajkel');
    expect(run.phase).toBe('arrive');
    const seen: string[] = [];
    const step = (dt: number) => {
      const r = tickBirthday(run, dt);
      run = r.run;
      seen.push(...r.beats);
    };
    step(BDAY.arriveMs + 10);
    expect(run.phase).toBe('wait');
    expect(candlesLit(run)).toBe(true);
    const b = blowOut(run);
    run = b.run as BdayRun;
    expect(candlesLit(run)).toBe(false);
    for (let i = 0; i < 40 && run.phase !== 'done'; i++) step(500);
    expect(run.phase).toBe('done');
    expect(seen).toContain('slice');
    expect(seen).toContain('done');
  });
  it('blows out by itself when nobody taps', () => {
    let { run } = startBirthday('alex');
    for (let i = 0; i < 400 && run.phase === 'arrive'; i++) run = tickBirthday(run, 500).run;
    for (let i = 0; i < 400 && run.phase === 'wait'; i++) run = tickBirthday(run, 500).run;
    expect(run.phase).not.toBe('wait');
  });
});

describe('fireworks plan', () => {
  it('is fixed and the midnight show is longer than the burst', () => {
    expect(fireworksPlan('midnight')).toEqual(fireworksPlan('midnight'));
    expect(showLengthMs('midnight')).toBeGreaterThan(showLengthMs('burst'));
    expect(fireworksPlan('burst').length).toBeGreaterThan(0);
  });
});

describe('Dec 24 fish of the day', () => {
  it('is the carp when the rod reaches it', () => {
    const carbon = { ...p0, rodId: RODS[RODS.length - 1].id };
    expect(fishOfTheDay('2026-12-24', carbon)?.id).toBe('carp');
    expect(fishOfTheDay('2026-12-23', carbon)?.id).toBeDefined();
  });
});

describe('clothes for the whole year', () => {
  const rich = { ...newPlayer(), coins: 1000 };

  it('are bought once, from the day after the season, for their price', () => {
    expect(CLOTHES_FROM).toBe('2027-01-07');
    expect(inSeason('2027-01-06')).toBe(true);
    expect(buyClothes(rich, 'strawHat', '2027-01-06').ok).toBe(false);
    const r = buyClothes(rich, 'strawHat', CLOTHES_FROM);
    expect(r).toMatchObject({ ok: true, state: { coins: 700 } });
    expect(isWorn(r.state, 'strawHat')).toBe(true);
    expect(buyClothes(r.state, 'strawHat', CLOTHES_FROM).ok).toBe(false);
    expect(buyClothes({ ...rich, coins: 299 }, 'strawHat', CLOTHES_FROM).ok).toBe(false);
    expect(buyClothes(rich, 'santaHat', CLOTHES_FROM).ok).toBe(false); // found, never sold
    expect(buyClothes(rich, 'strawHat', '2027-12-10').ok).toBe(true); // next Christmas too
  });

  it('take the place of the Christmas ones, which stay in the wardrobe and can be put back on', () => {
    const p = buyClothes(giveItem(giveItem(rich, 'santaHat'), 'scarf'), 'beret', CLOTHES_FROM).state;
    expect([isWorn(p, 'beret'), isWorn(p, 'santaHat'), isOwned(p, 'santaHat'), isWorn(p, 'scarf')]).toEqual([true, false, true, true]);
    const back = setWorn(p, 'santaHat', true);
    expect([isWorn(back, 'beret'), isWorn(back, 'santaHat')]).toEqual([false, true]);
    expect(normalizeChristmas(JSON.parse(JSON.stringify(christmasOf(back))))).toEqual(christmasOf(back));
  });

  it('never come out of the advent calendar', () => {
    for (const c of CLOTHES) expect(ADVENT_ITEM_IDS).not.toContain(c.id);
  });
});
