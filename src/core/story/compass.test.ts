import { describe, expect, it } from 'vitest';
import { CHAPTERS, STORY_LINES } from '../data/story';
import { EN_STRINGS } from '../../i18n/en';
import { capLineDue, compassLine, markCapSaid, storyCompass } from './compass';
import { newStory, normalizeStory, type StoryState } from './story';

const TODAY = '2026-11-30';
const ALL_IDS = Object.values(CHAPTERS).flat().map((c) => c.id);
const met = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, true]));
const seen = (ids: string[], on: Record<string, string> = {}): StoryState => ({ ...newStory(), done: { ...Object.fromEntries(ids.map((id) => [id, '2026-11-01'])), ...on } });
const name = (id: string) => ({ 'quiet-lake': 'Quiet Lake', 'river-bend': 'River bend', 'old-quarry': 'Old quarry' })[id] ?? id;

describe('storyCompass', () => {
  it('locked: the next chapter\'s milestone is not met yet', () => {
    const rows = storyCompass(newStory(), {}, TODAY, 'quiet-lake', false, ['quiet-lake']);
    expect(rows).toEqual([{ place: 'quiet-lake', status: 'locked', chapterId: 'Q1', here: true, cap: 2 }]);
    expect(compassLine(rows[0], name)).toBe('Next: Catch your first fish.');
  });
  it('ready: milestone met and the day has a free slot; here or elsewhere', () => {
    const s = seen(['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7']);
    const rows = storyCompass(s, met('R1'), TODAY, 'quiet-lake', false, ['quiet-lake', 'river-bend']);
    expect(rows.map((r) => [r.place, r.status])).toEqual([['quiet-lake', 'done'], ['river-bend', 'ready']]);
    expect(compassLine(rows[1], name)).toBe('Something is waiting for you at River bend.');
    const atRiver = storyCompass(s, met('R1'), TODAY, 'river-bend', false, ['quiet-lake', 'river-bend']);
    expect(atRiver[0]).toMatchObject({ place: 'river-bend', status: 'ready', here: true });
    expect(compassLine(atRiver[0], name)).toBe('A sealed note is waiting here. Check the water or the notice board.');
  });
  it('tomorrow: milestone met but today\'s cap is reached (two a day, three in catch-up)', () => {
    const s = seen(['Q1'], { Q2: TODAY, Q3: TODAY });
    const rows = storyCompass(s, met('Q4'), TODAY, 'quiet-lake', false, ['quiet-lake']);
    expect(rows[0]).toMatchObject({ status: 'tomorrow', chapterId: 'Q4', cap: 2 });
    expect(compassLine(rows[0], name)).toBe("W.'s notes drift in slowly: two a day. The next one comes tomorrow.");
    // catch-up lifts the cap to three, so two seen today leaves a slot
    expect(storyCompass(s, met('Q4'), TODAY, 'quiet-lake', true, ['quiet-lake'])[0].status).toBe('ready');
    const three = seen(['Q1'], { Q2: TODAY, Q3: TODAY, Q4: TODAY });
    const t = storyCompass(three, met('Q5'), TODAY, 'quiet-lake', true, ['quiet-lake'])[0];
    expect(t.status).toBe('tomorrow');
    expect(compassLine(t, name)).toContain('three a day');
  });
  it('a locked chapter stays locked even when the cap is reached', () => {
    const s = seen([], { Q1: TODAY, Q2: TODAY });
    expect(storyCompass(s, {}, TODAY, 'quiet-lake', false, ['quiet-lake'])[0].status).toBe('locked');
  });
  it('done: every chapter of the place is seen; the quarry points to the sea', () => {
    const rows = storyCompass(seen(ALL_IDS), {}, TODAY, 'old-quarry', false, ['quiet-lake', 'river-bend', 'old-quarry']);
    expect(rows.map((r) => r.status)).toEqual(['done', 'done', 'done']);
    expect(rows[0].place).toBe('old-quarry');
    expect(compassLine(rows[0], name)).toBe('The road ends at the sea. W. is waiting there. (Coming in a later update.)');
    expect(compassLine(rows[1], name)).toBe('Every page here is read.');
  });
  it('only reachable places show, the current one first, strict order picks the first unseen chapter', () => {
    const s = seen(['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'R1', 'R2']);
    const rows = storyCompass(s, met('R4'), TODAY, 'river-bend', false, ['quiet-lake', 'river-bend']);
    // R3 is next at the river, and R4's milestone being met does not skip it
    expect(rows[0]).toMatchObject({ place: 'river-bend', chapterId: 'R3', status: 'locked' });
    expect(rows).toHaveLength(2);
    expect(storyCompass(s, {}, TODAY, 'quiet-lake', false, ['quiet-lake'])).toHaveLength(1);
  });
  it('does not mutate its input', () => {
    const s = seen(['Q1']);
    const copy = JSON.stringify(s);
    storyCompass(s, met('Q2'), TODAY, 'quiet-lake', false, ['quiet-lake']);
    expect(JSON.stringify(s)).toBe(copy);
  });
});

describe('compass hints and lines', () => {
  it('every chapter has a hint, and nothing else', () => {
    const hints = Object.keys(EN_STRINGS).filter((k) => k.startsWith('compass.hint.')).map((k) => k.slice('compass.hint.'.length));
    expect(hints.sort()).toEqual([...ALL_IDS].sort());
  });
  it('the new Pajkel lines are bubble sized and known to the story', () => {
    for (const id of ['capToday', 'r5', 'o6']) {
      const t = EN_STRINGS[`pajkel.story.${id}` as keyof typeof EN_STRINGS] as string;
      expect(t.length).toBeLessThanOrEqual(40);
      expect(STORY_LINES[id]).toBe(t);
    }
  });
  it('R5 and O6 now have a Pajkel line', () => {
    const after = (id: string) => Object.values(CHAPTERS).flat().find((c) => c.id === id)!.after;
    expect(after('R5')).toEqual(['r5']);
    expect(after('O6')).toEqual(['o6']);
  });
});

describe('Pajkel says why not today', () => {
  const capped = seen(['Q1'], { Q2: TODAY, Q3: TODAY });
  it('is due when the next chapter is ready but the cap is reached, once per date', () => {
    expect(capLineDue(capped, met('Q4'), TODAY, 'quiet-lake', false)).toBe(true);
    const said = markCapSaid(capped, TODAY);
    expect(capLineDue(said, met('Q4'), TODAY, 'quiet-lake', false)).toBe(false);
    expect(capLineDue(said, met('Q4'), '2026-12-01', 'quiet-lake', false)).toBe(false); // new date: the cap is free again
  });
  it('is not due while the next milestone is unmet, a slot is free, or the place is done', () => {
    expect(capLineDue(capped, {}, TODAY, 'quiet-lake', false)).toBe(false);
    expect(capLineDue(capped, met('Q4'), TODAY, 'quiet-lake', true)).toBe(false);
    expect(capLineDue(seen(ALL_IDS), {}, TODAY, 'quiet-lake', false)).toBe(false);
  });
  it('is said again on a later capped date, and the date survives normalising', () => {
    const next = markCapSaid(capped, '2026-11-01');
    expect(capLineDue(next, met('Q4'), TODAY, 'quiet-lake', false)).toBe(true);
    expect(normalizeStory({ ...capped, capSaid: TODAY }).capSaid).toBe(TODAY);
    expect(normalizeStory({ ...capped, capSaid: 'junk' }).capSaid).toBeUndefined();
    expect(normalizeStory(capped).capSaid).toBeUndefined();
  });
});
