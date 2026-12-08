import { describe, expect, it } from 'vitest';
import { ALL_BUNDLES, CHECKLIST, QUARRY_CHECKLIST, RIVER_CHECKLIST, SEA_CHECKLIST, checklistFor } from './data/checklist';
import { speciesById } from './data/fish';
import { FOSSILS, FOSSIL_TUNING, fossilById } from './data/fossils';
import { FOSSIL_LINES } from './data/pajkelLines';
import { CHAPTERS, JOURNAL, JOURNAL_EYE_DAY, JOURNAL_EYE_NIGHT, STORY_FACTS, STORY_LINES, STORY_TUNING } from './data/story';
import { MOMENTS, MOMENT_POOLS, QUARRY_KINDS } from './data/moments';
import { OLD_QUARRY } from './data/locations';
import { newPlayer, toBagFish, type BagFish, type PlayerState } from './inventory';
import { allButPetrol, allDone, bundleDone, canFill, checklistOf, doneCount, fits, fittingSlots, giveFish, payCoins, showFossil, slotBlockReason, totalOf, withBundlesDone } from './checklist/checklist';
import { STORY_FOSSIL_ID, catchFindsFossil, findFossil, fossilCount, fossilTabVisible, fossilsOf, nextFossil, normalizeFossils } from './fossils';
import { isUncanny, momentsAt, pickMoment } from './moments/moments';
import { seededRng } from './random';
import { normalizeSave } from './save';
import { gearUnlocked } from './gearGates';
import { inWarmWindow } from './clock';
import {
  eyeLines, glintMomentLocked, journalChapterCount, journalEntries, journalTotal, markSeen, newStory, normalizeMilestones, normalizeStory, recordQuarryCatch, recordQuarryVisit,
  rollQuarryGlint, slotFree, storyFactsFor, storyMilestones, todaysChapter, withFlag,
} from './story/story';
import type { StoryState } from './story/story';

const QUARRY = 'old-quarry';
const at = (h: number, m = 0) => h * 60 + m;
const hooked = (speciesId: string) => ({ speciesId, lengthCm: 30, weightG: 300 });
const fish = (speciesId: string, extra: Partial<BagFish> = {}): BagFish => ({ speciesId, lengthCm: 30, weightG: 300, price: 20, ...extra });
const withBag = (bag: BagFish[], extra: Partial<PlayerState> = {}): PlayerState => ({ ...newPlayer(), bag, ...extra });
const roundTrip = (p: PlayerState) => normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: p, clock: { day: 1, minute: 600 } })));
const told = (ids: string[], first = 1): StoryState => ids.reduce((s, id, i) => markSeen(s, id, `2026-12-${String(first + i).padStart(2, '0')}`), newStory());
const bundlesFor = (p: PlayerState, f: BagFish, place?: string): string[] => [...new Set(fittingSlots(p, f, place).map((s) => s.bundleId))];

describe('the quarry checklist "Deep Time"', () => {
  it('has the six bundles of OLD_QUARRY.md section 8, unique ids, and is the quarry place checklist', () => {
    expect(QUARRY_CHECKLIST.map((b) => b.id)).toEqual(['clear-water', 'living-fossils', 'warm-spring', 'gate-key-fund', 'sight-unseen', 'rock-collection']);
    expect(checklistFor(QUARRY).title).toBe('Deep Time');
    expect(totalOf(QUARRY)).toBe(6);
    expect(new Set(ALL_BUNDLES.map((b) => b.id)).size).toBe(CHECKLIST.length + RIVER_CHECKLIST.length + QUARRY_CHECKLIST.length + SEA_CHECKLIST.length);
    expect(OLD_QUARRY.checklistId).toBe(QUARRY);
  });
  it('Living Fossils wants the two odd catches (burbot and lamprey are the `odd` species)', () => {
    const odd = ['burbot', 'lamprey'];
    expect(odd.every((id) => speciesById(id)?.odd === true)).toBe(true);
    expect(QUARRY_CHECKLIST.find((b) => b.id === 'living-fossils')!.slots).toEqual(odd.map((id) => ({ kind: 'species', id })));
    let p = withBag([fish('burbot'), fish('lamprey'), fish('perch')]);
    p = giveFish(p, 'living-fossils', 0).player;
    expect(bundleDone(p, 'living-fossils')).toBe(false);
    const r = giveFish(p, 'living-fossils', 1);
    expect(r.finished).toBe(true);
    expect(r.player.bag.map((f) => f.speciesId)).toEqual(['perch']);
    expect(r.player.baits?.strip).toBe(10);
  });
  it('toBagFish tags only a quarry catch: day by the clock, warm 01:00-05:00, sight from the caller', () => {
    const day = toBagFish(hooked('orfe'), undefined, false, at(12), { place: QUARRY });
    expect(day).toMatchObject({ quarry: true, day: true });
    expect(day.warm).toBeUndefined();
    expect(day.sight).toBeUndefined();
    const warm = toBagFish(hooked('lamprey'), undefined, false, at(3), { place: QUARRY, sight: true });
    expect(warm).toMatchObject({ quarry: true, warm: true, sight: true });
    expect(warm.day).toBeUndefined();
    expect(toBagFish(hooked('perch'), undefined, false, at(0, 59), { place: QUARRY }).warm).toBeUndefined();
    expect(toBagFish(hooked('perch'), undefined, false, at(1), { place: QUARRY }).warm).toBe(true);
    expect(toBagFish(hooked('perch'), undefined, false, at(5), { place: QUARRY }).warm).toBeUndefined();
    expect(inWarmWindow(at(4, 59))).toBe(true);
    // The lake and the river never tag a catch as a quarry one.
    for (const place of ['quiet-lake', 'river-bend', undefined]) {
      const f = toBagFish(hooked('perch'), undefined, false, at(3), { place, sight: true });
      expect(f.quarry).toBeUndefined();
      expect(f.day).toBeUndefined();
      expect(f.warm).toBeUndefined();
      expect(f.sight).toBeUndefined();
    }
  });
  it('Clear Water takes three quarry catches made by day, Warm Spring two made 01:00-05:00, Sight Unseen two sight catches', () => {
    let p = withBag([
      fish('orfe', { quarry: true, day: true }), fish('perch', { quarry: true, day: true }), fish('ruffe', { quarry: true, day: true }),
      fish('perch', { quarry: true, warm: true }), fish('pike', { quarry: true, warm: true }),
      fish('orfe', { quarry: true, sight: true, day: true }), fish('whitefish', { quarry: true, sight: true }),
    ]);
    for (let i = 0; i < 3; i++) p = giveFish(p, 'clear-water', i).player;
    expect(bundleDone(p, 'clear-water')).toBe(true);
    for (let i = 0; i < 2; i++) p = giveFish(p, 'warm-spring', i).player;
    expect(bundleDone(p, 'warm-spring')).toBe(true);
    for (let i = 0; i < 2; i++) p = giveFish(p, 'sight-unseen', i).player;
    expect(bundleDone(p, 'sight-unseen')).toBe(true);
    expect(p.bag).toHaveLength(0);
    expect(doneCount(p, QUARRY)).toBe(3);
    expect(p.coins).toBe(newPlayer().coins + 150 + 250 + 300);
  });
  it('a catch without the tag, or from another place, never fills a story slot', () => {
    const p = withBag([]);
    const noTag = fish('perch', { quarry: true });
    const lakeDay = fish('perch', { day: true });
    const river = fish('perch', { river: true, dusk: true, day: true });
    const [clear, warm, sight] = [QUARRY_CHECKLIST[0].slots[0], QUARRY_CHECKLIST[2].slots[0], QUARRY_CHECKLIST[4].slots[0]];
    for (const f of [noTag, lakeDay, river]) for (const s of [clear, warm, sight]) expect(fits(s, f)).toBe(false);
    expect(fits(clear, fish('perch', { quarry: true, day: true }))).toBe(true);
    // A quarry catch does not fit the river's tag slots either (river fish only).
    const dusk = RIVER_CHECKLIST.find((b) => b.id === 'upstream-mail')!.slots[0];
    expect(fits(dusk, fish('perch', { quarry: true, dusk: true } as Partial<BagFish>))).toBe(false);
    expect(bundlesFor(p, fish('orfe', { quarry: true, day: true }), QUARRY)).toEqual(['clear-water']);
  });
  it('a place\'s catches are checked against that place\'s checklist only (the leftover: the quarry used to fall back to the lake)', () => {
    const p = withBag([]);
    // A perch is not a lake slot here: the lake's Dawn Chorus wants roach, rudd and bleak, but a roach caught at the quarry must not light the lake's tag.
    const roach = fish('roach', { quarry: true, day: true });
    expect(fittingSlots(p, roach).map((s) => s.bundleId)).toContain('dawn-chorus');
    expect(bundlesFor(p, roach, QUARRY)).toEqual(['clear-water']);
    // A burbot caught anywhere fills the quarry's own species slot, and the lake's checklist has no such slot.
    expect(bundlesFor(p, fish('burbot', { quarry: true }), QUARRY)).toEqual(['living-fossils']);
    expect(fittingSlots(p, fish('lamprey', { quarry: true })).map((s) => s.bundleId)).toEqual([]);
  });
  it('Gate Key Fund is a coin slot of 1500 and never counts for the gear gates', () => {
    expect(canFill(withBag([], { coins: 1499 }), 'gate-key-fund', 0)).toBe(false);
    const r = payCoins(withBag([], { coins: 1600 }), 'gate-key-fund', 0);
    expect(r.ok).toBe(true);
    expect(r.player.coins).toBe(100);
    expect(bundleDone(r.player, 'gate-key-fund')).toBe(true);
    const all = allButPetrol(newPlayer(), true, QUARRY);
    expect(allDone(all, QUARRY)).toBe(true);
    expect(allDone(all)).toBe(false);
    expect(doneCount(all)).toBe(0);
    for (const id of ['fiberglass', 'carbon']) expect(gearUnlocked(id, all)).toBe(gearUnlocked(id, newPlayer()));
    // ?cl=done leaves the payment open at the quarry too.
    const done = allButPetrol(newPlayer(), false, QUARRY);
    expect(bundleDone(done, 'gate-key-fund')).toBe(false);
    expect(doneCount(done, QUARRY)).toBe(5);
  });
  it('Rock Collection takes two fossils she has found, shows them without using them up, one at a time', () => {
    const none = withBag([]);
    expect(canFill(none, 'rock-collection', 0)).toBe(false);
    expect(slotBlockReason(none, 'rock-collection', 0)).toBe('find a fossil first');
    expect(showFossil(none, 'rock-collection', 0).ok).toBe(false);
    expect(giveFish(withBag([fish('perch')], { fossils: ['eyeFish'] }), 'rock-collection', 0).ok).toBe(false);
    let p = withBag([], { fossils: ['eyeFish'] });
    expect(canFill(p, 'rock-collection', 0)).toBe(true);
    p = showFossil(p, 'rock-collection', 0).player;
    expect(p.fossils).toEqual(['eyeFish']);
    expect(canFill(p, 'rock-collection', 1)).toBe(false); // one fossil shows once
    p = { ...p, fossils: ['eyeFish', 'ammonite'] };
    const r = showFossil(p, 'rock-collection', 1);
    expect(r.finished).toBe(true);
    expect(r.player.fossils).toEqual(['eyeFish', 'ammonite']);
    expect(r.player.worms).toBe(newPlayer().worms + 10);
  });
  it('lake and river checklist state is unaffected, and an old save fills the quarry in empty', () => {
    const lakeAndRiver = withBundlesDone(allButPetrol(newPlayer(), true), 2, 'river-bend');
    expect(doneCount(lakeAndRiver)).toBe(6);
    expect(doneCount(lakeAndRiver, 'river-bend')).toBe(2);
    expect(doneCount(lakeAndRiver, QUARRY)).toBe(0);
    const loaded = roundTrip({ ...newPlayer(), checklist: { 'dawn-chorus': [true, true, true], 'swift-water': [true, true, true] } });
    expect(checklistOf(loaded.player)['dawn-chorus']).toEqual([true, true, true]);
    expect(checklistOf(loaded.player)['clear-water']).toEqual([false, false, false]);
    const q = roundTrip(withBundlesDone(newPlayer(), 3, QUARRY));
    expect(doneCount(q.player, QUARRY)).toBe(3);
    expect(doneCount(q.player)).toBe(0);
  });
  it('slot labels are short and plain', () => {
    for (const b of QUARRY_CHECKLIST) {
      expect(b.flavour.length).toBeLessThanOrEqual(60);
      for (const s of b.slots) if ('label' in s) expect(s.label.length).toBeLessThanOrEqual(26);
    }
  });
});

describe('the quarry chapters O1-O7', () => {
  const O = CHAPTERS[QUARRY];
  it('are seven, in order, with the texts of STORY.md', () => {
    expect(O.map((c) => c.id)).toEqual(['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7']);
    expect(O[0].card?.lines).toEqual(['The Old quarry.', 'The water is so clear', 'you can see thirty metres down.', "You almost wish you couldn't."]);
    expect(O[1].card?.lines).toEqual(['A rusted sign on the gate:', 'FLOODED IN ONE NIGHT, 1931.', 'THE WATER CAME UP WARM.', 'DO NOT DIG DEEPER.']);
    expect(O[6].card?.lines).toEqual(["W.'s last note was dry, folded small:", 'Every water ends in the sea.', 'So do I. Come and see.']);
    expect(O[4].text).toBe("That extra star in the lake? It's an eye. It's asleep. Mostly. Don't worry. — W.");
    expect(O[5].text).toBe("It isn't hungry or angry. It's lonely. Also: the note signed 'The Lake' wasn't me. — W.");
    expect(OLD_QUARRY.storyPlaceId).toBe(QUARRY);
    expect(journalTotal(QUARRY)).toBe(7);
  });
  it('keep the story limits: bottles <= 90 characters, bubbles <= 40, card lines <= 38, every line id known', () => {
    for (const c of O) {
      if (c.text) expect(c.text.length).toBeLessThanOrEqual(90);
      for (const l of c.card?.lines ?? []) expect(l.length).toBeLessThanOrEqual(38);
      for (const id of [...(c.before ?? []), ...c.after]) expect(STORY_LINES[id]).toBeDefined();
    }
    for (const id of ['o1', 'o2', 'o3', 'o5', 'o7']) expect(STORY_LINES[id].length).toBeLessThanOrEqual(40);
    for (const l of FOSSIL_LINES) expect(l.length).toBeLessThanOrEqual(40);
    for (const c of O) expect(JOURNAL[c.id] ?? (c.id === 'O5' ? JOURNAL_EYE_DAY : undefined)).toBeDefined();
    for (const d of [...Object.entries(JOURNAL).filter(([id]) => id.startsWith('O')).map(([, v]) => v), JOURNAL_EYE_NIGHT, JOURNAL_EYE_DAY]) expect(d.thought.length).toBeLessThanOrEqual(60);
  });
  it('O1 comes with the first arrival, O2 with the first catch, strictly in order', () => {
    const fresh = newPlayer();
    expect(storyMilestones(fresh).O1).toBe(false);
    const arrived = recordQuarryVisit(fresh, at(10));
    expect(storyMilestones(arrived).O1).toBe(true);
    expect(storyMilestones(arrived).O2).toBe(false);
    expect(storyMilestones(recordQuarryCatch(arrived)).O2).toBe(true);
    const today = '2026-12-01';
    let p = arrived;
    expect(todaysChapter(newStory(), today, QUARRY, storyMilestones(p))?.id).toBe('O1');
    // O2's milestone is met before O1 is told: the strict order still gives O1 first, and O2 only after it.
    p = recordQuarryCatch(p);
    expect(todaysChapter(newStory(), today, QUARRY, storyMilestones(p))?.id).toBe('O1');
    expect(todaysChapter(told(['O1']), '2026-12-02', QUARRY, storyMilestones(p))?.id).toBe('O2');
    // O3's milestone is not met, so nothing comes after O2 yet.
    expect(todaysChapter(told(['O1', 'O2'], 1), '2026-12-03', QUARRY, storyMilestones(p))).toBeNull();
  });
  it('O3 is forced on the third quarry catch after O2 (and the glint roll opens it earlier)', () => {
    let p: PlayerState = { ...recordQuarryVisit(newPlayer(), at(10)), story: told(['O1', 'O2']) };
    // Catches before O2 was told do not count; those after do.
    for (let i = 1; i <= 2; i++) {
      p = recordQuarryCatch(p);
      expect(storyMilestones(p).O3).toBe(false);
      expect(normalizeMilestones(p.milestones).glintCatches).toBe(i);
    }
    p = recordQuarryCatch(p);
    expect(storyMilestones(p).O3).toBe(true);
    expect(todaysChapter(p.story!, '2026-12-05', QUARRY, storyMilestones(p))?.id).toBe('O3');
    // The count stops at the cap and a catch after O3 counts for O4 instead.
    expect(normalizeMilestones(p.milestones).glintCatches).toBe(STORY_TUNING.quarryFallbackCatches);
    const afterO3: PlayerState = { ...p, story: told(['O1', 'O2', 'O3']) };
    expect(storyMilestones(afterO3).O4).toBe(false);
    let q = afterO3;
    for (let i = 1; i <= 3; i++) {
      q = recordQuarryCatch(q);
      expect(normalizeMilestones(q.milestones).noonCatches).toBe(i);
    }
    expect(storyMilestones(q).O4).toBe(true);
    // The glint roll: only by day, only while O2 is told and O3 is not, only by chance.
    const base: PlayerState = { ...newPlayer(), story: told(['O1', 'O2']) };
    expect(rollQuarryGlint(base, false, () => 0)).toBeNull();
    expect(rollQuarryGlint(base, true, () => 0.99)).toBeNull();
    const rolled = rollQuarryGlint(base, true, () => 0.1);
    expect(rolled && storyMilestones(rolled).O3).toBe(true);
    expect(rollQuarryGlint({ ...base, story: told(['O1']) }, true, () => 0)).toBeNull();
    expect(rollQuarryGlint({ ...base, story: told(['O1', 'O2', 'O3']) }, true, () => 0)).toBeNull();
  });
  it('O4 is the first noon at the quarry (11:00-13:00), or the third catch after O3', () => {
    const p = newPlayer();
    for (const [h, m, on] of [[10, 59, false], [11, 0, true], [12, 30, true], [12, 59, true], [13, 0, false], [3, 0, false]] as const) {
      expect(storyMilestones(recordQuarryVisit(p, at(h, m))).O4).toBe(on);
    }
    // The lake and the river never set the quarry's flags.
    expect(storyMilestones(withFlag(p, 'night')).O1).toBe(false);
  });
  it('O5, O6 and O7 follow the quarry bundles (the lake and river bundles do not count)', () => {
    expect(storyMilestones(withBundlesDone(newPlayer(), 1, QUARRY))).toMatchObject({ O5: true, O6: false, O7: false });
    expect(storyMilestones(withBundlesDone(newPlayer(), 2, QUARRY))).toMatchObject({ O5: true, O6: true, O7: false });
    expect(storyMilestones(withBundlesDone(newPlayer(), 6, QUARRY))).toMatchObject({ O5: true, O6: true, O7: true });
    const other = withBundlesDone(withBundlesDone(newPlayer(), 6, 'river-bend'), 3);
    expect(storyMilestones(other)).toMatchObject({ O5: false, O6: false, O7: false });
  });
  it('share the cap of two chapters a real day with the other places', () => {
    const p = withBundlesDone(recordQuarryCatch(recordQuarryVisit(newPlayer(), at(12))), 6, QUARRY);
    const m = storyMilestones({ ...p, milestones: { ...p.milestones, glint: true, qNoon: true } });
    let s = newStory();
    s = markSeen(s, 'Q1', '2026-12-01');
    expect(slotFree(s, '2026-12-01')).toBe(true);
    s = markSeen(s, 'O1', '2026-12-01');
    expect(slotFree(s, '2026-12-01')).toBe(false);
    expect(todaysChapter(s, '2026-12-01', QUARRY, m)).toBeNull();
    expect(todaysChapter(s, '2026-12-02', QUARRY, m)?.id).toBe('O2');
    // Once the checklist is done the catch-up cap is looser (three), never unlimited.
    s = markSeen(s, 'O2', '2026-12-02');
    s = markSeen(s, 'O3', '2026-12-02');
    expect(todaysChapter(s, '2026-12-02', QUARRY, m, true)?.id).toBe('O4');
    s = markSeen(s, 'O4', '2026-12-02');
    expect(todaysChapter(s, '2026-12-02', QUARRY, m, true)).toBeNull();
  });
  it('chapters at one place are not offered at another', () => {
    const m = Object.fromEntries(Object.values(CHAPTERS).flat().map((c) => [c.id, true]));
    expect(todaysChapter(newStory(), '2026-12-01', 'quiet-lake', m)?.id).toBe('Q1');
    expect(todaysChapter(newStory(), '2026-12-01', 'river-bend', m)?.id).toBe('R1');
    expect(todaysChapter(newStory(), '2026-12-01', QUARRY, m)?.id).toBe('O1');
  });
  it('O5 has a night and a day version in the journal, and queues its line only by night', () => {
    expect(eyeLines(true)).toEqual(['o5']);
    expect(eyeLines(false)).toEqual([]);
    const night = markSeen(told(['O1', 'O2', 'O3', 'O4']), 'O5', '2026-12-09', eyeLines(true), true);
    expect(night.eyeNight).toBe(true);
    expect(night.queue.slice(-1)).toEqual(['o5']);
    const day = markSeen(told(['O1', 'O2', 'O3', 'O4']), 'O5', '2026-12-09', eyeLines(false), false);
    expect(day.eyeNight).toBeUndefined();
    expect(day.queue).toEqual(told(['O1', 'O2', 'O3', 'O4']).queue);
    expect(journalEntries(night).find((e) => e.id === 'O5')).toMatchObject({ icon: 'eye', place: QUARRY });
    expect(journalEntries(day).find((e) => e.id === 'O5')).toMatchObject({ icon: 'bottle', text: O[4].text });
    expect(journalChapterCount(night, false, QUARRY)).toBe(5);
    expect(journalChapterCount(night, false, 'quiet-lake')).toBe(0);
    // It survives a save: the version flag stays only with O5 told.
    expect(normalizeStory(JSON.parse(JSON.stringify(night))).eyeNight).toBe(true);
    expect(normalizeStory({ done: {}, queue: [], pale: false, eyeNight: true }).eyeNight).toBeUndefined();
  });
  it('O3 adds a line to the Pale One\'s log page once it was told', () => {
    expect(STORY_FACTS.pale[0]).toEqual({ chapter: 'O3', text: 'Its fossil is in the quarry wall, and the fossil looks happier.' });
    expect(storyFactsFor(told(['O1', 'O2']), 'pale')).toEqual([]);
    expect(storyFactsFor(told(['O1', 'O2', 'O3']), 'pale')).toEqual(['Its fossil is in the quarry wall, and the fossil looks happier.']);
    expect(storyFactsFor(told(['O1', 'O2', 'O3']), 'perch')).toEqual([]);
  });
  it('the random fossil glint waits until O3 was told', () => {
    expect(glintMomentLocked(told(['O1', 'O2']))).toBe(true);
    expect(glintMomentLocked(told(['O1', 'O2', 'O3']))).toBe(false);
  });
  it('quarry milestone flags survive a save and are cleaned up', () => {
    const p = recordQuarryCatch(recordQuarryVisit(newPlayer(), at(12)));
    const loaded = roundTrip({ ...p, story: told(['O1', 'O2']), milestones: { ...p.milestones, glintCatches: 2, glint: true } });
    expect(loaded.player.milestones).toMatchObject({ quarry: true, qNoon: true, qCatch: true, glint: true, glintCatches: 2 });
    expect(normalizeMilestones({ glintCatches: 99, noonCatches: -3, quarry: 'yes' })).toEqual({ glintCatches: STORY_TUNING.quarryFallbackCatches });
  });
});

describe('the fossils', () => {
  it('are six, in order, with the eye fish first and a fact each', () => {
    expect(FOSSILS.map((f) => f.id)).toEqual(['eyeFish', 'ammonite', 'trilobite', 'fern', 'sharkTooth', 'dinoFish']);
    for (const f of FOSSILS) {
      expect(f.fact.length).toBeGreaterThan(10);
      expect(f.fact.length).toBeLessThanOrEqual(60);
      expect(f.fact).toMatch(/^[\x20-\x7e]+$/);
      expect(fossilById(f.id)).toBe(f);
    }
  });
  it('O3 hands over the third-eye fish by id; if she already has it, the next missing one', () => {
    const fresh = findFossil({ ...newPlayer(), fossils: ['ammonite'] }, seededRng(1), STORY_FOSSIL_ID);
    expect(fresh.fossil?.id).toBe('eyeFish');
    expect(fossilsOf(fresh.player)).toEqual(['ammonite', 'eyeFish']);
    const owned = findFossil({ ...newPlayer(), fossils: ['eyeFish'] }, seededRng(1), STORY_FOSSIL_ID);
    expect(owned.fossil?.id).toBe('ammonite');
    const all = findFossil({ ...newPlayer(), fossils: FOSSILS.map((f) => f.id) }, seededRng(1), STORY_FOSSIL_ID);
    expect(all.fossil).toBeNull();
  });
  it('a find gives the next missing fossil in order, and a few coins once all six are found', () => {
    let p = newPlayer();
    expect(nextFossil(p)?.id).toBe('eyeFish');
    const order: string[] = [];
    for (let i = 0; i < 6; i++) {
      const r = findFossil(p, seededRng(i + 1));
      expect(r.coins).toBe(0);
      order.push(r.fossil!.id);
      p = r.player;
    }
    expect(order).toEqual(FOSSILS.map((f) => f.id));
    expect(fossilCount(p)).toBe(6);
    expect(nextFossil(p)).toBeNull();
    const extra = findFossil(p, seededRng(9));
    expect(extra.fossil).toBeNull();
    expect(extra.coins).toBeGreaterThanOrEqual(8);
    expect(extra.coins).toBeLessThanOrEqual(20);
    expect(extra.player.coins).toBe(p.coins + extra.coins);
    expect(fossilsOf(extra.player)).toEqual(order);
    // The player is never mutated.
    expect(newPlayer().fossils).toBeUndefined();
  });
  it('are saved in the player state and normalised: unknown ids, duplicates and garbage dropped, none stored when empty', () => {
    expect(normalizeFossils(['ammonite', 'nope', 'ammonite', 5, 'eyeFish'])).toEqual(['ammonite', 'eyeFish']);
    for (const v of [undefined, null, 'x', 7, {}, [[]]]) expect(normalizeFossils(v)).toEqual([]);
    const full = roundTrip({ ...newPlayer(), fossils: ['eyeFish', 'sharkTooth', 'bogus', 'eyeFish'] });
    expect(full.player.fossils).toEqual(['eyeFish', 'sharkTooth']);
    const none = roundTrip({ ...newPlayer(), fossils: ['bogus'] });
    expect('fossils' in none.player).toBe(false);
    expect('fossils' in roundTrip(newPlayer()).player).toBe(false);
  });
  it('the Fossils tab shows once the quarry was visited or a fossil found', () => {
    expect(fossilTabVisible(newPlayer(), false)).toBe(false);
    expect(fossilTabVisible(newPlayer(), true)).toBe(true);
    expect(fossilTabVisible({ ...newPlayer(), fossils: ['eyeFish'] }, false)).toBe(true);
  });
  it('bag fish keep their quarry tags through a save, and only on a quarry fish', () => {
    const p = roundTrip(withBag([fish('orfe', { quarry: true, day: true, sight: true }), fish('perch', { day: true, warm: true, sight: true })]));
    expect(p.player.bag[0]).toMatchObject({ quarry: true, day: true, sight: true });
    expect(p.player.bag[1].day).toBeUndefined();
    expect(p.player.bag[1].warm).toBeUndefined();
    expect(p.player.bag[1].sight).toBeUndefined();
  });
});

describe('the quarry moments', () => {
  it('are the five of STORY.md section 4, in a pool of their own that the lake and the river never see', () => {
    expect([...QUARRY_KINDS]).toEqual(['pebbleFall', 'fossilGlint', 'bats', 'steam', 'deepGlow']);
    expect(OLD_QUARRY.momentsId).toBe('quarry');
    expect([...MOMENT_POOLS.quarry]).toEqual([...QUARRY_KINDS]);
    for (let m = 0; m < 1440; m += 5) {
      for (const k of momentsAt(m, 'lake')) expect(QUARRY_KINDS as readonly string[]).not.toContain(k);
      for (const k of momentsAt(m, 'river')) expect(QUARRY_KINDS as readonly string[]).not.toContain(k);
      expect(momentsAt(m, 'quarry').length).toBeGreaterThan(0);
    }
  });
  it('come at their hours: the glint by day, bats at dusk, the steam 01-05 and the glow at night (both uncanny)', () => {
    const has = (h: number, k: string) => (momentsAt(at(h), 'quarry') as string[]).includes(k);
    expect(has(12, 'fossilGlint')).toBe(true);
    expect(has(7, 'fossilGlint')).toBe(true);
    expect(has(19, 'fossilGlint')).toBe(true);
    expect(has(20, 'fossilGlint')).toBe(false);
    expect(has(5, 'fossilGlint')).toBe(false);
    expect(has(2, 'fossilGlint')).toBe(false);
    expect(has(19, 'bats')).toBe(true);
    expect(has(12, 'bats')).toBe(false);
    expect(has(3, 'steam')).toBe(true);
    expect(has(12, 'steam')).toBe(false);
    expect(has(23, 'deepGlow')).toBe(true);
    expect(has(12, 'deepGlow')).toBe(false);
    expect(isUncanny('steam')).toBe(true);
    expect(isUncanny('deepGlow')).toBe(true);
    for (const k of ['pebbleFall', 'fossilGlint', 'bats'] as const) expect(isUncanny(k)).toBe(false);
    // The pebble can come at any hour and is the commonest; the glint is the rare one by day.
    expect(MOMENTS.pebbleFall.fromHour).toBe(0);
    expect(MOMENTS.pebbleFall.toHour).toBe(24);
    expect(MOMENTS.fossilGlint.weight).toBeGreaterThanOrEqual(2); // about once per in-game quarry day (raised 2026-11-29)
    expect(MOMENTS.deepGlow.weight).toBeLessThan(MOMENTS.steam.weight);
  });
  it('the glint can be held back until O3 was told, and the same kind is not picked twice in a row', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 300; i++) expect(pickMoment(at(12), rng, null, 'quarry', ['fossilGlint'])).toBe('pebbleFall');
    const seen = new Set<string>();
    const r2 = seededRng(7);
    for (let i = 0; i < 400; i++) seen.add(pickMoment(at(12), r2, null, 'quarry'));
    expect(seen).toEqual(new Set(['pebbleFall', 'fossilGlint']));
    for (let i = 0; i < 100; i++) expect(pickMoment(at(12), r2, 'pebbleFall', 'quarry')).toBe('fossilGlint');
  });
  it('the lake and the river pick exactly as before (the exclusion list is empty by default)', () => {
    for (const id of ['lake', 'river']) {
      const a = seededRng(11);
      const b = seededRng(11);
      for (let i = 0; i < 100; i++) expect(pickMoment(at(i % 24), a, null, id)).toBe(pickMoment(at(i % 24), b, null, id, []));
    }
  });
  it('a quarry night sees an uncanny moment about as often as the lake does (one in two or three)', () => {
    const rng = seededRng(3);
    let uncanny = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) if (isUncanny(pickMoment(at(2, 30), rng, null, 'quarry'))) uncanny++;
    expect(uncanny / n).toBeGreaterThan(0.3);
    expect(uncanny / n).toBeLessThan(0.7);
  });
});

describe('the lake and the river are untouched', () => {
  it('their chapters, checklists and fossils-free saves stay as they were', () => {
    expect(CHAPTERS['quiet-lake']).toHaveLength(7);
    expect(CHAPTERS['river-bend']).toHaveLength(6);
    expect(totalOf()).toBe(6);
    expect(totalOf('river-bend')).toBe(6);
    expect(storyMilestones(newPlayer())).toMatchObject({ Q1: false, R1: false, O1: false });
    const lakeFull = allButPetrol(newPlayer(), true);
    expect(doneCount(lakeFull, QUARRY)).toBe(0);
    expect(roundTrip(newPlayer()).player).toEqual(newPlayer());
  });
});

describe('a fossil on the hook (2026-12-08)', () => {
  const none = { fossils: [] } as unknown as Parameters<typeof catchFindsFossil>[0];
  const full = { fossils: FOSSILS.map((f) => f.id) } as unknown as Parameters<typeof catchFindsFossil>[0];
  it('comes with the catch chance while a fossil is missing', () => {
    expect(catchFindsFossil(none, () => FOSSIL_TUNING.catchChance - 0.001)).toBe(true);
    expect(catchFindsFossil(none, () => FOSSIL_TUNING.catchChance)).toBe(false);
  });
  it('never comes once all six are found, and draws no rng then', () => {
    let draws = 0;
    expect(catchFindsFossil(full, () => { draws++; return 0; })).toBe(false);
    expect(draws).toBe(0);
  });
});
