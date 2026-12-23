import Phaser from 'phaser';
import { boxAvailable, dailyOf, openBox, tierFor } from '../../core/daily/daily';
import { showBaitBoxCard } from '../../ui/baitBoxCard';
import { showAdventCard } from '../../ui/adventCard';
import { showWardrobeCard } from '../../ui/wardrobeCard';
import { calendarUp, openDoor } from '../../core/christmas/advent';
import { setWorn } from '../../core/christmas/state';
import { showQuestPanel, type NoticeTab } from '../../ui/questPanel';
import { showChecklistPanel, showRoadFixedCard } from '../../ui/checklistPanel';
import { allDone as checklistAllDone, checklistRewardText, doneCount as checklistDone, totalOf } from '../../core/checklist/checklist';
import { doneCount, questsOf, retargetQuests, rewardText, syncQuests } from '../../core/quests/quests';
import { syncWeekly } from '../../core/quests/weekly';
import { sound } from '../../audio/sound';
import { signAction } from '../../core/tips';
import { showTrophyCard } from '../../ui/trophyCard';
import { OLD_QUARRY, QUIET_LAKE } from '../../core/data/locations';
import { addBait } from '../../core/inventory';
import { tr, tx } from '../../i18n';
import type { PanelHandle } from '../../ui/panel';
import { gearOpenedBy } from '../../core/gearGates';
import { enqueueToast } from '../../core/toastQueue';
import { TABLE_SCENE, type TableLink } from '../TableScene';
import type { SetupChoice } from '../../ui/tableCards';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'chapters' | 'flags' | 'fotdId' | 'gear' | 'hud' | 'loc' | 'panel' | 'panels' | 'player' | 'roads' | 'sandbox' | 'setPlayer' | 'state' | 'story' | 'swallowUp'
  | 'today'
>;

/** The notice board, the checklist, the trophy board and the crate of the day: what they hold and the panels they open. */
export class NoticeBoard {
  /** The open quest panel, so a day change can refresh it. */
  private questPanel: PanelHandle | null = null;

  constructor(private readonly h: Host) {}

  /** Makes the stored quests today's: a new day pays what was finished and rolls three new ones. */
  syncQuestsNow(): void {
    this.syncWeeklyNow();
    const r = syncQuests(this.h.player, this.h.today);
    // A species quest for a fish that cannot bite at this place is swapped for one that can (she may have driven here).
    const fixed = retargetQuests(r.player);
    if (!r.rolled) {
      if (fixed !== this.h.player) {
        this.h.setPlayer(fixed);
        this.questPanel?.refresh();
      }
      return;
    }
    this.h.setPlayer(fixed);
    this.h.hud.seenDone = doneCount(questsOf(this.h.player));
    if (r.paid) {
      const bait = Object.values(r.paid.baits).reduce((a, b) => a + b, 0);
      this.h.hud.showToast(tx("Yesterday's quests paid: +{0} coins, +{1} worms{2}", r.paid.coins, r.paid.worms, bait > 0 ? tx(', +{0} bait', bait) : ''));
    }
    this.questPanel?.refresh();
  }

  /** Makes the weekly quest this week's (slice 33): a new Monday pays a finished, unclaimed one and rolls the next. */
  private syncWeeklyNow(): void {
    const w = syncWeekly(this.h.player, this.h.today);
    if (!w.rolled) return;
    this.h.setPlayer(w.player);
    if (w.paid) this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, tx("Last week's quest paid: {0}", rewardText(w.paid)));
    this.questPanel?.refresh();
  }

  /** The notice board (quests and story) from the sign. While idle or waiting (the line stays in the water). */
  openQuests(startTab?: NoticeTab): void {
    if ((this.h.state.kind !== 'idle' && this.h.state.kind !== 'waiting') || this.h.panel) return;
    this.h.swallowUp = false;
    const handle = showQuestPanel(
      {
        get: () => this.h.player,
        set: (p) => this.h.setPlayer(p),
        today: () => this.h.today,
        fotdId: () => this.h.fotdId(),
        openChecklist: () => this.openChecklist(),
        openTable: () => this.openTable(),
        checklist: () => ({ done: checklistDone(this.h.player, this.h.loc.checklistId ?? undefined), total: totalOf(this.h.loc.checklistId ?? undefined) }),
        roadFixed: () => this.h.roads.roadFixed(),
        compass: () => this.h.chapters.compassRows(),
        names: () => ({ alex: this.h.panels.profile.player, paj: this.h.panels.profile.companion }),
      },
      () => {
        this.h.panel = null;
        this.questPanel = null;
      },
      startTab,
    );
    this.h.panel = handle;
    this.questPanel = handle;
  }

  /** The table contest (slice 65), over the lake: the lake stands still until it is over, so her day and her fish wait. */
  openTable(auto?: SetupChoice): void {
    if (this.h.panel) return;
    this.h.swallowUp = false;
    const { player, companion } = this.h.panels.profile;
    const link: TableLink = {
      storage: this.h.sandbox ? undefined : this.h.panels.safeStorage(),
      names: { player, companion },
      onClose: () => {
        this.h.panel = null;
        this.h.scene.resume();
      },
      auto,
    };
    this.h.panel = { close: () => this.h.scene.stop(TABLE_SCENE), refresh: () => undefined };
    this.h.scene.launch(TABLE_SCENE, link);
    this.h.scene.bringToTop(TABLE_SCENE);
    this.h.scene.pause();
  }

  /** She has been to the Old quarry (the Fossils tab of the Log shows then, slice 35d). */
  visitedQuarry(): boolean {
    return this.h.loc.id === OLD_QUARRY.id || this.h.player.milestones?.quarry === true || this.h.player.place === OLD_QUARRY.id;
  }

  /** This place's checklist is done: the rest of its story may catch up (a looser daily cap, order and milestones still apply). */
  checklistCatchUp(): boolean {
    if (this.h.chapters.journalAll) return true;
    return checklistAllDone(this.h.player, this.h.loc.storyPlaceId ?? undefined);
  }

  crateVisible(): boolean {
    if (this.h.loc.cave) return false;
    return boxAvailable(dailyOf(this.h.player), this.h.today) || calendarUp(this.h.player, this.h.today);
  }

  /** The crate card: offers the box; taking it grants the contents and saves. Only while idle. */
  openBaitBox(): void {
    if (this.h.state.kind === 'waiting' && !this.h.panel && this.crateVisible()) this.h.hud.showToast(tr('common.reelInForBait')); // a tap here never reels in
    if (this.h.state.kind !== 'idle' || this.h.panel || !this.crateVisible()) return;
    this.h.swallowUp = false;
    this.h.gear.markHint('crate');
    // December 1-24, and until January 6 while missed doors wait (slice 48): the crate holds the advent calendar, with the bait box one tap away inside it.
    if (calendarUp(this.h.player, this.h.today)) {
      this.h.panel = showAdventCard(
        {
          player: () => this.h.player,
          today: () => this.h.today,
          open: (n) => {
            const r = openDoor(this.h.player, this.h.today, n);
            if (r) this.h.setPlayer(r.player);
            return r;
          },
          boxReady: () => boxAvailable(dailyOf(this.h.player), this.h.today),
          openBox: () => {
            this.h.panel?.close();
            this.openBoxCard();
          },
        },
        () => (this.h.panel = null),
      );
      return;
    }
    this.openBoxCard();
  }

  /** The wardrobe card (Settings > Wardrobe): owned Christmas things on and off. */
  openWardrobe(): void {
    if (this.h.panel) return;
    this.h.panel = showWardrobeCard(
      {
        player: () => this.h.player,
        setWorn: (id, on) => this.h.setPlayer(setWorn(this.h.player, id, on)),
      },
      () => (this.h.panel = null),
    );
  }

  private openBoxCard(): void {
    if (this.h.panel || !boxAvailable(dailyOf(this.h.player), this.h.today)) return;
    const tier = tierFor(dailyOf(this.h.player), this.h.today);
    this.h.panel = showBaitBoxCard(
      tier,
      () => {
        const r = openBox(this.h.player, this.h.today, Math.random);
        if (r.contents && this.h.flags.boxbait === 'glow') {
          // Dev-only: ?boxbait=glow forces 2 glow bait into the box (to see the card).
          const forced = { ...r.contents, baits: { ...r.contents.baits, glow: 2 } };
          this.h.setPlayer(addBait(r.player, 'glow', 2));
          return forced;
        }
        if (r.contents) this.h.setPlayer(r.player);
        return r.contents;
      },
      () => (this.h.panel = null),
    );
  }

  /** The Quiet Lake checklist (slice 20), from the map or the notice board. Only while idle. */
  openChecklist(): void {
    if (!this.h.roads.mapAllowed()) return;
    this.h.swallowUp = false;
    this.h.panel = showChecklistPanel(
      {
        place: this.h.loc.checklistId ?? 'quiet-lake',
        get: () => this.h.player,
        fotdId: () => this.h.fotdId(),
        set: (p) => this.h.setPlayer(p),
        onHandIn: (r, bundle, allFixed) => {
          if (!r.finished) return;
          // The river's last bundle: the gate tag chapter (R6) comes soon, no road card of its own.
          if (allFixed && this.h.loc.id !== QUIET_LAKE.id) {
            sound.play('coin');
            const text = r.reward ? checklistRewardText(r.reward) : '';
            this.h.hud.showToast(text ? tx('{0} done! {1}', bundle.name, text) : tx('{0} done!', bundle.name));
            this.h.chapters.storyTimerMs = Math.min(this.h.chapters.storyTimerMs, 6000);
            return;
          }
          sound.play('coin');
          const text = r.reward ? checklistRewardText(r.reward) : '';
          this.h.hud.showToast(text ? tx('{0} done! {1}', bundle.name, text) : tx('{0} done!', bundle.name));
          // This bundle opened some gear in the shop (A3): a dot on the Shop button until she opens it, and a second toast.
          if (gearOpenedBy(bundle.id, this.h.player).length > 0) {
            this.h.gear.shopDot = true;
            this.h.gear.gearToastTimer?.remove();
            this.h.gear.gearToastTimer = this.h.time.delayedCall(2600, () => this.h.hud.showToast(tr('common.newGearInShop')));
          }
          if (allFixed) {
            this.h.panel?.close();
            sound.play('fanfare');
            this.h.panel = showRoadFixedCard(() => (this.h.panel = null));
          }
        },
      },
      () => (this.h.panel = null),
    );
  }

  /** The trophy board's card (slice 23d): only while idle. */
  openTrophies(): void {
    if (this.h.state.kind !== 'idle' || this.h.panel) return;
    this.h.swallowUp = false;
    sound.play('boof');
    this.h.panel = showTrophyCard(this.h.player.trophies, this.h.player.log, () => (this.h.panel = null), this.h.loc.id);
  }

  /** The sign: the sealed bottle when it floats, else today's waiting chapter (the same start as the delivery), else the quests. */
  tapSign(): void {
    const waiting = this.h.state.kind === 'waiting';
    if ((this.h.state.kind !== 'idle' && !waiting) || this.h.panel) return;
    this.h.gear.markHint('sign');
    const chapter = this.h.chapters.dueChapter();
    const action = signAction({
      bottleOnWater: this.h.chapters.storyRun !== null && this.h.story.kind === 'bottle',
      chapterWaiting: chapter !== null && this.h.chapters.storyRun === null,
      calm: this.h.chapters.storyCalm(),
    });
    if (action !== 'quests' && waiting) this.h.hud.showToast(tr('common.reelInFirstStory'));
    else if (action === 'bottle') this.h.chapters.openStoryBottle();
    else if (action === 'chapter' && chapter) this.h.chapters.beginChapter(chapter);
    else this.openQuests();
  }
}
