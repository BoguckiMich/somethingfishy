import { allDone as checklistAllDone } from '../../core/checklist/checklist';
import { sound } from '../../audio/sound';
import { isSeen } from '../../core/tips';
import { openPlaceIds } from '../../core/carMap';
import { collectDone, dishName, gameMinute, jobsOf, methodsOwned, type CookEvent } from '../../core/cooking';
import { SEA_PIER } from '../../core/data/locations';
import { fillText, trList, tx } from '../../i18n';
import { pickLine } from '../companions/behaviour';
import { ensureCraving, openCraving } from '../../core/craving';
import { enqueueToast } from '../../core/toastQueue';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'chapters' | 'clock' | 'companions' | 'elapsed' | 'flags' | 'hud' | 'loc' | 'panel' | 'panels' | 'player' | 'restKind' | 'roads' | 'sandbox'
  | 'setPlayer' | 'sleep' | 'state' | 'talk' | 'today'
>;

/** What Pajkel says about his grill and smoker, and the dish he craves (slices 40 and 57). */
export class KitchenLines {
  /** Pajkel's kitchen lines waiting for a free bubble (slice 40). */
  private kitchenCheckMs = 0;
  private cravingCheckMs = 0;
  /** He ate the craved dish and has not said so yet. */
  cravingEaten = false;
  private kitchenLines: string[] = [];

  constructor(private readonly h: Host) {}

  /** A few times a second: finished dishes go to the dish list; Pajkel calls dinner (grill), the hints and recipes follow as toasts and lines. */
  updateKitchen(deltaMs: number): void {
    this.updateCraving(deltaMs);
    this.kitchenCheckMs += deltaMs;
    if (this.kitchenCheckMs >= 400 && jobsOf(this.h.player).length > 0) {
      this.kitchenCheckMs = 0;
      const r = collectDone(this.h.player, gameMinute(this.h.clock));
      // The player can change without an event (a job from the future is clamped back), so apply it whenever it differs.
      if (r.player !== this.h.player) this.h.setPlayer(r.player);
      for (const e of r.events) this.onDishDone(e);
    }
    // One line at a time, once the bubble is free and Pajkel is up and about.
    const c = this.h.companions.state;
    if (this.kitchenLines.length > 0 && c.bubble === null && c.mode !== 'bed' && (this.h.state.kind === 'idle' || this.h.restKind() === 'waiting')) this.h.companions.say(this.kitchenLines.shift()!);
  }

  /** Pajkel's craving (slice 57): rolled once a day, said once a day, and his word after he ate. Waits for a calm moment to speak. */
  private updateCraving(deltaMs: number): void {
    // The sandbox only has one with ?craving=, so other dev runs are not talked over.
    if (this.h.sandbox && this.h.flags.craving === null) return;
    this.cravingCheckMs += deltaMs;
    if (this.cravingCheckMs < 400) return;
    this.cravingCheckMs = 0;
    if (methodsOwned(this.h.player).length === 0) return;
    const places = openPlaceIds(this.h.roads.travelAny || this.h.roads.roadFixed(), this.h.loc.id, this.h.roads.travelAny || checklistAllDone(this.h.player, 'river-bend'), isSeen(this.h.player.seen, 'seaTide') || this.h.player.place === SEA_PIER.id);
    const rolled = ensureCraving(this.h.player, this.h.today, places);
    if (rolled !== this.h.player) this.h.setPlayer(rolled);
    const c = this.h.companions.state;
    if (c.bubble !== null || this.h.panel || this.h.panels.nameCardOpen || this.h.sleep.sleepFade || !this.h.talk.pajCanSpeak() || this.h.chapters.storyLineMs > 0 || (this.h.state.kind !== 'idle' && this.h.state.kind !== 'waiting')) return;
    if (this.cravingEaten) {
      this.cravingEaten = false;
      this.h.companions.say(pickLine(trList('craving.eat')));
      return;
    }
    const wish = openCraving(this.h.player, this.h.today);
    if (!wish || wish.said || this.h.elapsed < 7000) return;
    this.h.setPlayer({ ...this.h.player, craving: { ...wish, said: true } });
    this.h.companions.say(pickLine(trList('craving.ask', { dish: dishName({ speciesId: wish.speciesId, method: wish.method }) })));
  }

  private onDishDone(e: CookEvent): void {
    const awake = this.h.companions.state.mode !== 'bed';
    const name = dishName(e.dish);
    if (e.method === 'grill' && awake) {
      this.kitchenLines.unshift(tx("Dinner's ready!"));
      sound.play('dinner');
    } else {
      this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, tx('{0} is ready', name));
      sound.play('dinner');
    }
    if (e.line && awake) this.kitchenLines.push(e.line);
    if (e.recipe) this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, `${fillText("{companion}'s recipe")}: ${name}`);
  }
}
