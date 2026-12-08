import { STORY_TUNING } from '../data/story';
import { hasKey, tr, trList, type LineKey } from '../../i18n';
import { chaptersOf, slotFree, type StoryState } from './story';

/**
 * The story compass (slice 42, ROADMAP A2), pure: for each place she can reach, the next unseen chapter and why she
 * has (or has not) got it yet. It reads the same rules as `todaysChapter` (strict order per place, a milestone per
 * chapter, a cap per real date) but never changes anything.
 */
export type CompassStatus = 'done' | 'locked' | 'ready' | 'tomorrow';

export interface CompassRow {
  place: string;
  status: CompassStatus;
  /** The next unseen chapter (null once the place is done). */
  chapterId: string | null;
  /** She is standing at this place (matters for `ready`: "waiting here" or "waiting at ..."). */
  here: boolean;
  /** The day's cap (2, or 3 in catch-up), for the "tomorrow" line. */
  cap: number;
  /** This place's checklist is done (the sea's teaser after S4 changes from "the checklist, then the dawn" to "now only the dawn"). */
  checklistDone?: boolean;
}

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/**
 * `reachable` lists the places she can fish (see `openPlaceIds`); `current` is where she stands (it comes first, the rest keep
 * their order). `catchUp` is the same flag `todaysChapter` takes. A place with no chapters is left out.
 */
export function storyCompass(
  story: StoryState,
  milestones: Readonly<Record<string, boolean>>,
  today: string,
  current: string,
  catchUp: boolean,
  reachable: readonly string[],
  /** The places whose checklist is done (slice 51c: the sea's teaser reads it). */
  checklistDone: Readonly<Record<string, boolean>> = {},
): CompassRow[] {
  const cap = catchUp ? STORY_TUNING.catchUpPerDay : STORY_TUNING.perDay;
  const free = slotFree(story, today, catchUp);
  const rows: CompassRow[] = [];
  for (const place of reachable) {
    const chapters = chaptersOf(place);
    if (chapters.length === 0) continue;
    const next = chapters.find((c) => !has(story.done, c.id)) ?? null;
    // The finale ignores the day's cap (slice 51f).
    const status: CompassStatus = next === null ? 'done' : milestones[next.id] !== true ? 'locked' : free || next.ignoresCap === true ? 'ready' : 'tomorrow';
    rows.push({ place, status, chapterId: next?.id ?? null, here: place === current, cap, ...(checklistDone[place] === true ? { checklistDone: true } : {}) });
  }
  return [...rows.filter((r) => r.here), ...rows.filter((r) => !r.here)];
}

/**
 * Pajkel's "enough for today" line is due: the next chapter at the place she is at has its milestone met but today's cap is
 * reached, and he has not said it on this date yet.
 */
export function capLineDue(story: StoryState, milestones: Readonly<Record<string, boolean>>, today: string, place: string, catchUp: boolean): boolean {
  if (story.capSaid === today) return false;
  return storyCompass(story, milestones, today, place, catchUp, [place]).some((r) => r.status === 'tomorrow');
}

/** He said it: remembered for this date. */
export const markCapSaid = (s: StoryState, today: string): StoryState => (s.capSaid === today ? s : { ...s, capSaid: today });

/** The text of a row in the current language (`placeNameOf` gives a place's display name). */
export function compassLine(row: CompassRow, placeNameOf: (id: string) => string): string {
  switch (row.status) {
    case 'done':
      // The sea's story is told with the finale (slice 51f): the last line says nothing ends.
      return tr(row.place === 'old-quarry' ? 'compass.quarryDone' : row.place === 'sea-pier' ? 'compass.seaTold' : 'compass.done');
    case 'locked': {
      // Before the finale the sea says what is left (the checklist, then the dawn).
      if (row.chapterId === 'S5' && row.checklistDone) return tr('compass.seaDoneChecklist');
      const hintKey = `compass.hint.${row.chapterId}`;
      return tr('compass.next') + (row.chapterId !== null && hasKey(hintKey) ? tr(hintKey as LineKey) : '');
    }
    case 'ready':
      return row.chapterId === 'S5' ? tr('compass.seaReady') : row.here ? tr('compass.readyHere') : tr('compass.readyElsewhere', { target: placeNameOf(row.place) });
    case 'tomorrow':
      return tr('compass.tomorrow', { n: trList('compass.numberWords')[row.cap - 1] ?? String(row.cap) });
  }
}
