import { tx } from '../../i18n';
import Phaser from 'phaser';
import { napCooldownLeftMs, crossedCompanionBedtime, crossedWarning, inCarWindow, inSleepWindow, inWarnHour, morningClock, napWakeClock, wakeGreeting, warningLines, type NapOption } from '../../core/bedtime';
import { newSleepFade, tickSleepFade, type SleepFade } from '../../core/sleepFade';
import { showNapCard } from '../../ui/napCard';
import { hasNightKit, nightKitForSale } from '../../core/inventory';
import { INITIAL_STATE } from '../../core/fishingSession';
import type { PanelHandle } from '../../ui/panel';
import { isInCar, pickLine, startBedtime, startInCar, startNap, wakeUp } from '../companions/behaviour';
import { BEDTIME_LINES } from '../../core/data/pajkelLines';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'clock' | 'companions' | 'hud' | 'loc' | 'panel' | 'player' | 'restKind' | 'saving' | 'setPlayer' | 'state' | 'stateAge' | 'swallowUp' | 'weather'
>;

/** Bedtime, the 01:00 warning, naps and the dark fade between them (slice 16). */
export class SleepCycle {
  /** The sleep fade while it runs (bedtime without the kit, or a nap), else null. */
  sleepFade: SleepFade | null = null;
  private fadeWoke = false;
  /** The nap's wake-up time, set when the nap starts. */
  private napTarget: NapOption | null = null;
  /** `Date.now()` when the last nap woke them (balance A2: a 2-minute rest before the next nap); not saved. */
  lastNapAt: number | undefined;
  /** Game ms left of the rest after the last nap (counts down in update, so the nap card can tick; started from the saved stamp). */
  napRestMs = 0;
  private napCardHandle: PanelHandle | null = null;
  private napCardSecond = -1;
  /** 00:00 passed and the sequence is waiting for a fight, the show-off or a panel to end. */
  bedPending = false;
  /** 01:00 passed without the kit and the warning is waiting for a fight, a panel or a card to end. */
  private warnPending = false;
  warnAge = Infinity;
  warnText!: Phaser.GameObjects.Text;
  lastBedPhase: string | null = null;

  constructor(private readonly h: Host) {}

  /** Calm enough for bedtime to start: nothing but an idle or waiting line, no panel or card, no fade. */
  private calmForBed(): boolean {
    return (this.h.state.kind === 'idle' || this.h.restKind() === 'waiting') && !this.h.panel && !this.sleepFade && !this.h.weather.dance && this.h.companions.state.feed === null;
  }

  /**
   * 00:00 starts the companions' sequence to the car (waiting out a fight, the show-off or a panel
   * first); they stay there until 05:00. At 01:00 without the kit a warning toast; at 02:00 without
   * the kit the screen fades once they are in the car (just fades if for some reason they are not).
   */
  updateBedtime(deltaMs: number, minuteBefore: number): void {
    const c = this.h.companions.state;
    const kit = hasNightKit(this.h.player);
    const m = this.h.clock.minute;
    // Underground (slice 61) the hour passes, but there is no car, warning or sleep.
    if (this.h.loc.cave) return;
    if (crossedCompanionBedtime(minuteBefore, m)) this.bedPending = true;
    if (!kit && crossedWarning(minuteBefore, m)) this.warnPending = true;
    if (!inCarWindow(m)) this.bedPending = false;
    if (!inWarnHour(m) || kit) this.warnPending = false;
    if (c.mode === 'bed') this.bedPending = false;
    const alexSleepy = !kit && inSleepWindow(m);
    if (this.bedPending && c.mode !== 'bed' && !alexSleepy && this.calmForBed()) {
      this.bedPending = false;
      startBedtime(c, pickLine(BEDTIME_LINES));
    }
    // Loaded, bought the kit or woke from a nap inside the night: they simply start in the car.
    if (inCarWindow(m) && c.mode === 'dock' && !this.bedPending) startInCar(c);
    // Everybody is up at 05:00 (with a fade running they climb out as the screen clears instead).
    if (c.mode === 'bed' && c.bed?.kind === 'night' && isInCar(c) && !inCarWindow(m) && !this.sleepFade) wakeUp(c);
    // The warning at 01:00 (once a night; it waits for a calm moment).
    if (this.warnPending && this.calmForBed()) {
      this.warnPending = false;
      this.showWarning();
    }
    // Asleep in the car for a nap, or Alex's own 02:00 without the kit: the screen fades once she has nothing in hand.
    if (!this.sleepFade && this.calmForBed()) {
      if (isInCar(c) && c.bed?.kind === 'nap') this.startSleepFade('nap');
      else if (alexSleepy && (c.mode !== 'bed' || (isInCar(c) && c.bed?.kind === 'night'))) this.startSleepFade('night');
    }
    if (this.sleepFade) this.tickFade(deltaMs);
  }

  private showWarning(): void {
    this.warnText.setText(warningLines(nightKitForSale(this.h.player)).join('\n'));
    this.warnAge = 0;
  }

  private startSleepFade(kind: 'night' | 'nap'): void {
    // Nothing may be on the line while she sleeps: a waiting line is reeled in quietly.
    if (this.h.restKind() === 'waiting') {
      this.h.state = INITIAL_STATE;
      this.h.stateAge = 0;
    }
    const kit = hasNightKit(this.h.player);
    const wakeAt = kind === 'nap' && this.napTarget ? napWakeClock(this.h.clock, this.napTarget.minute, kit) : morningClock(this.h.clock);
    this.sleepFade = newSleepFade(kind === 'nap' ? tx('Nap time...') : tx('Time for bed...'), kind === 'nap' ? wakeGreeting(wakeAt.minute) : tx('Good morning!'));
    this.fadeWoke = false;
  }

  private tickFade(deltaMs: number): void {
    const f = this.sleepFade;
    if (!f) return;
    const r = tickSleepFade(f, deltaMs);
    this.sleepFade = r.fade;
    const c = this.h.companions.state;
    if (r.jump) {
      const kit = hasNightKit(this.h.player);
      const nap = c.bed?.kind === 'nap' && this.napTarget;
      this.h.clock = nap ? napWakeClock(this.h.clock, this.napTarget!.minute, kit) : morningClock(this.h.clock);
      if (nap) this.startNapRest();
      this.napTarget = null;
      // Alex's 02:00 where they were not in the car yet (the screen is black): they are in it now.
      if (c.mode !== 'bed') startInCar(c);
      // A nap that ends in the night: they stay in the car until 05:00.
      if (c.bed && inCarWindow(this.h.clock.minute)) {
        c.bed.kind = 'night';
        this.fadeWoke = true;
      }
      this.h.saving.persist();
    }
    // They climb out while the screen clears.
    if (!this.fadeWoke && r.fade.phase === 'in') {
      this.fadeWoke = true;
      wakeUp(c);
    }
    if (r.done) this.sleepFade = null;
  }

  /** A nap woke them: the 2-minute rest starts now and the stamp is saved (so a reload keeps it). */
  private startNapRest(): void {
    this.lastNapAt = Date.now();
    this.napRestMs = napCooldownLeftMs(this.lastNapAt, this.lastNapAt);
    this.h.setPlayer({ ...this.h.player, napAt: this.lastNapAt });
  }

  /** Counts the rest down; an open nap card redraws each second (and the buttons come on at 0). */
  updateNapRest(deltaMs: number): void {
    if (this.napRestMs <= 0) return;
    this.napRestMs = Math.max(0, this.napRestMs - deltaMs);
    const sec = Math.ceil(this.napRestMs / 1000);
    if (sec !== this.napCardSecond) {
      this.napCardSecond = sec;
      if (this.napCardHandle && this.h.panel === this.napCardHandle) this.napCardHandle.refresh();
    }
  }

  /** The nap card: from the dock, or with them already asleep in the car (2026-11-29), with Alex idle. */
  openNapCard(): void {
    const c = this.h.companions.state;
    if (this.h.state.kind !== 'idle' || this.h.panel || (c.mode !== 'dock' && !isInCar(c))) return;
    this.h.swallowUp = false;
    this.h.panel = showNapCard(
      hasNightKit(this.h.player),
      (o) => {
        this.napTarget = o;
        const cs = this.h.companions.state;
        // Already asleep in the car: no walk, the night's sleep becomes the nap and the fade starts at once (2026-11-29).
        if (isInCar(cs) && cs.bed) cs.bed.kind = 'nap';
        else {
          startNap(cs);
          // The walk to the car takes a while before the screen fades: say so (balance A2).
          this.h.hud.showToast(tx('Off to nap...'));
        }
      },
      () => {
        this.h.panel = null;
        this.napCardHandle = null;
      },
      this.h.clock.minute,
      () => this.napRestMs,
    );
    this.napCardHandle = this.h.panel;
    this.napCardSecond = -1;
  }
}
