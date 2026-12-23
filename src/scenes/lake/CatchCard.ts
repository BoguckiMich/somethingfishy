import Phaser from 'phaser';
import { Z } from '../layers';
import { W } from '../../art/layout';
import { FONT, FS, textPad } from '../../font';
import { fishKey } from '../../art/fishArt';
import { PORTRAIT_LAMPS } from '../../art/fishPortrait';
import { ensurePortrait } from '../../art/textures';
import { speciesById } from '../../core/data/fish';
import { TROPHY_TEXT } from '../../core/data/rare';
import { OTHER_ANGLER } from '../../core/data/legendary';
import { formatCatchSize } from '../../core/fish';
import { fillText, tr, tx } from '../../i18n';
import { softGlow } from '../NightLight';
import { PhotoButton } from '../PhotoButton';
import { isGoldOrBetter } from '../../core/data/stars';
import { starKey } from '../../art/starArt';
import { TEXT, ALERT } from './shared';
import type { LakeScene } from '../LakeScene';

/** Catch screen text stack (game px): title, size line, badge, note; the note's bottom must stay above Alex's head. */
const CATCH_TITLE_Y = 206;

const CATCH_SUB_Y = 234;

const CATCH_BADGE_Y = 258;

const CATCH_NOTE_Y = 274;

const CATCH_FOTD_Y = 182;

/** The perfect-catch line goes this far above the fish-of-the-day line when both show. */
const CATCH_PERFECT_GAP = 24;

const FOTD_TEXT = '#8fe3b0';

const CATCH_TEXT_LIMIT = 324;

/** Pajkel's speech bubble over his head starts at about y 300 during the show-off (31 px per line, 2 lines for a long one): the stack must end above it. */
const CATCH_BUBBLE_TOP = 298;

/** Room the "Fits the checklist!" tag takes under the size line (slice 22b). */
const CATCH_FITS_GAP = 26;

/** The clock's panel ends here: the big picture stays below it. */
const PANEL_BOTTOM = 43;

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'catches' | 'companions' | 'elapsed' | 'state' | 'stateAge'
>;

/** The catch screen: the name, the size, the stars and the photo button over the fish she holds up. */
export class CatchCard {
  private caughtText!: Phaser.GameObjects.Text;
  /** The big picture and gold glints of a trophy or legendary catch card (slice 25f fix). */
  private trophyArt!: Phaser.GameObjects.Image;
  private trophyGlint!: Phaser.GameObjects.Graphics;
  /** The light a fish carries itself (the Miner's lamp, the Other Angler's lantern). */
  private lampGlow!: Phaser.GameObjects.Image;
  private caughtSub!: Phaser.GameObjects.Text;
  private caughtBadge!: Phaser.GameObjects.Text;
  private caughtFits!: Phaser.GameObjects.Text;
  private caughtFitsBack!: Phaser.GameObjects.Graphics;
  private caughtStarsBack!: Phaser.GameObjects.Graphics;
  private caughtStars!: Phaser.GameObjects.Image;
  private caughtFotd!: Phaser.GameObjects.Text;
  /** The show-off's "Take a photo" button (slice 58), and whether this catch already has its photo. */
  photoBtn!: PhotoButton;
  private caughtPerfect!: Phaser.GameObjects.Text;
  private caughtNote!: Phaser.GameObjects.Text;

  constructor(private readonly h: Host) {}

  /** The catch screen's texts and pictures, hidden until something is caught. */
  buildCatchCard(): void {
    this.trophyArt = this.h.add.image(W / 2, 140, fishKey('perch', 2)).setDepth(Z.uiText).setVisible(false);
    this.trophyGlint = this.h.add.graphics().setDepth(Z.uiText + 0.1);
    this.lampGlow = softGlow(this.h, 0, 0, 40, 30, 0xffffff, Z.uiText + 0.05).setBlendMode(0); // over a bright sky, added light would only turn white
    this.caughtText = this.h.add
      .text(W / 2, CATCH_TITLE_Y, tx('Caught!'), { fontFamily: FONT, fontSize: `${FS.heading}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtSub = this.h.add
      .text(W / 2, CATCH_SUB_Y, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtBadge = this.h.add
      .text(W / 2, CATCH_BADGE_Y, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtNote = this.h.add
      .text(W / 2, CATCH_NOTE_Y, '', {
        fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT, align: 'center', stroke: '#241a2e', strokeThickness: 4,
        wordWrap: { width: W - 16 }, lineSpacing: -2,
      })
      .setOrigin(0.5, 0)
      .setDepth(Z.uiText)
      .setVisible(false);
    // Size stars sit right of the length line on a dark backing; the fish-of-the-day line tops the text stack (slice 19);
    // "Fits the checklist!" is a small wood tag at the bottom of the stack (slice 22b).
    this.caughtFitsBack = this.h.add.graphics().setDepth(Z.uiText).setVisible(false);
    this.caughtFits = this.h.add
      .text(W / 2, 0, tx('Fits the checklist!'), { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#f3e3bf', padding: textPad(0, 0, FS.small) })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtStarsBack = this.h.add.graphics().setDepth(Z.uiText).setVisible(false);
    this.caughtStars = this.h.add.image(0, CATCH_SUB_Y, starKey('bronze')).setOrigin(0, 0.5).setScale(2).setDepth(Z.uiText).setVisible(false);
    this.caughtPerfect = this.h.add
      .text(W / 2, CATCH_FOTD_Y, tx('Perfect catch! +1 star'), { fontFamily: FONT, fontSize: `${FS.body}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.photoBtn = new PhotoButton(this.h);
    this.caughtFotd = this.h.add
      .text(W / 2, CATCH_FOTD_Y, tx('Fish of the day! x2'), { fontFamily: FONT, fontSize: `${FS.body}px`, color: FOTD_TEXT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
  }

  /** The catch screen's texts, stars, tag, picture and photo button. */
  drawCatchCard(deltaMs: number): void {
    const s = this.h.state;
    const pop = Math.min(1, 0.45 + this.h.stateAge / 160);
    const popScale = pop + 0.18 * Math.exp(-this.h.stateAge / 140) * Math.sin(this.h.stateAge / 40);
    this.caughtText.setVisible(s.kind === 'caught').setScale(popScale);
    this.caughtSub.setVisible(s.kind === 'caught').setScale(popScale);
    if (s.kind === 'caught') {
      this.caughtText.setText(speciesById(s.hooked.speciesId)?.name ?? tx('Caught!'));
      this.caughtSub.setText(formatCatchSize(s.hooked.lengthCm, s.hooked.weightG));
      const o = this.h.catches.catchOutcome;
      const badge = o.kind === 'newSpecies' ? tx('New species!') : o.kind === 'newRecord' ? tr('common.newRecord') : '';
      this.caughtBadge.setText(isGoldOrBetter(this.h.catches.catchStar) ? (badge ? tx('{0} Gold!', badge) : tx('Gold!')) : badge);
      this.caughtNote.setText(
        this.h.catches.catchTrophy === 'first' ? TROPHY_TEXT.firstLine : o.kind === 'newSpecies' ? (speciesById(s.hooked.speciesId)?.fact ?? '') : o.kind === 'newRecord' ? tx('was {0} cm', o.previousCm) : '',
      );
    }
    if (s.kind === 'caught') {
      // A long fact (up to 3 lines at VT323 25 px) would run into Alex's head: lift the whole text stack so the
      // fact ends CATCH_TEXT_LIMIT, the stack's bottom limit (her head top).
      const noteBottom = CATCH_NOTE_Y + this.caughtNote.height;
      // The checklist tag hangs right under the size and star line; the record and the fact move down to make room.
      const tag = this.h.catches.catchFits ? CATCH_FITS_GAP : 0;
      const fitsY = CATCH_SUB_Y + 28;
      const bottom = noteBottom + tag;
      const bubbleText = fillText(this.h.companions.state.bubble?.text ?? '');
      const limit = Math.min(CATCH_TEXT_LIMIT, CATCH_BUBBLE_TOP - (bubbleText.length > 24 ? 31 : 0));
      const lift = this.caughtNote.text || this.h.catches.catchFits ? Math.min(0, limit - bottom) : 0;
      this.caughtText.setY(CATCH_TITLE_Y + lift);
      this.caughtSub.setPosition(W / 2, CATCH_SUB_Y + lift);
      this.caughtBadge.setY(CATCH_BADGE_Y + tag + lift);
      this.caughtNote.setY(CATCH_NOTE_Y + tag + lift);
      this.caughtFotd.setY(CATCH_FOTD_Y + lift);
      this.caughtPerfect.setY(CATCH_FOTD_Y - (this.h.catches.catchFotd ? CATCH_PERFECT_GAP : 0) + lift);
      this.caughtFits.setY(fitsY + lift);
      this.caughtFitsBack.clear();
      if (this.h.catches.catchFits) {
        const w = Math.round(this.caughtFits.width) + 14;
        this.caughtFitsBack.fillStyle(0x241a2e, 1).fillRect(W / 2 - w / 2 - 2, fitsY + lift - 12, w + 4, 24);
        this.caughtFitsBack.fillStyle(0x5c3a22, 1).fillRect(W / 2 - w / 2, fitsY + lift - 10, w, 20);
        this.caughtFitsBack.fillStyle(0xcb9c5a, 1).fillRect(W / 2 - w / 2, fitsY + lift - 10, w, 2);
      }
      // The stars sit just right of the length line, popping with it.
      if (this.h.catches.catchStar !== 'none') {
        this.caughtStars.setTexture(starKey(this.h.catches.catchStar)).setScale(2 * popScale);
        // The size text and the stars are centred as one group (the text's origin is its centre).
        const subW = this.caughtSub.displayWidth;
        const groupW = subW + 6 + this.caughtStars.displayWidth;
        const left = W / 2 - groupW / 2;
        this.caughtSub.setX(left + subW / 2);
        this.caughtStars.setPosition(left + subW + 6, CATCH_SUB_Y + lift);
        // A dark backing so the stars stay readable on bright midday water.
        const sb = this.caughtStars;
        this.caughtStarsBack.clear().fillStyle(0x241a2e, 0.75).fillRect(sb.x - 3, sb.y - sb.displayHeight / 2 - 2, sb.displayWidth + 6, sb.displayHeight + 4);
      }
    }
    this.caughtStars.setVisible(s.kind === 'caught' && this.h.catches.catchStar !== 'none');
    this.drawTrophyCardArt(s.kind === 'caught' ? s.hooked.speciesId : null, popScale);
    this.caughtFotd.setVisible(s.kind === 'caught' && this.h.catches.catchFotd).setScale(popScale);
    // "Perfect catch! +1 star" sits above the fish-of-the-day line when both show (slice 23f).
    this.caughtPerfect
      .setText(this.h.catches.catchStar === 'medal' ? tx('Perfect catch! Medal!') : this.h.catches.catchStar === 'none' ? tx('Perfect catch!') : tx('Perfect catch! +1 star'))
      .setVisible(s.kind === 'caught' && this.h.catches.catchPerfect)
      .setScale(popScale);
    this.caughtFits.setVisible(s.kind === 'caught' && this.h.catches.catchFits).setScale(popScale);
    this.caughtFitsBack.setVisible(s.kind === 'caught' && this.h.catches.catchFits);
    this.caughtStarsBack.setVisible(s.kind === 'caught' && this.h.catches.catchStar !== 'none');
    this.caughtBadge.setVisible(s.kind === 'caught' && this.caughtBadge.text !== '').setScale(popScale);
    this.caughtNote.setVisible(s.kind === 'caught' && this.h.catches.catchOutcome.kind !== 'normal');

    this.photoBtn.update(this.h.catches.photoButtonOn() ? this.h.catches.catchPhoto : null, deltaMs);
  }

  /**
   * A trophy or a legendary catch card gets a big crisp pixel picture of the fish (2-3x) centred above the title, with a few gold glints
   * twinkling round it (slice 25f fix). Other catches show nothing here.
   */
  private drawTrophyCardArt(speciesId: string | null, popScale: number): void {
    const sp = speciesId ? speciesById(speciesId) : undefined;
    const on = !!sp && (sp.rarity === 'trophy' || sp.rarity === 'legendary');
    this.trophyArt.setVisible(on);
    const g = this.trophyGlint;
    g.clear();
    this.lampGlow.setAlpha(0);
    if (!on || !speciesId) return;
    const portrait = ensurePortrait(this.h, speciesId);
    const key = portrait ?? fishKey(speciesId, 2);
    if (this.trophyArt.texture.key !== key) this.trophyArt.setTexture(key);
    const w = this.trophyArt.width;
    const h = this.trophyArt.height;
    const k = portrait ? 1 : Math.max(2, Math.min(3, Math.floor(150 / w)));
    // Above the topmost line of the card, but clear of the clock's panel.
    const lines = [this.caughtText, ...(this.h.catches.catchPerfect ? [this.caughtPerfect] : []), ...(this.h.catches.catchFotd ? [this.caughtFotd] : [])];
    const textTop = Math.min(...lines.map((t) => t.y - t.height * t.originY));
    const cy = Math.round(portrait ? Math.max(PANEL_BOTTOM + h / 2, textTop - 1 - h / 2) : this.caughtText.y - 26 - (h * k) / 2);
    this.trophyArt.setPosition(W / 2, cy).setScale(k * Math.min(1, popScale));
    // The Miner's lamp (slice 35e): a soft pale glow breathes round the spot on its head.
    if (speciesId === 'miner') {
      const lx = Math.round(W / 2 + (PORTRAIT_LAMPS.miner.x - w / 2) * k * Math.min(1, popScale));
      const ly = Math.round(cy + (PORTRAIT_LAMPS.miner.y - h / 2) * k * Math.min(1, popScale));
      const pulse = 0.8 + 0.2 * Math.sin(this.h.elapsed / 500);
      this.lampGlow.setPosition(lx, ly).setTint(0xfff2b0).setAlpha(0.45 * pulse);
    }
    // The Other Angler's lantern (slice 51d): a warm glow breathes round the bulb on its stalk.
    if (speciesId === OTHER_ANGLER.speciesId) {
      const lx = Math.round(W / 2 + (PORTRAIT_LAMPS.otherAngler.x - w / 2) * k * Math.min(1, popScale));
      const ly = Math.round(cy + (PORTRAIT_LAMPS.otherAngler.y - h / 2) * k * Math.min(1, popScale));
      const pulse = 0.75 + 0.25 * Math.sin(this.h.elapsed / 420);
      this.lampGlow.setPosition(lx, ly).setTint(0xffd860).setAlpha(0.7 * pulse);
    }
    // Gold glints: small four-point stars that blink in turn round the picture.
    const spots = [[-0.55, -0.5], [0.5, -0.6], [0.62, 0.35], [-0.62, 0.45], [0.05, -0.75], [-0.2, 0.7]];
    spots.forEach(([fx, fy], i) => {
      const t = ((this.h.elapsed / 900 + i * 0.37) % 1 + 1) % 1;
      const a = Math.sin(Math.PI * Math.min(1, t * 1.6));
      if (t > 0.625 || a <= 0.05) return;
      const x = Math.round(W / 2 + fx * w * k);
      const y = Math.round(cy + fy * h * k);
      const r = 1 + Math.round(a * 2);
      g.fillStyle(0xffe27a, a).fillRect(x - r, y, 2 * r + 1, 1).fillRect(x, y - r, 1, 2 * r + 1);
      g.fillStyle(0xffffff, a).fillRect(x, y, 1, 1);
    });
  }
}
