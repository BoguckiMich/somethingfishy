import Phaser from 'phaser';
import { CAMPFIRE_FRAMES } from '../art/campArt';
import { DOG_SIZE, PAJ_WALK_ORIGIN_Y, PAJ_WALK_SIZE, dogKey, type PajWalkPose } from '../art/characters';
import { PAL } from '../art/palette';
import { PEOPLE_SCALE, campfireKey, figure, pajWalkKey } from '../art/textures';
import { danceStage } from '../core/dance';
import { DANCE_TIMING } from '../core/data/dance';
import { FONT, FS, textPad } from '../font';
import { tr } from '../i18n';
import { sound } from '../audio/sound';
import { Z } from './layers';

/** Sparks and smoke over the fire: counts, and the colours of the smoke. */
const SPARKS = 14;
const SMOKE = 5;
const SMOKE_COLOR = 0x8c929c;
const INK = '#241a2e';

/**
 * The weather dance on screen (slice 46): a small campfire on the camp's fire spot, Pajkel (his four dance frames) circling it, Bestia hopping beside
 * it and howling, sparks and smoke rising, a drum thump every half second. The scene hides the real Pajkel and Bestia while it runs; the choreography
 * numbers come from `core/dance.ts` (`danceStage`), this class only draws them. Phaser only; no rules here.
 */
export class DanceView {
  private t = -1;
  private readonly fire: Phaser.GameObjects.Image;
  private readonly paj: Phaser.GameObjects.Image;
  private readonly dog: Phaser.GameObjects.Image;
  private readonly howlText: Phaser.GameObjects.Text;
  private readonly fx: Phaser.GameObjects.Graphics;
  private lastThump = -1;
  private lastHowl = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly spot: { x: number; y: number },
  ) {
    this.fire = scene.add.image(spot.x, spot.y, campfireKey(0)).setOrigin(0.5, 1).setDepth(Z.angler - 0.3 + spot.y / 10000).setVisible(false);
    this.paj = scene.add.image(0, 0, figure(scene, pajWalkKey('dance0'))).setScale(PEOPLE_SCALE).setOrigin(0.5, PAJ_WALK_ORIGIN_Y / PAJ_WALK_SIZE.h).setVisible(false);
    this.dog = scene.add.image(0, 0, dogKey({ shape: 'stand', tail: 0, perked: false, step: 0 })).setOrigin(0.5, 23 / DOG_SIZE.h).setDepth(Z.angler + 0.1).setVisible(false);
    this.howlText = scene
      .add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#fff6e0', stroke: INK, strokeThickness: 3, padding: textPad(2, 1) })
      .setOrigin(0.5, 1)
      .setDepth(Z.angler + 2)
      .setVisible(false);
    this.fx = scene.add.graphics().setDepth(Z.angler + 0.7);
  }

  get running(): boolean {
    return this.t >= 0;
  }

  /** Milliseconds into the dance (-1 when it is not running). */
  get elapsedMs(): number {
    return this.t;
  }

  start(): void {
    this.t = 0;
    this.lastThump = -1;
    this.lastHowl = -1;
  }

  /**
   * One frame. `ownFire`: draw the dance's own campfire (false when the camp's own fire is already standing there). Returns true on the frame the
   * dance ends; everything is hidden again by then.
   */
  update(dtMs: number, tint: number, ownFire: boolean): boolean {
    if (this.t < 0) return false;
    this.t += dtMs;
    const t = this.t;
    if (t >= DANCE_TIMING.totalMs) {
      this.hide();
      this.t = -1;
      return true;
    }
    const st = danceStage(t, this.spot);
    // The drum and the howls (a new number = a new sound).
    if (st.thump !== this.lastThump) {
      this.lastThump = st.thump;
      sound.play('drum');
    }
    if (st.howl.index !== this.lastHowl) {
      this.lastHowl = st.howl.index;
      if (st.howl.index >= 0) sound.play('howl');
    }
    this.fire
      .setVisible(ownFire)
      .setTexture(campfireKey(Math.floor(t / 120) % CAMPFIRE_FRAMES))
      .setAlpha(st.alpha)
      .setScale(0.6 + 0.4 * Math.min(1, t / DANCE_TIMING.inMs))
      .setTint(tint);

    const p = st.paj;
    this.paj
      .setVisible(true)
      .setTexture(figure(this.scene, pajWalkKey(`dance${p.frame}` as PajWalkPose)))
      .setFlipX(p.face < 0)
      .setPosition(Math.round(p.x), Math.round(p.y - p.hop))
      .setDepth(p.behind ? Z.angler - 0.35 : Z.angler + 0.5)
      .setAlpha(st.alpha)
      .setTint(tint);

    const d = st.dog;
    const howling = st.howl.index >= 0;
    this.dog
      .setVisible(true)
      .setTexture(dogKey({ shape: howling ? 'sit' : 'stand', tail: d.tail, perked: false, step: 0 }))
      .setFlipX(d.face < 0)
      .setPosition(Math.round(d.x), Math.round(d.y - (howling ? 0 : d.hop)))
      .setAlpha(st.alpha)
      .setTint(tint);
    this.howlText.setVisible(howling);
    if (howling) {
      this.howlText.setText(tr('dance.howl')).setPosition(Math.round(d.x - 6), Math.round(d.y - 32 - st.howl.k * 6)).setAlpha(Math.min(1, (1 - st.howl.k) * 3) * st.alpha);
    }
    this.drawFx(t, st.alpha, p, d);
    return false;
  }

  /** Sparks (gold and red) and smoke (grey) rise from the flames, stateless: every particle is a function of the time. */
  private drawFx(t: number, alpha: number, paj: { x: number; y: number }, dog: { x: number; y: number; hop: number }): void {
    const g = this.fx;
    g.clear();
    // A poof of smoke hides the change of clothes: as the shirt comes off and again as it goes back on (right at the end).
    const poof = (k: number) => {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + k;
        const r = 4 + k * 16;
        const size = 5 + Math.round(k * 4);
        g.fillStyle(i % 2 ? 0xdfe3e8 : SMOKE_COLOR, 0.8 * (1 - k)).fillRect(Math.round(paj.x + Math.cos(a) * r - size / 2), Math.round(paj.y - 22 + Math.sin(a) * r * 1.2 - size / 2), size, size);
      }
    };
    const POOF_MS = 450;
    if (t < POOF_MS) poof(t / POOF_MS);
    if (t > DANCE_TIMING.totalMs - POOF_MS) poof((t - (DANCE_TIMING.totalMs - POOF_MS)) / POOF_MS);
    // Bestia's party feather on her collar (the dance only): three pixels of red over gold.
    const fy0 = Math.round(dog.y - dog.hop * (this.howlText.visible ? 0 : 1)) - 15;
    g.fillStyle(PAL.red, alpha).fillRect(Math.round(dog.x - 7), fy0 - 4, 1, 3);
    g.fillStyle(PAL.gold, alpha).fillRect(Math.round(dog.x - 6), fy0 - 3, 1, 2);
    g.fillStyle(PAL.cream, alpha).fillRect(Math.round(dog.x - 7), fy0 - 1, 1, 1);
    const { x: fx, y: fy } = this.spot;
    for (let i = 0; i < SMOKE; i++) {
      const ph = (t / 2200 + i / SMOKE) % 1;
      const size = 2 + Math.round(ph * 3);
      g.fillStyle(SMOKE_COLOR, 0.55 * (1 - ph) * alpha).fillRect(Math.round(fx + 2 + ph * 9 + Math.sin(i * 2.1) * 2 - size / 2), Math.round(fy - 20 - ph * 46), size, size);
    }
    for (let i = 0; i < SPARKS; i++) {
      const ph = (t / 1100 + i * 0.137) % 1;
      const size = i % 3 === 0 ? 2 : 1;
      g.fillStyle(i % 3 === 1 ? PAL.redLight : PAL.gold, (1 - ph) * alpha).fillRect(Math.round(fx + Math.sin(i * 7.3) * 5 + Math.sin(ph * 6 + i) * 3), Math.round(fy - 12 - ph * 40), size, size);
    }
  }

  private hide(): void {
    this.fire.setVisible(false);
    this.paj.setVisible(false);
    this.dog.setVisible(false);
    this.howlText.setVisible(false);
    this.fx.clear();
  }
}
