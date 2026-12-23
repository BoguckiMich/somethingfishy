import Phaser from 'phaser';
import { questsOf } from '../../core/quests/quests';
import type { DayLook } from '../../art/dayCycle';
import { W } from '../../art/layout';
import { PAL } from '../../art/palette';
import { DOG_SIZE } from '../../art/characters';
import { ensureSignTexture, ensureTrophyBoardTexture } from '../../art/textures';
import { SIGN_GLINT, SIGN_SIZE, signNoteCenter, signSlots, type SignLook } from '../../art/signArt';
import { activeGlints, GLINTS, glintPhase, type Glint } from '../../core/tips';
import { CAR_PARTS, CAR_SIZE, carKey } from '../../art/carArt';
import { fadeView } from '../../core/sleepFade';
import { boardIds, boardShows } from '../../core/rare';
import { BOWL_SIZE } from '../../art/bowlArt';
import { carVariant, dogVisible, isInCar } from '../companions/behaviour';
import { STONES_SIZE } from '../../art/stonesArt';
import type { LakeScene } from '../LakeScene';

/** A "Zzz..." from the car lasts this long. */
const ZZZ_MS = 1500;

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'carPos' | 'chapters' | 'companions' | 'elapsed' | 'loc' | 'notices' | 'panel' | 'player' | 'roads' | 'sleep' | 'spots' | 'state'
>;

/** The signs, the car, the crate and the trophy board as they look this frame. */
export class ShorePictures {
  /** Horizontal offset of the car while it drives off or arrives (0 = parked). */
  carDx = 0;
  /** The notice-board sign on the shore and the twinkles of the things not tapped yet (slice 22c). */
  signImg!: Phaser.GameObjects.Image;
  /** The trophy board (slice 23d) and the key of the texture it shows now ('' = not shown). */
  trophyImg!: Phaser.GameObjects.Image;
  trophyKey = '';
  glintFx!: Phaser.GameObjects.Graphics;
  crateImg!: Phaser.GameObjects.Image;
  // Slice 16: the car, the lantern, bedtime and naps.
  carImg!: Phaser.GameObjects.Image;
  carFx!: Phaser.GameObjects.Graphics;
  private sinceAutoZ = 0;
  fadeGfx!: Phaser.GameObjects.Graphics;
  fadeText!: Phaser.GameObjects.Text;
  crateFx!: Phaser.GameObjects.Graphics;

  constructor(private readonly h: Host) {}

  /** The notice-board sign's look now: a note per open quest (pinned when done), the seal while a chapter waits. */
  signLook(): SignLook {
    return { slots: signSlots(questsOf(this.h.player)), seal: this.h.chapters.storyBadge(), flutter: (Math.floor(this.h.elapsed / 700) % 2) as 0 | 1 };
  }

  /** The trophy board shows once a rare fish is mounted (slice 23d); its texture changes with the set of mounted fish. */
  drawTrophyBoard(): void {
    // The Pale One alone does not bring the board: it appears with the first rare fish.
    // Each place has its own board with its own trophies (slice 25f); the legendary alone does not bring it.
    const shown = boardShows(this.h.player.trophies, this.h.loc.id, this.h.player.log) ? boardIds(this.h.player.trophies, this.h.player.log, this.h.loc.id) : [];
    const key = shown.length > 0 ? ensureTrophyBoardTexture(this.h, shown) : '';
    if (key !== this.trophyKey) {
      this.trophyKey = key;
      if (key) this.trophyImg.setTexture(key);
    }
    this.trophyImg.setVisible(key !== '');
  }

  /** Follows the quests and the story, and twinkles the shore things she has not tapped yet (only while idle). */
  drawSign(): void {
    const look = this.signLook();
    this.signImg.setTexture(ensureSignTexture(this.h, look)).setVisible(!this.h.loc.cave);
    const g = this.glintFx;
    g.clear();
    // A soft gold glow behind each claimable note that breathes, and a small twinkle on its pin (always, so the sign
    // says "something to claim" even while fishing).
    (this.h.loc.cave ? [] : look.slots).forEach((s, i) => {
      if (s !== 'claim') return;
      const at = signNoteCenter(i);
      const cx = this.h.spots.sign.x - SIGN_SIZE.w / 2 + at.x;
      const cy = this.h.spots.sign.y - SIGN_SIZE.h + at.y;
      const k = 0.5 + 0.5 * Math.sin((this.h.elapsed / 1400) * Math.PI * 2);
      g.fillStyle(PAL.gold, 0.14 + 0.14 * k).fillRect(cx - 9, cy - 10, 18, 20);
      g.fillStyle(PAL.gold, 0.18 + 0.18 * k).fillRect(cx - 6, cy - 7, 12, 14);
      const t = (this.h.elapsed / 1000) % 2.4;
      if (t < 0.5) this.twinkle(g, cx + 4, cy - 6, Math.sin((t / 0.5) * Math.PI));
    });
    if (this.h.state.kind !== 'idle' || this.h.panel || this.h.sleep.sleepFade || this.h.loc.cave) return;
    const c = this.h.companions.state;
    const dog = c.dog;
    const spots: Record<Glint, { x: number; y: number } | null> = {
      car: { x: this.h.carPos.x + CAR_PARTS.window.x + 14, y: this.h.carPos.y + CAR_PARTS.window.y - 1 },
      sign: { x: this.h.spots.sign.x - SIGN_SIZE.w / 2 + SIGN_GLINT.x, y: this.h.spots.sign.y - SIGN_SIZE.h + SIGN_GLINT.y },
      dog: { x: dog.x + 6, y: dog.y - DOG_SIZE.h - 2 },
      crate: null, // the crate has its own, constant twinkle (drawCrate)
      stones: this.h.spots.stones ? { x: this.h.spots.stones.x + STONES_SIZE.w - 6, y: this.h.spots.stones.y + 2 } : null,
      bowl: { x: this.h.spots.bowl.x + BOWL_SIZE.w - 4, y: this.h.spots.bowl.y - 2 },
    };
    const live = activeGlints(this.h.player.seen, { car: true, sign: true, dog: dogVisible(c) && c.mode !== 'bed', stones: this.h.spots.stones !== undefined, bowl: true });
    if (live.includes('car')) this.drawCarCue(g);
    for (const id of live) {
      const k = glintPhase(this.h.elapsed, GLINTS.indexOf(id));
      const at = spots[id];
      if (k < 0 || !at) continue;
      this.twinkle(g, Math.round(at.x), Math.round(at.y), Math.sin(k * Math.PI));
    }
  }

  /** Until the car is tapped once: a small gold map pin bobs above its roof (its purpose is easy to miss). */
  private drawCarCue(g: Phaser.GameObjects.Graphics): void {
    const x = this.h.carPos.x + 34;
    const y = this.h.carPos.y - 28 + Math.round(3 * Math.sin(this.h.elapsed / 320));
    const O = PAL.outline;
    // A 9 x 11 teardrop pin with a hole, outlined, and its small shadow.
    g.fillStyle(O, 0.25).fillRect(x - 6, y + 24, 12, 3);
    const rows = ['..ooooo..', '.oGGGGGo.', 'oGGGGGGGo', 'oGGoooGGo', 'oGGoooGGo', 'oGGGGGGGo', '.oGGGGGo.', '.oGGGGGo.', '..oGGGo..', '...oGo...', '....o....'];
    rows.forEach((row, ry) =>
      [...row].forEach((c, rx) => {
        if (c === '.') return;
        g.fillStyle(c === 'o' ? O : PAL.gold).fillRect(x - 9 + rx * 2, y + ry * 2, 2, 2);
      }),
    );
  }

  /** The little "+" twinkle (the crate's), k 0..1..0. */
  private twinkle(g: Phaser.GameObjects.Graphics, cx: number, cy: number, k: number): void {
    const arm = k > 0.6 ? 3 : 2;
    g.fillStyle(PAL.white, 0.5 + 0.5 * k);
    g.fillRect(cx, cy - arm, 1, arm * 2 + 1);
    g.fillRect(cx - arm, cy, arm * 2 + 1, 1);
    g.fillStyle(PAL.gold, 0.8 * k).fillRect(cx - 1, cy - 1, 3, 3);
  }

  /** The car (the variant follows the door and the interior light), its shadow, a dim LED at night, the "Zzz..." floats. */
  drawCar(look: DayLook, deltaMs: number): void {
    const c = this.h.companions.state;
    const variant = carVariant(c);
    this.carImg.setTexture(carKey(variant)).setPosition(this.h.carPos.x, this.h.carPos.y);
    const g = this.carFx;
    g.clear();
    if (this.h.loc.cave) return;
    // Soft shadow under the car.
    g.fillStyle(PAL.outline, 0.22).fillRect(this.h.carPos.x, this.h.carPos.y + CAR_SIZE.h - 2, 70, 4);
    g.fillStyle(PAL.outline, 0.12).fillRect(this.h.carPos.x, this.h.carPos.y + CAR_SIZE.h + 2, 62, 2);
    const night = 1 - look.sunAlpha;
    const led = CAR_PARTS.led;
    // The headlight strip is dim at night: a faint pale glow over the LED, never a beam.
    g.fillStyle(PAL.foam, 0.18 + 0.3 * Math.max(0, night)).fillRect(this.h.carPos.x + led.x, this.h.carPos.y + led.y - 1, led.w, 3);
    if (variant === 'light') {
      // Warm light spilling from the windows.
      const w = CAR_PARTS.window;
      g.fillStyle(PAL.gold, 0.1).fillRect(this.h.carPos.x + w.x - 6, this.h.carPos.y + w.y - 6, w.w + 12, w.h + 12);
      g.fillStyle(PAL.gold, 0.16).fillRect(this.h.carPos.x + w.x - 3, this.h.carPos.y + w.y - 3, w.w + 6, w.h + 6);
      g.fillStyle(PAL.strawLight, 0.3).fillRect(this.h.carPos.x + w.x, this.h.carPos.y + w.y, w.w - 4, w.h - 2);
    }
    // Zzz floats (from a tap, and now and then on their own while they sleep).
    this.sinceAutoZ += deltaMs;
    if (isInCar(c) && this.sinceAutoZ > 3200) {
      this.sinceAutoZ = 0;
      this.h.roads.spawnZzz(false);
    }
    for (const z of this.h.roads.carZs) {
      z.age += deltaMs;
      const t = z.age / ZZZ_MS;
      z.img.setPosition(Math.round(this.h.carPos.x + CAR_PARTS.window.x + 12 + t * 8), Math.round(this.h.carPos.y + CAR_PARTS.window.y - t * 22)).setAlpha(Math.max(0, 1 - t));
    }
    this.h.roads.carZs = this.h.roads.carZs.filter((z) => {
      if (z.age >= ZZZ_MS) z.img.destroy();
      return z.age < ZZZ_MS;
    });
  }

  drawCrate(): void {
    const on = this.h.notices.crateVisible();
    this.crateImg.setVisible(on);
    this.crateFx.clear();
    if (!on) return;
    const t = (this.h.elapsed % 2400) / 2400;
    if (t > 0.45) return;
    this.twinkle(this.crateFx, this.h.spots.crate.x + 5, this.h.spots.crate.y - 15, Math.sin((t / 0.45) * Math.PI)); // 0..1..0
  }

  /** The black cover and the line of text while Alex sleeps. */
  drawFade(): void {
    const g = this.fadeGfx;
    g.clear();
    const f = this.h.sleep.sleepFade;
    this.fadeText.setVisible(f !== null);
    const cover = this.h.roads.travelCover();
    if (cover > 0) g.fillStyle(0x0a0e1e, cover).fillRect(0, 0, W, 640);
    if (!f) return;
    const v = fadeView(f);
    g.fillStyle(0x0a0e1e, v.alpha).fillRect(0, 0, W, 640);
    this.fadeText.setText(v.text).setAlpha(v.textAlpha);
  }
}
