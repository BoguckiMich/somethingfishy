import Phaser from 'phaser';
import { inSeason, isChristmasEve, inWinter } from '../../core/christmas/season';
import { claimableCount, questsOf } from '../../core/quests/quests';
import { weeklyClaimable } from '../../core/quests/weekly';
import { isSeen, markSeen as markHintSeen, pickTip, TIP_TUNING, type Tip } from '../../core/tips';
import { showDanceOffer } from '../../ui/danceCard';
import { danceAllowed, hasDanceKit } from '../../core/dance';
import { fedToday } from '../../core/feeding';
import { OLD_QUARRY, RIVER_BEND, SEA_PIER } from '../../core/data/locations';
import { canCast, totalBait } from '../../core/inventory';
import { trList } from '../../i18n';
import { bagSlotsOf } from '../../core/bags';
import type { ChatSceneInputs } from '../PajkelChat';
import type { DogMood, WelcomeKind } from '../../core/pajkelChat';
import { luckyChargesOf } from '../../core/luckyStone';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'chapters' | 'chat' | 'clock' | 'companions' | 'elapsed' | 'hud' | 'loc' | 'notices' | 'panel' | 'panels' | 'player' | 'sandbox' | 'season'
  | 'setPlayer' | 'sleep' | 'state' | 'swallowUp' | 'today' | 'weather'
>;

/** Pajkel answering a tap, his welcome back, and the idle tips under the picture. */
export class PajkelTalk {
  /** The idle hint (slice 22c): which line is up, how long it has been, and whether a one-off line has had its turn. */
  tip: Tip | null = null;
  private tipAge = 0;
  welcomeForce: WelcomeKind | null = null;
  private welcomeSettledMs = 0;

  constructor(private readonly h: Host) {}

  /** A tap on Pajkel (slice 33): the very first one ever shows his name tag as a hint; after that he says one line by context (the rules: core/pajkelChat.ts). */
  tapPajkel(paj: Phaser.Geom.Rectangle): void {
    if (this.h.panel || this.h.sleep.sleepFade || this.h.weather.dance) return;
    if (!isSeen(this.h.player.seen, 'pajChat')) {
      this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'pajChat') });
      this.h.hud.showTag(1, this.h.panels.profile.companion, paj.centerX, paj.y - 2);
      return;
    }
    // With one of each ingredient he offers the weather dance (slice 46); "Just chat" says his usual line.
    if (!this.h.loc.cave && hasDanceKit(this.h.player) && danceAllowed(this.h.state.kind, this.h.panels.nameCardOpen)) {
      this.h.swallowUp = false;
      this.h.panel = showDanceOffer(
        () => this.h.weather.openDancePick(),
        () => this.pajChatLine(),
        () => {
          if (this.h.panel === offer) this.h.panel = null;
        },
      );
      const offer = this.h.panel;
      return;
    }
    this.pajChatLine();
  }

  private pajChatLine(): void {
    const line = this.h.chat.tap(this.chatInputs(), this.h.elapsed);
    if (line !== null) this.h.companions.say(line);
  }

  /** What Pajkel's chat needs to know right now. */
  private chatInputs(): ChatSceneInputs {
    const c = this.h.companions.state;
    const dog: DogMood[] = [];
    if (c.dog.shape === 'sleep' || c.dog.shape === 'curl') dog.push('asleep');
    if (c.mode === 'play' || c.mode === 'leaving' || c.mode === 'returning') dog.push('fetching');
    if (fedToday(this.h.player, this.h.today) > 0) dog.push('fed');
    return { clock: this.h.clock, lucky: luckyChargesOf(this.h.player) > 0, bagCount: this.h.player.bag.length, bagSlots: bagSlotsOf(this.h.player), weather: this.h.weather.weatherId(), dog, place: this.h.loc.id === RIVER_BEND.id ? 'river' : this.h.loc.id === OLD_QUARRY.id || this.h.loc.cave ? 'quarry' : this.h.loc.id === SEA_PIER.id ? 'sea' : 'lake', seasonal: this.h.loc.cave ? trList('cave.chat') : this.h.loc.ice ? trList('pond.chat') : inSeason(this.h.today) ? [...trList('xmas.chat'), ...(isChristmasEve(this.h.today) ? trList('xmas.eve') : [])] : inWinter(this.h.today) ? trList('winter.chat') : undefined, snowing: !this.h.loc.cave && inWinter(this.h.today) };
  }

  /** The welcome back (slice 33): once per launch, a few calm seconds in; saved as the real date so it is said on the first launch of each day. */
  updateWelcome(deltaMs: number, calm: boolean): void {
    if (this.h.sandbox && !this.welcomeForce) return;
    if (calm) this.welcomeSettledMs += deltaMs;
    const w = this.h.chat.welcome(this.h.player, this.h.today, this.h.clock, calm ? this.welcomeSettledMs : 0, this.h.elapsed, this.welcomeForce);
    if (!w) return;
    if (w.saveDay) this.h.setPlayer({ ...this.h.player, welcomeDay: w.saveDay });
    if (w.line !== null) {
      this.h.companions.say(w.line);
      this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 4000);
    }
  }

  /**
   * The idle hint (slice 22c): one line by priority (core/tips), none when nothing applies. Lines 3 and later
   * show for about 6 s once per occasion (an occasion ends when the line stops applying or another one wins).
   * Out of idle the state is left alone, so a fight does not use up a line.
   */
  updateTip(deltaMs: number): void {
    if (this.h.state.kind !== 'idle') return;
    const next = pickTip({
      canCast: canCast(this.h.player),
      baitTotal: totalBait(this.h.player),
      seen: this.h.player.seen,
      bagFull: this.h.player.bag.length >= bagSlotsOf(this.h.player),
      boxWaiting: this.h.notices.crateVisible(),
      questReady: claimableCount(questsOf(this.h.player)) > 0 || weeklyClaimable(this.h.player),
      storyWaiting: this.h.chapters.storyBusy(),
    });
    if (next?.id !== this.tip?.id) this.tipAge = 0;
    else if (!this.h.panel) this.tipAge += deltaMs;
    this.tip = next;
  }

  /** The hint's text: empty (no line, no frame) when nothing applies or a one-off line has had its turn. */
  tipText(): string {
    const t = this.tip;
    return t && (!t.once || this.tipAge < TIP_TUNING.onceMs) ? t.text : '';
  }

  /** Pajkel can say something: not in bed (asleep, going to bed, waking), and not while the birthday or the fireworks play (their lines are the party's). */
  pajCanSpeak(): boolean {
    return this.h.companions.state.mode !== 'bed' && !this.h.weather.dance && !this.h.season.party?.birthdayOn && !this.h.season.party?.fireworksOn;
  }
}
