import Phaser from 'phaser';
import { GH_TEX, createGlasshouseTextures, ensureBackdrop } from '../art/glasshouseTextures';
import { GLASS_BOX } from '../art/glasshouseArt';
import { TANK_GLASS, TANK_STONE, TANK_WATER_FULL, TANK_WATER_LOW } from '../art/baitFarmArt';
import { BACK_BOX, BAY_BOX, CHIP_BOXES, INFO_BOX, PLANT_FEET, TOOL_ORDER, UPGRADE_BOX, chipItems, glasshouseSlots, slotAt, toolAt, toolRect, type BedSlot } from '../art/glasshouseLayout';
import { DECOR_SPOTS, FAIRY_BULBS, SPOT_DECOR, SPRINKLER_NOZZLE, SPRINKLER_SIZE, SPRINKLER_SPOTS } from '../art/glasshouseDecorArt';
import { lerpColor, dayLook } from '../art/dayCycle';
import { PAL } from '../art/palette';
import { sound } from '../audio/sound';
import { bedKindById, type BedKindId, type GardenItemId, type GardenTool } from '../core/data/garden';
import type { DecorId, GardenUpgradeId } from '../core/data/gardenUpgrades';
import {
  bedNeed,
  bedProgress,
  gardenMods,
  buyBed,
  gardenOf,
  gardenStockOf,
  bayReport,
  isRipe,
  prepDone,
  stockTank,
  tankFishIn,
  tapBed,
  tendAll,
  toolReady,
  toolWorkable,
  unownedExtraBeds,
  type Bed,
  type GardenError,
  type Harvest,
} from '../core/garden';
import { bestiaNaps, buyDecor, buyUpgrade, decorOn, hasUpgrade, setDecor } from '../core/gardenUpgrades';
import type { PlayerState } from '../core/inventory';
import { isSeen, markSeen } from '../core/tips';
import { FONT, FS, textPad } from '../font';
import { tr } from '../i18n';
import { applyCameraZoom, renderScale } from '../renderScale';
import type { PanelHandle } from '../ui/panel';
import { openTankPicker } from '../ui/tankPicker';
import { openUpgradesCard } from '../ui/upgradesCard';
import { drawFrame } from './frameDraw';

/** The scene key; LakeScene starts it over itself with a `GlasshouseLink`. */
export const GLASSHOUSE_SCENE = 'Glasshouse';

/** What the glasshouse may ask of the lake that holds the game: the player's state, the game clock and the way back. */
export interface GlasshouseLink {
  get(): PlayerState;
  set(p: PlayerState): void;
  /** The game minute (`gameMinute(clock)`) and the minute of the day (for the light). */
  now(): number;
  minute(): number;
  /** Called once when the scene has shut down (the lake clears its panel handle). */
  onClose(): void;
  /** `?debug=gupgrades` (dev): open the upgrades card at once. */
  openUpgrades?: boolean;
}

const TEXT = '#fff6e4';
const GOLD = '#ffd35a';
const DEPTH = { sky: 0, back: 1, bed: 2, plant: 3, fx: 6, icon: 7, ui: 10, text: 11 };
const INFO_MS = 3600;
const PAJKEL_MS = 7500;
const BUY_MS = 4500;
const rnd = Math.random;
const FLIES = 5;
const FRY = 6;
const BUBBLES = 5;
/** The sprinkler's mist: how long a run lasts, how often it runs and how many drops fall from each head. */
const MIST_MS = 3600;
const MIST_EVERY_MS = 30_000;
const MIST_DROPS = 30;

/** The picture a bed shows (the wide boxes: the soil and how many worms or maggots), as a texture key and a short key to tell changes. */
function lookOf(bed: Bed): { tex: string; key: string } {
  const done = prepDone(bed);
  const wideSoil = !done ? 'bare' : bed.watered ? 'wet' : 'rich';
  const level = !done ? 0 : isRipe(bed) ? 3 : bed.stage + 1;
  if (bed.kind === 'worms') return { tex: GH_TEX.worm(wideSoil, level), key: `w${wideSoil}${level}` };
  if (bed.kind === 'flybox') return { tex: GH_TEX.fly(wideSoil, level), key: `f${wideSoil}${level}` };
  if (bed.kind === 'tank') {
    const water = done && !isRipe(bed) && !bed.watered ? 'low' : 'full';
    return { tex: GH_TEX.tank(water), key: `t${water}` };
  }
  const soil = bed.prep === 0 ? 'hard' : bed.watered ? 'wet' : 'dug';
  return { tex: GH_TEX.soil(soil), key: `c${soil}${done ? Math.min(3, bed.stage) : -1}` };
}

interface BedView {
  kind: BedKindId;
  bay: number;
  soil: Phaser.GameObjects.Image;
  plants: Phaser.GameObjects.Image[];
  need: Phaser.GameObjects.Image;
  /** What the pictures show now, so a texture is only swapped when it changes. */
  key: string;
  /** The fly box's flies. */
  flies: Phaser.GameObjects.Rectangle[];
  /** The tank's two fish, its fry and its bubbles. */
  adults: Phaser.GameObjects.Image[];
  fry: Phaser.GameObjects.Image[];
  bubbles: Phaser.GameObjects.Image[];
}

/** A bed for sale: its dashed outline is drawn with the overlay; the label is a text. */
interface SaleView {
  slot: number;
  label: Phaser.GameObjects.Text;
}

/**
 * The glasshouse (slice 47): a full-screen pixel interior opened over the lake from the button in its top right corner. The lake keeps running
 * underneath (the game clock too, so the crops grow); this scene only draws and tends. A tap on a bed does its next step, a tap on a tool does
 * that step on every bed that needs it. All the rules are in core/garden.ts; the pictures in art/glasshouseArt.ts.
 *
 * Slice 49: when the floor is full the beds go on a second bay (the button right of the info line flips between the bays), the two extra
 * beds (the fly box, the live-bait tank) stand there as dashed "for sale" places until she buys them, and a tap on a tank that wants fish
 * opens the pick card for the bag's small fish.
 */
export class GlasshouseScene extends Phaser.Scene {
  private link!: GlasshouseLink;
  private views: BedView[] = [];
  private sales: SaleView[] = [];
  private slots: BedSlot[] = [];
  private rects: BedSlot['rect'][] = [];
  private bay = 0;
  private bays = 1;
  private sky!: Phaser.GameObjects.Graphics;
  private light!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;
  private back!: Phaser.GameObjects.Image;
  private tinted: Phaser.GameObjects.Image[] = [];
  private built: Phaser.GameObjects.GameObject[] = [];
  private toolIcons: Phaser.GameObjects.Image[] = [];
  private toolBadges: Phaser.GameObjects.Text[] = [];
  private chipIcons: Phaser.GameObjects.Image[] = [];
  private chipTexts: Phaser.GameObjects.Text[] = [];
  private bayLabel!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private infoText = '';
  private infoLeftMs = 0;
  private infoPajkel = false;
  private lookKey = '';
  private stars: { x: number; y: number }[] = [];
  private buy: { kind: BedKindId; leftMs: number } | null = null;
  private picker: PanelHandle | null = null;
  private upCard: PanelHandle | null = null;
  /** Pajkel's line for the first upgrade bought, said once the card is closed (the card hides the info line). */
  private afterCard: { text: string; pajkel: boolean } | null = null;
  private ambientMs = 6000;
  /** The pictures that are not beds (the backdrop, the decorations, the sprinkler heads): always tinted with the evening light. */
  private fixed: Phaser.GameObjects.Image[] = [];
  private decorImgs = new Map<DecorId, Phaser.GameObjects.Image>();
  private fairy!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Graphics;
  private mist!: Phaser.GameObjects.Graphics;
  private heads: Phaser.GameObjects.Image[] = [];
  private mistLeftMs = 0;
  private mistInMs = 1200;

  constructor() {
    super(GLASSHOUSE_SCENE);
  }

  init(link: GlasshouseLink): void {
    this.link = link;
    this.views = [];
    this.sales = [];
    this.tinted = [];
    this.built = [];
    this.toolIcons = [];
    this.toolBadges = [];
    this.chipIcons = [];
    this.chipTexts = [];
    this.stars = [];
    this.infoLeftMs = 0;
    this.lookKey = '';
    this.bay = 0;
    this.buy = null;
    this.picker = null;
    this.upCard = null;
    this.afterCard = null;
    this.decorImgs = new Map();
    this.heads = [];
    this.fixed = [];
    this.mistLeftMs = 0;
    this.mistInMs = 1200;
    this.ambientMs = 6000;
  }

  create(): void {
    applyCameraZoom(this);
    const p = this.link.get();
    createGlasshouseTextures(this);

    this.sky = this.add.graphics().setDepth(DEPTH.sky);
    const r = Math.random;
    for (let i = 0; i < 26; i++) this.stars.push({ x: GLASS_BOX.x + 6 + Math.floor(r() * (GLASS_BOX.w - 12)), y: GLASS_BOX.y + 4 + Math.floor(r() * (GLASS_BOX.h - 40)) });
    this.back = this.add.image(0, 0, GH_TEX.back(['corn'])).setOrigin(0, 0).setDepth(DEPTH.back);
    this.tinted.push(this.back);
    this.light = this.add.graphics().setDepth(DEPTH.back + 0.5);
    this.overlay = this.add.graphics().setDepth(DEPTH.fx);
    this.ui = this.add.graphics().setDepth(DEPTH.ui);
    this.build();
    this.buildDecor();

    // The tool bar: an icon on each button (the stock count or the beds waiting sit in its corner).
    TOOL_ORDER.forEach((tool, i) => {
      const b = toolRect(i);
      this.toolIcons.push(this.add.image(b.x + b.w / 2, b.y + b.h / 2, GH_TEX.tool(tool)).setScale(2).setDepth(DEPTH.text));
      this.toolBadges.push(this.label(b.x + b.w - 6, b.y + b.h - 4, '', 1, 1, FS.small));
    });
    // The back button and the stock chips (the garden items the beds on this bay use: up to three).
    this.label(BACK_BOX.x + BACK_BOX.w / 2, BACK_BOX.y + BACK_BOX.h / 2 - 2, tr('garden.back'), 0.5, 0.5, FS.body);
    this.add.image(UPGRADE_BOX.x + UPGRADE_BOX.w / 2, UPGRADE_BOX.y + UPGRADE_BOX.h / 2 - 2, GH_TEX.upgrade).setScale(2).setDepth(DEPTH.text);
    CHIP_BOXES.forEach((b) => {
      this.chipIcons.push(this.add.image(b.x + 6, b.y + b.h / 2, GH_TEX.tool('seeds')).setOrigin(0, 0.5).setScale(2).setDepth(DEPTH.text));
      this.chipTexts.push(this.label(b.x + b.w - 8, b.y + b.h / 2 - 1, '', 1, 0.5, FS.body));
    });
    this.bayLabel = this.label(BAY_BOX.x + BAY_BOX.w / 2, BAY_BOX.y + BAY_BOX.h / 2 - 1, '', 0.5, 0.5, FS.small);
    this.info = this.label(INFO_BOX.x + INFO_BOX.w / 2, INFO_BOX.y + INFO_BOX.h / 2, '', 0.5, 0.5, FS.body);
    this.info.setWordWrapWidth(INFO_BOX.w - 16).setAlign('center').setLineSpacing(-6);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.tap(pointer.worldX, pointer.worldY));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.picker?.close();
      this.upCard?.close();
      this.link.onClose();
    });

    // Pajkel's first words (once ever).
    if (!isSeen(p.seen, 'glasshouseHello')) {
      this.link.set({ ...p, seen: markSeen(p.seen, 'glasshouseHello') });
      this.say(tr('garden.hello'), true);
    }
    sound.play('tap');
    this.refresh(0, 0);
    if (this.link.openUpgrades) this.openUpgrades();
  }

  /** The decorations, the fairy lights and the sprinkler heads: made once, shown or hidden by what she owns and has switched on (see `refreshDecor`). */
  private buildDecor(): void {
    const d = DEPTH.back + 0.7;
    for (const id of SPOT_DECOR) {
      const spot = DECOR_SPOTS[id];
      const im = this.add.image(spot.x, spot.y, GH_TEX.decor(id)).setOrigin(0.5, 1).setDepth(d).setVisible(false);
      this.decorImgs.set(id, im);
      this.fixed.push(im);
      this.tinted.push(im);
    }
    this.fairy = this.add.image(0, 0, GH_TEX.fairy).setOrigin(0, 0).setDepth(d + 0.1).setVisible(false);
    this.fixed.push(this.fairy);
    this.tinted.push(this.fairy);
    this.glow = this.add.graphics().setDepth(d + 0.2).setBlendMode(Phaser.BlendModes.ADD);
    this.mist = this.add.graphics().setDepth(DEPTH.fx - 1);
    for (const spot of SPRINKLER_SPOTS) {
      const head = this.add.image(spot.x - SPRINKLER_SIZE.w / 2, spot.y, GH_TEX.sprinkler).setOrigin(0, 0).setDepth(d + 0.1).setVisible(false);
      this.heads.push(head);
      this.fixed.push(head);
      this.tinted.push(head);
    }
  }

  /** Shows what she owns: each decoration that is switched on, Bestia on her cushion at some hours, the sprinkler heads. */
  private refreshDecor(p: PlayerState, now: number): void {
    for (const [id, im] of this.decorImgs) {
      const on = decorOn(p, id);
      im.setVisible(on);
      if (id === 'cushion' && on) {
        const dog = bestiaNaps(now);
        im.setTexture(dog ? GH_TEX.cushionDog : GH_TEX.decor('cushion'));
      }
    }
    this.fairy.setVisible(decorOn(p, 'fairyLights'));
    const sprinkler = hasUpgrade(p, 'sprinkler');
    for (const h of this.heads) h.setVisible(sprinkler);
  }

  /** Warm bulbs that glow and twinkle once the sky is dark. */
  private drawGlow(look: ReturnType<typeof dayLook>, time: number, on: boolean): void {
    const g = this.glow;
    g.clear();
    const night = Math.max(look.starAlpha, look.moonAlpha * 0.6);
    if (!on || night < 0.05) return;
    FAIRY_BULBS.forEach((b, i) => {
      const tw = 0.8 + 0.2 * Math.sin(time / 420 + i * 1.7);
      g.fillStyle(b.color, 0.16 * night * tw).fillCircle(b.x, b.y + 2, 12);
      g.fillStyle(b.color, 0.3 * night * tw).fillCircle(b.x, b.y + 2, 6);
      g.fillStyle(0xffffff, 0.55 * night * tw).fillRect(b.x - 1, b.y + 1, 3, 3);
    });
  }

  /** The sprinkler's mist: a fan of fine drops from each head's nozzle, now and then, with the sound of water. */
  private drawMist(delta: number, running: boolean): void {
    const g = this.mist;
    g.clear();
    if (!running) {
      this.mistLeftMs = 0;
      return;
    }
    if (this.mistLeftMs <= 0) {
      this.mistInMs -= delta;
      if (this.mistInMs > 0) return;
      this.mistLeftMs = MIST_MS;
      this.mistInMs = MIST_EVERY_MS;
      sound.play('water');
    }
    this.mistLeftMs = Math.max(0, this.mistLeftMs - delta);
    const run = 1 - this.mistLeftMs / MIST_MS;
    const env = Math.min(1, run * 6, (1 - run) * 4);
    for (const spot of SPRINKLER_SPOTS) {
      const nx = spot.x - SPRINKLER_SIZE.w / 2 + SPRINKLER_NOZZLE.x;
      const ny = spot.y + SPRINKLER_NOZZLE.y;
      for (let k = 0; k < MIST_DROPS; k++) {
        const t = (run * 3.2 + k / MIST_DROPS) % 1;
        const side = (k % 9) / 4 - 1; // -1..1 across the fan
        const x = nx + side * (4 + t * 46) + Math.sin(k * 12.9) * 3;
        const y = ny + t * t * 96 + t * 20;
        g.fillStyle(k % 3 === 0 ? PAL.white : k % 3 === 1 ? PAL.shallow1 : PAL.shallow3, 0.95 * env * (1 - t * 0.5)).fillRect(Math.round(x), Math.round(y), 2, k % 2 ? 4 : 3);
      }
      g.fillStyle(PAL.shallow2, 0.16 * env).fillEllipse(nx, ny + 46, 34, 74);
    }
  }

  // ---- The upgrades card ---------------------------------------------------------------------------

  private openUpgrades(): void {
    if (this.upCard || this.picker) return;
    sound.play('tap');
    this.upCard = openUpgradesCard(
      {
        player: () => this.link.get(),
        buyUpgrade: (id) => this.buyUp(id),
        buyDecor: (id) => this.buyDec(id),
        setDecor: (id, on) => {
          this.link.set(setDecor(this.link.get(), id, on));
          sound.play('tap');
        },
      },
      () => {
        this.upCard = null;
        if (this.afterCard) this.say(this.afterCard.text, this.afterCard.pajkel);
        this.afterCard = null;
      },
    );
  }

  private buyUp(id: GardenUpgradeId): boolean {
    const p = this.link.get();
    const r = buyUpgrade(p, this.link.now(), id);
    if (!r.ok) return false;
    const first = !isSeen(p.seen, 'gardenUpgrade');
    this.link.set(first ? { ...r.state, seen: markSeen(r.state.seen, 'gardenUpgrade') } : r.state);
    sound.play('coin');
    this.build();
    this.afterCard = first ? { text: tr('garden.firstUpgrade'), pajkel: true } : { text: tr('garden.upBought', { name: tr(`garden.up.${id}.name` as 'garden.up.soil.name') }), pajkel: false };
    return true;
  }

  private buyDec(id: DecorId): boolean {
    const r = buyDecor(this.link.get(), id);
    if (!r.ok) return false;
    this.link.set(r.state);
    sound.play('coin');
    this.afterCard = { text: tr('garden.decorBought', { name: tr(`garden.decor.${id}.name` as 'garden.decor.gnome.name') }), pajkel: false };
    return true;
  }

  /** (Re)builds the beds, the places for sale and the pictures for them: at the start, and after she buys a bed. */
  private build(): void {
    for (const o of this.built) o.destroy();
    this.built = [];
    this.views = [];
    this.sales = [];
    this.tinted = [this.back, ...this.fixed];
    const g = gardenOf(this.link.get(), this.link.now());
    this.slots = glasshouseSlots(g.beds.map((b) => b.kind), unownedExtraBeds(g));
    this.bays = Math.max(...this.slots.map((s) => s.bay)) + 1;
    this.bay = Math.min(this.bay, this.bays - 1);
    this.rects = [];
    for (const s of this.slots) if (s.bed >= 0) this.rects[s.bed] = s.rect;
    for (let b = 0; b < this.bays; b++) ensureBackdrop(this, this.bayKinds(b));
    this.lookKey = '';

    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.built.push(o);
      return o;
    };
    g.beds.forEach((bed, i) => {
      const slot = this.slots.find((s) => s.bed === i)!;
      const rect = slot.rect;
      const kind = bedKindById(bed.kind);
      const corn = kind?.layout === 'plot';
      const soil = keep(this.add.image(rect.x, rect.y, lookOf(bed).tex).setOrigin(0, 0).setDepth(DEPTH.bed));
      const plants = corn
        ? PLANT_FEET.map((f) => keep(this.add.image(rect.x + f.x, rect.y + f.y, GH_TEX.corn(0)).setOrigin(0.5, 1).setDepth(DEPTH.plant + (rect.y + f.y) / 1000).setVisible(false)))
        : [];
      const need = keep(this.add.image(rect.x + rect.w - 24, rect.y - 6, GH_TEX.drop).setScale(2).setDepth(DEPTH.icon).setVisible(false));
      const flies = bed.kind === 'flybox' ? Array.from({ length: FLIES }, () => keep(this.add.rectangle(0, 0, 2, 2, PAL.outline).setDepth(DEPTH.fx).setVisible(false))) : [];
      const adults = bed.kind === 'tank' ? Array.from({ length: 2 }, () => keep(this.add.image(0, 0, GH_TEX.fish('roach')).setDepth(DEPTH.plant).setVisible(false))) : [];
      const fry = bed.kind === 'tank' ? Array.from({ length: FRY }, () => keep(this.add.image(0, 0, GH_TEX.fry).setDepth(DEPTH.plant).setVisible(false))) : [];
      const bubbles = bed.kind === 'tank' ? Array.from({ length: BUBBLES }, () => keep(this.add.image(0, 0, GH_TEX.bubble).setDepth(DEPTH.plant + 0.01).setVisible(false))) : [];
      this.tinted.push(soil, ...plants, ...adults, ...fry);
      this.views.push({ kind: bed.kind, bay: slot.bay, soil, plants, need, key: '', flies, adults, fry, bubbles });
    });
    this.slots.forEach((s, i) => {
      if (s.bed >= 0) return;
      const label = keep(this.label(s.rect.x + s.rect.w / 2, s.rect.y + s.rect.h / 2, '', 0.5, 0.5, FS.body).setAlign('center').setDepth(DEPTH.icon));
      label.setText(tr('garden.forSale', { name: tr(`garden.kind.${s.kind}` as 'garden.kind.flybox'), price: bedKindById(s.kind)?.price ?? 0 }));
      this.sales.push({ slot: i, label });
    });
  }

  /** The bed kinds standing in a bay (owned or for sale), for its backdrop and its stock chips. */
  private bayKinds(bay: number): BedKindId[] {
    return this.slots.filter((s) => s.bay === bay).map((s) => s.kind);
  }

  update(time: number, delta: number): void {
    this.refresh(time, delta);
  }

  private label(x: number, y: number, s: string, ox: number, oy: number, size: number): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color: TEXT, stroke: '#241a2e', strokeThickness: 3, padding: textPad(1, 1, size) })
      .setOrigin(ox, oy)
      .setDepth(DEPTH.text)
      .setResolution(renderScale());
  }

  // ---- Say and show ---------------------------------------------------------------------------------

  private say(text: string, pajkel = false): void {
    this.infoText = text;
    this.infoPajkel = pajkel;
    this.infoLeftMs = pajkel ? PAJKEL_MS : INFO_MS;
  }

  private errorLine(e: GardenError | undefined, missing?: GardenItemId): string {
    if (e === 'needStock') {
      return tr(missing === 'seeds' ? 'garden.needSeeds' : missing === 'compost' ? 'garden.needCompost' : missing === 'fishfood' ? 'garden.needFishFood' : 'garden.needFertiliser');
    }
    if (e === 'needFish') return tr('garden.noSmallFish');
    return tr('garden.growing');
  }

  /** A short rising word over a bed ("+10 corn"). */
  private floatText(rect: { x: number; y: number; w: number; h: number }, s: string): void {
    const t = this.label(rect.x + rect.w / 2, rect.y + rect.h / 2, s, 0.5, 0.5, FS.heading).setColor(GOLD).setStroke('#241a2e', 5).setShadow(0, 2, '#241a2e', 0, true, true).setDepth(DEPTH.text + 1);
    this.tweens.add({ targets: t, y: t.y - 46, alpha: 0, duration: 1500, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
  }

  /** A burst of little squares (earth for the hoe, drops for the can, leaves for a harvest) from a bed. */
  private puff(rect: { x: number; y: number; w: number; h: number }, colors: readonly number[], rise: number): void {
    for (let i = 0; i < 12; i++) {
      const sq = this.add.rectangle(rect.x + 12 + rnd() * (rect.w - 24), rect.y + rect.h * (0.3 + rnd() * 0.4), 3, 3, colors[i % colors.length]).setDepth(DEPTH.icon);
      this.tweens.add({ targets: sq, x: sq.x + (rnd() - 0.5) * 30, y: sq.y + rise + rnd() * 10, alpha: 0, duration: 500 + rnd() * 400, ease: 'Quad.easeOut', onComplete: () => sq.destroy() });
    }
  }

  private effects(tool: GardenTool, indexes: number[]): void {
    for (const i of indexes) {
      const rect = this.rects[i];
      if (tool === 'hoe') this.puff(rect, [PAL.woodLight, PAL.wood, PAL.sand], -22);
      else if (tool === 'can') this.puff(rect, [PAL.shallow3, PAL.foam, PAL.shallow1], 26);
      else if (tool === 'harvest') this.puff(rect, [PAL.gold, PAL.leafLight, PAL.strawLight], -30);
      else this.puff(rect, [PAL.woodDark, PAL.leaf, PAL.pink], -14);
    }
    sound.play(tool === 'hoe' ? 'hoe' : tool === 'can' ? 'water' : tool === 'harvest' ? 'harvest' : tool === 'seeds' ? 'plant' : 'tap');
    // The fly box buzzes and the tank bubbles a moment later, over the plain sound.
    const kinds = indexes.map((i) => this.views[i]?.kind);
    if (kinds.includes('flybox') && tool !== 'hoe') this.time.delayedCall(140, () => sound.play('buzz'));
    if (kinds.includes('tank') && tool !== 'hoe' && tool !== 'harvest') this.time.delayedCall(140, () => sound.play('bubble'));
  }

  // ---- Taps -----------------------------------------------------------------------------------------

  private tap(x: number, y: number): void {
    if (x >= BACK_BOX.x && x < BACK_BOX.x + BACK_BOX.w && y >= BACK_BOX.y && y < BACK_BOX.y + BACK_BOX.h) {
      sound.play('tap');
      this.scene.stop();
      return;
    }
    if (x >= UPGRADE_BOX.x && x < UPGRADE_BOX.x + UPGRADE_BOX.w && y >= UPGRADE_BOX.y && y < UPGRADE_BOX.y + UPGRADE_BOX.h) {
      this.openUpgrades();
      return;
    }
    if (this.bays > 1 && x >= BAY_BOX.x && x < BAY_BOX.x + BAY_BOX.w && y >= BAY_BOX.y && y < BAY_BOX.y + BAY_BOX.h) {
      this.bay = (this.bay + 1) % this.bays;
      this.buy = null;
      this.lookKey = '';
      sound.play('tap');
      return;
    }
    const tool = toolAt(x, y);
    if (tool) {
      this.useTool(tool);
      return;
    }
    const si = slotAt(this.slots, this.bay, x, y);
    if (si < 0) return;
    const slot = this.slots[si];
    if (slot.bed >= 0) this.tapOne(slot.bed);
    else this.tapSale(slot.kind);
  }

  private harvested(hs: readonly Harvest[]): void {
    for (const h of hs) {
      if (this.views[h.index]?.bay !== this.bay) continue; // beds on the other bay: no popup over this one
      const key = h.bait === 'corn' ? 'garden.corn' : h.bait === 'maggots' ? 'garden.maggots' : h.bait === 'live' ? 'garden.live' : 'garden.worms';
      this.floatText(this.rects[h.index], tr(key, { n: h.n }));
    }
    const p = this.link.get();
    // Pajkel's first words for each new kind of harvest, once ever.
    const first =
      hs.some((h) => h.bait === 'maggots') && !isSeen(p.seen, 'maggotsFirst')
        ? 'maggotsFirst'
        : hs.some((h) => h.bait === 'live') && !isSeen(p.seen, 'liveFirst')
          ? 'liveFirst'
          : !isSeen(p.seen, 'glasshouseHarvest') && hs.some((h) => h.bait === 'corn' || h.bait === 'worm')
            ? 'glasshouseHarvest'
            : null;
    if (first) {
      this.link.set({ ...p, seen: markSeen(p.seen, first) });
      this.say(tr(first === 'maggotsFirst' ? 'garden.firstMaggots' : first === 'liveFirst' ? 'garden.firstLive' : 'garden.firstHarvest'), true);
    }
  }

  private tapOne(i: number): void {
    const now = this.link.now();
    const before = gardenOf(this.link.get(), now).beds[i];
    const need = bedNeed(before);
    if (need === 'fish') {
      this.pickFish(i);
      return;
    }
    const r = tapBed(this.link.get(), now, i, Math.random);
    if (!r.ok) {
      this.say(this.errorLine(r.error, r.missing));
      sound.play('tap');
      return;
    }
    this.link.set(r.state);
    this.effects(need!, [i]);
    if (r.harvest) this.harvested([r.harvest]);
  }

  /** A tap on a tank that wants fish: the pick card over the bag's small fish (or a line when there are fewer than two). */
  private pickFish(i: number): void {
    if (this.picker) return;
    const p = this.link.get();
    if (tankFishIn(p).length < 2) {
      this.say(this.errorLine('needFish'));
      sound.play('tap');
      return;
    }
    sound.play('tap');
    this.picker = openTankPicker(
      p,
      (picks) => {
        const r = stockTank(this.link.get(), this.link.now(), i, picks);
        if (!r.ok) {
          this.say(this.errorLine(r.error));
          return;
        }
        this.link.set(r.state);
        this.puff(this.rects[i], [PAL.shallow3, PAL.foam, PAL.shallow1], 18);
        sound.play('bubble');
        this.say(tr('garden.fishIn'));
      },
      () => {
        this.picker = null;
      },
    );
  }

  /** A tap on a bed for sale: the first tap says the price, a second one within a few seconds buys it. */
  private tapSale(kind: BedKindId): void {
    const price = bedKindById(kind)?.price ?? 0;
    const name = tr(`garden.kind.${kind}` as 'garden.kind.flybox');
    const p = this.link.get();
    sound.play('tap');
    if (p.coins < price) {
      this.say(tr('garden.needCoins', { n: price - p.coins }));
      this.buy = null;
      return;
    }
    if (!this.buy || this.buy.kind !== kind) {
      this.buy = { kind, leftMs: BUY_MS };
      this.say(tr('garden.buyAsk', { name, price }));
      return;
    }
    const r = buyBed(p, this.link.now(), kind);
    this.buy = null;
    if (!r.ok) {
      this.say(r.error === 'needCoins' ? tr('garden.needCoins', { n: r.missing ?? 0 }) : this.errorLine(undefined));
      return;
    }
    this.link.set(r.state);
    sound.play('coin');
    this.build();
    const bought = this.slots.find((s) => s.kind === kind && s.bed >= 0);
    if (bought) this.bay = bought.bay;
    this.say(tr(`garden.bought.${kind}` as 'garden.bought.flybox'));
  }

  private useTool(tool: GardenTool): void {
    const now = this.link.now();
    const g = gardenOf(this.link.get(), now);
    const before = g.beds.map((b) => b);
    const r = tendAll(this.link.get(), now, tool, Math.random);
    if (r.done === 0) {
      this.say(r.needStock ? this.errorLine('needStock', r.missing) : tr(`garden.nothing.${tool as Exclude<GardenTool, 'fish'>}`));
      sound.play('tap');
      return;
    }
    const after = gardenOf(r.state, now).beds;
    const changed = after.map((b, i) => (b !== before[i] && JSON.stringify(b) !== JSON.stringify(before[i]) ? i : -1)).filter((i) => i >= 0);
    this.link.set(r.state);
    this.effects(tool, changed);
    if (r.harvests.length > 0) this.harvested(r.harvests);
    else if (r.needStock) this.say(this.errorLine('needStock', r.missing));
  }

  // ---- Drawing --------------------------------------------------------------------------------------

  private drawSky(look: ReturnType<typeof dayLook>): void {
    const g = this.sky;
    g.clear();
    const box = GLASS_BOX;
    const strips = 18;
    for (let i = 0; i < strips; i++) {
      g.fillStyle(lerpColor(look.skyTop, look.skyBottom, i / (strips - 1)), 1).fillRect(box.x, box.y + Math.floor((box.h * i) / strips), box.w, Math.ceil(box.h / strips) + 1);
    }
    if (look.starAlpha > 0.03) for (const s of this.stars) g.fillStyle(PAL.white, look.starAlpha * 0.9).fillRect(s.x, s.y, 1, 1);
    if (look.moonAlpha > 0.03) g.fillStyle(PAL.cream, look.moonAlpha).fillRect(GLASS_BOX.x + GLASS_BOX.w - 70, GLASS_BOX.y + 40, 8, 8).fillStyle(look.skyTop, look.moonAlpha).fillRect(GLASS_BOX.x + GLASS_BOX.w - 67, GLASS_BOX.y + 38, 7, 7);
    if (look.sunAlpha > 0.5) g.fillStyle(PAL.gold, 0.9).fillRect(GLASS_BOX.x + 40, GLASS_BOX.y + 24, 10, 10);
  }

  /** Slanted bands of light from the panes down to the floor by day, a warm lamp-like glow at night. */
  private drawLight(look: ReturnType<typeof dayLook>): void {
    const g = this.light;
    g.clear();
    const day = look.sunAlpha * (1 - look.starAlpha);
    if (day > 0.05) {
      for (const [x0, w] of [[60, 30], [170, 22], [260, 34]]) {
        g.fillStyle(0xfff3c0, 0.07 * day);
        for (let y = 20; y < 560; y += 2) g.fillRect(x0 + Math.floor((y - 20) * 0.45), y, w, 2);
      }
    } else if (look.starAlpha > 0.4) {
      g.fillStyle(0xffb347, 0.05 * look.starAlpha);
      for (let i = 0; i < 4; i++) g.fillEllipse(180, 430, 340 - i * 70, 300 - i * 60);
    }
  }

  private refresh(time: number, delta: number): void {
    const p = this.link.get();
    const now = this.link.now();
    const g = gardenOf(p, now);
    const look = dayLook(this.link.minute());
    const lk = `${Math.floor(this.link.minute())}`;
    if (lk !== this.lookKey) {
      this.lookKey = lk;
      this.drawSky(look);
      this.drawLight(look);
      // The glasshouse is bright: only half of the world's evening tint shows inside.
      const tint = lerpColor(0xffffff, look.worldTint, 0.55);
      for (const im of this.tinted) im.setTint(tint);
    }
    this.back.setTexture(GH_TEX.back(this.bayKinds(this.bay)));
    this.refreshDecor(p, now);
    this.drawGlow(look, time, decorOn(p, 'fairyLights'));
    this.drawMist(delta, hasUpgrade(p, 'sprinkler') && !this.upCard);
    // The bed pictures.
    g.beds.forEach((bed, i) => {
      const v = this.views[i];
      if (!v) return;
      const rect = this.rects[i];
      const on = v.bay === this.bay;
      const shown = lookOf(bed);
      const stage = Math.min(3, bed.stage);
      const key = `${shown.key}:${prepDone(bed) ? stage : -1}`;
      if (key !== v.key) {
        v.key = key;
        v.soil.setTexture(shown.tex);
        for (const pl of v.plants) pl.setTexture(GH_TEX.corn(stage));
      }
      v.soil.setVisible(on);
      for (const pl of v.plants) pl.setVisible(on && prepDone(bed));
      // What the bed needs next floats over its top right corner and bobs a little.
      const need = bedNeed(bed);
      const tex = need === 'can' ? GH_TEX.drop : need === 'harvest' ? GH_TEX.sparkle : need === 'fish' ? GH_TEX.fish('roach') : need ? GH_TEX.tool(need) : null;
      v.need.setVisible(on && tex !== null);
      if (tex) v.need.setTexture(tex).setPosition(rect.x + rect.w - 24, rect.y - 4 + Math.round(Math.sin(time / 260 + i) * 2));
      if (bed.kind === 'flybox') this.moveFlies(v, bed, rect, time, on);
      if (bed.kind === 'tank') this.moveTank(v, bed, rect, time, on);
    });
    this.drawOverlay(g.beds, time);
    this.drawBars(p, g);
    // Now and then the fly box buzzes and the tank bubbles, while one is on screen.
    this.ambientMs -= delta;
    if (this.ambientMs <= 0) {
      this.ambientMs = 9000 + rnd() * 9000;
      const live = this.views.filter((v) => v.bay === this.bay && (v.kind === 'flybox' || v.kind === 'tank'));
      const v = live[Math.floor(rnd() * live.length)];
      const bed = v ? g.beds[this.views.indexOf(v)] : undefined;
      if (v && bed && prepDone(bed) && !this.picker) sound.play(v.kind === 'flybox' ? 'buzz' : 'bubble');
    }
    // The info line: a toast or Pajkel's words, then the default.
    this.infoLeftMs = Math.max(0, this.infoLeftMs - delta);
    if (this.buy) {
      this.buy.leftMs -= delta;
      if (this.buy.leftMs <= 0) this.buy = null;
    }
    this.info.setText(this.infoLeftMs > 0 ? this.infoText : this.hintText(p, now)).setColor(this.infoLeftMs > 0 && this.infoPajkel ? GOLD : TEXT);
  }

  /** A few dark flies over the fly box's lid while it is working (the scraps are in). */
  private moveFlies(v: BedView, bed: Bed, rect: BedSlot['rect'], time: number, on: boolean): void {
    const active = on && prepDone(bed);
    v.flies.forEach((f, k) => {
      f.setVisible(active);
      if (!active) return;
      const a = 0.0011 + k * 0.00037;
      const b = 0.0017 + k * 0.00029;
      const x = rect.x + 24 + (rect.w - 48) * (0.5 + 0.5 * Math.sin(time * a + k * 1.9));
      const y = rect.y - 4 + 30 * (0.5 + 0.5 * Math.sin(time * b + k * 2.7)) + (Math.sin(time * 0.03 + k) > 0.6 ? 1 : 0);
      f.setPosition(Math.round(x), Math.round(y));
    });
  }

  /** The tank's life: two fish swimming back and forth, fry once it is breeding, and a string of bubbles from the air stone. */
  private moveTank(v: BedView, bed: Bed, rect: BedSlot['rect'], time: number, on: boolean): void {
    const low = prepDone(bed) && !isRipe(bed) && !bed.watered;
    const top = rect.y + TANK_GLASS.y + (low ? TANK_WATER_LOW : TANK_WATER_FULL);
    const floor = rect.y + TANK_GLASS.y + TANK_GLASS.h - 20;
    const x0 = rect.x + TANK_GLASS.x + 12;
    const span = TANK_GLASS.w - 70;
    v.adults.forEach((im, k) => {
      const sp = bed.fish?.[k];
      im.setVisible(on && !!sp);
      if (!sp) return;
      const ph = k * 2.3;
      const w = 0.00042 + k * 0.00012;
      const dir = Math.cos(time * w + ph);
      im.setTexture(GH_TEX.fish(sp)).setFlipX(dir < 0);
      im.setPosition(Math.round(x0 + span * (0.5 + 0.5 * Math.sin(time * w + ph))), Math.round(Math.max(top + 10, (top + floor) / 2 + (k ? 14 : -10) + 7 * Math.sin(time * 0.0013 + ph))));
    });
    const fryN = !prepDone(bed) ? 0 : isRipe(bed) ? FRY : bed.stage >= 1 ? 3 : 0;
    v.fry.forEach((im, k) => {
      im.setVisible(on && k < fryN);
      if (k >= fryN) return;
      const w = 0.0007 + k * 0.00021;
      im.setFlipX(Math.cos(time * w + k * 1.3) < 0);
      im.setPosition(Math.round(x0 + 30 + (span - 60) * (0.5 + 0.5 * Math.sin(time * w + k * 1.3))), Math.round(Math.max(top + 8, floor - 8 - ((k * 11) % 40) + 4 * Math.sin(time * 0.002 + k))));
    });
    v.bubbles.forEach((im, k) => {
      const t = (time / 1700 + k / BUBBLES) % 1;
      const y = rect.y + TANK_STONE.y - t * (rect.y + TANK_STONE.y - top);
      im.setVisible(on);
      im.setPosition(rect.x + TANK_STONE.x + 3 + Math.round(Math.sin(t * 9 + k * 2) * 3), Math.round(y)).setAlpha(t < 0.85 ? 1 : (1 - t) / 0.15);
    });
  }

  /** The idle info line: what the beds on this bay want, else a nudge towards another bay that calls, else the plain hint. */
  private hintText(p: PlayerState, now: number): string {
    const r = bayReport(gardenOf(p, now).beds, this.views.map((v) => v.bay), this.bay);
    if (r.ripe > 0) return tr('garden.ripeN', { n: r.ripe });
    if (r.dry > 0) return tr('garden.dryN', { n: r.dry });
    if (r.needsFish) return tr('garden.tankNeedsFish');
    if (r.callingBays.length > 0) return tr('garden.otherBay', { n: r.callingBays[0] + 1 });
    return tr('garden.hint');
  }

  /** The thin growth bar on each growing bed's front board, and the dashed outline of the beds for sale. */
  private drawOverlay(beds: readonly Bed[], time: number): void {
    const o = this.overlay;
    o.clear();
    beds.forEach((bed, i) => {
      const rect = this.rects[i];
      if (this.views[i]?.bay !== this.bay || !prepDone(bed) || isRipe(bed)) return;
      const w = rect.w - 40;
      const x = rect.x + 20;
      const y = rect.y + rect.h - 8;
      o.fillStyle(PAL.outline, 1).fillRect(x - 1, y - 1, w + 2, 5);
      o.fillStyle(PAL.woodDeep, 1).fillRect(x, y, w, 3);
      o.fillStyle(bed.watered ? PAL.leafLight : PAL.shallow2, 1).fillRect(x, y, Math.round(w * bedProgress(bed, gardenMods(this.link.get()).speed)), 3);
    });
    for (const sv of this.sales) {
      const slot = this.slots[sv.slot];
      const r = slot.rect;
      const on = slot.bay === this.bay;
      sv.label.setVisible(on);
      if (!on) continue;
      const pending = this.buy?.kind === slot.kind;
      o.fillStyle(PAL.outline, 0.38).fillRect(r.x, r.y, r.w, r.h);
      const col = pending ? PAL.gold : PAL.woodHi;
      for (let x = r.x; x < r.x + r.w; x += 12) o.fillStyle(col, 1).fillRect(x, r.y, 7, 2).fillRect(x, r.y + r.h - 2, 7, 2);
      for (let y = r.y; y < r.y + r.h; y += 12) o.fillStyle(col, 1).fillRect(r.x, y, 2, 7).fillRect(r.x + r.w - 2, y, 2, 7);
    }
    void time;
  }

  private drawBars(p: PlayerState, g: ReturnType<typeof gardenOf>): void {
    const u = this.ui;
    u.clear();
    const ready = toolReady(g);
    const work = toolWorkable(p, g);
    const stock: Record<GardenTool, number> = { hoe: 0, can: 0, harvest: 0, fish: 0, seeds: gardenStockOf(p, 'seeds'), feed: work.feed };
    TOOL_ORDER.forEach((tool, i) => {
      const b = toolRect(i);
      const lit = ready[tool] > 0 && (tool !== 'seeds' || work.seeds > 0) && (tool !== 'feed' || work.feed > 0);
      drawFrame(u, b.x, b.y + 2, b.w, b.h - 6, lit ? 'buttonGold' : 'buttonWood');
      if (!lit) u.fillStyle(PAL.outline, 0.4).fillRect(b.x + 1, b.y + 3, b.w - 2, b.h - 8);
      this.toolIcons[i].setAlpha(lit ? 1 : 0.55);
      const badge = tool === 'seeds' ? stock.seeds : tool === 'feed' ? work.feed : ready[tool];
      this.toolBadges[i].setText(badge > 0 ? String(badge) : '');
    });
    drawFrame(u, BACK_BOX.x, BACK_BOX.y + 4, BACK_BOX.w, BACK_BOX.h - 8, 'buttonWood');
    drawFrame(u, UPGRADE_BOX.x, UPGRADE_BOX.y + 4, UPGRADE_BOX.w, UPGRADE_BOX.h - 8, 'buttonWood');
    // The stock chips of this bay.
    const items = chipItems(this.bayKinds(this.bay));
    CHIP_BOXES.forEach((b, i) => {
      const id = items[i];
      this.chipIcons[i].setVisible(!!id);
      this.chipTexts[i].setVisible(!!id);
      if (!id) return;
      drawFrame(u, b.x, b.y, b.w, b.h, 'hud');
      this.chipIcons[i].setTexture(GH_TEX.tool(id));
      this.chipTexts[i].setText(String(gardenStockOf(p, id)));
    });
    // The bay button, with a gold dot when another bay has a bed that is ripe or thirsty.
    this.bayLabel.setVisible(this.bays > 1);
    if (this.bays > 1) {
      drawFrame(u, BAY_BOX.x, BAY_BOX.y + 2, BAY_BOX.w, BAY_BOX.h - 6, 'buttonWood');
      this.bayLabel.setText(tr('garden.bay', { n: this.bay + 1, max: this.bays }));
      const calls = bayReport(g.beds, this.views.map((v) => v.bay), this.bay).callingBays.length > 0;
      if (calls) u.fillStyle(PAL.outline).fillRect(BAY_BOX.x + BAY_BOX.w - 12, BAY_BOX.y - 2, 12, 12).fillStyle(PAL.gold).fillRect(BAY_BOX.x + BAY_BOX.w - 11, BAY_BOX.y - 1, 10, 10);
    }
    drawFrame(u, INFO_BOX.x, INFO_BOX.y, INFO_BOX.w, INFO_BOX.h, 'hud', 0.95);
  }
}
