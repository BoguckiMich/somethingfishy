import Phaser from 'phaser';
import type { DevFlags } from '../devFlags';
import { napCooldownLeftMs, loadClock } from '../../core/bedtime';
import { hasNightKit } from '../../core/inventory';
import { clearSave, loadSave, writeSave, type SaveData } from '../../core/save';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'clock' | 'panels' | 'player' | 'sandbox' | 'sleep'
>;

/** Loading and writing the save. */
export class SaveKeeper {
  /** The last write to storage failed (the settings panel says so). */
  saveFailed = false;
  sinceClockSave = 0;

  constructor(private readonly h: Host) {}

  /**
   * Loads the saved game (unless sandboxed), asks the browser to keep the storage, and hooks the
   * "leaving the page" events that save the clock. Returns the load status for a toast.
   */
  setupSave(flags: DevFlags): 'fresh' | 'loaded' | 'broken' | 'sandbox' {
    const store = this.h.panels.safeStorage();
    if (flags.reset === 'save') clearSave(store);
    try {
      void navigator.storage?.persist?.()?.catch(() => undefined);
    } catch {
      // ignore: persistence is a nicety
    }
    if (this.h.sandbox) return 'sandbox';
    const loaded = loadSave(store);
    this.h.player = loaded.save.player;
    this.h.clock = loaded.save.clock;
    // A save loaded between 02:00 and 05:00 without the night kit wakes at 05:00 (no sequence).
    this.h.clock = loadClock(this.h.clock, hasNightKit(this.h.player));
    // The rest after the last nap survives a reload; a clock set back never makes it longer than two minutes.
    this.h.sleep.lastNapAt = this.h.player.napAt;
    this.h.sleep.napRestMs = napCooldownLeftMs(this.h.sleep.lastNapAt, Date.now());
    this.persist();
    const onHide = () => {
      if (document.visibilityState === 'hidden') this.persist();
    };
    const onPageHide = () => this.persist();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    this.h.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    });
    return loaded.status;
  }

  currentSave(): SaveData {
    return { version: 1, player: this.h.player, clock: this.h.clock };
  }

  /** Writes the game to storage (a no-op in the dev sandbox) and remembers whether it worked. */
  persist(): void {
    if (this.h.sandbox) return;
    this.sinceClockSave = 0;
    this.saveFailed = !writeSave(this.h.panels.safeStorage(), this.currentSave());
  }
}
