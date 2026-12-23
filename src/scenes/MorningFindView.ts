import Phaser from 'phaser';
import { findSprite } from '../art/findArt';
import { spriteToRgba } from '../art/pixelGrid';
import { sound } from '../audio/sound';
import type { PlayerState } from '../core/inventory';
import { ensureFind, openFind, putFindDown, takeFind, type FindId } from '../core/morningFind';
import { showFindCard, showShelf, shelfHook } from '../ui/treasurePanels';
import type { PanelHandle } from '../ui/panel';
import { BRING_ANIM, DOG_MOUTH, findRequest, isCurled, type Companions } from './companions/behaviour';
import { Z } from './layers';

/**
 * Bestia's morning find in the lake scene (slice 62a): rolls it, sends her for it at the first calm moment, draws it in her mouth and then on the
 * dock, and takes the tap. To remove the feature: delete this file, core/morningFind, art/findArt, ui/treasurePanels and the i18n files, and the
 * few lines that name them (LakeScene, logPanel, save, inventory, devFlags, behaviour).
 */
export interface FindHost {
  get(): PlayerState;
  set(p: PlayerState): void;
  today(): string;
  winter(): boolean;
  /** The open places (story chain only). */
  places(): readonly string[];
  /** Nothing else is happening: no card, story, party or bubble. The line may be in the water: she only walks, no card opens. */
  calm(): boolean;
  /** A tap may open a card now. */
  canTap(): boolean;
  /** She is at a place with this dock (not a side place). */
  here(): boolean;
  companions(): Companions;
  companionName(): string;
  /** Opens a card as the scene's panel. */
  open(make: (onClose: () => void) => PanelHandle): void;
  /** Dev: `?find=` (null when absent) and whether this is a sandbox. */
  dev: { find: string | null; sandbox: boolean; shelf: boolean };
}

/** Calm this long before she sets off, so a greeting or a card always comes first. */
const CALM_MS = 4000;
const SINCE_OPEN_MS = 6000;
/** Where she leaves it: beside her drop spot on the planks. */
const SPOT = { x: BRING_ANIM.drop.x + 17, y: BRING_ANIM.drop.y };
const SCALE = 1;
const texKey = (id: FindId) => `find:${id}`;

export class MorningFindView {
  private img: Phaser.GameObjects.Image;
  private fx: Phaser.GameObjects.Graphics;
  private calmMs = 0;
  private ageMs = 0;
  private checkMs = 0;
  private seen = 0;
  private shelfDue: boolean;

  constructor(private scene: Phaser.Scene, private host: FindHost) {
    this.img = scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 1).setDepth(Z.angler + 1.5).setVisible(false);
    this.fx = scene.add.graphics().setDepth(Z.angler + 1.6);
    this.shelfDue = host.dev.shelf;
    shelfHook.get = () => ({ player: host.get(), open: () => this.openShelf() });
  }

  private openShelf(): void {
    this.host.open((onClose) => showShelf(this.host.get(), onClose));
  }

  private texture(id: FindId): string {
    const key = texKey(id);
    if (!this.scene.textures.exists(key)) {
      const s = findSprite(id);
      const tex = this.scene.textures.createCanvas(key, s.width, s.height)!;
      tex.getContext().putImageData(new ImageData(new Uint8ClampedArray(spriteToRgba(s)), s.width, s.height), 0, 0);
      tex.refresh();
    }
    return key;
  }

  update(dtMs: number, tint: number): void {
    const h = this.host;
    this.ageMs += dtMs;
    const c = h.companions();
    // She has set it down.
    if (c.findBrought > this.seen) {
      this.seen = c.findBrought;
      h.set(putFindDown(h.get()));
      sound.play('boof');
    }
    if (this.shelfDue && this.ageMs > 500) {
      this.shelfDue = false;
      this.openShelf();
    }
    const auto = !h.dev.sandbox || h.dev.find !== null;
    this.calmMs = h.here() && h.calm() ? this.calmMs + dtMs : 0;
    this.checkMs += dtMs;
    if (auto && this.checkMs >= 500) {
      this.checkMs = 0;
      const next = ensureFind(h.get(), h.today(), h.winter(), h.places());
      if (next !== h.get()) h.set(next);
    }
    const find = openFind(h.get());
    if (auto && find && !find.down && this.calmMs >= CALM_MS && this.ageMs >= SINCE_OPEN_MS && !c.feed) {
      // Asleep for the night (or in the car): she left it there before she dozed off. Otherwise she goes for it.
      if (c.mode === 'bed' || (c.mode === 'dock' && (c.dog.sleeping || isCurled(c)) && c.nap === null)) h.set(putFindDown(h.get()));
      else findRequest(c);
    }
    this.draw(tint);
  }

  private draw(tint: number): void {
    const find = openFind(this.host.get());
    const c = this.host.companions();
    const errand = c.feed?.find ? c.feed : null;
    this.fx.clear();
    const carried = !!find && !find.down && errand?.phase === 'bring';
    const lying = !!find && !!find.down;
    this.img.setVisible(this.host.here() && (carried || lying));
    if (!this.img.visible || !find) return;
    this.img.setTexture(this.texture(find.id)).setTint(tint).setScale(SCALE);
    if (carried) {
      const d = c.dog;
      this.img.setPosition(Math.round(d.x + d.face * DOG_MOUTH.x), Math.round(d.y - DOG_MOUTH.y + 6));
      return;
    }
    this.img.setPosition(SPOT.x, SPOT.y);
    // A small glint now and then, so it is seen.
    const t = (this.ageMs % 2600) / 2600;
    if (t > 0.3) return;
    const k = Math.sin((t / 0.3) * Math.PI);
    this.fx.fillStyle(0xfff8e8, k);
    const x = SPOT.x + 6;
    const y = SPOT.y - 12;
    this.fx.fillRect(x, y - 3, 1, 7).fillRect(x - 3, y, 7, 1);
  }

  /** A tap on the thing: she takes it. True when the tap was for it (it never casts). */
  tap(x: number, y: number): boolean {
    const h = this.host;
    if (!this.img.visible || !openFind(h.get())?.down || !h.canTap()) return false;
    if (Math.abs(x - SPOT.x) > 18 || y < SPOT.y - 26 || y > SPOT.y + 12) return false;
    const got = takeFind(h.get(), h.today());
    if (!got) return false;
    h.set(got.player);
    sound.play('coin');
    this.img.setVisible(false);
    this.fx.clear();
    h.open((onClose) => showFindCard(got.id, got.first, got.player, h.companionName(), () => this.openShelf(), onClose));
    return true;
  }
}
