import Phaser from 'phaser';
import { inSeason } from '../../core/christmas/season';
import { showBottleCard } from '../../ui/bottleCard';
import { showFossilCard } from '../../ui/fossilCard';
import { FOSSIL_TOTAL, STORY_FOSSIL_ID, findFossil, fossilsOf } from '../../core/fossils';
import { FOSSIL_LINES, ROCK_FIND_LINES } from '../../core/data/pajkelLines';
import { finaleSeen, rollQuarryGlint, storyOf, withFlag } from '../../core/story/story';
import { inHourWindow, momentClockRunning, newScheduler, nudgeForLowTide, openBottle, pickMoment, tickScheduler, type Scheduler } from '../../core/moments/moments';
import type { MomentKind, RockFind } from '../../core/data/moments';
import { findRockPool } from '../../core/rockPools';
import { sound } from '../../audio/sound';
import { OLD_QUARRY, SEA_PIER } from '../../core/data/locations';
import type { PlayerState } from '../../core/inventory';
import { fillText, trList } from '../../i18n';
import { pickLine } from '../companions/behaviour';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'chapters' | 'clock' | 'companions' | 'hud' | 'loc' | 'moments' | 'panel' | 'player' | 'setPlayer' | 'state' | 'story' | 'swallowUp' | 'talk'
  | 'tideNow' | 'today'
>;

/** Lake moments (slice 14): when the next small surprise comes, and the cards of what she finds in them. */
export class LakeMoments {
  private momentGap: Scheduler = newScheduler(Math.random);
  private lastMoment: MomentKind | null = null;
  /** The tide was low last frame (the sea's moment gap is cut when it turns low). */
  private wasLowTide = false;
  debugMoment: { kind: MomentKind; inMs: number } | null = null;

  constructor(private readonly h: Host) {}

  /**
   * Lake moments: the gap counts down only while she is idle or the bobber waits (no panel); a
   * fight or the show-off fades a moment on screen out quickly. Which one comes is core/moments.
   */
  updateMoments(deltaMs: number): void {
    const kind = this.h.state.kind;
    const calm = (kind === 'idle' || kind === 'waiting') && !this.h.panel && !this.h.chapters.storyBusy();
    this.h.moments.setPaused(!momentClockRunning(kind));
    if (kind === 'fighting' || kind === 'caught') this.h.story.fadeOut();
    if (this.h.moments.kind === null) {
      if (this.debugMoment) {
        if (momentClockRunning(kind)) this.debugMoment.inMs -= deltaMs;
        if (this.debugMoment.inMs <= 0) {
          this.startMoment(this.debugMoment.kind);
          this.debugMoment = null;
        }
      } else if (this.h.loc.momentsId !== null) {
        // The sea's low tide is short: when it begins the next moment comes soon, so the wet sand gets its finds (slice 51c).
        if (this.h.loc.id === SEA_PIER.id) {
          const low = this.h.tideNow().state === 'low';
          this.momentGap = nudgeForLowTide(this.momentGap, this.wasLowTide, low);
          this.wasLowTide = low;
        }
        const r = tickScheduler(this.momentGap, deltaMs, calm, Math.random);
        this.momentGap = r.scheduler;
        if (r.due) this.dueMoment();
      }
    }
    sound.setUncanny(this.h.moments.uncanny || this.h.story.uncanny);
  }

  /** A moment is due: at the quarry, while O3 is next a daytime one may instead be the glint that opens it, and the random glint waits until O3 was told (slice 35d). */
  private dueMoment(): void {
    if (this.h.loc.id === OLD_QUARRY.id) {
      const day = inHourWindow(this.h.clock.minute, 7, 19);
      const roll = rollQuarryGlint(this.h.player, day, Math.random);
      if (roll) {
        this.h.setPlayer(roll);
        this.h.chapters.storyTimerMs = Math.min(this.h.chapters.storyTimerMs, 4000);
        return;
      }
    }
    // At the sea (slice 51c) the tide gates the rock-pool finds, and the random gull waits until S2 (the three-gull heist) was told so the chapter is not spoiled.
    const sea = this.h.loc.id === SEA_PIER.id;
    const exclude: MomentKind[] = sea && storyOf(this.h.player).done.S2 === undefined && this.h.chapters.storyOn ? ['gullHeist'] : [];
    this.startMoment(pickMoment(this.h.clock.minute, Math.random, this.lastMoment, this.h.loc.momentsId ?? undefined, exclude, sea ? this.h.tideNow().state : undefined, finaleSeen(storyOf(this.h.player))));
  }

  /**
   * A rock-pool find was tapped at the sea (slice 51c): it is counted for the sea checklist's Rock Pools and pays a few coins. Pajkel (or Bestia) says what it was, when he is up to say it.
   * Returns the coins.
   */
  claimRockFind(find: RockFind): number {
    const r = findRockPool(this.h.player, Math.random);
    this.h.setPlayer(r.player);
    if (this.h.talk.pajCanSpeak() && this.h.companions.state.bubble === null) {
      this.h.companions.say(pickLine(ROCK_FIND_LINES[find]));
      this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 4000);
    }
    return r.coins;
  }

  /**
   * A fossil is found (the O3 glint or the random one): the next missing fossil is added (a few coins when all six are found) and its card opens, then Pajkel
   * makes his dino joke. Only while she is idle (the card needs her calm); false when it cannot open now, and nothing is given.
   */
  openFossilCard(story: boolean): boolean {
    const calm = this.h.state.kind === 'idle' && !this.h.panel;
    // A random glint tapped while fishing (fix 2026-11-29): the fossil is kept at once with a toast; the card is skipped so the line stays in the water.
    if (!calm && !story) {
      const f = findFossil(this.h.player, Math.random);
      this.h.setPlayer(this.withGlintFlag(f.player));
      sound.play('dig');
      this.h.time.delayedCall(420, () => sound.play(f.fossil ? 'trophy' : 'coin'));
      this.h.hud.showToast(f.fossil ? `Fossil found: ${f.fossil.name}!` : `+${f.coins} coins`);
      if (f.fossil && this.h.talk.pajCanSpeak()) this.h.companions.say(pickLine(FOSSIL_LINES));
      return true;
    }
    if (!calm) return false;
    this.h.swallowUp = false;
    const f = findFossil(this.h.player, Math.random, story ? STORY_FOSSIL_ID : undefined);
    this.h.setPlayer(story ? f.player : this.withGlintFlag(f.player));
    sound.play('dig');
    this.h.time.delayedCall(420, () => sound.play(f.fossil ? 'trophy' : 'coin'));
    this.h.panel = showFossilCard({ fossil: f.fossil, coins: f.coins, have: fossilsOf(f.player).length, total: FOSSIL_TOTAL }, () => {
      this.h.panel = null;
      this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 1000);
      if (story) this.h.story.clear();
      // The story glint's own line comes with the chapter (o3); a random find gets a dino joke, when Pajkel is up to say it.
      if (!story && f.fossil && this.h.talk.pajCanSpeak()) this.h.companions.say(pickLine(FOSSIL_LINES));
    });
    return true;
  }

  /** A random glint found before O3 also counts as O3's glint, so the chapter follows when today's cap allows. */
  private withGlintFlag(p: PlayerState): PlayerState {
    return this.h.loc.id === OLD_QUARRY.id && p.milestones?.glint !== true ? withFlag(p, 'glint') : p;
  }

  private startMoment(kind: MomentKind): void {
    this.lastMoment = kind;
    this.h.moments.spawn(kind);
    if (kind === 'duck') sound.play('boof'); // Bestia sees the duck
  }

  /** The bottle's note card (the worms inside are granted at once). Only while idle. */
  openBottleCard(): void {
    if (this.h.state.kind !== 'idle' || this.h.panel) return;
    this.h.swallowUp = false;
    const r = openBottle(this.h.player, this.h.clock.minute, Math.random, finaleSeen(storyOf(this.h.player)));
    this.h.setPlayer(r.player);
    // In the season some notes are Christmas notes (slice 48).
    const xmasNote = inSeason(this.h.today) && Math.random() < 0.4 ? pickLine(trList('xmas.notes')) : null;
    // The post-story notes (slice 51f) may name the dog or the companion.
    this.h.panel = showBottleCard({ ...r.contents, text: fillText(xmasNote ?? r.contents.text) }, () => (this.h.panel = null));
  }
}
