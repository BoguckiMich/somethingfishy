import { describe, expect, it } from 'vitest';
import { NEW_GAME_CLOCK } from '../core/clock';
import { hasCamp } from '../core/camp';
import { pageMastery } from '../core/fishLog';
import { baitCount, newPlayer, type PlayerState } from '../core/inventory';
import { isSandbox } from '../core/save';
import { bedStatus, compostOf, gardenOf, gardenStockOf } from '../core/garden';
import { devPlayerSteps, devQuestSteps, devSeen, parseDevFlags, type DevEnv } from './devFlags';

const q = (s: string) => parseDevFlags(new URLSearchParams(s));
const ENV: DevEnv = { today: '2026-11-29', clock: NEW_GAME_CLOCK, locId: 'quiet-lake', handoff: false };
/** What the scene does: every step through setPlayer, skipping the ones with nothing to do. */
const apply = (s: string, p: PlayerState = newPlayer(), env: DevEnv = ENV): PlayerState => {
  const f = q(s);
  return [...devPlayerSteps(f, env), ...devQuestSteps(f, env.today)].reduce((acc, step) => step(acc) ?? acc, p);
};

describe('?tide (slice 51a)', () => {
  it('holds the tide at a valid state and ignores junk', () => {
    expect(q('tide=low').tide).toBe('low');
    expect(q('tide=rising').tide).toBe('rising');
    expect(q('tide=sideways').tide).toBeNull();
    expect(q('').tide).toBeNull();
  });
});

describe('parseDevFlags', () => {
  it('no params: everything off, not a sandbox', () => {
    const f = q('');
    expect(f.sandbox).toBe(false);
    expect([f.startHour, f.weather, f.place, f.coins, f.story, f.seen, f.rod, f.cl, f.cooking]).toEqual([null, null, undefined, undefined, null, null, undefined, null, null]);
    expect(f.debug).toBe('');
    expect(f.hints).toBe('all');
    expect(f.skipNameCard).toBe(false);
  });

  it('the sandbox rule: any parameter except ?skipnames and ?reset= makes the run a sandbox', () => {
    expect(q('skipnames').sandbox).toBe(false);
    expect(q('skipnames&reset=save').sandbox).toBe(false);
    expect(q('time=12&skipnames').sandbox).toBe(true);
    expect(q('coins=5').sandbox).toBe(true);
    expect(q('debug=shop').sandbox).toBe(true);
    for (const s of ['time=12', 'weather=rain', 'place=river-bend', 'camp=all', 'rod=carbon', 'foo=bar']) {
      expect(q(s).sandbox).toBe(isSandbox(s.split('&').map((x) => x.split('=')[0])));
      expect(q(s).sandbox).toBe(true);
    }
  });

  it('?time= gives a start hour only for 0 <= h < 24 and a non-empty value', () => {
    expect(q('time=22').startHour).toBe(22);
    expect(q('time=0').startHour).toBe(0);
    expect(q('time=24').startHour).toBeNull();
    expect(q('time=abc').startHour).toBeNull();
    expect(q('time=').startHour).toBeNull();
    expect([q('time=24').timeGiven, q('time=').timeGiven, q('').timeGiven]).toEqual([true, false, false]);
  });

  it('weather, place and tackle flags accept only known ids', () => {
    expect(q('weather=rain').weather).toBe('rain');
    expect(q('weather=snow').weather).toBeNull();
    expect(q('place=old-quarry').place).toBe('old-quarry');
    expect(q('place=mars').place).toBeUndefined();
    expect(q('rod=carbon').rod).toBe('carbon');
    expect(q('rod=gold').rod).toBeUndefined();
    expect(q('catch=line').catchStyle).toBe('line');
    expect(q('catch=line').plainLine).toBe(false);
    expect([q('catch=line0').catchStyle, q('catch=line0').plainLine]).toEqual(['line', true]);
    expect(q('catch=zzz').catchStyle).toBeNull();
    expect(q('treasure=1').treasure).toBe(true);
    expect(q('treasure=0').treasure).toBe(false);
    expect(q('').treasure).toBe(false);
    expect(q('species=legendary').species).toBe('pale');
    expect(q('species=perch').species).toBe('perch');
    expect(q('species=nothing').species).toBeUndefined();
  });

  it('numbers are floored and clamped: coins, worms, fossils, boxtier, shadows, dist', () => {
    expect(q('coins=12.9').coins).toBe(12);
    expect(q('coins=-5').coins).toBe(0);
    expect(q('coins=abc').coins).toBeUndefined();
    expect(q('worms=7').worms).toBe(7);
    expect(q('boxtier=9').boxtier).toBe(5);
    expect(q('boxtier=x').boxtier).toBe(0);
    expect(q('fossils=all').fossils).toBeGreaterThan(3);
    expect(q('fossils=2').fossils).toBe(2);
    expect(q('sticks=all').sticks).toBe(Infinity);
    expect(q('shadows=9&shadowFish=perch').shadows).toEqual({ n: 3, fish: 'perch' });
    expect(q('shadows=x').shadows).toBeNull();
    expect(q('dist=15').dist).toBe(15);
    expect(q('dist=0').dist).toBeNull();
    expect(q('aim=200').aim).toBe(200);
    expect(q('logcount=0').logcount).toBeUndefined();
    expect(q('logcount=4.7').logcount).toBe(4);
  });

  it('?fish= and ?diff= build the forced fish profile with the difficulty clamped', () => {
    expect(q('').fishOverride).toBeNull();
    expect(q('fish=darting&diff=0.8').fishOverride).toEqual({ pattern: 'darting', difficulty: 0.8 });
    expect(q('fish=bogus&diff=7').fishOverride).toEqual({ pattern: 'smooth', difficulty: 1 });
    expect(q('diff=abc').fishOverride).toEqual({ pattern: 'smooth', difficulty: 0.5 });
  });

  it('?debug= variants: moments, look, bedrest also owns the camp, fresh hints', () => {
    expect(q('debug=moment=duck').momentKind).toBe('duck');
    expect(q('debug=moment=nope').momentKind).toBeUndefined();
    expect(q('debug=look=left').lookOverride).toBe('left');
    expect(q('debug=look=up').lookOverride).toBeNull();
    expect(q('debug=bedrest').campAll).toBe(true);
    expect(q('camp=all').campAll).toBe(true);
    expect(q('debug=fresh').hints).toBe('fresh');
    expect(q('debug=fresh&casts=3').hints).toBe('fresh3');
    expect(q('debug=weatherline').weatherLine).toBe(true);
    expect(q('weather=fog').weatherLine).toBe(true);
    expect(q('time=12').weatherLine).toBe(false);
  });

  it('the name card is skipped by ?names, ?skipnames, ?debug and ?story', () => {
    for (const s of ['names=A,B,C', 'skipnames', 'debug=shop', 'story=Q1']) expect(q(s).skipNameCard).toBe(true);
    expect(q('time=12').skipNameCard).toBe(false);
  });

  it('parameters are read once: the same query gives equal plain data', () => {
    const s = 'time=22&camp=all&kitchen=1&cooking=both&skipnames&weather=rain&coins=40';
    const { raw: _a, ...a } = q(s);
    const { raw: _b, ...b } = q(s);
    expect(a).toEqual(b);
  });
});

describe('devPlayerSteps', () => {
  it('no flags changes nothing', () => {
    const p = newPlayer();
    expect(apply('time=12&skipnames', p)).toEqual(p);
  });

  it('?camp=all owns every camp item; ?kitchen=1 adds the grill, the smoker and salt', () => {
    const all = apply('camp=all');
    for (const id of ['tent', 'campfire', 'grill', 'smoker']) expect(hasCamp(all, id)).toBe(true);
    const k = apply('kitchen=1');
    expect([hasCamp(k, 'grill'), hasCamp(k, 'smoker'), hasCamp(k, 'tent')]).toEqual([true, true, false]);
    expect(k.spices?.salt).toBeGreaterThanOrEqual(5);
  });

  it('?glasshouse=1 owns the glasshouse with some stock; ?garden= presets every bed (and implies the glasshouse); ?debug=glasshouse owns it too', () => {
    const g = apply('glasshouse=1');
    expect(hasCamp(g, 'glasshouse')).toBe(true);
    expect([gardenStockOf(g, 'seeds'), gardenStockOf(g, 'fertiliser'), compostOf(g)]).toEqual([8, 3, 6]);
    expect(g.garden).toBeUndefined();
    for (const [flag, status] of [['ripe', 'ripe'], ['dry', 'dry'], ['empty', 'prep']] as const) {
      const p = apply(`garden=${flag}`);
      expect(hasCamp(p, 'glasshouse')).toBe(true);
      expect(gardenOf(p, 0).beds.every((b) => bedStatus(b) === status)).toBe(true);
    }
    expect(new Set(gardenOf(apply('garden=mixed'), 0).beds.map(bedStatus))).toEqual(new Set(['ripe', 'growing', 'dry', 'prep']));
    expect(hasCamp(apply('debug=glasshouse'), 'glasshouse')).toBe(true);
    expect(q('garden=nonsense').garden).toBeNull();
    expect(hasCamp(apply('camp=all'), 'glasshouse')).toBe(true);
  });

  it('?cooking=both starts the dishes and empties the bag', () => {
    const p = apply('cooking=both');
    expect(p.bag).toEqual([]);
    expect(hasCamp(p, 'grill') && hasCamp(p, 'smoker')).toBe(true);
    // the grill's perch has been on since 15 minutes before the clock, so only the two smoker jobs are still cooking
    expect(JSON.stringify(p.cooking)).toContain('eel');
    expect(JSON.stringify(p.cooking)).toContain('roach');
  });

  it('purse and gear: coins, worms, rod, line, reel, night kit, river and quarry gear', () => {
    const p = apply('coins=250&worms=3&rod=carbon&line=braided&reel=pro&kit=1&gear=float,lead,glasses,sinker');
    expect([p.coins, p.worms, p.rodId, p.lineId, p.reelId, p.nightKit]).toEqual([250, 3, 'carbon', 'braided', 'pro', true]);
    expect([p.riverFloat, p.riverLead, p.glasses, p.sinker]).toEqual([true, true, true, true]);
  });

  it('sea gear: ?gear=grip,spade and ?dig=1 (which also gives the spade); ?bait=lugworm gives 10', () => {
    const p = apply('gear=grip,spade');
    expect([p.gripLead, p.baitSpade]).toEqual([true, true]);
    expect(apply('dig=1').baitSpade).toBe(true);
    expect(apply('gear=grip').baitSpade).toBeUndefined();
    const l = apply('bait=lugworm');
    expect([l.baitId, l.baits?.lugworm]).toEqual(['lugworm', 10]);
  });

  it('?bait= chooses that bait and gives 10; ?baits=all gives 10 of every special bait', () => {
    const p = apply('bait=corn');
    expect(p.baitId).toBe('corn');
    expect(baitCount(p, 'corn')).toBe(10);
    const all = apply('baits=all');
    expect(baitCount(all, 'glow')).toBe(10);
  });

  it('?log= fills the fish log; ?perfect=1 gives them the medal; ?logcount=N sets every count', () => {
    expect(Object.keys(apply('log=all').log).length).toBeGreaterThan(10);
    expect(Object.keys(apply('debug=log').log).length).toBeGreaterThan(5);
    const lake = apply('log=lake');
    expect(Object.keys(lake.log).length).toBeGreaterThan(3);
    expect(Object.keys(lake.log).length).toBeLessThan(Object.keys(apply('log=all').log).length);
    const perfect = apply('log=all&perfect=1&logcount=7');
    expect(Object.values(perfect.log).every((e) => e.bestTier === 'medal' && e.count === 7)).toBe(true);
    // ?perfect=1 with an empty log has nothing to do
    expect(apply('perfect=1').log).toEqual({});
  });

  it('?mastered=all puts every pool species in the log at 25 catches and gold (slice 45)', () => {
    const p = apply('debug=log&mastered=all');
    expect(Object.values(p.log).filter((e) => e.count === 25 && e.bestTier === 'gold').length).toBeGreaterThanOrEqual(25);
    expect(pageMastery(p.log, 'quiet-lake').complete).toBe(true);
  });

  it('?trophies=all fills the board and the unique fish', () => {
    const p = apply('trophies=all');
    expect(Object.keys(p.trophies ?? {}).length).toBeGreaterThan(0);
    expect(p.log.pale).toBeDefined();
    expect(p.log.ironjaw).toBeDefined();
  });

  it('?seen= marks chapters seen; ?q4day=1 marks Q4; ?journal=all fills the whole story', () => {
    const seen = apply('seen=Q1-Q3');
    expect(Object.keys(seen.story?.done ?? {})).toEqual(['Q1', 'Q2', 'Q3']);
    expect(apply('q4day=1').story?.done?.Q4).toBe('2026-11-29');
    const j = apply('journal=all');
    expect(Object.keys(j.story?.done ?? {})).toHaveLength(24);
    expect(j.story?.pale).toBe(true);
  });

  it('devSeen dates the last N chapters today and the others long ago', () => {
    const s = devSeen({ done: {}, queue: [] } as never, 'Q1-Q3', 1, '2026-11-29');
    expect(s.done).toEqual({ Q1: '2026-10-01', Q2: '2026-10-02', Q3: '2026-11-29' });
  });

  it('?cl=all fixes the checklist of the place she starts at; a handoff ignores ?place=', () => {
    const lake = apply('cl=all');
    expect(lake.checklist).toBeDefined();
    const withPlace = apply('cl=done&place=river-bend');
    const handed = apply('cl=done&place=river-bend', newPlayer(), { ...ENV, handoff: true });
    expect(JSON.stringify(withPlace)).not.toEqual(JSON.stringify(handed));
  });

  it('?boxtier=N pretends yesterday was tier N; ?sticks, ?fossils, ?dishes, ?recipes fill their museums', () => {
    expect(apply('boxtier=3').daily).toEqual({ lastBoxDate: '2026-11-28', streakTier: 3 });
    expect((apply('sticks=2').sticks ?? []).length).toBe(2);
    expect((apply('fossils=3').fossils ?? []).length).toBe(3);
    expect(apply('dishes=4')).not.toEqual(newPlayer());
    expect(apply('recipes=all')).not.toEqual(newPlayer());
    expect(apply('spices=all').spices?.salt).toBeGreaterThan(0);
  });

  it('?lucky= and the spinning flags still work through the steps', () => {
    expect(apply('lucky=3').luckyStone).toBe(3);
    expect(apply('spinrod=1').spinRod).toBe(true);
    expect(apply('lure=spinner').spinRod).toBe(true);
  });

  it('?qdone and ?debug=weekly act once the quests exist', () => {
    const base = apply('time=12');
    const withQuests = { ...base, quests: { day: '2026-11-29', list: [{ id: 'a', params: { target: 3 }, progress: 0, done: false, claimed: false }, { id: 'b', params: { target: 2 }, progress: 0, done: false, claimed: false }] } } as unknown as PlayerState;
    const done = [...devQuestSteps(q('qdone=1'), ENV.today)].reduce((acc, step) => step(acc) ?? acc, withQuests);
    const list = (done.quests as unknown as { list: { done: boolean; claimed: boolean }[] }).list;
    expect([list[0].done, list[1].done]).toEqual([true, false]);
    const all = [...devQuestSteps(q('qdone=all'), ENV.today)].reduce((acc, step) => step(acc) ?? acc, withQuests);
    expect((all.quests as unknown as { list: { claimed: boolean }[] }).list.every((x) => x.claimed)).toBe(true);
    // with no quests yet, ?qdone has nothing to do (no step result)
    expect(devQuestSteps(q('qdone=1'), ENV.today)[0](newPlayer())).toBeUndefined();
    expect(apply('debug=weekly&wkind=fish').weekly).toBeDefined();
  });
});
