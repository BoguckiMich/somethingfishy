import { findSilhouette, findSprite } from '../art/findArt';
import { findDef, FINDS, treasureCount, type FindId } from '../core/morningFind';
import type { PlayerState } from '../core/inventory';
import { FS, LINE } from '../font';
import { tr, type Key } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/**
 * Bestia's finds as DOM cards (slice 62a): the card for the thing she just brought, and the shelf of everything so far. The shelf is also a
 * button on the Log's Sticks tab; the scene registers how to open it in `shelfHook`, so the log knows nothing about finds.
 */
export const shelfHook: { get: (() => { player: PlayerState; open: () => void }) | null } = { get: null };

const text = (key: string, params?: Record<string, string | number>): string => tr(key as Key & Parameters<typeof tr>[0], params);
const line = (size: number, color: string, content: string, css = ''): HTMLElement => el('div', `font-size:${size}px;line-height:${LINE};color:${color};${css}`, content);
const dayText = (date: string): string => date.split('-').reverse().join('.');

/** The shelf button for the Sticks tab, or null when the game has not registered one. */
export function shelfButton(): HTMLElement | null {
  const hook = shelfHook.get?.();
  if (!hook) return null;
  const b = woodButton(tr('find.shelfButton', { n: treasureCount(hook.player), m: FINDS.length }), hook.open, { variant: 'wood' });
  b.style.width = '100%';
  b.style.margin = '2px 0 6px';
  return b;
}

/** The card for the thing she brought: its picture, a word about it, what it is worth, and the way to the shelf. */
export function showFindCard(id: FindId, first: boolean, player: PlayerState, companion: string, openShelf: () => void, onClose: () => void): PanelHandle {
  const def = findDef(id)!;
  const panel: PanelHandle = openPanel(
    tr('find.title'),
    (body) => {
      const pic = el('div', 'display:flex;justify-content:center;padding:6px 0 8px');
      const s = findSprite(id);
      pic.append(spriteCanvas(s, s.width * 7));
      body.append(pic);
      body.append(line(FS.body, COLORS.gold, text(`find.${id}.name`), 'text-align:center'));
      const said = text(`find.${id}.line`);
      body.append(line(FS.body, COLORS.text, def.by === 'paj' ? `${companion}: ${said}` : said, `text-align:center;margin-top:6px;${def.by === 'paj' ? '' : 'font-style:italic;font-synthesis:style'}`));
      const reward = def.coins ? tr('find.coins', { n: def.coins }) : def.worms ? tr('find.worms', { n: def.worms }) : '';
      if (reward) body.append(line(FS.body, COLORS.gold, reward, 'text-align:center;margin-top:6px'));
      body.append(line(FS.small, COLORS.cream, first ? tr('find.new') : tr('find.again'), 'text-align:center;margin-top:6px'));
      const row = el('div', 'display:flex;flex-direction:column;gap:6px;margin-top:10px');
      row.append(
        woodButton(tr('find.keep'), () => panel.close()),
        woodButton(tr('find.shelfButton', { n: treasureCount(player), m: FINDS.length }), () => {
          panel.close();
          openShelf();
        }, { variant: 'wood' }),
      );
      body.append(row);
    },
    onClose,
  );
  return panel;
}

/** The shelf: every find in a grid, found ones with the date first taken, the rest as silhouettes. */
export function showShelf(player: PlayerState, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    tr('find.shelf'),
    (body) => {
      body.append(line(FS.small, COLORS.cream, tr('find.shelfNote'), 'margin-bottom:6px'));
      const grid = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px');
      for (const f of FINDS) {
        const date = player.treasures?.[f.id];
        const tile = el('div', `display:flex;flex-direction:column;align-items:center;padding:6px 2px;text-align:center;border:2px solid ${COLORS.woodLight};background:${COLORS.outline}`);
        const pic = el('div', 'height:36px;display:flex;align-items:center;justify-content:center');
        const s = date ? findSprite(f.id) : findSilhouette(f.id);
        pic.append(spriteCanvas(s, s.width * 3));
        tile.append(pic, line(FS.small, date ? COLORS.text : COLORS.dim, date ? text(`find.${f.id}.name`) : '???'));
        if (date) tile.append(line(FS.small, COLORS.cream, dayText(date)));
        grid.append(tile);
      }
      body.append(grid);
      const close = el('div', 'margin-top:10px');
      close.append(woodButton(tr('find.close'), () => panel.close(), { variant: 'wood' }));
      body.append(close);
    },
    onClose,
    true,
    () => `${treasureCount(player)}/${FINDS.length}`,
  );
  return panel;
}
