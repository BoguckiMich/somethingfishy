import { FS, LINE } from '../font';
import { ICON_SIZE, iconSprite } from '../art/xmasArt';
import { ADVENT_ITEM_IDS, XMAS_TARGETS, itemsOf, type XmasTarget } from '../core/christmas/items';
import { christmasOf, isOwned, isWorn } from '../core/christmas/state';
import type { PlayerState } from '../core/inventory';
import { tr, type LineKey } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/** What the card needs from the scene (it never saves by itself). */
export interface WardrobeStore {
  player(): PlayerState;
  /** Wears or takes off an owned item (the scene saves and re-dresses everybody). */
  setWorn(id: string, on: boolean): void;
}

/**
 * The wardrobe (slice 48): a row group for each of the three characters, the car and the camp; every owned item is a toggle (on / off), kept for
 * good. An advent item not owned yet shows as a dim "?" (so the player sees there is more to find); the party hats stay hidden until the birthday gives one.
 */
export function showWardrobeCard(store: WardrobeStore, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    () => tr('xmas.wardrobe.title'),
    (body) => {
      const p = store.player();
      if (christmasOf(p).owned.length === 0) {
        body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};padding:4px 0 8px`, tr('xmas.wardrobe.empty')));
        body.append(woodButton(tr('xmas.wardrobe.close'), () => panel.close(), { variant: 'wood' }));
        return;
      }
      body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};margin-bottom:4px`, tr('xmas.wardrobe.intro')));
      for (const target of XMAS_TARGETS) {
        const items = itemsOf(target as XmasTarget).filter((it) => isOwned(p, it.id) || ADVENT_ITEM_IDS.includes(it.id));
        if (items.length === 0) continue;
        body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold};margin:10px 0 4px;border-bottom:2px solid ${COLORS.woodLight};padding-bottom:3px`, tr(`xmas.who.${target}` as LineKey)));
        for (const it of items) {
          const owned = isOwned(p, it.id);
          const on = isWorn(p, it.id);
          const row = el('div', `display:flex;align-items:center;gap:8px;margin-top:6px;${owned ? '' : 'opacity:0.45'}`);
          const icon = owned ? spriteCanvas(iconSprite(it.id), ICON_SIZE * 2) : el('div', `width:${ICON_SIZE * 2}px;height:${ICON_SIZE * 2}px;display:flex;align-items:center;justify-content:center;font-size:${FS.heading}px;color:${COLORS.dim}`, tr('xmas.wardrobe.unknown'));
          row.append(icon);
          row.append(el('div', `flex:1;min-width:0;font-size:${FS.body}px;line-height:${LINE};color:${owned ? COLORS.text : COLORS.dim}`, owned ? tr(`xmas.item.${it.id}` as LineKey) : tr('xmas.wardrobe.unknown')));
          if (owned) {
            const b = woodButton(on ? tr('xmas.wardrobe.on') : tr('xmas.wardrobe.off'), () => {
              store.setWorn(it.id, !on);
              panel.refresh();
            }, { variant: on ? 'gold' : 'wood', small: true });
            b.style.minWidth = '88px';
            b.style.minHeight = '44px';
            row.append(b);
          }
          body.append(row);
        }
      }
      body.append(el('div', 'height:10px'));
      body.append(woodButton(tr('xmas.wardrobe.close'), () => panel.close(), { variant: 'wood' }));
    },
    onClose,
  );
  return panel;
}
