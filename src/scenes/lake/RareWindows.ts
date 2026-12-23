import { FINALE } from '../../core/finale';
import { sound } from '../../audio/sound';
import { isLegendary, speciesById } from '../../core/data/fish';
import { IRONJAW, LANTERN_WINDOW, NOON_WINDOW } from '../../core/data/legendary';
import { eerieLevel, eerieLook, ferryCreak, ferryWindowOpen, lanternWindowOpen, noonWindowOpen, type FerryCreak } from '../../core/eerie';
import { SEA_PIER } from '../../core/data/locations';
import { tr } from '../../i18n';
import type { LakeScene } from '../LakeScene';

/** Time constant (ms) of the eerie look easing in and out. */
const EERIE_EASE_MS = 700;

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'clock' | 'finale' | 'hud' | 'loc' | 'scenery' | 'state' | 'story' | 'tideNow' | 'weather'
>;

/** The windows of the unique fish: the eerie water, the ferry's creak, the noon hole and the lantern out at sea. */
export class RareWindows {
  /** Eased eerie look: green overlay alpha on the water and how still the water is (0..1). */
  eerieTint = 0;
  eerieCalm = 0;
  /** The Ferryman's window (slice 25f): real ms since the dusk window opened at the river (0 outside it), the creak of now, and the creak whose sound has played. Dev flag ?ferry=1 holds the window open. */
  private ferryMs = 0;
  ferryNow: FerryCreak = ferryCreak(-1);
  private ferryHeard = -1;
  private ferryToasted = false;
  ferryDev = false;
  /** The Ironjaw's noon window (slice 35e): how open it is now, 0..1 (eased), whether the toast was shown, the dev flag ?noon=1 that holds it open, and the bonus card waiting. */
  noonK = 0;
  private noonToasted = false;
  noonDev = false;
  /** The Other Angler's lantern window (slice 51d): how open it is now, 0..1 (eased), whether the toast was shown, the dev flag ?lantern=1, and the bonus card waiting. */
  lanternK = 0;
  private lanternToasted = false;
  lanternDev = false;

  constructor(private readonly h: Host) {}

  /** How eerie the lake is right now (pure rule in core/eerie): eases the picture and tells the sound. */
  updateEerie(deltaMs: number, snap = false): void {
    const s = this.h.state;
    const fightingLegend = s.kind === 'fighting' && isLegendary(speciesById(s.hooked.speciesId));
    const level = eerieLevel(this.h.clock.minute, fightingLegend);
    const ironjawFight = fightingLegend && s.kind === 'fighting' && s.hooked.speciesId === IRONJAW.speciesId;
    // The Ironjaw is a noon fight: the drone and the quiet, but not the Pale One's green wash.
    const look = ironjawFight ? { ...eerieLook(level), tint: 0 } : eerieLook(level);
    const k = snap ? 1 : 1 - Math.exp(-deltaMs / EERIE_EASE_MS);
    // The finale (slice 51f): the sea goes flat and takes the Pale One's green stillness.
    const fin = this.h.finale?.flat ?? 0;
    this.eerieTint += (Math.max(look.tint, FINALE.tint * fin) - this.eerieTint) * k;
    this.eerieCalm += (Math.max(look.calm, this.h.story.calm, fin) - this.eerieCalm) * k;
    sound.setFinale(fin, this.h.finale?.glow ?? 0);
    this.h.scenery.driftT += (deltaMs / 1000) * (1 - 0.9 * this.eerieCalm);
    sound.setEerie(level);
    // The Ironjaw's noon window (slice 35e): the water brightens a step, the ring of stones shows, the crickets hush and a low hum rings.
    const noonOpen = noonWindowOpen(this.h.loc.id, this.h.clock.minute, this.h.weather.weatherId(), this.noonDev);
    this.noonK += ((noonOpen ? 1 : 0) - this.noonK) * (snap ? 1 : 1 - Math.exp(-deltaMs / (NOON_WINDOW.ease / 2.2)));
    if (!noonOpen && this.noonK < 0.003) this.noonK = 0;
    sound.setNoon(this.noonK);
    if (noonOpen && this.noonK > 0.5 && !this.noonToasted) {
      this.noonToasted = true;
      this.h.hud.showToast(tr('common.noonToast'));
    }
    // The Other Angler's lantern window (slice 51d): a faint light bobs far out, the gulls fall silent, the swell flattens a step and a hollow tone plays.
    const lanternOpen = lanternWindowOpen(this.h.loc.id, this.h.clock.minute, this.h.loc.id === SEA_PIER.id ? this.h.tideNow().state : undefined, this.lanternDev);
    this.lanternK += ((lanternOpen ? 1 : 0) - this.lanternK) * (snap ? 1 : 1 - Math.exp(-deltaMs / (LANTERN_WINDOW.ease / 2.2)));
    if (!lanternOpen && this.lanternK < 0.003) this.lanternK = 0;
    sound.setLantern(this.lanternK);
    if (lanternOpen && this.lanternK > 0.5 && !this.lanternToasted) {
      this.lanternToasted = true;
      this.h.hud.showToast(tr('common.lanternToast'));
    }
    // The Ferryman's window (slice 25f): at dusk at the river the rope creaks by itself now and then and the current slows for a moment.
    const ferryOpen = this.ferryDev || ferryWindowOpen(this.h.loc.id, this.h.clock.minute);
    this.ferryMs = ferryOpen ? this.ferryMs + deltaMs : 0;
    this.ferryNow = ferryOpen ? ferryCreak(this.ferryMs) : ferryCreak(-1);
    if (!ferryOpen) this.ferryHeard = -1;
    else if (this.ferryNow.soundDue && this.ferryNow.index !== this.ferryHeard) {
      this.ferryHeard = this.ferryNow.index;
      sound.play('creak');
      // The first time the window opens: a quiet hint that something is going on (once per session).
      if (!this.ferryToasted) {
        this.ferryToasted = true;
        this.h.hud.showToast('The ferry rope creaks... with no wind.');
      }
    }
  }
}
