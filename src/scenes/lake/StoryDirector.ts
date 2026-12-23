import { FIRSTBORN } from '../../core/data/cave';
import { inWinter } from '../../core/christmas/season';
import { giveItem } from '../../core/christmas/state';
import { PENDANT_ID } from '../../core/christmas/items';
import { capLineDue, markCapSaid, storyCompass, type CompassRow } from '../../core/story/compass';
import { allDone as checklistAllDone } from '../../core/checklist/checklist';
import { showBottleCard, showChapterCard, showStoryCard } from '../../ui/bottleCard';
import { CHAPTERS, E1_BEAT, FINALE_CARD, FINALE_GIFT, FERRYMAN_BEAT, IRONJAW_BEAT, OTHER_ANGLER_BEAT, PALE_BEAT, STORY_TUNING, type ChapterDef } from '../../core/data/story';
import { absMinute, armFinale, finaleMode, finaleSeen, inFinaleDawn, markEpilogueSeen, markMorningSaid, morningLineDue, blinkIsNight, blinkLines, eyeLines, recordQuarryVisit, chapterById, chaptersOf, chapterWaits, q7Lines, lineText, markFerrymanSeen, markIronjawSeen, markOtherAnglerSeen, markPaleSeen, markSecondBlink, markSeen, secondBlinkDue, nextLine, queueLines, recordRiverVisit, recordSeaVisit, seaChecklistDone, storyMilestones, storyOf, todaysChapter, isNightVisit, withFlag } from '../../core/story/story';
import { scaleSprite } from '../../art/finaleArt';
import { spriteCanvas } from '../../ui/spriteCanvas';
import { markSeen as markHintSeen } from '../../core/tips';
import { openPlaceIds } from '../../core/carMap';
import { timeOfDay } from '../../core/clock';
import { HINT_GAP_MS, PAJKEL_HINT_FISH, PAJKEL_HINT_LINES, TROPHY_BAIT_LINE, TROPHY_NOW_LINES, TROPHY_SHORT } from '../../core/data/rare';
import { trophyBaitMiss, trophyWindowNow } from '../../core/rare';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER } from '../../core/data/locations';
import { chosenBait, seaGearOf, type PlayerState } from '../../core/inventory';
import { tr, trList } from '../../i18n';
import { baitById } from '../../core/data/baits';
import { FROSTJAW } from '../../core/data/ice';
import { companionPress, isInCar, pickLine } from '../companions/behaviour';
import { SNOW_LINES, weatherLinesFor } from '../../core/data/pajkelLines';
import { weatherLineDue } from '../../core/daily/weather';
import type { LakeScene } from '../LakeScene';

/** The cards that wait for a calm moment, in the order they are shown (the Pale One's always before the epilogue). */
const CARD_ORDER = ['ferryman', 'ironjaw', 'otherAngler', 'chest', 'firstborn', 'pale', 'epilogue'] as const;

type PendingCard = (typeof CARD_ORDER)[number];

/** Real ms of calm play before today's chapter shows up (60-90 s). */
function rollStoryDelay(): number {
  return STORY_TUNING.delayMs.min + Math.random() * (STORY_TUNING.delayMs.max - STORY_TUNING.delayMs.min);
}

/** Lake screen: the angler on the dock, casting a float into the lake. */
const ALL_MILESTONES: Record<string, boolean> = Object.fromEntries(Object.values(CHAPTERS).flat().map((c) => [c.id, true]));

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'catches' | 'clock' | 'companions' | 'elapsed' | 'finale' | 'happenings' | 'hud' | 'loc' | 'moments' | 'notices' | 'panel' | 'panels' | 'player'
  | 'restKind' | 'roads' | 'setPlayer' | 'sleep' | 'state' | 'story' | 'swallowUp' | 'talk' | 'tideNow' | 'today' | 'weather'
>;

/** The story (slice 21): which chapter is due, when it is told, and the cards that follow it. */
export class StoryDirector {
  /** Dev flag ?milestones=all: every story milestone counts as met (sandboxed). */
  milestonesAll = false;
  /** Real ms until Pajkel next says a rare-fish hint while idle (-1 = not set yet). */
  private hintLineMs = -1;
  storyOn = true;
  /** Dev flag ?journal=all: the road counts as fixed for the Story tab. */
  journalAll = false;
  storyRun: { chapter: ChapterDef; night: boolean; preMs: number; bonus?: 'blink' } | null = null;
  /** Ms until the second-chance night blink starts (-1: its conditions do not hold now). */
  private secondBlinkMs = -1;
  storyTimerMs = rollStoryDelay();
  /** The trophy window Pajkel last nudged about (day, time of day, weather hour, species), so he says it once per window. */
  private trophyNudgeKey = '';
  /** ... and the window + wrong bait he last named the right bait for. */
  private trophyBaitKey = '';
  /** The due chapter is holding its timer (the night blink before Pajkel is in the car). */
  private storyWaiting = false;
  storyLineMs = 0;
  /** The chapter whose card was already shown this.h visit (R1 shows its card once even if the picture after it is cut short). */
  private cardShownFor: string | null = null;
  /** Dev flag ?story=Qn: that chapter is today's, whatever the date rule says (null once seen). */
  storyDev: ChapterDef | null = null;
  /** The Pale One slipped back and its card waits for a calm moment. */
  /** The cards that wait for a calm moment. */
  pendingCards = new Set<PendingCard>();
  private finaleArmMs = 0;

  constructor(private readonly h: Host) {}

/**
   * Today's chapter at this.h place, ready to be told: null while it waits (the night blink before Pajkel is in the car),
   * so the sign shows no seal and a tap on it cannot start it early as the day bottle.
   */
  dueChapter(): ChapterDef | null {
    const chapter = this.nextChapter();
    return chapter && chapterWaits(chapter, this.h.clock.minute, isInCar(this.h.companions.state)) ? null : chapter;
  }

  /** Today's chapter at this.h place: the dev flag, else the pure date rule (only when the story is on). */
  private nextChapter(): ChapterDef | null {
    if (!this.storyOn || this.h.loc.storyPlaceId === null) return null;
    return this.storyDev ?? todaysChapter(storyOf(this.h.player), this.h.today, this.h.loc.storyPlaceId, this.currentMilestones(), this.h.notices.checklistCatchUp());
  }

  /** Which chapter milestones are met (all of them with the dev flag ?milestones=all). */
  private currentMilestones(): Record<string, boolean> {
    const base = this.milestonesAll ? ALL_MILESTONES : storyMilestones(this.h.player);
    // The finale (S5, slice 51f) is due by the clock, not by a flag of the save: the sea checklist done, then the next dawn (or, if it was missed, her next visit).
    return this.h.loc.id === SEA_PIER.id ? { ...base, S5: base.S5 === true || this.finaleModeNow() !== null } : base;
  }

  /** Is the finale due now, and how (`dawn` or `late`)? Null away from the sea. */
  private finaleModeNow(): 'dawn' | 'late' | null {
    return this.h.loc.id === SEA_PIER.id ? finaleMode(storyOf(this.h.player), absMinute(this.h.clock.day, this.h.clock.minute), this.h.clock.minute) : null;
  }

  /** The story compass for the notice board's Story tab (slice 42): the places she can reach, where she stands first. */
  compassRows(): CompassRow[] {
    const riverDone = this.h.roads.travelAny || this.journalAll || checklistAllDone(this.h.player, 'river-bend');
    const open = openPlaceIds(this.h.roads.travelAny || this.h.roads.roadFixed(), this.h.loc.id, riverDone);
    return storyCompass(storyOf(this.h.player), this.currentMilestones(), this.h.today, this.h.loc.storyPlaceId ?? QUIET_LAKE.id, this.h.notices.checklistCatchUp(), open, { 'sea-pier': seaChecklistDone(this.h.player) });
  }

  /** A chapter is due or being told: random moments wait. */
  storyBusy(): boolean {
    return this.storyRun !== null || this.dueChapter() !== null;
  }

  /** The small extras (slice 62: Bestia's find, the derby's results) let a chapter go first, but one left waiting holds them back only this.h long. */
  storyHolds(): boolean {
    return this.storyRun !== null || (this.dueChapter() !== null && this.h.elapsed < 60_000);
  }

  /** The wax seal on the notice board: today's chapter is waiting or out on the water. */
  storyBadge(): boolean {
    return this.storyBusy();
  }

  storyCalm(): boolean {
    const c = this.h.companions.state;
    const calmKind = this.h.state.kind === 'idle' || this.h.restKind() === 'waiting';
    return calmKind && !this.h.panel && !this.h.sleep.sleepFade && !this.h.sleep.bedPending && (c.mode !== 'bed' || isInCar(c)) && this.h.moments.kind === null && this.h.story.kind === null;
  }

  updateStory(deltaMs: number): void {
    this.recordVisits(deltaMs);
    this.showPendingCard();
    this.storyLineMs = Math.max(0, this.storyLineMs - deltaMs);
    this.speakUp(deltaMs);
    // The chapter: first Q3's line before the bottle, then the delivery timer.
    const run = this.storyRun;
    if (run && run.preMs > 0) {
      run.preMs -= deltaMs;
      if (run.preMs <= 0) this.h.story.start('bottle');
      return;
    }
    if (run || !this.storyOn) return;
    // The night blink waits (the timer is held) until Pajkel is asleep in the car, then fires soon after.
    const chapter = this.dueChapter();
    const waits = chapter === null && this.nextChapter() !== null;
    if (waits) this.storyWaiting = true;
    else if (this.storyWaiting) {
      this.storyWaiting = false;
      this.storyTimerMs = Math.min(this.storyTimerMs, 5000);
    }
    if (!chapter && this.nextChapter() === null) this.updateSecondBlink(deltaMs);
    if (!chapter || !this.storyCalm()) return;
    // The finale does not wait the usual minute: the dawn is short.
    if (chapter.kind === 'finale') this.storyTimerMs = Math.min(this.storyTimerMs, STORY_TUNING.finaleDelayMs);
    this.storyTimerMs -= deltaMs;
    if (this.storyTimerMs <= 0) this.beginChapter(chapter);
  }

  /** What being here now counts for: the night, the river's dusk, the quarry's noon, the sea's days and its dawn. */
  private recordVisits(deltaMs: number): void {
    // First night visit: the game clock at or after 21:00 while playing (Q4's milestone).
    if (this.h.player.milestones?.night !== true && isNightVisit(this.h.clock.minute)) this.h.setPlayer(withFlag(this.h.player, 'night'));
    // At the river, the dusk (or the night coming without a dusk visit) opens R4 (slice 25e); the pure helper returns the same player when nothing changes.
    if (this.h.loc.id === RIVER_BEND.id) {
      const seen = recordRiverVisit(this.h.player, this.h.clock.minute);
      if (seen !== this.h.player) this.h.setPlayer(seen);
    }
    // At the quarry, the visit (O1) and the noon hours (O4) are recorded the same way (slice 35d).
    if (this.h.loc.id === OLD_QUARRY.id) {
      const seenHere = recordQuarryVisit(this.h.player, this.h.clock.minute);
      if (seenHere !== this.h.player) this.h.setPlayer(seenHere);
    }
    // At the sea, the visit (S1) and the real date of her latest visit (S2 and S3 want a later day than the chapter before) are recorded (slice 51c).
    if (this.h.loc.id === SEA_PIER.id) {
      const seenHere = recordSeaVisit(this.h.player, this.h.today);
      if (seenHere !== this.h.player) this.h.setPlayer(seenHere);
      // The sea checklist is done: remember when, so the finale waits for the next dawn after it (slice 51f). Looked at once a second.
      this.finaleArmMs -= deltaMs;
      if (this.finaleArmMs <= 0) {
        this.finaleArmMs = 1000;
        const st = storyOf(this.h.player);
        if (st.finaleArmed === undefined && !finaleSeen(st)) {
          const armed = armFinale(st, this.h.player, absMinute(this.h.clock.day, this.h.clock.minute));
          if (armed.finaleArmed !== undefined) this.h.setPlayer({ ...this.h.player, story: armed });
        }
      }
    }
    // The epilogue's line: the first 06:00 after the Pale One came back, Pajkel asks about the old friend (queued; he says it when he can speak).
    {
      const st = storyOf(this.h.player);
      if (st.epilogue && !st.morningSaid && morningLineDue(st, absMinute(this.h.clock.day, this.h.clock.minute))) this.h.setPlayer({ ...this.h.player, story: markMorningSaid(st) });
    }
  }

  /** The card waits for a calm moment, then opens by itself. */
  queueCard(id: PendingCard): void {
    this.pendingCards.add(id);
  }

  /** One waiting card at a time, in this.h order, once she is idle with nothing open. */
  private showPendingCard(): void {
    if (this.pendingCards.size === 0 || this.h.state.kind !== 'idle' || this.h.panel || this.h.sleep.sleepFade) return;
    const id = CARD_ORDER.find((c) => this.pendingCards.has(c));
    if (!id) return;
    this.pendingCards.delete(id);
    this.h.swallowUp = false;
    const story = storyOf(this.h.player);
    const tell = (title: string, lines: readonly string[], told: Partial<PlayerState>, after?: string) => {
      this.h.setPlayer({ ...this.h.player, ...told });
      this.h.panel = showStoryCard(title, lines, () => {
        this.h.panel = null;
        if (after) this.h.companions.say(after);
        this.storyLineMs = Math.max(this.storyLineMs, after ? 4000 : 1000);
      });
    };
    switch (id) {
      case 'ferryman':
        return tell(FERRYMAN_BEAT.title, FERRYMAN_BEAT.lines, { story: markFerrymanSeen(story, this.h.today) });
      case 'ironjaw':
        return tell(IRONJAW_BEAT.title, IRONJAW_BEAT.lines, { story: markIronjawSeen(story, this.h.today) });
      case 'otherAngler':
        return tell(OTHER_ANGLER_BEAT.title, OTHER_ANGLER_BEAT.lines, { story: markOtherAnglerSeen(story, this.h.today) });
      case 'chest':
        if (this.h.catches.chestLoot) this.h.catches.openTreasureCard(this.h.catches.chestLoot);
        this.h.catches.chestLoot = null;
        return;
      case 'firstborn':
        return tell(tr('cave.story.title'), trList('cave.story.lines'), { seen: markHintSeen(this.h.player.seen, 'firstbornCard') }, tr('cave.after'));
      case 'pale':
        return tell(PALE_BEAT.title, PALE_BEAT.lines, { story: markPaleSeen(story, this.h.today) });
      case 'epilogue':
        return tell(E1_BEAT.title, E1_BEAT.lines, { story: markEpilogueSeen(story, this.h.today, absMinute(this.h.clock.day, this.h.clock.minute)) });
    }
  }

  /** What Pajkel has to say when it is quiet: the welcome, the weather, a trophy's hour, a hint, then the story's lines. */
  private speakUp(deltaMs: number): void {
    /** Nothing else is going on and he is free to talk (asked again before every line: the one before may just have been said). */
    const canSay = () => (this.h.state.kind === 'idle' || this.h.restKind() === 'waiting') && !this.h.panel && !this.h.panels.nameCardOpen && !this.h.sleep.sleepFade && this.h.companions.state.bubble === null && this.h.talk.pajCanSpeak();
    // Pajkel's welcome back, then his weather line, once per weather change (real hour), a few seconds after the first calm moment (slice 23b).
    this.h.talk.updateWelcome(deltaMs, canSay());
    const wid = this.h.weather.weatherId();
    if (wid && this.h.elapsed > 3500 && canSay() && weatherLineDue(this.h.player.weatherSeen, this.h.weather.weatherKey)) {
      this.h.setPlayer({ ...this.h.player, weatherSeen: this.h.weather.weatherKey });
      this.h.companions.say(pickLine(wid === 'rain' && inWinter(this.h.today) ? SNOW_LINES : weatherLinesFor(wid, this.h.clock.minute)));
      this.storyLineMs = Math.max(this.storyLineMs, 4000);
    }
    // A trophy's weather and time are right now (2026-11-29, nobody found the Barbel King): Pajkel says plainly what to do, once per window.
    if (wid && this.h.elapsed > 6000 && canSay() && this.storyLineMs <= 0) {
      // Old Flat needs lugworms, which only the bait spade digs: no nudge before it (its notice-board hint says so softly).
      const id = trophyWindowNow(this.h.loc.id, wid, this.h.clock.minute, (sp) => !!this.h.player.log[sp] || (sp === 'oldFlat' && !seaGearOf(this.h.player).spade), this.h.loc.id === SEA_PIER.id ? this.h.tideNow().state : undefined);
      const key = id ? `${this.h.clock.day}:${timeOfDay(this.h.clock.minute)}:${this.h.weather.weatherKey}:${id}` : '';
      const bait = chosenBait(this.h.player);
      const miss = id ? trophyBaitMiss(id, bait) : undefined;
      if (id && key !== this.trophyNudgeKey && TROPHY_NOW_LINES[id]) {
        this.trophyNudgeKey = key;
        this.h.companions.say(TROPHY_NOW_LINES[id]);
        this.storyLineMs = Math.max(this.storyLineMs, 5000);
      } else if (id && miss && `${key}:${bait ?? 'worm'}` !== this.trophyBaitKey && this.h.state.kind === 'waiting') {
        // Fishing in the window with the wrong bait: he names the right one, once per window and bait.
        this.trophyBaitKey = `${key}:${bait ?? 'worm'}`;
        this.h.companions.say(TROPHY_BAIT_LINE.replace('{bait}', baitById(miss)?.name ?? miss).replace('{fish}', TROPHY_SHORT[id] ?? 'It'));
        this.storyLineMs = Math.max(this.storyLineMs, 5000);
      }
    }
    // Pajkel hints at Old Mossback now and then while idle (slice 23d), more often on a foggy day; not once it is caught.
    if (this.hintLineMs < 0) this.hintLineMs = this.hintGap();
    this.hintLineMs -= deltaMs;
    if (this.hintLineMs <= 0 && canSay() && this.storyLineMs <= 0) {
      this.hintLineMs = this.hintGap();
      // He hints at a trophy of this.h place he has a line for and she has not caught (slice 25f: the lake's Old Mossback, the river's Barbel King and Ferry pike).
      const hintable = (PAJKEL_HINT_FISH[this.h.loc.id] ?? []).filter((id) => !this.h.player.log[id]);
      if (this.h.loc.cave) {
        if (!this.h.player.log[FIRSTBORN.speciesId]) {
          this.h.companions.say(pickLine(trList('cave.hint')));
          this.storyLineMs = Math.max(this.storyLineMs, 4000);
        }
      } else if (this.h.loc.ice && !this.h.player.log[FROSTJAW.speciesId]) {
        this.h.companions.say(pickLine(trList('pond.hint')));
        this.storyLineMs = Math.max(this.storyLineMs, 4000);
      } else if (hintable.length > 0) {
        this.h.companions.say(pickLine(PAJKEL_HINT_LINES[hintable[Math.floor(Math.random() * hintable.length)]]));
        this.storyLineMs = Math.max(this.storyLineMs, 4000);
      }
    }
    // The story's own lines are said over the name card too.
    const calm = this.h.state.kind === 'idle' || this.h.restKind() === 'waiting';
    if (this.storyLineMs <= 0 && calm && !this.h.panel && !this.h.sleep.sleepFade && this.h.companions.state.bubble === null) {
      const next = nextLine(storyOf(this.h.player), this.h.talk.pajCanSpeak());
      if (next) {
        this.h.setPlayer({ ...this.h.player, story: next.story });
        this.h.companions.say(next.text);
        this.storyLineMs = STORY_TUNING.lineGapMs.min + Math.random() * (STORY_TUNING.lineGapMs.max - STORY_TUNING.lineGapMs.min);
      } else if (this.storyOn && !this.storyRun && !this.storyDev && this.h.story.kind === null && this.h.talk.pajCanSpeak() && this.h.loc.storyPlaceId !== null && capLineDue(storyOf(this.h.player), this.currentMilestones(), this.h.today, this.h.loc.storyPlaceId, this.h.notices.checklistCatchUp())) {
        // The next chapter is ready but today's cap is reached: Pajkel says why not now, once per real date (slice 42).
        this.h.setPlayer({ ...this.h.player, story: markCapSaid(storyOf(this.h.player), this.h.today) });
        this.h.companions.say(tr('pajkel.story.capToday'));
        this.storyLineMs = STORY_TUNING.lineGapMs.min + Math.random() * (STORY_TUNING.lineGapMs.max - STORY_TUNING.lineGapMs.min);
      }
    }
  }

  /** Q4 was told by day: the first calm night at the quiet lake with Pajkel asleep in the car, the blink plays once more. */
  private updateSecondBlink(deltaMs: number): void {
    const q4 = chapterById('Q4');
    const here = q4 !== undefined && this.h.loc.storyPlaceId !== null && chaptersOf(this.h.loc.storyPlaceId).some((c) => c.id === q4.id);
    const night = timeOfDay(this.h.clock.minute) === 'night';
    if (!q4 || !here || !secondBlinkDue(storyOf(this.h.player), night, isInCar(this.h.companions.state))) {
      this.secondBlinkMs = -1;
      return;
    }
    if (!this.storyCalm()) return; // a fight or panel: the timer waits where it is
    if (this.secondBlinkMs < 0) this.secondBlinkMs = 5000;
    this.secondBlinkMs -= deltaMs;
    if (this.secondBlinkMs > 0) return;
    this.secondBlinkMs = -1;
    this.storyRun = { chapter: q4, night: true, preMs: 0, bonus: 'blink' };
    this.h.story.start('blink');
  }

  beginChapter(chapter: ChapterDef): void {
    const c = this.h.companions.state;
    this.storyRun = { chapter, night: false, preMs: 0 };
    switch (chapter.kind) {
      case 'card':
      case 'posts':
      case 'stick': {
        // A card (River bend R1, R2, R6) opens only while she is idle; with the line out it waits a few seconds and tries again.
        if (this.h.state.kind !== 'idle' && this.cardShownFor !== chapter.id) {
          this.storyRun = null;
          this.storyTimerMs = STORY_TUNING.retryMs / 4;
          return;
        }
        const play = () => {
          // R1 counts as seen when the stick starts to float (it plays out, or ends with a tap, on its own).
          if (chapter.kind === 'stick' || chapter.kind === 'posts') {
            this.h.story.start(chapter.kind);
            this.completeChapter();
          }
          else this.completeChapter();
        };
        if (this.cardShownFor === chapter.id) play();
        else this.openChapterCard(chapter, play);
        break;
      }
      case 'bottle': {
        const before = chapter.before ?? [];
        if (before.length > 0 && this.h.talk.pajCanSpeak()) {
          // He says his line first; the bottle floats in a few seconds later.
          this.h.companions.say(lineText(before[0]) ?? '');
          this.storyRun.preMs = 3600;
        } else {
          if (before.length > 0) this.h.setPlayer({ ...this.h.player, story: queueLines(storyOf(this.h.player), before) });
          this.h.story.start('bottle', chapter.drift === true);
        }
        break;
      }
      case 'blink': {
        const night = blinkIsNight(isInCar(c), timeOfDay(this.h.clock.minute) === 'night');
        this.storyRun.night = night;
        this.h.story.start(night ? 'blink' : 'bottle');
        break;
      }
      case 'finale': {
        // S5 (slice 51f): only with the line in, Pajkel awake and nothing else on screen; else it tries again in a moment. Both are called back to the pier first.
        companionPress(this.h.companions.state, 'idle');
        if (this.h.state.kind !== 'idle' || !this.h.talk.pajCanSpeak() || this.h.moments.kind !== null || this.h.panel) {
          this.storyRun = null;
          this.storyTimerMs = STORY_TUNING.finaleDelayMs / 2;
          return;
        }
        this.h.finale.start(inFinaleDawn(this.h.clock.minute) ? 'dawn' : 'late');
        break;
      }
      case 'eye': {
        // O5 (slice 35d): the eye under the shelf by night (21:00-05:00), the sealed bottle by day.
        const night = isNightVisit(this.h.clock.minute);
        this.storyRun.night = night;
        this.h.story.start(night ? 'eye' : 'bottle');
        break;
      }
      default:
        this.h.story.start(chapter.kind);
    }
  }

  /** The card of a chapter (slice 25e); closing it goes on with `then` (the picture, or the chapter counts as seen). */
  private openChapterCard(chapter: ChapterDef, then: () => void): void {
    if (!chapter.card) {
      then();
      return;
    }
    this.h.swallowUp = false;
    this.cardShownFor = chapter.id;
    this.h.panel = showChapterCard(chapter.card, () => {
      this.h.panel = null;
      this.storyLineMs = Math.max(this.storyLineMs, 1000);
      then();
    });
  }

  /** The shine was tapped (slice 51f): what it did, then the gift; the Pale Scale goes round her neck and the sea comes back to life. */
  openFinaleCards(): void {
    this.h.swallowUp = false;
    this.h.panel = showStoryCard(FINALE_CARD.title, FINALE_CARD.lines, () => {
      this.h.panel = null;
      this.h.panel = showStoryCard(
        FINALE_GIFT.title,
        FINALE_GIFT.lines,
        () => {
          this.h.panel = null;
          this.storyLineMs = Math.max(this.storyLineMs, 1500);
          this.completeChapter();
          this.h.setPlayer(giveItem(this.h.player, PENDANT_ID));
          this.h.finale.cardsDone();
          this.h.hud.showToast(tr('finale.worn'));
        },
        spriteCanvas(scaleSprite(), 36),
      );
    });
  }

  /** A self-playing picture ended; cut short (a fight) means it is not seen and comes back a bit later. */
  storyFinished(seen: boolean): void {
    if (!this.storyRun) return;
    const bonus = this.storyRun.bonus === 'blink';
    if (seen && bonus) {
      this.h.setPlayer({ ...this.h.player, story: markSecondBlink(storyOf(this.h.player)) });
      this.storyRun = null;
      this.storyLineMs = Math.max(this.storyLineMs, 700);
    } else if (seen) this.completeChapter();
    else {
      this.storyRun = null;
      this.storyTimerMs = STORY_TUNING.retryMs;
      if (bonus) this.secondBlinkMs = STORY_TUNING.retryMs;
    }
  }

  /** The sealed bottle was tapped: its note card opens and the chapter counts as seen. Only while idle. */
  openStoryBottle(): void {
    const run = this.storyRun;
    if (!run || this.h.state.kind !== 'idle' || this.h.panel) return;
    this.h.swallowUp = false;
    const text = run.chapter.text ?? '';
    this.h.story.clear();
    this.completeChapter();
    this.h.panel = showBottleCard({ noteId: run.chapter.id, text, worms: 0 }, () => {
      this.h.panel = null;
      this.storyLineMs = Math.max(this.storyLineMs, 1000);
    });
  }

  /** She has seen the chapter: it is saved with today's date and Pajkel's lines are queued. */
  private completeChapter(): void {
    const run = this.storyRun;
    if (!run) return;
    const lines = run.chapter.kind === 'blink' ? blinkLines(run.night) : run.chapter.kind === 'eye' ? eyeLines(run.night) : undefined;
    // Q7 after the road was fixed: the alternative line, remembered for the journal.
    const late = run.chapter.id === 'Q7' && this.h.roads.roadFixed();
    this.h.setPlayer({ ...this.h.player, story: markSeen(storyOf(this.h.player), run.chapter.id, this.h.today, late ? q7Lines(true) : lines, run.night, late) });
    if (this.storyDev?.id === run.chapter.id) this.storyDev = null;
    this.storyRun = null;
    this.storyTimerMs = rollStoryDelay();
    this.storyLineMs = Math.max(this.storyLineMs, 700);
  }

  /** O3: the fossil showed in the wall. The chapter counts as seen, and the first fossil (the fish with one eye too many) gets its card. */
  openStoryFossil(): void {
    if (!this.storyRun || this.storyRun.chapter.kind !== 'fossil') return;
    if (!this.h.happenings.openFossilCard(true)) {
      // She is not idle (a fight came up): the picture goes and the chapter comes back a bit later.
      this.h.story.clear();
      this.storyFinished(false);
      return;
    }
    this.completeChapter();
  }

  /** Real ms until Pajkel's next rare-fish hint: sooner on a foggy day (the weather Old Mossback needs). */
  private hintGap(): number {
    // The weather of the hinted fish: fog for Old Mossback at the lake, overcast (the Barbel King) or windy (the Ferry pike) at the river.
    const w = this.h.weather.weatherId();
    const matching = this.h.loc.id === RIVER_BEND.id ? w === 'overcast' || w === 'windy' : this.h.loc.id === OLD_QUARRY.id ? w === 'overcast' || w === 'sunny' : w === 'fog';
    const g = matching ? HINT_GAP_MS.matching : HINT_GAP_MS.normal;
    return g.min + Math.random() * (g.max - g.min);
  }
}
