import Phaser from 'phaser';
import { Z } from '../layers';
import { doneCount, questsOf } from '../../core/quests/quests';
import { sound } from '../../audio/sound';
import { W } from '../../art/layout';
import { FONT, FS, textPad } from '../../font';
import { drawFrame } from '../frameDraw';
import { TEX, weatherKey } from '../../art/textures';
import { isSeen, markSeen as markHintSeen } from '../../core/tips';
import { formatClock, timeOfDay } from '../../core/clock';
import { COUNTED_SPECIES } from '../../core/data/fish';
import { GH_TEX } from '../../art/glasshouseTextures';
import { slipsAway } from '../../core/legendary';
import { zoneAt } from '../../core/location';
import { fillText, tr, tx } from '../../i18n';
import { bagSlotsOf } from '../../core/bags';
import { speciesCaught } from '../../core/fishLog';
import { BAR_TOP, BottomBar, LUCKY_PIP, baitChipRect } from '../BottomBar';
import { rigChipView } from '../RigChip';
import { depthBandOf } from '../../core/data/ice';
import { luckyChargesOf } from '../../core/luckyStone';
import { enqueueToast } from '../../core/toastQueue';
import { TOAST_MS, TEXT, ALERT, GLASS_BTN } from './shared';
import type { LakeScene } from '../LakeScene';

/** How long the 01:00 bedtime warning stays up. */
const WARN_MS = 5000;

/** How long the "it slips away" line stays where the hint speaks. */
const SLIP_NOTE_MS = 4500;

const SLIP_NOTE = tx('It slips back into the dark water…');

/** The first few line fights of a session show the "Hold to reel" hint. */
const LINE_HINT_FIGHTS = 3;

/** A 9 x 9 sun, half sun or moon in front of the clock (slice 22c), and how big it is drawn. */
const CLOCK_ICON_SCALE = 2;

const QUEST_CUE_MS = 1800;

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'card' | 'chapters' | 'clock' | 'companions' | 'elapsed' | 'fightToasts' | 'gear' | 'glass' | 'loc' | 'panel' | 'place' | 'player' | 'rig' | 'roads'
  | 'sandbox' | 'setPlayer' | 'shoreArt' | 'sleep' | 'spin' | 'state' | 'talk' | 'toast' | 'weather' | 'wormCue'
>;

/** The clock, the coins, the zone, the hint line, the toasts and the cues that float up. */
export class Hud {
  bottomBar!: BottomBar;
  private coinLabel!: Phaser.GameObjects.Text;
  private coinIcon!: Phaser.GameObjects.Image;
  /** The sun, half sun or moon in front of the clock (slice 22c). */
  private clockIcon!: Phaser.GameObjects.Image;
  /** Today's weather (slice 23b): its icon next to the clock, the rain/wind overlay and the fog. */
  private weatherIcon!: Phaser.GameObjects.Image;
  wormCueAge = Infinity;
  private devTag!: Phaser.GameObjects.Text;
  private hintColor = '';
  private tags: { text: Phaser.GameObjects.Text; age: number }[] = [];
  /** Number of finished quests last time we looked: a rise means "Quest done!" once back at idle. */
  seenDone = 0;
  private questCue!: Phaser.GameObjects.Text;
  private questCueAge = Infinity;
  /** A line that takes over the hint for a moment once back at idle (the legendary slipping away). */
  slipNoteAge = Infinity;
  /** The small tide line under the coins (only at the sea). */
  private tideLabel!: Phaser.GameObjects.Text;
  private ui!: Phaser.GameObjects.Graphics;
  private zoneLabel!: Phaser.GameObjects.Text;
  private clockLabel!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  toastAge = Infinity;
  /** Toasts said during the fight, shown once it is over (they would cover the bar). */
  pendingToasts: string[] = [];

  constructor(private readonly h: Host) {}

  buildUi(): void {
    const textStyle = { fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT };
    const pad = { padding: textPad(9, 5) };
    this.ui = this.h.add.graphics().setDepth(Z.uiPanel);
    // The clock: a 9 x 9 sun, half sun or moon sits in the left padding. Coins stay under it in their own frame.
    this.clockLabel = this.h.add.text(8, 8, '', { ...textStyle, padding: { ...textPad(9, 5), left: 9 + 9 * CLOCK_ICON_SCALE + 5, right: 14 + 9 * CLOCK_ICON_SCALE + 5 } }).setDepth(Z.uiText);
    this.clockIcon = this.h.add.image(0, 0, TEX.clockSun).setOrigin(0, 0).setScale(CLOCK_ICON_SCALE).setDepth(Z.uiText);
    this.weatherIcon = this.h.add.image(0, 0, weatherKey('sunny')).setOrigin(0, 0).setScale(CLOCK_ICON_SCALE).setDepth(Z.uiText);
    const statStyle = { ...textStyle, padding: { ...textPad(8, 4), left: 27 } };
    this.coinLabel = this.h.add.text(8, 40, '', statStyle).setDepth(Z.uiText);
    this.tideLabel = this.h.add.text(8, 40, '', { ...textStyle, padding: textPad(8, 4) }).setDepth(Z.uiText).setVisible(false);
    this.coinIcon = this.h.add.image(0, 0, TEX.coin).setOrigin(0, 0).setDepth(Z.uiText);
    this.h.wormCue = this.h.add
      .text(0, 0, tx('-1 worm'), { fontFamily: FONT, fontSize: `${FS.body}px`, color: '#ffb0a0', stroke: '#241a2e', strokeThickness: 3 })
      .setOrigin(0.5, 0)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.bottomBar = new BottomBar(this.h, Z.uiText);
    this.h.glass.glassIcon = this.h.add.image(GLASS_BTN.x + GLASS_BTN.w / 2, GLASS_BTN.y + GLASS_BTN.h / 2, GH_TEX.hud).setScale(2).setDepth(Z.uiText).setVisible(false);
    this.questCue = this.h.add
      .text(W / 2, 150, tx('Quest done!'), { fontFamily: FONT, fontSize: `${FS.heading}px`, color: '#ffd35a', stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.h.shoreArt.fadeGfx = this.h.add.graphics().setDepth(Z.uiText + 20);
    this.h.shoreArt.fadeText = this.h.add
      .text(W / 2, 640 / 2, '', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: TEXT, align: 'center', padding: textPad(9, 5) })
      .setOrigin(0.5)
      .setDepth(Z.uiText + 21)
      .setVisible(false);
    this.devTag = this.h.add
      .text(W - 8, 8, 'DEV · not saving', { fontFamily: FONT, fontSize: `${FS.tiny}px`, color: ALERT, padding: textPad(5, 3, FS.tiny) })
      .setOrigin(1, 0)
      .setDepth(Z.uiText)
      .setVisible(this.h.sandbox);
    this.zoneLabel = this.h.add
      .text(W / 2, 92, '', { ...textStyle, ...pad })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.h.toast = this.h.add
      .text(W / 2, 106, '', { ...textStyle, ...pad, color: ALERT, align: 'center', wordWrap: { width: W - 28 } }) // a long line wraps and grows down
      .setOrigin(0.5, 0)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.h.rig.alertMark = this.h.add
      .text(0, 0, '!', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(Z.alert)
      .setVisible(false);
    this.h.card.buildCatchCard();
    this.hint = this.h.add.text(W / 2, BAR_TOP - 18, '', { ...textStyle, ...pad }).setOrigin(0.5).setDepth(Z.uiText);
    // The 01:00 bedtime warning: a gentle toast just above the hint line.
    this.h.sleep.warnText = this.h.add
      .text(W / 2, BAR_TOP - 44, '', { ...textStyle, ...pad, align: 'center', wordWrap: { width: W - 40 } })
      .setOrigin(0.5, 1)
      .setDepth(Z.uiText)
      .setVisible(false);
    for (let i = 0; i < 3; i++) {
      const text = this.h.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT, padding: textPad(6, 3) })
        .setOrigin(0.5, 1)
        .setDepth(Z.uiText)
        .setVisible(false);
      this.tags.push({ text, age: Infinity });
    }
  }

  showToast(text: string): void {
    // During the fight the toast would cover the catch bar: it waits (and is shown after the fight and the show-off).
    if (this.h.fightToasts) {
      this.pendingToasts = enqueueToast(this.pendingToasts, text);
      return;
    }
    this.h.toast.setText(fillText(text)); // placeholders ({player} {dog} {water}...) are filled when shown
    this.toastAge = 0;
  }

  /** "Tide: rising" beside the coins (and the lucky stone), at the sea only: under them it sat on the zone label and the toasts; Pajkel explains the tide once on her first arrival (slice 51a). */
  private updateTideLabel(): void {
    const state = this.h.place.tide()?.state;
    this.tideLabel.setVisible(state !== undefined);
    if (!state) return;
    this.tideLabel.setText(tr('tide.line', { state: tr(`tide.${state}`) }));
    const lucky = luckyChargesOf(this.h.player) > 0 ? LUCKY_PIP.w + 4 : 0;
    this.tideLabel.setX(Math.round(this.coinLabel.x + this.coinLabel.width) + 4 + lucky);
    if (isSeen(this.h.player.seen, 'seaTide') || this.h.panel || this.h.roads.travel || this.h.roads.arriveMs !== null || this.h.companions.state.bubble !== null || !this.h.talk.pajCanSpeak() || this.h.elapsed < 2500) return;
    this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'seaTide') });
    this.h.companions.say(tr(`tide.first.${state}`));
    this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 4000);
  }

  /** Warm panels behind the text labels. */
  drawPanels(): void {
    const g = this.ui;
    g.clear();
    const panel = (t: Phaser.GameObjects.Text) => {
      if (!t.visible || t.text === '') return;
      const w = Math.round(t.width);
      const h = Math.round(t.height);
      const l = Math.round(t.x - t.originX * w);
      const top = Math.round(t.y - t.originY * h);
      const a = Math.min(1, t.alpha);
      drawFrame(g, l, top, w, h, 'hud', a);
    };
    panel(this.clockLabel);
    panel(this.coinLabel);
    panel(this.tideLabel);
    panel(this.zoneLabel);
    panel(this.h.toast);
    panel(this.h.sleep.warnText);
    panel(this.hint);
    panel(this.devTag);
    for (const t of this.tags) {
      t.age += Math.min(100, this.h.game.loop.delta || 16); // the real frame time (a 30 fps phone ages them at the same speed)
      t.text.setVisible(t.age < 2400);
      panel(t.text);
    }
    // The coin icon sits in the left padding of its label; the clock icon too (9 x 9, drawn bigger).
    this.coinIcon.setPosition(Math.round(this.coinLabel.x) + 5, Math.round(this.coinLabel.y + this.coinLabel.height / 2) - 8);
    this.clockIcon.setPosition(Math.round(this.clockLabel.x) + 9, Math.round(this.clockLabel.y + this.clockLabel.height / 2) - Math.floor((9 * CLOCK_ICON_SCALE) / 2));
    this.weatherIcon.setPosition(Math.round(this.clockLabel.x + this.clockLabel.width) - 9 * CLOCK_ICON_SCALE - 14, Math.round(this.clockLabel.y + this.clockLabel.height / 2) - Math.floor((9 * CLOCK_ICON_SCALE) / 2));
    this.h.glass.drawGlassButton(g);
    this.bottomBar.draw(g, {
      enabled: this.h.state.kind === 'idle' && !this.h.panel,
      bagCount: this.h.player.bag.length,
      bagSlots: bagSlotsOf(this.h.player),
      chip: rigChipView(this.h.player),
      lucky: luckyChargesOf(this.h.player),
      // Beside the coin panel: on the rig chip's edge it sat on the hint line ("Hold to reel...").
      luckyAt: { x: Math.round(this.coinLabel.x + this.coinLabel.width) + 4, y: Math.round(this.coinLabel.y + this.coinLabel.height / 2 - 8) },
      logFound: speciesCaught(this.h.player.log),
      logTotal: COUNTED_SPECIES.length,
      shopDot: this.h.gear.shopDot,
    });
  }

  /** Shows who someone is for a moment. */
  showTag(index: number, name: string, x: number, y: number): void {
    const t = this.tags[index];
    t.text.setText(name).setPosition(Math.round(Phaser.Math.Clamp(x, 40, W - 40)), Math.round(y));
    t.age = 0;
  }

  /** The clock, the coins, the zone, the cues that float up, and the hint line. */
  drawLabels(deltaMs: number): void {
    const s = this.h.state;
    // Labels.
    this.clockLabel.setText(tx('Day {0} · {1}', this.h.clock.day, formatClock(this.h.clock.minute)));
    const tod = timeOfDay(this.h.clock.minute);
    const wid = this.h.weather.weatherId();
    this.weatherIcon.setVisible(!!wid);
    if (wid) this.weatherIcon.setTexture(weatherKey(wid));
    this.clockIcon.setTexture(tod === 'day' ? TEX.clockSun : tod === 'night' ? TEX.clockMoon : TEX.clockHalf);
    if (s.kind === 'jigging') {
      this.zoneLabel.setText(tr(`pond.band.${depthBandOf(s.jig.depth)}`)).setVisible(true);
    } else if (s.kind === 'waiting') {
      const zone = zoneAt(this.h.loc, s.distanceM);
      this.zoneLabel.setText(`${zone.name} · ${s.distanceM.toFixed(1)} m`).setVisible(true);
    } else if (s.kind === 'idle' || s.kind === 'caught' || s.kind === 'fighting') {
      this.zoneLabel.setVisible(false);
    }
    this.coinLabel.setText(String(this.h.player.coins));
    this.updateTideLabel();
    // "Quest done!": shown once back at idle with no panel open, after the fight and show-off.
    const doneNow = doneCount(questsOf(this.h.player));
    if (s.kind === 'idle' && !this.h.panel) {
      if (doneNow > this.seenDone) {
        this.questCueAge = 0;
        sound.play('quest'); // slice 52
      }
      this.seenDone = doneNow;
    }
    this.questCueAge += deltaMs;
    this.questCue
      .setVisible(this.questCueAge < QUEST_CUE_MS)
      .setAlpha(Math.min(1, (QUEST_CUE_MS - this.questCueAge) / 500))
      .setY(150 - this.questCueAge / 80);
    this.wormCueAge += deltaMs;
    this.h.wormCue
      .setVisible(this.wormCueAge < 1200)
      .setAlpha(Math.min(1, (1200 - this.wormCueAge) / 400))
      // On the catch card it floats up by the HUD's right side, clear of the strip at the bottom and the bait chip.
      .setPosition(this.h.state.kind === 'caught' ? W - 44 : baitChipRect().centerX, (this.h.state.kind === 'caught' ? 84 : baitChipRect().y - 16) - this.wormCueAge / 100);
    this.h.toast.setVisible(this.toastAge < TOAST_MS).setAlpha(Math.min(1, (TOAST_MS - this.toastAge) / 300));
    this.h.sleep.warnAge += deltaMs;
    this.h.sleep.warnText.setVisible(this.h.sleep.warnAge < WARN_MS).setAlpha(Math.min(1, (WARN_MS - this.h.sleep.warnAge) / 400));
    this.h.talk.updateTip(deltaMs);
    const hintText =
      s.kind === 'idle' && this.slipNoteAge < SLIP_NOTE_MS ? SLIP_NOTE
      : s.kind === 'idle' && this.h.loc.ice ? (this.h.talk.tip && !this.h.talk.tip.id.startsWith('cast') ? this.h.talk.tipText() || tr('pond.idle') : tr('pond.idle'))
      : s.kind === 'jigging' ? tr('pond.lower')
      : s.kind === 'idle' ? this.h.talk.tipText()
      : s.kind === 'charging' ? tx('Release to cast!')
      : s.kind === 'waiting' ? tx('Wait for the bobber to go under…')
      : s.kind === 'bite' ? tx('TAP NOW!')
      : s.kind === 'spinning' ? this.h.spin.hint(s)
      : s.kind === 'fighting' ? (s.line ? (this.h.rig.lineFights <= LINE_HINT_FIGHTS ? this.h.rig.lineHintText() : '') : tx('Hold to raise the bar'))
      : s.kind === 'caught' ? (slipsAway(s.hooked.speciesId) ? tx('Tap to let it go') : tx('Tap to continue'))
      : '';
    if (this.hint.text !== hintText) this.hint.setText(hintText);
    // setColor re-rasterises the text every call: only when the colour changed.
    const hintColor = s.kind === 'bite' ? ALERT : TEXT;
    if (hintColor !== this.hintColor) {
      this.hintColor = hintColor;
      this.hint.setColor(hintColor);
    }
  }
}
