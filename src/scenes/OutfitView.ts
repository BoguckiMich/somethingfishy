import type Phaser from 'phaser';
import { OVERLAY_PAD, frameOf, outfitOverlay, overlayKey, type Actor } from '../art/xmasArt';
import { Raster } from '../art/raster';
import { addRaster, smoothFigure } from '../art/textures';
import { itemById } from '../core/christmas/items';
import { christmasOf } from '../core/christmas/state';
import type { PlayerState } from '../core/inventory';

/**
 * The Christmas clothes on Alex, Pajkel, Bestia and the car (slice 48). Each actor has one overlay image that copies its base image every frame
 * (texture, position, origin, flip, tint, alpha, visibility, depth), showing the clothes picture of that same frame (`art/xmasArt.ts`
 * paints it from the frame itself, lazily, the first time a frame is seen with a given outfit). Nothing of the base art or its views changes.
 */
export class OutfitView {
  private readonly images = new Map<Actor, Phaser.GameObjects.Image>();
  /** What each actor wears now: the worn items of the save plus the party hats of a birthday. */
  private kinds: Record<Actor, string[]> = { alex: [], paj: [], dog: [], car: [] };
  /** The overlay keys that turned out to be empty (the frame has nothing of this outfit to show). */
  private readonly empty = new Set<string>();
  /** The Pale Scale's 1-pixel glint is on this frame (slice 51f; the scene decides when, `pendantGlinting`). */
  private glint = false;
  /** Party hats put on by a birthday for the rest of the visit (not saved). */
  private party = new Set<Actor>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly addWorld: (img: Phaser.GameObjects.Image) => void,
  ) {}

  /** Reads the outfit from the save. */
  setPlayer(p: Pick<PlayerState, 'xmas'>): void {
    const worn = christmasOf(p).worn;
    const of = (target: string) => worn.filter((id) => itemById(id)?.target === target);
    this.kinds = { alex: of('alex'), paj: of('paj'), dog: of('dog'), car: of('car') };
    this.applyParty();
  }

  /** Everybody puts on a party hat (a birthday): the hat of the slot replaces a worn one. */
  partyOn(): void {
    this.party = new Set<Actor>(['alex', 'paj', 'dog']);
    this.applyParty();
  }

  private applyParty(): void {
    const swap = (list: string[], hat: string) => [...list.filter((id) => itemById(id)?.slot !== 'hat'), hat];
    if (this.party.has('alex')) this.kinds.alex = swap(this.kinds.alex, 'partyAlex');
    if (this.party.has('paj')) this.kinds.paj = swap(this.kinds.paj, 'partyPajkel');
    if (this.party.has('dog')) this.kinds.dog = swap(this.kinds.dog, 'partyDog');
  }

  /** The pendant twinkles (true) or not: the overlay of Alex's frame is swapped for its glint twin. Cheap to call every frame. */
  setGlint(on: boolean): void {
    this.glint = on;
  }

  /** Does anyone wear anything now (the scene skips the work when not)? */
  get any(): boolean {
    return Object.values(this.kinds).some((l) => l.length > 0);
  }

  /** Copies `base` (the picture of `actor`) onto its overlay: call once per frame, after the base image was updated. */
  sync(actor: Actor, base: Phaser.GameObjects.Image): void {
    const worn = this.kinds[actor];
    const kinds = actor === 'alex' && this.glint && worn.includes('paleScale') ? worn.map((k) => (k === 'paleScale' ? 'paleScaleGlint' : k)) : worn;
    let img = this.images.get(actor);
    const key = kinds.length > 0 ? this.ensure(kinds, base.texture.key) : null;
    if (!key) {
      img?.setVisible(false);
      return;
    }
    if (!img) {
      img = this.scene.add.image(0, 0, key);
      this.images.set(actor, img);
      this.addWorld(img);
    }
    // The pictures of people are finer than the world: the margin is given in game pixels.
    const { scaleX, scaleY } = base;
    const w = base.width * scaleX;
    const h = base.height * scaleY;
    img
      .setTexture(key)
      .setOrigin((base.originX * w + OVERLAY_PAD.x) / (w + 2 * OVERLAY_PAD.x), (base.originY * h + OVERLAY_PAD.top) / (h + OVERLAY_PAD.top))
      .setScale(scaleX, scaleY)
      .setPosition(base.x, base.y)
      .setFlipX(base.flipX)
      .setAlpha(base.alpha)
      .setDepth(base.depth + 0.001)
      .setVisible(base.visible)
      .setTint(base.tintTopLeft);
  }

  /** The overlay texture for this outfit on this frame (made on first use), or null when there is none. */
  private ensure(kinds: readonly string[], baseKey: string): string | null {
    const key = overlayKey(kinds, baseKey);
    if (this.scene.textures.exists(key)) return key;
    if (this.empty.has(key)) return null;
    const frame = frameOf(baseKey);
    const sprite = frame ? outfitOverlay(frame, kinds) : null;
    if (!sprite) {
      this.empty.add(key);
      return null;
    }
    addRaster(this.scene, key, () => Raster.fromSprite(sprite));
    if (frame?.dressed) smoothFigure(this.scene, key);
    return key;
  }
}
