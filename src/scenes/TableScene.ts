import Phaser from 'phaser';
import { PAL } from '../art/palette';
import { Raster, bayer } from '../art/raster';
import { H, W } from '../art/layout';
import { findSprite } from '../art/findArt';
import { BULBS, XM, treeSprite } from '../art/xmasArt';
import { winterRecipes } from '../art/winterArt';
import { PAJ_ORIGIN_Y, PAJ_SIZE, dogKey } from '../art/characters';
import { PEOPLE_SCALE, addRaster, figure, pajSitKey } from '../art/textures';
import { fishKey } from '../art/fishArt';
import { lerpColor } from '../art/dayCycle';
import { sound } from '../audio/sound';
import { addScore, loadMemory, newContest, nextUp, placings, saveMemory, type Contest, type TableMemory } from '../core/party/contest';
import { DEPTH_MAX, HOOK_X, KINDS, SLOTS, TRIP_BONUS, newTurn, stepTurn, type Creature, type CreatureKind, type Turn, type TurnEvent } from '../core/party/iceRace';
import { FONT, FS, textPad } from '../font';
import { tr, trList } from '../i18n';
import { applyCameraZoom, sharpenTexts } from '../renderScale';
import type { PanelHandle } from '../ui/panel';
import { showPassCard, showPauseCard, showSetupCard, showStandings, showTurnCard, type SetupChoice } from '../ui/tableCards';
import { drawFrame } from './frameDraw';
import { vibrate } from './haptics';

/** The scene key; the notice board starts it over the lake, which waits (paused) underneath. */
export const TABLE_SCENE = 'Table';

export interface TableLink {
  /** Where the names and the record are kept (undefined in the dev sandbox). */
  storage: Storage | undefined;
  names: { player: string; companion: string };
  onClose(): void;
  /** `?debug=table` (dev): start at once with these players. */
  auto?: SetupChoice;
}

/** The top of the ice, the water's surface under it and the lake bed. */
const ICE_Y = 150;
const WATER_Y = 172;
const BED_Y = WATER_Y + DEPTH_MAX + 14;
const HOLE_HALF = 15;
const COUNT_MS = 2400;
const OVER_MS = 1500;
const TEXT = '#fff6e4';
const GOLD = '#ffd35a';
const PAUSE = { x: 6, y: 6, w: 34, h: 34 };
/** Everything in the water is drawn larger than on the lake: the phone lies between plates. */
const BIG = 5 / 3;
const D = { back: 0, people: 2, fish: 4, line: 5, load: 6, ui: 10, text: 11 };

type Phase = 'cards' | 'count' | 'play' | 'over';

/** The night over the ice and the water below it, painted once. */
function backdrop(): Raster {
  const r = new Raster(W, H);
  const rnd = Phaser.Math.RND;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = (bayer(x, y) - 0.5) * 0.09;
    if (y < ICE_Y) r.set(x, y, lerpColor(0x101838, 0x3b4d86, Phaser.Math.Clamp(Math.round((y / ICE_Y + d) * 12) / 12, 0, 1)));
    else {
      const t = Phaser.Math.Clamp(Math.round(((y - WATER_Y) / (H - WATER_Y) + d) * 16) / 16, 0, 1);
      const shaft = Math.max(0, 1 - Math.abs(x - HOOK_X) / (22 + (y - WATER_Y) * 0.16)) * Math.max(0, 1 - (y - WATER_Y) / 330);
      r.set(x, y, lerpColor(lerpColor(0x2f7f9e, 0x0a1830, Math.sqrt(t)), 0x9fe0e8, Math.round(Math.max(0, shaft + d) * 6) / 6 * 0.4));
    }
  }
  for (let i = 0; i < 60; i++) r.set(rnd.between(0, W - 1), rnd.between(2, 95), i % 5 === 0 ? 0xffffff : 0xa9b8e8);
  // The ice from the side: snow on top, then a blue slab with paler cracks, and the hole through it.
  for (let x = 0; x < W; x++) {
    if (Math.abs(x - HOOK_X) < HOLE_HALF) {
      for (let y = ICE_Y + 4; y < WATER_Y; y++) r.set(x, y, Math.abs(x - HOOK_X) > HOLE_HALF - 3 ? 0x8ecbe0 : y < ICE_Y + 8 ? 0x1d4a68 : 0x2a6f90);
      continue;
    }
    const lump = Math.round(Math.sin(x * 0.07) * 2 + Math.sin(x * 0.19) * 1.2);
    for (let y = ICE_Y - 4 + lump; y < WATER_Y; y++) r.set(x, y, y < ICE_Y + 3 + lump ? XM.snow : y < ICE_Y + 6 + lump ? XM.snowShade : y > WATER_Y - 3 ? 0xb9e6f2 : bayer(x, y) < 0.2 ? 0x9ad2e6 : 0x74b6d4);
  }
  for (let i = 0; i < 26; i++) {
    let x = rnd.between(4, W - 5);
    for (let y = ICE_Y + 8; y < WATER_Y - 4 && Math.abs(x - HOOK_X) > HOLE_HALF + 2; y++) r.set((x += rnd.between(-1, 1)), y, 0xc9ecf5);
  }
  // The lake bed: sand, stones and weed.
  for (let x = 0; x < W; x++) {
    const top = BED_Y + Math.round(Math.sin(x * 0.045) * 4 + Math.sin(x * 0.13) * 2);
    for (let y = top; y < H; y++) r.set(x, y, y < top + 2 ? 0x3b4a58 : bayer(x, y) < 0.35 ? 0x1f2b3c : 0x263447);
  }
  for (let i = 0; i < 16; i++) {
    const x0 = rnd.between(4, W - 5);
    if (Math.abs(x0 - HOOK_X) < 26) continue;
    const h = rnd.between(18, 58);
    for (let k = 0; k < h; k++) {
      const x = Math.round(x0 + Math.sin(k * 0.22 + i) * 2.4);
      r.set(x, BED_Y + 4 - k, k % 7 < 2 ? 0x3f7a5a : 0x24543f);
      if (k % 6 === 3 && k < h - 3) r.set(x + (k % 12 < 6 ? 1 : -1), BED_Y + 3 - k, 0x4c8f68);
    }
  }
  return r;
}

/** A small present: red paper, a gold ribbon and a bow. */
function presentRaster(): Raster {
  const r = new Raster(17, 19);
  for (let y = 5; y < 19; y++) for (let x = 0; x < 17; x++) {
    const edge = x === 0 || x === 16 || y === 5 || y === 18;
    r.set(x, y, edge ? XM.redDark : x > 6 && x < 10 ? (x === 9 ? XM.goldDark : XM.gold) : y > 10 && y < 13 ? XM.gold : x < 3 || y === 6 ? XM.redLight : XM.red);
  }
  for (const [x, y] of [[4, 1], [5, 1], [3, 2], [6, 2], [3, 3], [5, 3], [6, 4], [7, 4], [12, 1], [11, 1], [13, 2], [10, 2], [13, 3], [11, 3], [10, 4], [9, 4], [8, 4], [4, 4], [12, 4]]) r.set(x, y, XM.gold);
  return r;
}

const texOf = (k: CreatureKind): string => (k === 'boot' ? 'table:boot' : k === 'gift' ? 'table:gift' : fishKey(k, k === 'catfish' || k === 'pike' ? 1 : 2));

/**
 * The table contest (slice 65): a phone passed round the table, 45 seconds a turn, one finger. A hook under a hole in the ice, drawn from the
 * side. The rules are in core/party; the cards between turns in ui/tableCards. The game's save is never read or written here.
 */
export class TableScene extends Phaser.Scene {
  private link!: TableLink;
  private memory!: TableMemory;
  private contest: Contest | null = null;
  private choice: SetupChoice | null = null;
  private rulesShown = false;
  private up = 0;
  private phase: Phase = 'cards';
  private phaseMs = 0;
  private turn: Turn | null = null;
  private hold = false;
  private card: PanelHandle | null = null;
  private paused = false;
  private closing = false;
  private elapsed = 0;
  private imgs = new Map<number, Phaser.GameObjects.Image>();
  private loadImgs: Phaser.GameObjects.Image[] = [];
  private g!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private nameText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private bigText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private bonusText!: Phaser.GameObjects.Text;
  private floats: { t: Phaser.GameObjects.Text; age: number }[] = [];
  private paj!: Phaser.GameObjects.Image;
  private dog!: Phaser.GameObjects.Image;
  private cheerMs = 0;
  private pikeWarn: { y: number; left: boolean; ms: number } | null = null;
  private shakeMs = 0;

  constructor() {
    super(TABLE_SCENE);
  }

  init(link: TableLink): void {
    this.link = link;
    this.memory = loadMemory(link.storage);
    this.contest = null;
    this.choice = null;
    this.rulesShown = false;
    this.phase = 'cards';
    this.turn = null;
    this.hold = false;
    this.card = null;
    this.paused = false;
    this.closing = false;
    this.elapsed = 0;
    this.imgs = new Map();
    this.loadImgs = [];
    this.floats = [];
    this.cheerMs = 0;
    this.pikeWarn = null;
    this.shakeMs = 0;
  }

  create(): void {
    applyCameraZoom(this);
    this.baseX = this.cameras.main.scrollX;
    addRaster(this, 'table:back', backdrop);
    addRaster(this, 'table:far', () => winterRecipes().farShore());
    addRaster(this, 'table:gift', presentRaster);
    addRaster(this, 'table:boot', () => Raster.fromSprite(findSprite('boot')));
    addRaster(this, 'xmas:tree', () => Raster.fromSprite(treeSprite()));
    this.add.image(0, 0, 'table:back').setOrigin(0).setDepth(D.back);
    this.add.image(0, ICE_Y + 1, 'table:far').setOrigin(0, 1).setDepth(D.back + 0.1).setTint(0x7f8fc8);
    // The far shore ends behind the snow: the slab is drawn again over its feet.
    this.add.image(0, 0, 'table:back').setOrigin(0).setDepth(D.back + 0.2).setCrop(0, ICE_Y - 1, W, H - ICE_Y + 1);
    this.add.image(322, ICE_Y + 2, 'xmas:tree').setOrigin(0.5, 1).setDepth(D.people);
    this.paj = this.add.image(92, ICE_Y + 1, figure(this, pajSitKey('sit', 0))).setOrigin(0.5, PAJ_ORIGIN_Y / PAJ_SIZE.h).setScale(PEOPLE_SCALE).setDepth(D.people);
    this.dog = this.add.image(252, ICE_Y + 2, dogKey({ shape: 'sit', tail: 0, perked: false, step: 0 })).setOrigin(0.5, 1).setDepth(D.people);
    this.g = this.add.graphics().setDepth(D.line);
    this.ui = this.add.graphics().setDepth(D.ui);
    for (let i = 0; i < SLOTS; i++) this.loadImgs.push(this.add.image(0, 0, 'table:gift').setDepth(D.load).setScale(BIG).setVisible(false));

    const t = (x: number, y: number, size: number, color: string, ox: number) =>
      this.add.text(x, y, '', { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#241a2e', strokeThickness: 4, padding: textPad(2, 2, size), align: 'center' }).setOrigin(ox, 0.5).setDepth(D.text);
    this.nameText = t(W / 2, 16, FS.small, TEXT, 0.5);
    this.scoreText = t(W / 2, 40, FS.title, GOLD, 0.5);
    this.timeText = t(W - 10, 24, FS.heading, TEXT, 1);
    this.bigText = t(W / 2, 290, FS.title, GOLD, 0.5);
    this.hintText = t(W / 2, H - 22, FS.body, TEXT, 0.5);
    this.bonusText = t(0, 0, FS.small, GOLD, 0);
    sharpenTexts(this);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const inPause = p.worldX < PAUSE.x + PAUSE.w + 4 && p.worldY < PAUSE.y + PAUSE.h + 4;
      if (inPause && (this.phase === 'play' || this.phase === 'count')) this.pause();
      else this.hold = true;
    });
    const release = () => (this.hold = false);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('gameout', release);
    const onHide = () => {
      if (document.visibilityState === 'hidden') this.pause();
    };
    document.addEventListener('visibilitychange', onHide);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHide);
      this.card?.close();
      this.card = null;
      this.link.onClose();
    });
    if (this.link.auto) this.begin(this.link.auto);
    else this.setup();
    this.draw();
  }

  // ---- The run of the contest -----------------------------------------------------------------------

  private setup(): void {
    this.phase = 'cards';
    const keep = (c: SetupChoice) => {
      this.memory = { ...this.memory, names: c.names, rounds: c.rounds, guest: c.guest };
      saveMemory(this.link.storage, this.memory);
    };
    this.card = showSetupCard(this.memory, this.link.names.player, (c) => {
      keep(c);
      this.begin(c);
    }, (c) => {
      keep(c);
      this.leave();
    });
  }

  private begin(c: SetupChoice): void {
    this.choice = c;
    this.contest = newContest(c.names, c.rounds, c.guest ? tr('table.guest') : undefined);
    this.next();
  }

  /** The next person, or the results. */
  private next(): void {
    const c = this.contest!;
    const up = nextUp(c);
    this.phase = 'cards';
    this.clearTurn();
    if (!up) {
      sound.play('fanfare');
      this.cheerMs = 4000;
      const tasks = trList('table.tasks');
      this.card = showStandings({ rows: placings(c), task: tasks[Math.floor(Math.random() * tasks.length)] }, { again: () => this.begin(this.choice!), change: () => this.setup(), back: () => this.leave() });
      return;
    }
    this.up = up.index;
    this.nameText.setText(c.players[up.index].name);
    const rules = !this.rulesShown;
    this.rulesShown = true;
    this.card = showPassCard({ name: c.players[up.index].name, round: up.round, rounds: c.rounds, solo: c.players.filter((p) => !p.guest).length === 1, rules }, () => {
      this.card = null;
      this.turn = newTurn(Math.random);
      this.phase = 'count';
      this.phaseMs = 0;
      this.hold = false;
    });
  }

  private finishTurn(): void {
    const t = this.turn!;
    const name = this.contest!.players[this.up].name;
    const record = t.score > (this.memory.best?.points ?? 0);
    if (record) {
      this.memory = { ...this.memory, best: { name, points: t.score } };
      saveMemory(this.link.storage, this.memory);
    }
    this.contest = addScore(this.contest!, this.up, t.score, Math.random);
    this.phase = 'cards';
    this.card = showTurnCard({ name, turn: t, record, companion: this.link.names.companion, last: nextUp(this.contest) === null }, () => this.next());
  }

  private clearTurn(): void {
    this.turn = null;
    for (const i of this.imgs.values()) i.destroy();
    this.imgs.clear();
    for (const f of this.floats) f.t.destroy();
    this.floats = [];
    this.pikeWarn = null;
  }

  /** The pause card; also when the phone is locked or another app is opened in the middle of a turn. */
  private pause(): void {
    if (this.paused || (this.phase !== 'play' && this.phase !== 'count')) return;
    this.paused = true;
    this.hold = false;
    this.card = showPauseCard(() => {
      this.paused = false;
      this.hold = false;
      this.card = null;
    }, () => this.leave());
  }

  private leave(): void {
    if (this.closing) return;
    this.closing = true;
    this.card = null;
    this.scene.stop();
  }

  // ---- Every frame ----------------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (this.paused || this.closing) return;
    const dt = Math.min(delta, 100);
    this.elapsed += dt;
    this.phaseMs += dt;
    this.cheerMs = Math.max(0, this.cheerMs - dt);
    this.shakeMs = Math.max(0, this.shakeMs - dt);
    if (this.pikeWarn && (this.pikeWarn.ms -= dt) <= 0) this.pikeWarn = null;
    if (this.phase === 'count' && this.phaseMs >= COUNT_MS) {
      this.phase = 'play';
      this.phaseMs = 0;
      sound.play('splash');
    } else if (this.phase === 'play') {
      for (let left = dt; left > 0; left -= 50) for (const e of stepTurn(this.turn!, Math.min(50, left), this.hold, Math.random)) this.onEvent(e);
    } else if (this.phase === 'over' && this.phaseMs >= OVER_MS) this.finishTurn();
    for (const f of this.floats) {
      f.age += dt;
      f.t.y -= dt * 0.028;
      f.t.setAlpha(Math.min(1, (1300 - f.age) / 400));
      if (f.age >= 1300) f.t.destroy();
    }
    this.floats = this.floats.filter((f) => f.age < 1300);
    this.draw();
  }

  private float(text: string, y: number, color = GOLD, size: number = FS.body): void {
    const t = this.add.text(HOOK_X, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#241a2e', strokeThickness: 4, padding: textPad(2, 2, size) }).setOrigin(0.5).setDepth(D.text);
    this.floats.push({ t, age: 0 });
    sharpenTexts(this);
  }

  private onEvent(e: TurnEvent): void {
    if (e.type === 'hooked') {
      sound.play(e.kind === 'boot' ? 'thunk' : e.kind === 'carp' ? 'sparkle' : 'plop');
      vibrate(25);
      if (e.kind === 'carp') this.float(tr('table.fish.carp'), WATER_Y + e.depth - 24);
      else if (this.turn!.load.length === SLOTS) this.float(tr('table.full'), WATER_Y + e.depth - 24);
    } else if (e.type === 'gift') {
      sound.play('sparkle');
      this.float(tr('table.gift'), WATER_Y + e.depth - 18, '#9ff0a0');
    } else if (e.type === 'stolen') {
      sound.play('snap');
      vibrate([60, 40, 90]);
      this.shakeMs = 300;
      this.float(tr('table.stolen'), WATER_Y + e.depth - 22, '#ff9a8a', FS.heading);
    } else if (e.type === 'banked') {
      sound.play(e.points >= 100 ? 'medal' : 'coin');
      this.float(`+${e.points}`, WATER_Y + 26, GOLD, e.points >= 60 ? FS.title : FS.heading);
      if (e.points >= 60) this.cheerMs = 1400;
    } else if (e.type === 'pikeNear') {
      sound.play('creak');
      this.pikeWarn = { y: WATER_Y + e.depth, left: e.fromLeft, ms: 1500 };
    } else if (e.type === 'last10') {
      sound.play('drum');
      this.float(tr('table.last10'), 250, '#ff9a8a', FS.heading);
    } else {
      this.phase = 'over';
      this.phaseMs = 0;
      sound.play('quest');
      vibrate(120);
    }
  }

  private imageOf(c: Creature): Phaser.GameObjects.Image {
    let i = this.imgs.get(c.id);
    if (!i) {
      i = this.add.image(0, 0, texOf(c.kind)).setDepth(D.fish).setScale(BIG);
      if (c.kind === 'carp') i.setTint(0xffd86a);
      this.imgs.set(c.id, i);
    }
    return i;
  }

  private draw(): void {
    const t = this.turn;
    const s = this.elapsed / 1000;
    const g = this.g.clear();
    const u = this.ui.clear();
    this.cameras.main.setScroll(this.shakeMs > 0 ? Math.round(Math.sin(this.shakeMs * 0.09) * 3) + this.baseX : this.baseX, this.cameras.main.scrollY);

    // Lights along the top of the picture, snow in front of the wood.
    for (let i = 0; i < 19; i++) {
      const x = i * 20;
      const y = 66 + Math.round(Math.sin((i % 5) / 5 * Math.PI) * 9);
      if (i < 18) g.lineStyle(1, 0x24304e).lineBetween(x, y, x + 20, 66 + Math.round(Math.sin(((i + 1) % 5) / 5 * Math.PI) * 9));
      const on = (Math.floor(s * 1.6) + i) % 3 !== 0;
      const c = BULBS[i % BULBS.length];
      if (on) g.fillStyle(c, 0.22).fillRect(x - 3, y - 1, 7, 8);
      g.fillStyle(on ? c : lerpColor(c, 0x24304e, 0.55)).fillRect(x - 1, y + 1, 3, 4);
    }
    for (let i = 0; i < 34; i++) {
      const y = (i * 37.7 + s * (14 + (i % 5) * 4)) % (ICE_Y - 6);
      const x = (i * 61.3 + Math.sin(s * 0.7 + i) * 8 + W) % W;
      g.fillStyle(0xffffff, 0.75).fillRect(Math.round(x), Math.round(y), i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
    }
    // Bubbles.
    for (let i = 0; i < 9; i++) {
      const k = (s * (0.05 + (i % 3) * 0.02) + i * 0.137) % 1;
      g.fillStyle(0xbfe9f2, 0.35 * Math.sin(k * Math.PI)).fillRect(Math.round((i * 83) % W + Math.sin(s + i) * 3), Math.round(BED_Y - k * (DEPTH_MAX - 8)), 2, 2);
    }
    // A little tripod over the hole.
    g.lineStyle(3, PAL.outline).lineBetween(HOOK_X - 26, ICE_Y + 1, HOOK_X, ICE_Y - 34).lineBetween(HOOK_X + 26, ICE_Y + 1, HOOK_X, ICE_Y - 34);
    g.lineStyle(1, 0x9a6a3c).lineBetween(HOOK_X - 26, ICE_Y + 1, HOOK_X, ICE_Y - 34).lineBetween(HOOK_X + 26, ICE_Y + 1, HOOK_X, ICE_Y - 34);

    const cheer = this.cheerMs > 0;
    this.paj.setTexture(figure(this, pajSitKey(cheer ? 'cheer' : 'sit', cheer ? 0 : Math.floor(s / 1.3) % 2 === 0 ? 0 : 1)));
    this.dog.setTexture(dogKey({ shape: cheer ? 'stand' : 'sit', tail: cheer || Math.floor(s) % 5 === 0 ? (Math.floor(s * 7) % 2) : 0, perked: cheer, step: 0 }));

    const hookY = Math.round(WATER_Y + (t?.depth ?? 0));
    const playing = this.phase === 'play' || this.phase === 'over';
    // The line and the hook.
    g.fillStyle(0xf4f7ff, 0.85).fillRect(HOOK_X, ICE_Y - 33, 1, hookY - ICE_Y + 33 - 4);
    g.fillStyle(PAL.outline).fillRect(HOOK_X - 1, hookY - 5, 3, 10).fillRect(HOOK_X - 6, hookY + 1, 6, 6);
    g.fillStyle(0xe8eef8).fillRect(HOOK_X, hookY - 4, 1, 8).fillRect(HOOK_X - 4, hookY + 4, 4, 1).fillRect(HOOK_X - 5, hookY + 2, 1, 2);

    // Everything that swims.
    const seen = new Set<number>();
    for (const c of t?.creatures ?? []) {
      seen.add(c.id);
      const thing = c.kind === 'boot' || c.kind === 'gift';
      const bob = Math.sin(s * (thing ? 1.6 : 3) + c.id) * (thing ? 3 : 1.2);
      this.imageOf(c).setPosition(Math.round(c.x), Math.round(WATER_Y + c.depth + bob)).setFlipX(!thing && c.vx < 0).setAngle(c.kind === 'boot' ? Math.sin(s + c.id) * 14 : 0);
      if (c.kind === 'carp' || c.kind === 'gift') for (let i = 0; i < 3; i++) {
        const a = s * 2.4 + i * 2.1 + c.id;
        g.fillStyle(0xfff2b0, 0.5 + 0.5 * Math.sin(a * 3)).fillRect(Math.round(c.x + Math.cos(a) * 32), Math.round(WATER_Y + c.depth + Math.sin(a) * 20), 2, 2);
      }
    }
    for (const [id, img] of this.imgs) if (!seen.has(id)) {
      img.destroy();
      this.imgs.delete(id);
    }
    // The catch hangs nose up under the hook.
    this.loadImgs.forEach((img, i) => {
      const k = t?.load[i];
      img.setVisible(!!k);
      if (!k) return;
      img.setTexture(texOf(k)).setAngle(k === 'boot' ? 0 : -90 + (i - 1) * 26 + Math.sin(s * 9 + i) * 5).setPosition(HOOK_X + (i - 1) * 16, hookY + 12 + KINDS[k].hw * 0.7);
      if (k === 'carp') img.setTint(0xffd86a);
      else img.clearTint();
    });
    const fish = t ? t.load.filter((k) => k !== 'boot').length : 0;
    this.bonusText.setVisible(fish > 1).setText(fish > 1 ? `x${String(TRIP_BONUS[fish]).replace('.', tr('table.comma'))}` : '').setPosition(HOOK_X + 34, hookY - 8);
    if (this.pikeWarn && Math.floor(this.pikeWarn.ms / 150) % 2 === 0) {
      const { y, left } = this.pikeWarn;
      const x = left ? 12 : W - 12;
      u.fillStyle(PAL.outline).fillRect(x - 7, y - 13, 14, 26).fillStyle(0xff6a5a).fillRect(x - 5, y - 11, 10, 22).fillStyle(0xffffff).fillRect(x - 1, y - 8, 3, 10).fillRect(x - 1, y + 5, 3, 3);
    }

    // The top: pause, name, points, time (a bar as well).
    const show = this.phase !== 'cards';
    this.nameText.setVisible(show);
    this.scoreText.setVisible(show).setText(String(t?.score ?? 0));
    const left = Math.ceil((t?.leftMs ?? 0) / 1000);
    this.timeText.setVisible(show).setText(`${left} s`).setColor(left <= 10 && playing ? '#ff9a8a' : TEXT);
    if (show) {
      drawFrame(u, PAUSE.x, PAUSE.y, PAUSE.w, PAUSE.h, 'buttonWood');
      u.fillStyle(PAL.cream).fillRect(PAUSE.x + 11, PAUSE.y + 10, 4, 14).fillRect(PAUSE.x + 19, PAUSE.y + 10, 4, 14);
    }
    const count = this.phase === 'count' ? Math.ceil((COUNT_MS - this.phaseMs) / 800) : 0;
    this.bigText.setVisible(count > 0 || this.phase === 'over' || (this.phase === 'play' && this.phaseMs < 700));
    this.bigText.setText(count > 0 ? String(count) : this.phase === 'over' ? tr('table.over') : tr('table.go'));
    // The finger's hint, until the first catch is up.
    const learning = this.phase === 'play' && t!.score === 0 && t!.ageMs < 20_000;
    this.hintText.setVisible(learning).setText(tr(t && t.load.length > 0 ? 'table.release' : 'table.hold'));
  }

  /** The camera's resting place (the zoom centres it), read once. */
  private baseX = 0;
}
