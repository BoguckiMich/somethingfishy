import { describe, expect, it } from 'vitest';
import { addDanceItem, beginDance, buyDanceItem, danceAllowed, danceChoices, danceCount, danceStage, giveDanceKit, hasDanceKit, normalizeDanceKit } from './dance';
import { DANCE_ITEMS, DANCE_MAX, DANCE_TIMING } from './data/dance';
import { OLD_QUARRY_STOCK, QUIET_LAKE_STOCK, RIVER_BEND_STOCK, sold } from './data/shopStock';
import { WEATHER_IDS } from './data/weather';
import { newPlayer } from './inventory';
import { normalizeSave } from './save';

const rich = () => ({ ...newPlayer(), coins: 5000 });
const NOW = new Date(2026, 11, 7, 14, 20);

describe('the dance ingredients', () => {
  it('cost about 1,000 coins for one dance', () => {
    expect(DANCE_ITEMS.reduce((a, i) => a + i.price, 0)).toBe(1000);
  });

  it('are sold at every place', () => {
    for (const stock of [QUIET_LAKE_STOCK, RIVER_BEND_STOCK, OLD_QUARRY_STOCK]) for (const i of DANCE_ITEMS) expect(sold(stock, i.id)).toBe(true);
  });

  it('buying takes the coins and adds one', () => {
    const r = buyDanceItem(rich(), 'herbs');
    expect(r.ok).toBe(true);
    expect(r.state.coins).toBe(5000 - 300);
    expect(danceCount(r.state, 'herbs')).toBe(1);
  });

  it('cannot be bought without the coins, an unknown id or past the cap', () => {
    const poor = buyDanceItem({ ...newPlayer(), coins: 299 }, 'herbs');
    expect(poor).toMatchObject({ ok: false, error: 'needCoins', missing: 1 });
    expect(buyDanceItem(rich(), 'nope')).toMatchObject({ ok: false, error: 'notSold' });
    const full = addDanceItem(rich(), 'herbs', 500);
    expect(danceCount(full, 'herbs')).toBe(DANCE_MAX);
    expect(buyDanceItem(full, 'herbs')).toMatchObject({ ok: false, error: 'full' });
  });

  it('the kit needs one of each', () => {
    let p = newPlayer();
    expect(hasDanceKit(p)).toBe(false);
    p = addDanceItem(addDanceItem(p, 'herbs', 1), 'owlFeather', 1);
    expect(hasDanceKit(p)).toBe(false);
    expect(hasDanceKit(addDanceItem(p, 'pineResin', 1))).toBe(true);
    expect(hasDanceKit(giveDanceKit(newPlayer()))).toBe(true);
  });
});

describe('beginDance', () => {
  const kit = (n = 1) => giveDanceKit(newPlayer(), n);

  it('uses one of each and casts the spell until the end of the next hour', () => {
    const r = beginDance(kit(2), 'rain', 'sunny', NOW)!;
    expect(r.danceKit).toEqual({ herbs: 1, owlFeather: 1, pineResin: 1 });
    expect(r.weatherSpell).toEqual({ weather: 'rain', untilMs: new Date(2026, 11, 7, 16, 0).getTime() });
  });

  it('the last set empties the kit (no stray key)', () => {
    const r = beginDance(kit(), 'fog', 'sunny', NOW)!;
    expect('danceKit' in r).toBe(false);
    expect(hasDanceKit(r)).toBe(false);
  });

  it('dancing again replaces the spell', () => {
    const a = beginDance(kit(2), 'rain', 'sunny', NOW)!;
    const b = beginDance(a, 'windy', 'rain', new Date(2026, 11, 7, 14, 40))!;
    expect(b.weatherSpell?.weather).toBe('windy');
  });

  it('does nothing without the kit, for the weather already on, or for a junk weather', () => {
    expect(beginDance(newPlayer(), 'rain', 'sunny', NOW)).toBeUndefined();
    expect(beginDance(kit(), 'sunny', 'sunny', NOW)).toBeUndefined();
    expect(beginDance(kit(), 'snow' as never, 'sunny', NOW)).toBeUndefined();
  });

  it('works while no weather is known (an invalid date)', () => {
    expect(beginDance(kit(), 'fog', undefined, NOW)?.weatherSpell?.weather).toBe('fog');
  });
});

describe('the pick card and when it may open', () => {
  it('lists the five weathers with the current one marked', () => {
    const c = danceChoices('rain');
    expect(c.map((x) => x.id)).toEqual([...WEATHER_IDS]);
    expect(c.filter((x) => x.current).map((x) => x.id)).toEqual(['rain']);
    expect(danceChoices(undefined).some((x) => x.current)).toBe(false);
  });

  it('only while idle with nothing else up', () => {
    expect(danceAllowed('idle', false)).toBe(true);
    for (const k of ['casting', 'waiting', 'bite', 'fighting', 'caught', 'retrieving', 'spinning']) expect(danceAllowed(k, false)).toBe(false);
    expect(danceAllowed('idle', true)).toBe(false);
  });
});

describe('saving', () => {
  it('keeps the kit and the spell and drops junk', () => {
    const p = { ...giveDanceKit(newPlayer(), 3), weatherSpell: { weather: 'fog' as const, untilMs: NOW.getTime() + 1000 } };
    const back = normalizeSave({ version: 1, player: JSON.parse(JSON.stringify(p)) }).player;
    expect(back.danceKit).toEqual({ herbs: 3, owlFeather: 3, pineResin: 3 });
    expect(back.weatherSpell).toEqual(p.weatherSpell);
    const junk = normalizeSave({ version: 1, player: { ...newPlayer(), danceKit: { herbs: -2, owlFeather: 'x', pineResin: 1e9, nope: 4 }, weatherSpell: { weather: 'hail', untilMs: 5 } } }).player;
    expect(junk.danceKit).toEqual({ pineResin: DANCE_MAX });
    expect(junk.weatherSpell).toBeUndefined();
  });

  it('an old save reads as no ingredients and no spell', () => {
    const old = normalizeSave({ version: 1, player: newPlayer() }).player;
    expect(old.danceKit).toBeUndefined();
    expect(old.weatherSpell).toBeUndefined();
    expect(normalizeDanceKit(undefined)).toEqual({});
  });
});

describe('the choreography', () => {
  const fire = { x: 106, y: 497 };
  it('fades in and out and is full in the middle', () => {
    expect(danceStage(0, fire).alpha).toBe(0);
    expect(danceStage(DANCE_TIMING.totalMs / 2, fire).alpha).toBe(1);
    expect(danceStage(DANCE_TIMING.totalMs - 1, fire).alpha).toBeLessThan(0.05);
  });

  it('Pajkel circles the fire, in front of it and behind it', () => {
    const seen = new Set<boolean>();
    for (let t = 0; t < DANCE_TIMING.lapMs; t += 50) {
      const s = danceStage(t, fire);
      seen.add(s.paj.behind);
      expect(Math.abs(s.paj.x - fire.x)).toBeLessThanOrEqual(26.01);
      expect(s.paj.frame).toBeGreaterThanOrEqual(0);
      expect(s.paj.frame).toBeLessThan(4);
    }
    expect(seen).toEqual(new Set([true, false]));
  });

  it('there are two howls and a drum thump every half second', () => {
    const howls = new Set<number>();
    for (let t = 0; t < DANCE_TIMING.totalMs; t += 20) {
      const h = danceStage(t, fire).howl;
      if (h.index >= 0) howls.add(h.index);
    }
    expect(howls).toEqual(new Set([0, 1]));
    expect(danceStage(1499, fire).thump).toBe(2);
    expect(danceStage(1500, fire).thump).toBe(3);
  });
});
