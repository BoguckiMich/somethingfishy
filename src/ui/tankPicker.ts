import { fishSizeClass, fishSprite } from '../art/fishArt';
import { speciesById } from '../core/data/fish';
import { TANK_START_FISH } from '../core/data/garden';
import { tankFishIn } from '../core/garden';
import type { PlayerState } from '../core/inventory';
import { FS, LINE } from '../font';
import { tr } from '../i18n';
import { fishBoxCanvas } from './logPanel';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';

/**
 * The tank's pick card (slice 49): the small fish in her bag (roach, rudd, bleak) as rows; she taps two and presses "Put them in". `done` gets
 * the two bag indexes, and is not called when she closes the card. The card only reads the bag once: the glasshouse stops the lake's own
 * changes while it is open, and the core checks the picks again when it moves the fish.
 */
export function openTankPicker(player: PlayerState, done: (bagIndexes: number[]) => void, onClose: () => void): PanelHandle {
  const rows = tankFishIn(player);
  const picked = new Set<number>();
  const panel: PanelHandle = openPanel(
    tr('garden.pickTitle'),
    (body, pinned) => {
      pinned.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};margin:0 0 6px`, tr('garden.pickHint')));
      for (const i of rows) {
        const f = player.bag[i];
        const on = picked.has(i);
        const row = el(
          'div',
          `display:flex;align-items:center;gap:8px;padding:5px 4px;border-bottom:1px solid ${COLORS.woodLight};cursor:pointer;background:${on ? COLORS.woodLight : 'transparent'};box-shadow:${on ? `inset 3px 0 ${COLORS.gold}` : 'none'}`,
        );
        row.setAttribute('role', 'button');
        row.dataset.bagIndex = String(i);
        const info = el('div', `flex:1;min-width:0;font-size:${FS.body}px;line-height:${LINE}`);
        info.append(el('div', `color:${on ? COLORS.gold : COLORS.text}`, speciesById(f.speciesId)?.name ?? f.speciesId), el('div', `font-size:${FS.small}px;color:${COLORS.cream}`, `${f.lengthCm} cm`));
        row.append(fishBoxCanvas(fishSprite(f.speciesId, fishSizeClass(f.speciesId, f.lengthCm)), 32), info);
        row.addEventListener('click', () => {
          if (picked.has(i)) picked.delete(i);
          else if (picked.size < TANK_START_FISH) picked.add(i);
          panel.refresh();
        });
        body.append(row);
      }
      const go = woodButton(tr('garden.pickGo'), () => {
        panel.close();
        done([...picked]);
      }, picked.size === TANK_START_FISH ? {} : { disabledReason: tr('garden.pickCount', { n: picked.size }) });
      go.dataset.pickGo = '1';
      pinned.append(go);
    },
    onClose,
  );
  return panel;
}
