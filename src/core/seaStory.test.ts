import { describe, expect, it } from 'vitest';
import { ALL_BUNDLES, CHECKLIST, QUARRY_CHECKLIST, RIVER_CHECKLIST, SEA_CHECKLIST, checklistFor } from './data/checklist';
import { speciesById } from './data/fish';
import { CHAPTERS, JOURNAL, STORY_LINES, STORY_TUNING } from './data/story';
import { MOMENTS, MOMENT_POOLS, ROCK_POOL_TUNING, SEA_KINDS } from './data/moments';
import { SEA_PIER, locationById } from './data/locations';
import { newPlayer, toBagFish, type BagFish, type PlayerState } from './inventory';
import {
  allButPetrol, allDone, bundleDone, canFill, checklistOf, fits, fittingSlots, giveFish, payCoins, showFind, slotBlockReason, withBundlesDone,
} from './checklist/checklist';
import { isUncanny, momentsAt, newScheduler, nudgeForLowTide, pickMoment } from './moments/moments';
import { findRockPool, rockPoolsOf } from './rockPools';
import { seededRng } from './random';
import { normalizeSave } from './save';
import { TIDE_STATES, tideAt, type TideState } from './tide';
import { compassLine, storyCompass } from './story/compass';
import {
  journalChapterCount, journalEntries, journalTotal, markSeen, newStory, normalizeMilestones, recordSeaCatch, recordSeaVisit, seaChecklistDone, storyMilestones, todaysChapter,
} from './story/story';

const SEA = 'sea-pier';
const D1 = '2026-12-10';
const D2 = '2026-12-11';
const D3 = '2026-12-12';
const hooked = (speciesId: string, lengthCm = 30) => ({ speciesId, lengthCm, weightG: 300 });
const withBag = (bag: BagFish[], extra: Partial<PlayerState> = {}): PlayerState => ({ ...newPlayer(), bag, ...extra });
const seaFish = (id: string, tide: TideState | undefined, extra: Partial<BagFish> = {}): BagFish => ({ ...toBagFish(hooked(id), undefined, false, 720, { place: SEA, tide }), ...extra });
const gold = (id: string, place: string): BagFish => {
  const sp = speciesById(id)!;
  return toBagFish(hooked(id, sp.lengthCm[1]), undefined, true, 720, { place, tide: 'high' });
};

describe('the sea checklist "In Waves" data', () => {
  it('has the six bundles of SEA_PIER.md section 8 and is the sea place checklist', () => {
    expect(SEA_CHECKLIST.map((b) => b.id)).toEqual(['tide-table', 'gull-tax', 'lighthouse-oil', 'every-bottle', 'deep-water', 'rock-pools']);
    expect(checklistFor(SEA).title).toBe('In Waves');
    expect(checklistFor(SEA).bundles).toBe(SEA_CHECKLIST);
    expect(new Set(ALL_BUNDLES.map((b) => b.id)).size).toBe(CHECKLIST.length + RIVER_CHECKLIST.length + QUARRY_CHECKLIST.length + SEA_CHECKLIST.length);
    expect(locationById(SEA).checklistId).toBe(SEA);
  });
  it('wants 2 herring, cod and conger, 2500 coins and a gold fish from each of the four places', () => {
    const by = (id: string) => SEA_CHECKLIST.find((b) => b.id === id)!;
    expect(by('gull-tax').slots).toEqual([{ kind: 'species', id: 'herring' }, { kind: 'species', id: 'herring' }]);
    expect(by('deep-water').slots).toEqual([{ kind: 'species', id: 'cod' }, { kind: 'species', id: 'conger' }]);
    expect(by('lighthouse-oil').slots).toEqual([{ kind: 'coins', amount: 2500 }]);
    expect(by('every-bottle').slots.map((s) => (s.kind === 'starAt' ? s.place : ''))).toEqual(['quiet-lake', 'river-bend', 'old-quarry', 'sea-pier']);
    expect(by('rock-pools').slots.map((s) => s.kind)).toEqual(['pool', 'pool', 'pool']);
  });
  it('the other places keep their own checklists untouched', () => {
    expect(checklistFor('quiet-lake').bundles).toBe(CHECKLIST);
    expect(checklistFor('river-bend').bundles).toBe(RIVER_CHECKLIST);
    expect(checklistFor('old-quarry').bundles).toBe(QUARRY_CHECKLIST);
    expect(CHECKLIST).toHaveLength(6);
    expect(RIVER_CHECKLIST).toHaveLength(6);
    expect(QUARRY_CHECKLIST).toHaveLength(6);
  });
});

describe('sea catches and their tags', () => {
  it('a sea catch carries the sea mark and the tide state; no other place does', () => {
    for (const t of TIDE_STATES) expect(toBagFish(hooked('cod'), undefined, false, 720, { place: SEA, tide: t })).toMatchObject({ sea: true, tide: t });
    for (const place of ['quiet-lake', 'river-bend', 'old-quarry']) {
      const f = toBagFish(hooked('perch'), undefined, false, 720, { place, tide: 'high' });
      expect(f.sea).toBeUndefined();
      expect(f.tide).toBeUndefined();
    }
    expect(toBagFish(hooked('perch'))).toEqual(expect.not.objectContaining({ sea: true }));
  });
  it('survives a save and drops a tide on a fish that is not from the sea', () => {
    const p = withBag([seaFish('herring', 'low'), { ...seaFish('perch', undefined), tide: 'low' } as BagFish]);
    const back = normalizeSave({ version: 1, player: JSON.parse(JSON.stringify(p)), clock: { day: 1, minute: 600 } });
    expect(back?.player.bag[0]).toMatchObject({ sea: true, tide: 'low' });
    const garbage = normalizeSave({ version: 1, player: JSON.parse(JSON.stringify({ ...p, bag: [{ ...p.bag[0], tide: 'sideways' }, { ...p.bag[0], sea: undefined }] })), clock: { day: 1, minute: 600 } });
    expect(garbage?.player.bag[0].tide).toBeUndefined();
    expect(garbage?.player.bag[1].tide).toBeUndefined();
  });
});

describe('Tide Table: three different tide states', () => {
  const slots = SEA_CHECKLIST.find((b) => b.id === 'tide-table')!.slots;
  it('a rising, a high and a falling-or-low catch fill the three slots, and only those', () => {
    expect(slots.map((s) => fits(s, seaFish('cod', 'rising')))).toEqual([true, false, false]);
    expect(slots.map((s) => fits(s, seaFish('cod', 'high')))).toEqual([false, true, false]);
    expect(slots.map((s) => fits(s, seaFish('cod', 'falling')))).toEqual([false, false, true]);
    expect(slots.map((s) => fits(s, seaFish('cod', 'low')))).toEqual([false, false, true]);
  });
  it('a fish without a tide (or from another place) fills none', () => {
    expect(slots.some((s) => fits(s, seaFish('cod', undefined)))).toBe(false);
    expect(slots.some((s) => fits(s, toBagFish(hooked('perch'), undefined, false, 720, { place: 'quiet-lake', tide: 'rising' })))).toBe(false);
  });
  it('three catches in three states finish the bundle and pay it; the same state three times cannot', () => {
    let p = withBag([seaFish('cod', 'rising'), seaFish('herring', 'high'), seaFish('conger', 'low')]);
    for (let i = 0; i < 3; i++) {
      const r = giveFish(p, 'tide-table', i);
      expect(r.ok).toBe(true);
      p = r.player;
    }
    expect(bundleDone(p, 'tide-table')).toBe(true);
    expect(p.coins).toBe(200);
    const same = withBag([seaFish('cod', 'high'), seaFish('cod', 'high'), seaFish('cod', 'high')]);
    expect([0, 1, 2].map((i) => canFill(same, 'tide-table', i))).toEqual([false, true, false]);
  });
});

describe('Every Bottle Ends Here: a gold fish from each place', () => {
  const slots = SEA_CHECKLIST.find((b) => b.id === 'every-bottle')!.slots;
  it('each slot takes a gold fish of its own place only', () => {
    const lake = gold('carp', 'quiet-lake');
    const river = gold('trout', 'river-bend');
    const quarry = gold('whitefish', 'old-quarry');
    const sea = gold('seabass', SEA);
    expect(slots.map((s) => fits(s, lake))).toEqual([true, false, false, false]);
    expect(slots.map((s) => fits(s, river))).toEqual([false, true, false, false]);
    expect(slots.map((s) => fits(s, quarry))).toEqual([false, false, true, false]);
    expect(slots.map((s) => fits(s, sea))).toEqual([false, false, false, true]);
  });
  it('a small fish does not count, and the four hand-ins finish the bundle', () => {
    expect(slots.some((s) => fits(s, toBagFish(hooked('carp', speciesById('carp')!.lengthCm[0]), undefined, false, 720, { place: 'quiet-lake' })))).toBe(false);
    let p = withBag([gold('carp', 'quiet-lake'), gold('trout', 'river-bend'), gold('whitefish', 'old-quarry'), gold('seabass', SEA)]);
    for (let i = 0; i < 4; i++) p = giveFish(p, 'every-bottle', i).player;
    expect(bundleDone(p, 'every-bottle')).toBe(true);
    expect(p.bag).toHaveLength(0);
  });
});

describe('Rock Pools: finds tapped at low tide', () => {
  it('a find is counted and pays a few coins', () => {
    const r = findRockPool(newPlayer(), seededRng(3));
    expect(rockPoolsOf(r.player)).toBe(1);
    expect(r.coins).toBeGreaterThanOrEqual(ROCK_POOL_TUNING.coins.min);
    expect(r.coins).toBeLessThanOrEqual(ROCK_POOL_TUNING.coins.max);
    expect(r.player.coins).toBe(r.coins);
    expect(rockPoolsOf(newPlayer())).toBe(0);
  });
  it('each find shows once: three finds fill the three slots, a fish never does', () => {
    let p = newPlayer();
    expect(canFill(p, 'rock-pools', 0)).toBe(false);
    expect(slotBlockReason(p, 'rock-pools', 0)).toBeDefined();
    expect(giveFish(withBag([seaFish('herring', 'low')]), 'rock-pools', 0).ok).toBe(false);
    p = findRockPool(p, seededRng(1)).player;
    expect(canFill(p, 'rock-pools', 0)).toBe(true);
    p = showFind(p, 'rock-pools', 0).player;
    expect(canFill(p, 'rock-pools', 1)).toBe(false); // one find, one slot
    p = findRockPool(findRockPool(p, seededRng(2)).player, seededRng(3)).player;
    p = showFind(showFind(p, 'rock-pools', 1).player, 'rock-pools', 2).player;
    expect(bundleDone(p, 'rock-pools')).toBe(true);
    expect(p.worms).toBeGreaterThanOrEqual(10);
  });
  it('the counter survives a save', () => {
    const p = { ...newPlayer(), rockPools: 2 };
    expect(normalizeSave({ version: 1, player: JSON.parse(JSON.stringify(p)), clock: { day: 1, minute: 600 } })?.player.rockPools).toBe(2);
    expect(normalizeSave({ version: 1, player: { ...p, rockPools: -4 }, clock: { day: 1, minute: 600 } })?.player.rockPools).toBeUndefined();
  });
});

describe('checklist odds and ends at the sea', () => {
  it('Lighthouse Oil is paid in coins; ?bundles=N and ?cl= use the sea checklist', () => {
    expect(payCoins({ ...newPlayer(), coins: 2400 }, 'lighthouse-oil', 0).ok).toBe(false);
    const paid = payCoins({ ...newPlayer(), coins: 2500 }, 'lighthouse-oil', 0);
    expect(paid.ok && bundleDone(paid.player, 'lighthouse-oil')).toBe(true);
    expect(SEA_CHECKLIST.filter((b) => bundleDone(withBundlesDone(newPlayer(), 2, SEA), b.id)).map((b) => b.id)).toEqual(['tide-table', 'gull-tax']);
    const all = allButPetrol(newPlayer(), false, SEA);
    expect(bundleDone(all, 'lighthouse-oil')).toBe(false);
    expect(allDone(allButPetrol(newPlayer(), true, SEA), SEA)).toBe(true);
    expect(seaChecklistDone(allButPetrol(newPlayer(), true, SEA))).toBe(true);
    expect(seaChecklistDone(all)).toBe(false);
  });
  it("a catch is checked against the place's own checklist only", () => {
    const herring = seaFish('herring', 'rising');
    expect(fittingSlots(newPlayer(), herring, SEA).length).toBeGreaterThan(0);
    expect(fittingSlots(newPlayer(), herring, 'quiet-lake').some((s) => s.bundleId === 'gull-tax')).toBe(false);
    expect(Object.keys(checklistOf(newPlayer()))).toHaveLength(ALL_BUNDLES.length);
  });
});

describe('chapters S1-S5', () => {
  it('are the five of STORY.md section 3, in order, with their journal pages', () => {
    expect(CHAPTERS[SEA].map((c) => c.id)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5']);
    expect(CHAPTERS[SEA].map((c) => c.kind)).toEqual(['posts', 'gulls', 'bottle', 'card', 'finale']);
    expect(CHAPTERS[SEA][0].card?.lines).toEqual(['The Sea pier at Dunwater.', 'Every river ends here.', 'So does every bottle.']);
    expect(CHAPTERS[SEA][2].text).toBe("To the angler from Quiet Lake: I moved somewhere warm. It's yours now. Say hi. — W.");
    expect(CHAPTERS[SEA][3].card?.lines).toEqual(['The lighthouse keeper waves.', "'It's been restless,' she says.", "'Like it's waiting for someone.'"]);
    expect(STORY_LINES.s2a).toBe('The gulls are organised. Unionised.');
    expect(STORY_LINES.s2b).toBe('Duck would never. Duck has honour.');
    expect(STORY_LINES.s4).toBe("That's a final-boss line. 100%.");
    expect(CHAPTERS[SEA][1].after).toEqual(['s2a', 's2b']);
    expect(CHAPTERS[SEA][3].after).toEqual(['s4']);
    for (const c of CHAPTERS[SEA]) {
      expect(JOURNAL[c.id], c.id).toBeDefined();
      for (const l of c.after) expect(STORY_LINES[l].length, l).toBeLessThanOrEqual(40);
      for (const l of c.card?.lines ?? []) expect(l.length, l).toBeLessThanOrEqual(40);
    }
    expect(CHAPTERS[SEA][2].text!.length).toBeLessThanOrEqual(90);
  });
  it('S1 comes with the first visit; S2 on a later real day or the third sea catch after S1', () => {
    let p = newPlayer();
    expect(storyMilestones(p).S1).toBe(false);
    p = recordSeaVisit(p, D1);
    expect(storyMilestones(p).S1).toBe(true);
    // Before S1 is told the counters do not run, and S2 is never met on S1's own day.
    expect(storyMilestones(p).S2).toBe(false);
    p = { ...p, story: markSeen(newStory(), 'S1', D1) };
    expect(storyMilestones(recordSeaVisit(p, D1)).S2).toBe(false);
    expect(storyMilestones(recordSeaVisit(p, D2)).S2).toBe(true);
    // The fallback: three catches after S1.
    let q = p;
    for (let i = 0; i < 2; i++) q = recordSeaCatch(q);
    expect(storyMilestones(q).S2).toBe(false);
    q = recordSeaCatch(q);
    expect(storyMilestones(q).S2).toBe(true);
    expect(normalizeMilestones(recordSeaCatch(q).milestones).s2Catches).toBe(STORY_TUNING.seaFallbackCatches); // capped
  });
  it('S3 wants a day after S2 (or three catches after S2); S4 the first sea bundle', () => {
    let p: PlayerState = { ...recordSeaVisit(newPlayer(), D1), story: markSeen(markSeen(newStory(), 'S1', D1), 'S2', D2) };
    expect(storyMilestones(recordSeaVisit(p, D2)).S3).toBe(false);
    expect(storyMilestones(recordSeaVisit(p, D3)).S3).toBe(true);
    for (let i = 0; i < 3; i++) p = recordSeaCatch(p);
    expect(storyMilestones(p).S3).toBe(true);
    expect(storyMilestones(p).S4).toBe(false);
    expect(storyMilestones(withBundlesDone(p, 1, SEA)).S4).toBe(true);
    expect(storyMilestones(withBundlesDone(p, 0, SEA)).S4).toBe(false);
    // The lake's bundles do not count for S4.
    expect(storyMilestones(withBundlesDone(p, 3)).S4).toBe(false);
  });
  it('catches only count while the next chapter waits for them', () => {
    const p = recordSeaCatch(newPlayer());
    expect(normalizeMilestones(p.milestones).s2Catches).toBeUndefined();
    const told: PlayerState = { ...newPlayer(), story: markSeen(markSeen(markSeen(newStory(), 'S1', D1), 'S2', D2), 'S3', D3) };
    expect(normalizeMilestones(recordSeaCatch(told).milestones).s3Catches).toBeUndefined();
  });
  it('strict order and the cap of two a day', () => {
    const all = { S1: true, S2: true, S3: true, S4: true };
    let s = newStory();
    expect(todaysChapter(s, D1, SEA, all)?.id).toBe('S1');
    s = markSeen(s, 'S1', D1);
    expect(todaysChapter(s, D1, SEA, all)?.id).toBe('S2');
    s = markSeen(s, 'S2', D1);
    expect(todaysChapter(s, D1, SEA, all)).toBeNull(); // two today
    expect(todaysChapter(s, D2, SEA, all)?.id).toBe('S3');
    expect(todaysChapter(s, D2, SEA, { S4: true })).toBeNull(); // S3 first, whatever S4's milestone says
    expect(todaysChapter(s, D2, "quiet-lake", { ...all, Q1: true })?.id).toBe("Q1"); // a place's own list
  });
  it('the journal lists the pages and counts "of 5" for the sea', () => {
    const s = ['S1', 'S2', 'S3', 'S4', 'S5'].reduce((st, id, i) => markSeen(st, id, `2026-12-1${i}`), newStory());
    expect(journalEntries(s).filter((e) => e.place === SEA).map((e) => e.id)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5']);
    expect(journalChapterCount(s, false, SEA)).toBe(5);
    expect(journalTotal(SEA)).toBe(5);
    expect(journalEntries(s).find((e) => e.id === 'S3')?.text).toContain('I moved somewhere warm');
  });
  it('the compass names the next hint and, after S4, says what the finale waits for', () => {
    const name = (id: string) => id;
    const locked = storyCompass(newStory(), {}, D1, SEA, false, [SEA]);
    expect(compassLine(locked[0], name)).toBe('Next: Drive to the Sea pier.');
    const done = ['S1', 'S2', 'S3', 'S4'].reduce((st, id, i) => markSeen(st, id, `2026-12-1${i}`), newStory());
    const row = storyCompass(done, {}, '2026-12-20', SEA, false, [SEA])[0];
    expect(row).toMatchObject({ status: 'locked', chapterId: 'S5' });
    expect(compassLine(row, name)).toContain('Finish the sea checklist, then be at the pier at dawn');
    const finished = storyCompass(done, {}, '2026-12-20', SEA, false, [SEA], { [SEA]: true })[0];
    expect(compassLine(finished, name)).toContain('Now only the dawn.');
  });
});

describe('the sea moments', () => {
  it('are the six of STORY.md section 4 and SEA_PIER.md section 8', () => {
    expect([...SEA_KINDS]).toEqual(['gullHeist', 'seal', 'lighthouseSkip', 'glowWave', 'tentacle', 'rockPool']);
    expect(MOMENT_POOLS.sea).toBe(SEA_KINDS);
    expect(SEA_PIER.momentsId).toBe('sea');
  });
  it('their hours: the gull and the seal by day, the lighthouse skip at night, the glow 21-03, the tentacle 03-05 and uncanny', () => {
    const at = (h: number, tide?: TideState) => momentsAt(h * 60, 'sea', [], tide);
    expect(at(12)).toEqual(expect.arrayContaining(['gullHeist', 'seal']));
    expect(at(12)).not.toContain('lighthouseSkip');
    expect(at(23)).toEqual(expect.arrayContaining(['lighthouseSkip', 'glowWave']));
    expect(at(23)).not.toContain('gullHeist');
    expect(at(2)).toEqual(expect.arrayContaining(['lighthouseSkip', 'glowWave']));
    expect(at(2)).not.toContain('tentacle');
    expect(at(4)).toContain('tentacle');
    expect(at(4)).not.toContain('glowWave');
    expect(at(12)).not.toContain('tentacle');
    expect(isUncanny('tentacle')).toBe(true);
    for (const k of SEA_KINDS.filter((x) => x !== 'tentacle')) expect(isUncanny(k)).toBe(false);
    expect(MOMENTS.tentacle.weight).toBeLessThan(MOMENTS.glowWave.weight);
  });
  it('the rock pool comes at low tide only, by day', () => {
    for (let m = 0; m < 1440; m += 15) {
      for (const t of TIDE_STATES) {
        const has = momentsAt(m, 'sea', [], t).includes('rockPool');
        expect(has, `${m} ${t}`).toBe(t === 'low' && m >= 5 * 60 && m < 22 * 60);
      }
      expect(momentsAt(m, 'sea')).not.toContain('rockPool'); // no tide known: never
    }
  });
  it('something can always be picked at the sea, at every minute and tide, and the rock pool is picked at low tide by day', () => {
    const rng = seededRng(9);
    for (let m = 0; m < 1440; m += 10) {
      for (const t of TIDE_STATES) expect(momentsAt(m, 'sea', [], t).length, `${m} ${t}`).toBeGreaterThan(0);
    }
    let pool = 0;
    for (let i = 0; i < 400; i++) if (pickMoment(12 * 60, rng, null, 'sea', [], 'low') === 'rockPool') pool++;
    expect(pool).toBeGreaterThan(120);
    for (let i = 0; i < 200; i++) expect(pickMoment(12 * 60, rng, null, 'sea', [], 'high')).not.toBe('rockPool');
  });
  it('the tide state read from the game clock gates the same way', () => {
    // Over four game days the low state comes at some hour of the day each time: the rock pool is on offer then and never otherwise.
    let lows = 0;
    for (let day = 1; day <= 4; day++) {
      for (let m = 6 * 60; m < 21 * 60; m += 20) {
        const t = tideAt(day, m).state;
        const offered = momentsAt(m, 'sea', [], t).includes('rockPool');
        expect(offered).toBe(t === 'low');
        if (offered) lows++;
      }
    }
    expect(lows).toBeGreaterThan(5);
  });
  it('the lake, the river and the quarry never get a sea moment', () => {
    for (const id of ['lake', 'river', 'quarry']) {
      for (let m = 0; m < 1440; m += 30) for (const t of [undefined, ...TIDE_STATES]) for (const k of momentsAt(m, id, [], t)) expect(SEA_KINDS as readonly string[]).not.toContain(k);
    }
  });
  it('the moment gap is cut when the tide turns to low, and only then', () => {
    const s = newScheduler(() => 0.99);
    expect(s.remainingMs).toBeGreaterThan(ROCK_POOL_TUNING.lowTideNudgeMs);
    expect(nudgeForLowTide(s, false, true).remainingMs).toBe(ROCK_POOL_TUNING.lowTideNudgeMs);
    expect(nudgeForLowTide(s, true, true)).toBe(s);
    expect(nudgeForLowTide(s, false, false)).toBe(s);
    const short = { remainingMs: 3000 };
    expect(nudgeForLowTide(short, false, true)).toBe(short);
  });
});
