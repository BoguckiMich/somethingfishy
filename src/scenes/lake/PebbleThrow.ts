import { tx } from '../../i18n';
import Phaser from 'phaser';
import { Z } from '../layers';
import { pixelEllipse } from '../fxMath';
import { sound } from '../../audio/sound';
import { PAL } from '../../art/palette';
import { FONT, FS, textPad } from '../../font';
import { renderScale } from '../../renderScale';
import { pebbleLanded, pebbleRequest, pickLine } from '../companions/behaviour';
import { SKIP_RECORD_LINES } from '../../core/data/pajkelLines';
import { noteSkips, skipText, throwFor, type FlickSample } from '../../core/skipping';
import { pebbleRoute } from '../pebbleRoute';
import { LUCKY_TOAST } from '../luckyStoneDev';
import { enqueueToast } from '../../core/toastQueue';
import type { LakeScene } from '../LakeScene';

/** A pebble in the air (slice 26, route 26b): its skips, the touch-down points on the water (from `pebbleRoute`), where it starts, how long it has flown and how many touch-downs are done. */
interface PebbleFlight {
  skips: number;
  route: { x: number; y: number }[];
  from: { x: number; y: number };
  age: number;
  hit: number;
}

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'companions' | 'hud' | 'loc' | 'look' | 'panel' | 'player' | 'roads' | 'setPlayer' | 'sleep' | 'state' | 'talk' | 'today'
>;

/** Skipping stones (slice 26): the flick, the flight, the rings and the numbers over them. */
export class PebbleThrow {
  /** A press that started on the skipping stones (slice 26): where, and the drag so far; null otherwise. */
  stoneDown: { x: number; y: number; samples: FlickSample[] } | null = null;
  /** The pebble in the air (slice 26): how long it has flown, how many skips it makes, and where it starts and which way it drifts. */
  pebble: PebbleFlight | null = null;
  /** The rings the pebble left on the water. */
  pebbleRings: { x: number; y: number; age: number; big: boolean; n: number }[] = [];
  /** Dev flag ?debug=pebbles&pebbleAt=ms: the pebble's animation stops at that age (a screenshot of it mid-skip). */
  pebbleFrozen = false;
  /** The big skip numbers over the rings (slice 26b). */
  private pebbleDigits: Phaser.GameObjects.Text[] = [];

  constructor(private readonly h: Host) {}

  /**
   * The finger came up after a press on the stones (slice 26b): a tap asks Pajkel for an ordinary throw (2-3 skips), a swipe by its speed for a bigger one.
   * He gets up and walks over (or throws again if he is already there, or finishes what he is doing first); the pebble flies when it leaves his hand.
   */
  releaseStones(down: { x: number; y: number; samples: FlickSample[] }, x: number, y: number): void {
    if (this.h.panel || this.h.sleep.sleepFade || this.h.roads.travel) return;
    const samples = [...down.samples, { x, y, t: performance.now() }];
    const t = throwFor({ x: down.x, y: down.y }, { x, y }, samples);
    pebbleRequest(this.h.companions.state, t, this.h.state.kind);
  }

  /** A pebble leaves Pajkel's hand `from`; it skips `skips` times out over the left water and sinks. A new throw replaces one still in the air (its rings stay). */
  throwPebble(skips: number, side: number, from: { x: number; y: number }): void {
    this.pebble = { skips, route: pebbleRoute(skips, side, from), from, age: 0, hit: 0 };
  }

  /** Where the pebble is `ms` into its flight: segment times grow shorter with every skip. */
  private pebbleSegments(p: PebbleFlight): { from: { x: number; y: number }; to: { x: number; y: number }; ms: number; arc: number }[] {
    const pts = p.route;
    const segs = [{ from: p.from, to: pts[0], ms: 330, arc: 28 }];
    for (let i = 1; i < pts.length; i++) segs.push({ from: pts[i - 1], to: pts[i], ms: 150 + 190 * 0.8 ** i, arc: 3 + 15 * 0.66 ** i });
    return segs;
  }

  /** Moves the pebble and the rings on by `dtMs`: a ring and a plop at every touch-down, then the line. */
  advancePebble(dtMs: number): void {
    for (const r of this.pebbleRings) r.age += dtMs;
    this.pebbleRings = this.pebbleRings.filter((r) => r.age < 900);
    const p = this.pebble;
    if (!p) return;
    p.age += dtMs;
    const segs = this.pebbleSegments(p);
    let end = 0;
    for (let i = 0; i < segs.length; i++) {
      end += segs[i].ms;
      if (p.age >= end && p.hit <= i) {
        p.hit = i + 1;
        const sink = i === segs.length - 1;
        this.pebbleRings.push({ x: segs[i].to.x, y: segs[i].to.y, age: p.age - end, big: sink, n: sink ? 0 : i + 1 });
        sound.play('plop');
        if (sink) this.finishPebble(p.skips);
      }
    }
    if (p.age >= end + 120) this.pebble = null;
  }

  /**
   * The pebble sank: say how many skips, keep the record, and let Pajkel react. A five makes him cheer, Bestia bark and Alex glance over; the first record
   * of a real day gets his record line (a five keeps its own line, the toast still says "New best!").
   */
  private finishPebble(skips: number): void {
    const r = noteSkips(this.h.player, skips, this.h.today);
    if (r.player !== this.h.player) this.h.setPlayer(r.player);
    const five = pebbleLanded(this.h.companions.state, skips).five;
    this.h.hud.showToast(r.record && (!r.speak || five) ? tx('{0} New best!', skipText(skips)) : skipText(skips));
    if (r.lucky) this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, LUCKY_TOAST); // the lucky stone (slice 33), after the count
    if (r.speak && !five && this.h.talk.pajCanSpeak()) this.h.companions.say(pickLine(SKIP_RECORD_LINES));
    if (five && (this.h.state.kind === 'idle' || this.h.state.kind === 'waiting')) {
      this.h.look.dir = 'left';
      this.h.look.timerMs = 1800;
    }
  }

  drawPebble(g: Phaser.GameObjects.Graphics, tintFx: (c: number) => number): void {
    // The count of each skip: a big number over its ring that rises a few px and fades (slice 26b follow-up).
    const counted = this.pebbleRings.filter((r) => r.n > 0);
    // At a river (slice 33) the rings drift a little downstream (left) as they fade.
    const flow = (age: number) => (this.h.loc.current ? -Math.min(1, age / 900) * 5 : 0);
    while (this.pebbleDigits.length < 5) {
      this.pebbleDigits.push(
        this.h.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#fff6e0', stroke: '#241a2e', strokeThickness: 2, padding: textPad(2, 1) }).setOrigin(0.5, 1).setDepth(Z.angler + 0.7).setVisible(false).setResolution(renderScale()),
      );
    }
    this.pebbleDigits.forEach((t, i) => {
      const r = counted[i];
      t.setVisible(r !== undefined);
      if (r) t.setText(String(r.n)).setPosition(Math.round(r.x + flow(r.age)), Math.round(r.y - 6 - Math.min(1, r.age / 600) * 8)).setAlpha(Math.min(1, (900 - r.age) / 300));
    });
    for (const r of this.pebbleRings) {
      const t = r.age / 900;
      const k = r.big ? 1.5 : 1;
      const rx = r.x + flow(r.age);
      pixelEllipse(g, rx, r.y, (2 + t * 9) * k, (0.8 + t * 3.2) * k, tintFx(PAL.foam), (1 - t) * 0.9);
      if (t > 0.25) pixelEllipse(g, rx, r.y, (2 + (t - 0.25) * 9) * k, (0.8 + (t - 0.25) * 3.2) * k, tintFx(PAL.foam), (1 - t) * 0.5);
      // The count of this skip pops up above its ring and drifts up.
    }
    const p = this.pebble;
    if (!p) return;
    const segs = this.pebbleSegments(p);
    let start = 0;
    for (const sg of segs) {
      if (p.age < start + sg.ms) {
        const t = Math.max(0, (p.age - start) / sg.ms);
        const x = Math.round(sg.from.x + (sg.to.x - sg.from.x) * t);
        const base = sg.from.y + (sg.to.y - sg.from.y) * t;
        const y = Math.round(base - Math.sin(Math.PI * t) * sg.arc);
        if (start > 0 || t > 0.15) pixelEllipse(g, x, Math.round(base) + 1, 1.5, 0.6, 0x000000, 0.25); // its shadow on the water
        // The pebble itself (slice 39): a 3 x 3 stone with a 1 px dark outline all round (corners left out, so it is a round-ish 5 x 5) and a light top pixel.
        g.fillStyle(tintFx(PAL.outline), 1).fillRect(x - 1, y - 2, 3, 5).fillRect(x - 2, y - 1, 5, 3);
        g.fillStyle(tintFx(PAL.stoneLight), 1).fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle(tintFx(PAL.white), 1).fillRect(x, y - 1, 1, 1);
        return;
      }
      start += sg.ms;
    }
  }
}
