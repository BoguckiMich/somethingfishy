import Phaser from 'phaser';
import { PAL } from '../../art/palette';
import { drawFrame } from '../frameDraw';
import { gameMinute } from '../../core/cooking';
import { hasCamp } from '../../core/camp';
import { gardenCalls } from '../../core/garden';
import { GLASSHOUSE_SCENE, type GlasshouseLink } from '../GlasshouseScene';
import { GLASS_BTN } from './shared';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'clock' | 'loc' | 'panel' | 'player' | 'roads' | 'send' | 'setPlayer' | 'sleep' | 'state' | 'swallowUp' | 'weather'
>;

/** The glasshouse button (slice 47): when it shows, and opening the glasshouse on top of the lake. */
export class GlasshouseDoor {
  /** The glasshouse button's icon (slice 47). */
  glassIcon!: Phaser.GameObjects.Image;
  /** The glasshouse button was tapped with the line out (fix 2026-12-08): she reels in and it opens as soon as she is idle. */
  glassPending = false;

  constructor(private readonly h: Host) {}

glassRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(GLASS_BTN.x, GLASS_BTN.y, GLASS_BTN.w, GLASS_BTN.h);
  }

  /** The glasshouse opens only while idle, with no panel, drive, fade or weather dance (like the bottom bar's buttons). */
  glasshouseAllowed(): boolean {
    return this.h.state.kind === 'idle' && !this.h.panel && !this.h.roads.travel && !this.h.sleep.sleepFade && !this.h.weather.dance;
  }

  /** The line is out but nothing is on it (casting, waiting, reeling in, a lost fish's slack line): a tap reels in and opens the glasshouse once she is idle. */
  glasshouseQueueable(): boolean {
    const k = this.h.state.kind;
    return (k === 'casting' || k === 'waiting' || k === 'retrieving' || k === 'lost') && !this.h.panel && !this.h.roads.travel && !this.h.sleep.sleepFade && !this.h.weather.dance;
  }

  /** A pending open (fix 2026-12-08): reels in from waiting, opens once idle, and is dropped if a fish or anything else takes over. */
  updateGlassPending(): void {
    if (!this.glassPending) return;
    if (this.glasshouseAllowed()) {
      this.glassPending = false;
      this.openGlasshouse();
    } else if (!this.glasshouseQueueable()) {
      this.glassPending = false;
    } else if (this.h.state.kind === 'waiting') {
      this.h.send({ type: 'press' });
    }
  }

  /** The button in the top right corner: shown once she owns the glasshouse, shaded while it cannot open, with a gold dot when a bed is ripe or thirsty. */
  drawGlassButton(g: Phaser.GameObjects.Graphics): void {
    // Hidden in a fight, on the catch card and while spinning: the catch bar and the card use the top right corner then.
    const own = !this.h.loc.cave && hasCamp(this.h.player, 'glasshouse') && this.h.state.kind !== 'fighting' && this.h.state.kind !== 'caught' && this.h.state.kind !== 'spinning';
    this.glassIcon.setVisible(own);
    if (!own) return;
    const on = this.glasshouseAllowed() || this.glasshouseQueueable();
    drawFrame(g, GLASS_BTN.x, GLASS_BTN.y, GLASS_BTN.w, GLASS_BTN.h, 'buttonWood');
    if (!on) g.fillStyle(PAL.outline, 0.4).fillRect(GLASS_BTN.x + 1, GLASS_BTN.y + 1, GLASS_BTN.w - 2, GLASS_BTN.h - 2);
    this.glassIcon.setAlpha(on ? 1 : 0.7);
    if (gardenCalls(this.h.player, gameMinute(this.h.clock))) {
      // A gold dot on the corner, like the Shop button's.
      const bx = GLASS_BTN.x + GLASS_BTN.w - 9;
      const by = GLASS_BTN.y - 3;
      g.fillStyle(PAL.outline).fillRect(bx, by, 12, 12).fillStyle(PAL.gold).fillRect(bx + 1, by + 1, 10, 10).fillStyle(PAL.white, 0.8).fillRect(bx + 2, by + 2, 3, 3);
    }
  }

  /** Opens the glasshouse over the lake. The lake keeps running underneath (the game clock too: the crops grow); its input waits behind `this.h.panel`. */
  openGlasshouse(upgrades = false): void {
    if (!this.glasshouseAllowed()) return;
    this.h.swallowUp = false;
    const link: GlasshouseLink = {
      get: () => this.h.player,
      set: (p) => this.h.setPlayer(p),
      now: () => gameMinute(this.h.clock),
      minute: () => this.h.clock.minute,
      onClose: () => {
        this.h.panel = null;
      },
      openUpgrades: upgrades,
    };
    this.h.panel = { close: () => this.h.scene.stop(GLASSHOUSE_SCENE), refresh: () => undefined };
    this.h.scene.launch(GLASSHOUSE_SCENE, link);
    // A change of place adds the lake scene anew, above every other: without this.h the glasshouse opened unseen beneath it.
    this.h.scene.bringToTop(GLASSHOUSE_SCENE);
  }
}
