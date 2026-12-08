import { describe, expect, it } from 'vitest';
import { MOMENTS, NOTES, POST_STORY_KINDS, POST_STORY_NOTES } from './data/moments';
import { CHAPTERS, STORY_LINES } from './data/story';
import { newPlayer, type PlayerState } from './inventory';
import { withBundlesDone } from './checklist/checklist';
import { momentsAt, newNotes, noteById, normalizeNotes, notesAt, openBottle, pickNote } from './moments/moments';
import { seededRng } from './random';
import { compassLine, storyCompass } from './story/compass';
import {
  absMinute, armFinale, epilogueDue, finaleMode, finaleSeen, firstDawnAfter, markEpilogueSeen, markMorningSaid, markSeen, morningLineDue, newStory, nextLine, normalizeStory,
  storyFactReplacement, storyFactsFor, storyMilestones, todaysChapter,
} from './story/story';

const SEA = 'sea-pier';
const doneSea = (): PlayerState => withBundlesDone(newPlayer(), 6, SEA);
const told = () => {
  let s = newStory();
  for (const id of ['S1', 'S2', 'S3', 'S4']) s = markSeen(s, id, '2026-12-10');
  return s;
};
const dawn = (day: number, h = 5.5) => absMinute(day, Math.round(h * 60));

describe('S5 trigger', () => {
  it('is a finale chapter at the sea that ignores the daily cap', () => {
    const c = CHAPTERS[SEA].find((x) => x.id === 'S5')!;
    expect(c).toMatchObject({ kind: 'finale', ignoresCap: true });
    expect(STORY_LINES.s5).toBe('...okay. I saw that one.');
  });
  it('waits for the checklist: not armed without it, armed once, the stamp never moves', () => {
    const s = told();
    expect(armFinale(s, newPlayer(), dawn(3))).toBe(s);
    const a = armFinale(s, doneSea(), absMinute(3, 900));
    expect(a.finaleArmed).toBe(absMinute(3, 900));
    expect(armFinale(a, doneSea(), absMinute(9, 100))).toBe(a);
  });
  it('plays at the first dawn after the checklist (05:00-07:00), never the same evening', () => {
    const a = armFinale(told(), doneSea(), absMinute(3, 900));
    expect(finaleMode(a, absMinute(3, 1000), 1000)).toBeNull();
    expect(finaleMode(a, absMinute(4, 4 * 60 + 59), 4 * 60 + 59)).toBeNull();
    expect(finaleMode(a, dawn(4, 5), 300)).toBe('dawn');
    expect(finaleMode(a, dawn(4, 6.9), Math.round(6.9 * 60))).toBe('dawn');
    expect(firstDawnAfter(absMinute(3, 900))).toBe(absMinute(4, 300));
  });
  it('done before 05:00 the same night: that very morning counts', () => {
    const a = armFinale(told(), doneSea(), absMinute(3, 120));
    expect(finaleMode(a, dawn(3, 5.5), 330)).toBe('dawn');
  });
  it('missed dawn: it plays at the start of her next sea visit, late', () => {
    const a = armFinale(told(), doneSea(), absMinute(3, 900));
    expect(finaleMode(a, absMinute(4, 8 * 60), 8 * 60)).toBe('late');
    expect(finaleMode(a, absMinute(9, 14 * 60), 14 * 60)).toBe('late');
    expect(finaleMode(a, absMinute(9, 3 * 60), 3 * 60)).toBe('late');
  });
  it('is never due once told or never armed', () => {
    const a = armFinale(told(), doneSea(), absMinute(3, 900));
    const done = markSeen(a, 'S5', '2026-12-12');
    expect(finaleSeen(done)).toBe(true);
    expect(finaleMode(done, dawn(4), 330)).toBeNull();
    expect(finaleMode(told(), dawn(4), 330)).toBeNull();
    expect(armFinale(done, doneSea(), dawn(9))).toBe(done);
  });
  it('the chapter comes next after S4, ignoring the cap, when the checklist milestone is met', () => {
    // S5's milestone is the finale clock (finaleMode), merged in by the scene; storyMilestones leaves it unset.
    expect(storyMilestones(doneSea()).S5).toBeUndefined();
    const ms = { S5: true };
    expect(todaysChapter(told(), '2026-12-12', SEA, ms)?.id).toBe('S5');
    expect(todaysChapter(told(), '2026-12-12', SEA, { S5: false })).toBeNull();
    expect(todaysChapter(newStory(), '2026-12-12', SEA, ms)?.id).not.toBe('S5');
  });
  it('the compass: a hint while locked, a line once told', () => {
    const name = (id: string) => id;
    const locked = storyCompass(told(), {}, '2026-12-12', SEA, false, [SEA])[0];
    expect(compassLine(locked, name)).toContain('Finish the sea checklist');
    const sTold = markSeen(told(), 'S5', '2026-12-13');
    const done = storyCompass(sTold, {}, '2026-12-14', SEA, false, [SEA], { [SEA]: true })[0];
    expect(done.status).toBe('done');
    expect(compassLine(done, name).length).toBeGreaterThan(10);
  });
});

describe('E1: the Pale One comes back', () => {
  const s5 = () => markSeen(told(), 'S5', '2026-12-12');
  it('is due only after S5 and only once', () => {
    expect(epilogueDue(told())).toBe(false);
    expect(epilogueDue(s5())).toBe(true);
    const e = markEpilogueSeen(s5(), '2026-12-13', absMinute(7, 14 * 60));
    expect(epilogueDue(e)).toBe(false);
    expect(markEpilogueSeen(e, '2026-12-14', absMinute(9, 1))).toBe(e);
  });
  it("Pajkel's morning line waits for the first 06:00 after the card, and is queued once", () => {
    const e = markEpilogueSeen(s5(), '2026-12-13', absMinute(7, 14 * 60));
    expect(morningLineDue(e, absMinute(7, 20 * 60))).toBe(false);
    expect(morningLineDue(e, absMinute(8, 5 * 60 + 59))).toBe(false);
    expect(morningLineDue(e, absMinute(8, 6 * 60))).toBe(true);
    const q = markMorningSaid(e);
    expect(morningLineDue(q, absMinute(8, 6 * 60))).toBe(false);
    expect(markMorningSaid(q)).toBe(q);
    expect(q.queue).toContain('e1');
    expect(STORY_LINES.e1).toBe('Old friend of yours?');
    expect(nextLine({ ...q, queue: ['e1'] }, true)!.text).toBe('Old friend of yours?');
    const early = markEpilogueSeen(s5(), '2026-12-13', absMinute(7, 2 * 60));
    expect(morningLineDue(early, absMinute(7, 6 * 60))).toBe(true);
    expect(morningLineDue(s5(), absMinute(30, 400))).toBe(false);
  });
  it('the Pale One log fact is replaced once E1 is told', () => {
    expect(storyFactReplacement(s5(), 'pale')).toBeUndefined();
    const e = markEpilogueSeen(s5(), '2026-12-13', 100);
    expect(storyFactReplacement(e, 'pale')).toContain('twice');
    expect(storyFactsFor(e, 'pale').join(' ')).not.toContain('twice');
  });
  it('survives a save round trip; an epilogue without S5 is dropped', () => {
    let e = markEpilogueSeen(s5(), '2026-12-13', absMinute(7, 14 * 60));
    e = markMorningSaid(e);
    const back = normalizeStory(JSON.parse(JSON.stringify(e)));
    expect(back.epilogue).toBe(true);
    expect(back.epilogueAt).toBe(absMinute(7, 14 * 60));
    expect(back.morningSaid).toBe(true);
    const armed = armFinale(told(), doneSea(), 5000);
    expect(normalizeStory(JSON.parse(JSON.stringify(armed))).finaleArmed).toBe(5000);
    expect(normalizeStory({ done: {}, queue: [], pale: false, epilogue: true }).epilogue).toBeUndefined();
  });
});

describe('after the story: bottle notes and the winking star', () => {
  const ids = new Set(POST_STORY_NOTES.map((n) => n.id));
  it('post-story notes are 6-8 and never in the pool before S5', () => {
    expect(POST_STORY_NOTES.length).toBeGreaterThanOrEqual(6);
    expect(POST_STORY_NOTES.length).toBeLessThanOrEqual(8);
    expect(NOTES).toHaveLength(13);
    for (const m of [0, 300, 720, 1300]) {
      const before = notesAt(m, false).map((n) => n.id);
      for (const id of ids) expect(before).not.toContain(id);
      const after = notesAt(m, true).map((n) => n.id);
      for (const id of ids) expect(after).toContain(id);
    }
  });
  it('picking never gives a post-story note before S5, and can after', () => {
    const r = seededRng(7);
    let notes = newNotes();
    for (let i = 0; i < 300; i++) {
      const pk = pickNote(notes, 600, r, false);
      expect(ids.has(pk.note.id)).toBe(false);
      notes = pk.notes;
    }
    let seen = false;
    const r2 = seededRng(7);
    notes = newNotes();
    for (let i = 0; i < 300; i++) {
      const pk = pickNote(notes, 600, r2, true);
      if (ids.has(pk.note.id)) seen = true;
      notes = pk.notes;
    }
    expect(seen).toBe(true);
    expect(openBottle(newPlayer(), 600, seededRng(3), true).contents).toBeDefined();
  });
  it('post-story note ids are known after a save round trip', () => {
    const id = POST_STORY_NOTES[0].id;
    expect(noteById(id)).toBeDefined();
    expect(normalizeNotes({ read: [id, 'junk'] }).read).toEqual([id]);
  });
  it('the wink is a lake moment only after S5, only between 21:00 and 04:00', () => {
    expect(POST_STORY_KINDS).toEqual(['wink']);
    expect(MOMENTS.wink.fromHour).toBe(21);
    expect(MOMENTS.wink.toHour).toBe(4);
    for (const m of [0, 3 * 60, 21 * 60, 23 * 60 + 59]) {
      expect(momentsAt(m, 'lake', [], undefined, false)).not.toContain('wink');
      expect(momentsAt(m, 'lake', [], undefined, true)).toContain('wink');
    }
    for (const m of [4 * 60 + 1, 12 * 60, 20 * 60 + 59]) expect(momentsAt(m, 'lake', [], undefined, true)).not.toContain('wink');
    for (const id of ['river-bend', 'old-quarry', 'sea-pier']) expect(momentsAt(23 * 60, id, [], undefined, true)).not.toContain('wink');
  });
});
