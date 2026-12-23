import { sound } from '../audio/sound';
import { FS, LINE } from '../font';
import type { BottleContents } from '../core/moments/moments';
import type { ChapterCard } from '../core/data/story';
import { fillText, tx } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';

/**
 * The wood card for a message in a bottle: the note, and, when there were any, the worms tucked
 * inside. Like the bait-box card it is only a view; the scene already granted the worms.
 */
export function showBottleCard(contents: BottleContents, onClose: () => void, title = tx('Bottle note')): PanelHandle {
  sound.play('page'); // slice 52: paper rustling as the card opens
  const panel: PanelHandle = openPanel(
    title,
    (body) => {
      body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text};padding:4px 0 6px`, keepSignature(contents.text)));
      if (contents.worms > 0) {
        body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold};margin-top:6px`, tx('A few worms were tucked inside (+{0})', contents.worms)));
      }
      const col = el('div', 'display:flex;flex-direction:column;gap:8px;margin-top:12px');
      col.append(woodButton(tx('Close'), () => panel.close()));
      body.append(col);
    },
    onClose,
  );
  return panel;
}

/** Keeps a bottle's signature (" - W.") on the line of the last words: the spaces around it do not break. */
export const keepSignature = (text: string): string => text.replace(/\s(—)\s(\S+)$/, ' $1 $2');

/** A chapter card (River bend R1, R2, R6): like the story card, but with `tagLast` the last line is a small wooden gate tag on a string. */
export function showChapterCard(card: ChapterCard, onClose: () => void): PanelHandle {
  sound.play('page'); // slice 52: paper rustling as the card opens
  const panel: PanelHandle = openPanel(
    fillText(card.title),
    (body) => {
      // The lines from `plate.from` on are one rusty sign or one folded note (the quarry's O2 and O7).
      const plateFrom = card.plate?.from ?? card.lines.length;
      let plate: HTMLElement | null = null;
      card.lines.forEach((raw, i) => {
        const t = fillText(raw);
        if (card.plate && i >= plateFrom) {
          if (!plate) {
            const rust = card.plate.look === 'rust';
            plate = el(
              'div',
              `margin:8px 4px 2px;padding:8px 6px;border:3px solid ${COLORS.outline};border-radius:2px;background:${rust ? '#8a4a2e' : '#f3e3bf'};color:${rust ? '#f3d9a8' : '#241a2e'};font-size:${FS.body}px;line-height:${LINE};letter-spacing:0px;text-align:${rust ? 'center' : 'left'};transform:rotate(${rust ? -1.5 : 1}deg);box-shadow:${rust ? 'inset 0 0 0 2px #6b3a2a, ' : ''}0 2px 0 ${COLORS.outline}`,
            );
            body.append(plate);
          }
          plate.append(el('div', 'padding:1px 0', t));
        } else if (card.tagLast && i === card.lines.length - 1) {
          const tag = el(
            'div',
            `display:inline-block;margin:6px 0 2px 8px;padding:6px 12px;border:3px solid ${COLORS.outline};border-radius:3px;background:#f3e3bf;color:#241a2e;font-weight:bold;font-size:${FS.body}px;line-height:${LINE};letter-spacing:1px;transform:rotate(-2deg);box-shadow:0 2px 0 ${COLORS.outline}`,
            t,
          );
          const wrap = el('div', '');
          wrap.append(tag);
          body.append(wrap);
        } else body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text};padding:2px 0`, t));
      });
      const col = el('div', 'display:flex;flex-direction:column;gap:8px;margin-top:12px');
      col.append(woodButton(tx('Close'), () => panel.close()));
      body.append(col);
    },
    onClose,
  );
  return panel;
}

/** A small story card: a title and a few short lines (the Pale One bonus beat). Like the others it is only a view. */
export function showStoryCard(title: string, lines: readonly string[], onClose: () => void, picture?: HTMLElement): PanelHandle {
  sound.play('page'); // slice 52: paper rustling as the card opens
  const panel: PanelHandle = openPanel(
    title,
    (body) => {
      // An optional small picture above the lines (the Pale Scale on the finale's gift card, slice 51f).
      if (picture) {
        const frame = el('div', 'display:flex;justify-content:center;padding:6px 0 8px');
        frame.append(picture);
        body.append(frame);
      }
      for (const t of lines) body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text};padding:2px 0`, t));
      const col = el('div', 'display:flex;flex-direction:column;gap:8px;margin-top:12px');
      col.append(woodButton(tx('Close'), () => panel.close()));
      body.append(col);
    },
    onClose,
  );
  return panel;
}
