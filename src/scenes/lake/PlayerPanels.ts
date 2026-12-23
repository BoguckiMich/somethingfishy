import { CAVE_ID } from '../../core/data/cave';
import { caveKnown } from '../../core/cave';
import type { DevFlags } from '../devFlags';
import { openRigPicker } from '../../ui/baitPicker';
import { allDone as checklistAllDone } from '../../core/checklist/checklist';
import { fossilTabVisible, fossilsOf } from '../../core/fossils';
import { storyFactReplacement, storyFactsFor, storyOf } from '../../core/story/story';
import { sound } from '../../audio/sound';
import { isSeen } from '../../core/tips';
import { openPlaceIds } from '../../core/carMap';
import { gameMinute, recipesFound } from '../../core/cooking';
import { hasCamp } from '../../core/camp';
import { SEA_PIER } from '../../core/data/locations';
import { freeWormsIfStuck, hasSpinRod, totalBait, type PlayerState } from '../../core/inventory';
import type { SoundSettings } from '../../core/soundSettings';
import { clearProfile, DEFAULT_PROFILE, loadProfile, normalizeProfile, saveProfile, type Profile } from '../../core/profile';
import { fillText, language, setTextContext, tr, tx } from '../../i18n';
import { buildTextContext } from '../../i18n/places';
import { openBagPanel, openShopPanel } from '../../ui/bagShop';
import { openLogPanel, type LogTab } from '../../ui/logPanel';
import { removePhoto } from '../../core/album';
import { backupSave, startOver, type SaveData } from '../../core/save';
import { encodeSaveCode } from '../../core/saveCode';
import { showNameOverlay } from '../../ui/nameOverlay';
import { openSettingsPanel } from '../../ui/settingsPanel';
import { FROSTJAW, POND_ID } from '../../core/data/ice';
import { setHapticsEnabled } from '../haptics';
import { ALEX_CENTRE_X } from '../../art/characters';
import { ALEX_POS } from './shared';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'catchStyleOverride' | 'clock' | 'flags' | 'gear' | 'hud' | 'kitchen' | 'loc' | 'logNow' | 'notices' | 'panel' | 'player' | 'roads' | 'sandbox'
  | 'saving' | 'setPlayer' | 'state' | 'swallowUp' | 'syncRod' | 'toast' | 'today'
>;

/** The bag, shop, log and settings panels, and the profile (names, language). */
export class PlayerPanels {
  /** The first-launch name card is up: Pajkel keeps his weather line for after it. */
  nameCardOpen = false;
  profile: Profile = DEFAULT_PROFILE;

  constructor(private readonly h: Host) {}

  openPlayerPanel(kind: 'bag' | 'shop' | 'log' | 'bait' | 'settings', startWith?: string, tab?: LogTab, shopTab?: 'sell' | 'buy'): void {
    if (this.h.state.kind !== 'idle' || this.h.panel) return;
    this.h.swallowUp = false;
    if (kind === 'shop') {
      // Opening the shop answers the cue: the dot goes, and so does the toast if it is showing, queued or about to come.
      this.h.gear.shopDot = false;
      this.h.gear.gearToastTimer?.remove();
      this.h.gear.gearToastTimer = undefined;
      const gearText = tr('common.newGearInShop');
      this.h.hud.pendingToasts = this.h.hud.pendingToasts.filter((t) => fillText(t) !== gearText);
      if (this.h.toast.text === gearText) this.h.hud.toastAge = Infinity;
    }
    const store = {
      get: () => this.h.player,
      now: () => gameMinute(this.h.clock),
      today: () => this.h.today,
      cravingFed: () => (this.h.kitchen.cravingEaten = true),
      set: (p: PlayerState) => {
        const hadRod = hasSpinRod(this.h.player);
        this.h.setPlayer(p);
        this.h.syncRod();
        if (!hadRod && hasSpinRod(p)) this.h.gear.spinLineDue = true; // Pajkel tells her how it works once the shop is shut (slice 32)
      },
    };
    const onClose = () => (this.h.panel = null);
    this.h.panel =
      kind === 'bag' ? openBagPanel(store, onClose, () => { this.h.panel?.close(); this.openPlayerPanel('shop'); }, this.h.loc)
      : kind === 'shop' ? openShopPanel(store, onClose, shopTab, this.h.loc)
      : kind === 'bait' ? openRigPicker(store, onClose)
      : kind === 'settings' ? openSettingsPanel(this.settingsStore(), onClose)
      : openLogPanel(() => this.h.player.log, onClose, startWith, { sticks: () => this.h.player.sticks ?? [], placeId: this.h.loc.id, startTab: tab, album: () => this.h.player.album ?? [], deletePhoto: (i) => this.h.setPlayer({ ...this.h.player, album: removePhoto(this.h.player.album ?? [], i) }), fossils: () => fossilsOf(this.h.player), fossilTab: () => fossilTabVisible(this.h.player, this.h.notices.visitedQuarry()), recipes: () => recipesFound(this.h.player), recipeHints: () => this.h.player.recipeHints ?? [], recipeTab: () => hasCamp(this.h.player, 'grill') || hasCamp(this.h.player, 'smoker') || recipesFound(this.h.player).length > 0, facts: (id) => storyFactsFor(storyOf(this.h.player), id), factReplace: (id) => storyFactReplacement(storyOf(this.h.player), id) }, () => hasSpinRod(this.h.player), { open: () => [...openPlaceIds(this.h.roads.travelAny || this.h.roads.roadFixed(), this.h.loc.id, this.h.roads.travelAny || checklistAllDone(this.h.player, 'river-bend'), isSeen(this.h.player.seen, 'seaTide') || this.h.player.place === SEA_PIER.id), ...(this.h.player.iceDrill || this.h.loc.ice || this.h.player.log[FROSTJAW.speciesId] ? [POND_ID] : []), ...(caveKnown(this.h.player) ? [CAVE_ID] : [])], current: this.h.loc.id, startPage: this.h.flags.logpage, now: () => this.h.logNow() });
  }

  /** What the settings panel may ask of the scene. */
  private settingsStore() {
    return {
      exportCode: () => encodeSaveCode(this.h.saving.currentSave(), this.profile),
      applyImport: (save: SaveData, profile: Profile) => this.loadGame(save, profile),
      startOver: () => this.startNewGame(),
      profile: () => this.profile,
      saveNames: (p: Profile) => this.applyProfile(p),
      canSave: () => !this.h.saving.saveFailed && this.safeStorage() !== undefined,
      soundSettings: () => sound.current,
      catchStyleFlag: () => this.h.catchStyleOverride,
      setSoundSettings: (s: SoundSettings) => {
        sound.set(s);
        setHapticsEnabled(s.haptics);
      },
      openWardrobe: () => this.h.notices.openWardrobe(),
      sandbox: this.h.sandbox,
    };
  }

  /** Replaces the running game with an imported one (the old save is kept as a backup). */
  private loadGame(save: SaveData, profile: Profile): void {
    if (!this.h.sandbox) backupSave(this.safeStorage());
    this.applyProfile(profile);
    this.h.clock = save.clock;
    this.h.setPlayer(save.player);
    // Always a fresh scene: no transient state (story run, pending cards, naps, moments) survives from the old game.
    this.h.roads.remount(false, undefined, { toast: tx('Game loaded'), profile });
  }

  /** Start over: everything but the names resets (the old save is kept as a backup). */
  private startNewGame(): void {
    if (!this.h.sandbox) backupSave(this.safeStorage());
    const fresh = startOver(this.h.saving.currentSave());
    this.h.clock = fresh.clock;
    this.h.setPlayer(fresh.player);
    this.h.roads.remount(false, undefined, { toast: tx('A fresh start'), profile: this.profile });
  }

  /** A press while out of worms: the soft-lock guard may help, otherwise point to the shop. */
  blockedCast(): void {
    const guard = freeWormsIfStuck(this.h.player);
    if (guard.granted) {
      this.h.setPlayer(guard.state);
      this.h.hud.showToast(tx('The bait shop owner slips you a few worms'));
    } else {
      this.h.hud.showToast(totalBait(this.h.player) > 0 ? tx('Out of worms, choose another bait') : tx('Out of worms, visit the shop'));
    }
  }

  /** First launch: ask for names; otherwise use the stored ones. ?reset=profile clears them. */
  setupProfile(flags: DevFlags, given?: Profile): void {
    if (given) {
      this.profile = given; // from a handoff: no name card
      return;
    }
    const store = this.safeStorage();
    if (flags.reset === 'profile') clearProfile(store);
    const stored = loadProfile(store);
    if (stored) this.profile = stored;
    // Dev-only: ?names=Mia,Tom,Rex sets the three names for this (sandboxed) session and skips the name card.
    const devNames = flags.names;
    if (devNames) {
      const [player, companion, dog] = devNames.split(',');
      this.profile = normalizeProfile({ player, companion, dog });
    }
    // Dev-only: ?skipnames (or any ?debug=) skips the first-launch card.
    if (!stored && !flags.skipNameCard) {
      this.nameCardOpen = true;
      showNameOverlay(DEFAULT_PROFILE, true, (p) => {
        this.nameCardOpen = false;
        this.applyProfile(p, true);
      });
    }
  }

  private applyProfile(p: Profile, welcome = false): void {
    this.profile = p;
    this.syncText();
    if (!this.h.sandbox) saveProfile(this.safeStorage(), p);
    if (welcome) {
      this.h.hud.showTag(0, p.player, ALEX_POS.x + ALEX_CENTRE_X, ALEX_POS.y + 5);
      this.h.hud.showTag(1, p.companion, 150, 358);
      this.h.hud.showTag(2, p.dog, 178, 402);
    }
  }

  /** Tells the text helper who the three characters are and where she is, so `tr` and `fillText` fill {player}, {place} and so on. */
  syncText(): void {
    setTextContext(buildTextContext(this.profile, { id: this.h.loc.id, name: this.h.loc.name, background: this.h.loc.background }, language()));
  }

  safeStorage(): Storage | undefined {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  }
}
