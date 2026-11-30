import { STORY_TUNING } from '../data/story';
import { COMPASS_HINTS, COMPASS_TEXT, NUMBER_WORDS } from '../../i18n/storyCompass.en';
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
): CompassRow[] {
  const cap = catchUp ? STORY_TUNING.catchUpPerDay : STORY_TUNING.perDay;
  const free = slotFree(story, today, catchUp);
  const rows: CompassRow[] = [];
  for (const place of reachable) {
    const chapters = chaptersOf(place);
    if (chapters.length === 0) continue;
    const next = chapters.find((c) => !has(story.done, c.id)) ?? null;
    const status: CompassStatus = next === null ? 'done' : milestones[next.id] !== true ? 'locked' : free ? 'ready' : 'tomorrow';
    rows.push({ place, status, chapterId: next?.id ?? null, here: place === current, cap });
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

/** The text of a row (`placeNameOf` gives a place's display name). Not run through `tr()`: callers do that. */
export function compassLine(row: CompassRow, placeNameOf: (id: string) => string): string {
  const T = COMPASS_TEXT;
  switch (row.status) {
    case 'done':
      return row.place === 'old-quarry' ? T.quarryDone : T.done;
    case 'locked':
      return T.nextPrefix + (row.chapterId !== null && has(COMPASS_HINTS, row.chapterId) ? COMPASS_HINTS[row.chapterId] : '');
    case 'ready':
      return row.here ? T.readyHere : T.readyElsewhere.replace('{target}', placeNameOf(row.place));
    case 'tomorrow':
      return T.tomorrow.replace('{n}', NUMBER_WORDS[row.cap] ?? String(row.cap));
  }
}
