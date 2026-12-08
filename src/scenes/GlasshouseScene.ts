import Phaser from 'phaser';
import { GH_TEX, createGlasshouseTextures } from '../art/glasshouseTextures';
import { GLASS_BOX } from '../art/glasshouseArt';
import { BACK_BOX, CHIP_BOXES, INFO_BOX, PLANT_FEET, TOOL_ORDER, bedAt, bedRects, toolAt, toolRect } from '../art/glasshouseLayout';
import { lerpColor, dayLook } from '../art/dayCycle';
import { PAL } from '../art/palette';
import { sound } from '../audio/sound';
import { bedKindById, type GardenItemId, type GardenTool } from '../core/data/garden';
import {
  bedNeed,
  bedProgress,
  gardenOf,
  gardenStockOf,
  gardenSummary,
  isRipe,
  prepDone,
  tapBed,
  tendAll,
  toolReady,
  toolWorkable,
  type Bed,
  type GardenError,
  type Harvest,
} from '../core/garden';
import type { PlayerState } from '../core/inventory';
import { isSeen, markSeen } from '../core/tips';
import { FONT, FS, textPad } from '../font';
import { tr } from '../i18n';
import { applyCameraZoom, renderScale } from '../renderScale';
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
}

const TEXT = '#fff6e4';
const GOLD = '#ffd35a';
const DEPTH = { sky: 0, back: 1, bed: 2, plant: 3, fx: 6, icon: 7, ui: 10, text: 11 };
const INFO_MS = 3600;
const PAJKEL_MS = 7500;
const rnd = Math.random;

/** Which soil picture a bed shows, and the worm level for the worm box. */
function soilOf(bed: Bed, wide: boolean): { soil: string; level: number } {
  const done = prepDone(bed);
  if (wide) return { soil: !done ? 'bare' : bed.watered ? 'wet' : 'rich', level: !done ? 0 : isRipe(bed) ? 3 : bed.stage + 1 };
  return { soil: bed.prep === 0 ? 'hard' : bed.watered ? 'wet' : 'dug', level: 0 };
}

interface BedView {
  soil: Phaser.GameObjects.Image;
  plants: Phaser.GameObjects.Image[];
  need: Phaser.GameObjects.Image;
  /** What the pictures show now, so a texture is only swapped when it changes. */
  key: string;
}

/**
 * The glasshouse (slice 47): a full-screen pixel interior opened over the lake from the button in its top right corner. The lake keeps running
 * underneath (the game clock too, so the crops grow); this scene only draws and tends. A tap on a bed does its next step, a tap on a tool does
 * that step on every bed that needs it. All the rules are in core/garden.ts; the pictures in art/glasshouseArt.ts.
 */
export class GlasshouseScene extends Phaser.Scene {
  private link!: GlasshouseLink;
  private views: BedView[] = [];
  private rects: ReturnType<typeof bedRects> = [];
  private sky!: Phaser.GameObjects.Graphics;
  private light!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;
  private back!: Phaser.GameObjects.Image;
  private tinted: Phaser.GameObjects.Image[] = [];
  private toolIcons: Phaser.GameObjects.Image[] = [];
  private toolBadges: Phaser.GameObjects.Text[] = [];
  private chipIcons: Phaser.GameObjects.Image[] = [];
  private chipTexts: Phaser.GameObjects.Text[] = [];
  private info!: Phaser.GameObjects.Text;
  private infoText = '';
  private infoLeftMs = 0;
  private infoPajkel = false;
  private lookKey = '';
  private stars: { x: number; y: number }[] = [];

  constructor() {
    super(GLASSHOUSE_SCENE);
  }

  init(link: GlasshouseLink): void {
    this.link = link;
    this.views = [];
    this.tinted = [];
    this.toolIcons = [];
    this.toolBadges = [];
    this.chipIcons = [];
    this.chipTexts = [];
    this.infoLeftMs = 0;
    this.lookKey = '';
  }

  create(): void {
    applyCameraZoom(this);
    const p = this.link.get();
    const g = gardenOf(p, this.link.now());
    const kinds = g.beds.map((b) => b.kind);
    this.rects = bedRects(kinds);
    createGlasshouseTextures(this, kinds);

    this.sky = this.add.graphics().setDepth(DEPTH.sky);
    const r = Math.random;
    for (let i = 0; i < 26; i++) this.stars.push({ x: GLASS_BOX.x + 6 + Math.floor(r() * (GLASS_BOX.w - 12)), y: GLASS_BOX.y + 4 + Math.floor(r() * (GLASS_BOX.h - 40)) });
    this.back = this.add.image(0, 0, GH_TEX.back(kinds)).setOrigin(0, 0).setDepth(DEPTH.back);
    this.tinted.push(this.back);
    this.light = this.add.graphics().setDepth(DEPTH.back + 0.5);

    g.beds.forEach((bed, i) => {
      const rect = this.rects[i];
      const wide = bedKindById(bed.kind)?.layout === 'box';
      const soil = this.add.image(rect.x, rect.y, wide ? GH_TEX.worm('bare', 0) : GH_TEX.soil('hard')).setOrigin(0, 0).setDepth(DEPTH.bed);
      const plants = wide
        ? []
        : PLANT_FEET.map((f) => this.add.image(rect.x + f.x, rect.y + f.y, GH_TEX.corn(0)).setOrigin(0.5, 1).setDepth(DEPTH.plant + (rect.y + f.y) / 1000).setVisible(false));
      const need = this.add.image(rect.x + rect.w - 24, rect.y - 6, GH_TEX.drop).setScale(2).setDepth(DEPTH.icon).setVisible(false);
      this.tinted.push(soil, ...plants);
      this.views.push({ soil, plants, need, key: '' });
    });
    this.overlay = this.add.graphics().setDepth(DEPTH.fx);
    this.ui = this.add.graphics().setDepth(DEPTH.ui);

    // The tool bar: an icon on each button (the stock count or the beds waiting sit in its corner).
    TOOL_ORDER.forEach((tool, i) => {
      const b = toolRect(i);
      this.toolIcons.push(this.add.image(b.x + b.w / 2, b.y + b.h / 2, GH_TEX.tool(tool)).setScale(2).setDepth(DEPTH.text));
      this.toolBadges.push(this.label(b.x + b.w - 6, b.y + b.h - 4, '', 1, 1, FS.small));
    });
    // The back button and the three stock chips (seeds, fertiliser, compost).
    this.label(BACK_BOX.x + BACK_BOX.w / 2, BACK_BOX.y + BACK_BOX.h / 2 - 2, tr('garden.back'), 0.5, 0.5, FS.body);
    (['seeds', 'fertiliser', 'compost'] as const).forEach((id, i) => {
      const b = CHIP_BOXES[i];
      this.chipIcons.push(this.add.image(b.x + 6, b.y + b.h / 2, GH_TEX.tool(id)).setOrigin(0, 0.5).setScale(2).setDepth(DEPTH.text));
      this.chipTexts.push(this.label(b.x + b.w - 8, b.y + b.h / 2 - 1, '', 1, 0.5, FS.body));
    });
    this.info = this.label(INFO_BOX.x + INFO_BOX.w / 2, INFO_BOX.y + INFO_BOX.h / 2, '', 0.5, 0.5, FS.body);
    this.info.setWordWrapWidth(INFO_BOX.w - 16).setAlign('center').setLineSpacing(-6);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.tap(pointer.worldX, pointer.worldY));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.link.onClose());

    // Pajkel's first words (once ever).
    if (!isSeen(p.seen, 'glasshouseHello')) {
      this.link.set({ ...p, seen: markSeen(p.seen, 'glasshouseHello') });
      this.say(tr('garden.hello'), true);
    }
    sound.play('tap');
    this.refresh(0, 0);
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

  private errorLine(e: GardenError | undefined, tool: GardenTool, missing?: GardenItemId): string {
    if (e === 'needStock') return tr(tool === 'seeds' ? 'garden.needSeeds' : missing === 'compost' ? 'garden.needCompost' : 'garden.needFertiliser');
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
    sound.play(tool === 'hoe' ? 'hoe' : tool === 'can' ? 'water' : tool === 'harvest' ? 'harvest' : 'tap');
  }

  // ---- Taps -----------------------------------------------------------------------------------------

  private tap(x: number, y: number): void {
    if (x >= BACK_BOX.x && x < BACK_BOX.x + BACK_BOX.w && y >= BACK_BOX.y && y < BACK_BOX.y + BACK_BOX.h) {
      sound.play('tap');
      this.scene.stop();
      return;
    }
    const tool = toolAt(x, y);
    if (tool) {
      this.useTool(tool);
      return;
    }
    const i = bedAt(this.rects, x, y);
    if (i >= 0) this.tapOne(i);
  }

  private harvested(hs: readonly Harvest[]): void {
    for (const h of hs) this.floatText(this.rects[h.index], tr(h.bait === 'corn' ? 'garden.corn' : 'garden.worms', { n: h.n }));
    const p = this.link.get();
    if (hs.length > 0 && !isSeen(p.seen, 'glasshouseHarvest')) {
      this.link.set({ ...p, seen: markSeen(p.seen, 'glasshouseHarvest') });
      this.say(tr('garden.firstHarvest'), true);
    }
  }

  private tapOne(i: number): void {
    const now = this.link.now();
    const before = gardenOf(this.link.get(), now).beds[i];
    const need = bedNeed(before);
    const r = tapBed(this.link.get(), now, i, Math.random);
    if (!r.ok) {
      this.say(this.errorLine(r.error, need ?? 'can', r.missing));
      sound.play('tap');
      return;
    }
    this.link.set(r.state);
    this.effects(need!, [i]);
    if (r.harvest) this.harvested([r.harvest]);
  }

  private useTool(tool: GardenTool): void {
    const now = this.link.now();
    const g = gardenOf(this.link.get(), now);
    const before = g.beds.map((b) => b);
    const r = tendAll(this.link.get(), now, tool, Math.random);
    if (r.done === 0) {
      this.say(r.needStock ? this.errorLine('needStock', tool, r.missing) : tr(`garden.nothing.${tool}`));
      sound.play('tap');
      return;
    }
    const after = gardenOf(r.state, now).beds;
    const changed = after.map((b, i) => (b !== before[i] && JSON.stringify(b) !== JSON.stringify(before[i]) ? i : -1)).filter((i) => i >= 0);
    this.link.set(r.state);
    this.effects(tool, changed);
    if (r.harvests.length > 0) this.harvested(r.harvests);
    else if (r.needStock) this.say(this.errorLine('needStock', tool, r.missing));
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
    // The bed pictures.
    g.beds.forEach((bed, i) => {
      const v = this.views[i];
      const rect = this.rects[i];
      const wide = bedKindById(bed.kind)?.layout === 'box';
      const { soil, level } = soilOf(bed, wide);
      const stage = Math.min(3, bed.stage);
      const key = `${soil}:${level}:${prepDone(bed) ? stage : -1}`;
      if (key !== v.key) {
        v.key = key;
        v.soil.setTexture(wide ? GH_TEX.worm(soil as 'bare' | 'rich' | 'wet', level) : GH_TEX.soil(soil as 'hard' | 'dug' | 'wet'));
        for (const pl of v.plants) pl.setVisible(prepDone(bed)).setTexture(GH_TEX.corn(stage));
      }
      // What the bed needs next floats over its top right corner and bobs a little.
      const need = bedNeed(bed);
      const tex = need === 'can' ? GH_TEX.drop : need === 'harvest' ? GH_TEX.sparkle : need ? GH_TEX.tool(need) : null;
      v.need.setVisible(tex !== null);
      if (tex) v.need.setTexture(tex).setPosition(rect.x + rect.w - 24, rect.y - 4 + Math.round(Math.sin(time / 260 + i) * 2));
    });
    this.drawOverlay(g.beds, time);
    this.drawBars(p, g);
    // The info line: a toast or Pajkel's words, then the default.
    this.infoLeftMs = Math.max(0, this.infoLeftMs - delta);
    this.info.setText(this.infoLeftMs > 0 ? this.infoText : this.hintText(p, now)).setColor(this.infoLeftMs > 0 && this.infoPajkel ? GOLD : TEXT);
  }

  private hintText(p: PlayerState, now: number): string {
    const s = gardenSummary(p, now);
    if (s.ripe > 0) return tr('garden.ripeN', { n: s.ripe });
    if (s.dry > 0) return tr('garden.dryN', { n: s.dry });
    return tr('garden.hint');
  }

  /** The thin growth bar on each growing bed's front board. */
  private drawOverlay(beds: readonly Bed[], time: number): void {
    const o = this.overlay;
    o.clear();
    beds.forEach((bed, i) => {
      const rect = this.rects[i];
      if (!prepDone(bed) || isRipe(bed)) return;
      const w = rect.w - 40;
      const x = rect.x + 20;
      const y = rect.y + rect.h - 8;
      o.fillStyle(PAL.outline, 1).fillRect(x - 1, y - 1, w + 2, 5);
      o.fillStyle(PAL.woodDeep, 1).fillRect(x, y, w, 3);
      o.fillStyle(bed.watered ? PAL.leafLight : PAL.shallow2, 1).fillRect(x, y, Math.round(w * bedProgress(bed)), 3);
    });
    void time;
  }

  private drawBars(p: PlayerState, g: ReturnType<typeof gardenOf>): void {
    const u = this.ui;
    u.clear();
    const ready = toolReady(g);
    const work = toolWorkable(p, g);
    const stock: Record<GardenTool, number> = { hoe: 0, can: 0, harvest: 0, seeds: gardenStockOf(p, 'seeds'), feed: work.feed };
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
    (['seeds', 'fertiliser', 'compost'] as GardenItemId[]).forEach((id, i) => {
      const b = CHIP_BOXES[i];
      drawFrame(u, b.x, b.y, b.w, b.h, 'hud');
      this.chipTexts[i].setText(String(gardenStockOf(p, id)));
    });
    drawFrame(u, INFO_BOX.x, INFO_BOX.y, INFO_BOX.w, INFO_BOX.h, 'hud', 0.95);
  }
}
