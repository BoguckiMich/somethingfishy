import { tx } from '../i18n';
import { FONT, FS, LINE } from '../font';
import { fossilIconSprite } from '../art/fossilArt';
import type { FossilDef } from '../core/data/fossils';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/** The picture box of a fossil: its 16 x 16 icon at 6x on a wood card, like the fish card's picture. */
export function fossilPicture(id: string, px = 128, found = true): HTMLElement {
  const art = el('div', `box-sizing:border-box;width:100%;height:${px + 16}px;display:flex;align-items:center;justify-content:center;background:${COLORS.woodLight}`);
  art.className = 'rb-box';
  const pic = spriteCanvas(fossilIconSprite(id), px);
  if (!found) pic.style.filter = 'brightness(0) opacity(0.45)';
  art.append(pic);
  return art;
}

/** What a tapped glint gave: a fossil (with how many she has), or, when all are found, a few coins. */
export interface FossilCardInfo {
  fossil: FossilDef | null;
  coins: number;
  have: number;
  total: number;
}

/**
 * The "Fossil found!" card (slice 35d), in the style of the bottle and trophy cards: the picture, the name, its one-line fact and the count.
 * Only a view: the scene has already added the fossil (or the coins).
 */
export function showFossilCard(info: FossilCardInfo, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    info.fossil ? tx('Fossil found!') : tx('Another glint!'),
    (body) => {
      const col = el('div', 'display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center');
      if (info.fossil) {
        col.append(
          fossilPicture(info.fossil.id),
          el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.gold}`, info.fossil.name),
          el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, info.fossil.fact),
          el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, tx('Fossils {0}/{1}', info.have, info.total)),
        );
      } else {
        col.append(
          el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, tx('Only pebbles this time, and a few coins under them.')),
          el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.gold}`, tx('+{0} coins', info.coins)),
          el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, tx('Fossils {0}/{1}, all found', info.have, info.total)),
        );
      }
      const close = woodButton(tx('Close'), () => panel.close());
      close.style.cssText += ';width:100%;margin-top:4px';
      col.append(close);
      body.append(col);
    },
    onClose,
  );
  return panel;
}
