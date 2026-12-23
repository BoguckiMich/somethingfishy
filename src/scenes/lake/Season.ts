import type { DevFlags } from '../devFlags';
import { PartyView } from '../PartyView';
import { XmasWorld } from '../XmasWorld';
import { inSeason, inWinter, isChristmasEve, isNewYearsEve } from '../../core/christmas/season';
import { birthdayDue, fireworksDue, markBirthday, markFireworks, type FireworksKind } from '../../core/christmas/moments';
import { pendantGlinting } from '../../core/finale';
import type { DayLook } from '../../art/dayCycle';
import { tr, trList } from '../../i18n';
import { pickLine } from '../companions/behaviour';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'carPos' | 'chapters' | 'clock' | 'companions' | 'elapsed' | 'flags' | 'loc' | 'outfit' | 'panels' | 'player' | 'rig' | 'sandbox' | 'setPlayer'
  | 'shoreArt' | 'state' | 'talk' | 'today' | 'weather' | 'windows'
>;

/** Christmas (slice 48): snow, lights, the party and the moments that start it. */
export class Season {
  xmasWorld!: XmasWorld;
  party!: PartyView;
  /** The date the scene saw last (to spot the real midnight of New Year's Eve while it stays open). */
  private xmasPrevDate: string | null = null;
  private xmasCalmMs = 0;
  private xmasGreeted = false;
  fireworksWant: FireworksKind | null = null;
  /** Dev: ?debug=birthday=alex|pajkel / fireworks start once the scene is calm. */
  xmasForce: DevFlags['xmasDebug'] = null;

  constructor(private readonly h: Host) {}

  /** The crate shows while today's box is unopened, with a small twinkle to catch the eye. */
  /** The Christmas layers of this.h frame (slice 48): the clothes copy their actors, then the world's snow and lights, then the party. */
  drawXmas(look: DayLook, deltaMs: number): void {
    if (this.h.loc.cave) return; // no snowfall, lights or party underground (slice 61)
    this.h.outfit.setGlint(pendantGlinting(this.h.elapsed));
    this.h.outfit.sync('alex', this.h.rig.alexImg);
    this.h.outfit.sync('car', this.h.shoreArt.carImg);
    this.h.outfit.sync('paj', this.h.companions.pajImage);
    this.h.outfit.sync('dog', this.h.companions.dogImage);
    this.xmasWorld.update({
      look,
      minute: this.h.clock.minute,
      elapsed: this.h.elapsed,
      player: this.h.player,
      winter: inWinter(this.h.today),
      heavy: this.h.weather.weatherVis('rain') > 0.2,
      calm: this.h.windows.eerieCalm,
      carPos: this.h.carPos,
    });
    this.party.update(deltaMs);
  }

  /**
   * The season's moments (slice 48), each one only at a calm moment (idle or waiting, nothing open, nobody asleep): the New Year fireworks
   * (the real midnight with the game open, or a small burst the first time on Jan 1), the birthday surprise, and Pajkel's Christmas greeting.
   */
  updateXmasMoments(deltaMs: number): void {
    const auto = !this.h.sandbox || this.h.flags.raw.has('date') || this.xmasForce !== null;
    if (!auto || this.h.loc.cave) return;
    const busy = this.party.birthdayOn || this.party.fireworksOn;
    const calm = this.h.chapters.storyCalm() && this.h.state.kind === 'idle' && this.h.companions.state.mode === 'dock' && !this.h.panels.nameCardOpen && !busy;
    this.xmasCalmMs = calm ? this.xmasCalmMs + deltaMs : 0;
    if (this.xmasPrevDate === null) {
      const due = fireworksDue(this.h.player, null, this.h.today);
      if (due) this.fireworksWant = due;
    }
    this.xmasPrevDate = this.h.today;
    if (!calm || this.xmasCalmMs < 3000) return;
    if (this.xmasForce) {
      const f = this.xmasForce;
      this.xmasForce = null;
      if (f === 'fireworks') this.party.startFireworks('midnight');
      else this.party.startBirthday(f === 'birthday-alex' ? 'alex' : 'pajkel');
      return;
    }
    if (this.fireworksWant) {
      const kind = this.fireworksWant;
      this.fireworksWant = null;
      this.h.setPlayer(markFireworks(this.h.player, this.h.today));
      this.party.startFireworks(kind);
      this.h.companions.say(pickLine(trList('xmas.fireworks')));
      this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 4000);
      return;
    }
    const who = birthdayDue(this.h.player, this.h.today);
    if (who) {
      this.h.setPlayer(markBirthday(this.h.player, who, this.h.today));
      this.party.startBirthday(who);
      return;
    }
    if (!this.xmasGreeted && inSeason(this.h.today) && this.h.companions.state.bubble === null && this.h.talk.pajCanSpeak()) {
      this.xmasGreeted = true;
      const line = isChristmasEve(this.h.today) ? pickLine(trList('xmas.eve')) : isNewYearsEve(this.h.today) ? tr('xmas.newYearsEve') : pickLine(trList('xmas.greet'));
      this.h.companions.say(line);
      this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 4000);
    }
  }
}
