import { sound } from '../audio/sound';
import { derbyCatch, derbyOpen, ensureDerby, settleDerby } from '../core/derby';
import type { HookedFish } from '../core/fish';
import type { PlayerState } from '../core/inventory';
import { tr } from '../i18n';
import { derbyFish, derbyWeight, showDerbyResult } from '../ui/derbyPanels';
import type { PanelHandle } from '../ui/panel';

/**
 * The weekend derby in the lake scene (slice 62b): rolls the weekend's species, counts her catches, has Pajkel mention it once and shows the
 * results at a calm moment. To remove the feature: delete this file, core/derby, ui/derbyPanels, art/ribbonArt and the i18n files, and the few
 * lines that name them (LakeScene, questPanel, save, inventory, devFlags).
 */
export interface DerbyHost {
  get(): PlayerState;
  set(p: PlayerState): void;
  today(): string;
  hour(): number;
  places(): readonly string[];
  reachM(): number;
  placeId(): string;
  /** Nothing else is happening: no card, story, party or bubble, and the line is out of the water. */
  calm(): boolean;
  /** Pajkel says a line. */
  say(text: string): void;
  toast(text: string): void;
  companionName(): string;
  open(make: (onClose: () => void) => PanelHandle): void;
  /** Dev: `?derby=` (null when absent) and whether this is a sandbox. */
  dev: { derby: string | null; sandbox: boolean };
}

/** Calm this long before the results come up, so a greeting or a card always comes first. */
const CALM_MS = 3000;
/** Someone who casts again at once never stands still that long: from this age on, any moment with the line in is good enough (right after a catch card). */
const BUSY_AFTER_MS = 90_000;
const BUSY_CALM_MS = 300;

export class DerbyController {
  private checkMs = 0;
  private calmMs = 0;
  private ageMs = 0;

  constructor(private host: DerbyHost) {}

  private get on(): boolean {
    return !this.host.dev.sandbox || this.host.dev.derby !== null;
  }

  private roll(): void {
    const h = this.host;
    const next = ensureDerby(h.get(), h.today(), h.hour(), h.places(), h.reachM());
    if (next !== h.get()) h.set(next);
  }

  update(dtMs: number): void {
    const h = this.host;
    if (!this.on) return;
    this.ageMs += dtMs;
    this.calmMs = h.calm() ? this.calmMs + dtMs : 0;
    this.checkMs += dtMs;
    if (this.checkMs < 200) return;
    this.checkMs = 0;
    this.roll();
    if (this.calmMs < (this.ageMs > BUSY_AFTER_MS ? BUSY_CALM_MS : CALM_MS) || this.ageMs < 5000) return;
    const settled = settleDerby(h.get(), h.today(), h.hour());
    if (settled.player !== h.get()) {
      h.set(settled.player);
      const r = settled.result;
      if (r) {
        this.calmMs = 0;
        sound.play(r.place === 1 ? 'fanfare' : 'coin');
        h.open((onClose) => showDerbyResult(r, h.companionName(), onClose));
      }
      return;
    }
    const d = h.get().derby;
    if (d && !d.done && !d.said && derbyOpen(d.week, h.today(), h.hour())) {
      h.set({ ...h.get(), derby: { ...d, said: true } });
      h.say(tr('derby.said'));
      this.calmMs = 0;
    }
  }

  /** A fish landed: it counts if it is the derby's, and she is told when it is her best so far. */
  caught(fish: HookedFish): void {
    if (!this.on) return;
    const h = this.host;
    this.roll();
    const next = derbyCatch(h.get(), fish, h.today(), h.hour(), h.placeId());
    if (next === h.get()) return;
    h.set(next);
    h.toast(tr('derby.entry', { fish: derbyFish(fish.speciesId), weight: derbyWeight(fish.weightG) }));
  }
}
