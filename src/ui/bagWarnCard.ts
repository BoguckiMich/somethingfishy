import { FS, LINE } from '../font';
import { EN, tr } from '../i18n/en';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';

/**
 * The bag is full and she presses to cast (slice 36): a small card, same look as the catch-time "Bag is full" card. "Sell at the shop" is
 * the gold button (it opens the shop on its sell list), "Fish anyway" is wood (the next press casts). A tap outside (or the X) closes it without casting; `onClose` runs on every close, before the chosen action.
 */
export function showBagWarnCard(onSell: () => void, onFishAnyway: () => void, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    tr(EN.bagWarnTitle),
    (body) => {
      body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};margin-bottom:10px`, tr(EN.bagWarnText)));
      const col = el('div', 'display:flex;flex-direction:column;gap:8px');
      col.append(
        woodButton(tr(EN.bagWarnSell), () => {
          panel.close();
          onSell();
        }),
        woodButton(tr(EN.bagWarnAnyway), () => {
          panel.close();
          onFishAnyway();
        }, { variant: 'wood' }),
      );
      body.append(col);
    },
    onClose,
  );
  return panel;
}
