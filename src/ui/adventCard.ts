import { FONT, FS, LINE } from '../font';
import { sound } from '../audio/sound';
import { iconSprite, ICON_SIZE } from '../art/xmasArt';
import { shopIconSprite } from '../art/shopIconArt';
import { baitById } from '../core/data/baits';
import { ADVENT_DOORS, adventDay } from '../core/christmas/season';
import { doorStates, giftOf, type DoorGift, type DoorResult } from '../core/christmas/advent';
import type { PlayerState } from '../core/inventory';
import { tr, type LineKey } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/** What the card needs from the scene (it never saves or grants by itself). */
export interface AdventStore {
  player(): PlayerState;
  today(): string;
  /** Opens door `n`: the scene grants the gift and saves; null when it cannot be opened. */
  open(n: number): DoorResult | null;
  /** Is today's bait box waiting? */
  boxReady(): boolean;
  /** Closes this card and shows the bait box card. */
  openBox(): void;
}

const itemName = (id: string): string => tr(`xmas.item.${id}` as LineKey);

/** The icon id of a gift (what to draw on an opened door and next to the text). */
export function giftIconId(g: DoorGift): string {
  switch (g.kind) {
    case 'item': return g.id;
    case 'coins': return 'coins';
    case 'worms': return 'worms';
    case 'treats': return 'treats';
    case 'lucky': return 'lucky';
    case 'bait': return `bait:${g.id}`;
  }
}

function giftIcon(g: DoorGift, px: number): HTMLElement {
  const id = giftIconId(g);
  if (id.startsWith('bait:')) {
    const s = shopIconSprite(id.slice(5));
    if (s) return spriteCanvas(s, px);
  }
  return spriteCanvas(iconSprite(id.startsWith('bait:') ? 'coins' : id), px);
}

/** The line that says what a door held. */
export function giftText(g: DoorGift): string {
  switch (g.kind) {
    case 'item': return tr('xmas.advent.gotItem', { item: itemName(g.id) });
    case 'coins': return tr('xmas.advent.coins', { n: g.n });
    case 'worms': return tr('xmas.advent.worms', { n: g.n });
    case 'treats': return tr('xmas.advent.treats', { n: g.n });
    case 'lucky': return tr('xmas.advent.lucky');
    case 'bait': return tr('xmas.advent.bait', { n: g.n, bait: (baitById(g.id)?.name ?? g.id).toLowerCase() });
  }
}

/** The height of the slot under the door grid that holds the status line or the reward banner. */
const BANNER_SLOT_PX = 86;

let styled = false;
function installStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
    @keyframes xmas-pop { 0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,211,90,0.9); } 40% { transform: scale(1.18); box-shadow: 0 0 14px 6px rgba(255,211,90,0.9); } 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,211,90,0); } }
    @keyframes xmas-glow { 0%,100% { box-shadow: 0 0 4px 1px rgba(255,211,90,0.5); } 50% { box-shadow: 0 0 10px 3px rgba(255,211,90,0.9); } }
    @keyframes xmas-spark { 0% { opacity: 0; transform: translateY(0) scale(0.5); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px) scale(1.2); } }
  `;
  document.head.append(s);
}

/** A few gold sparkles that rise from a door when it opens. */
function sparkles(cell: HTMLElement): void {
  for (let i = 0; i < 6; i++) {
    const sp = el('div', `position:absolute;left:${10 + i * 7}px;top:14px;width:4px;height:4px;background:${i % 2 ? COLORS.gold : '#fff8e8'};pointer-events:none;animation:xmas-spark ${700 + i * 90}ms ease-out ${i * 40}ms forwards`);
    cell.append(sp);
    setTimeout(() => sp.remove(), 1400);
  }
}

/**
 * The advent calendar card (slice 48): 24 little doors, six to a row. Doors up to today's date can be opened (missed days wait for the player);
 * opened doors show their gift. The bait box stays reachable from here: a button under the grid.
 */
export function showAdventCard(store: AdventStore, onClose: () => void): PanelHandle {
  installStyles();
  /** What the last opened door held (shown under the grid until the card closes). */
  let last: DoorResult | null = null;
  let popped = -1;
  const panel: PanelHandle = openPanel(
    () => tr('xmas.advent.title'),
    (body) => {
      const today = store.today();
      const p = store.player();
      const states = doorStates(p, today);
      const ready = states.filter((s) => s === 'ready').length;
      const opened = states.filter((s) => s === 'opened').length;
      body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};margin-bottom:8px`, tr('xmas.advent.intro')));
      const grid = el('div', 'display:grid;grid-template-columns:repeat(6,1fr);gap:5px');
      states.forEach((st, i) => {
        const n = i + 1;
        const cell = el(
          'button',
          [
            'position:relative',
            'box-sizing:border-box',
            'height:44px',
            'padding:0',
            'display:flex',
            'flex-direction:column',
            'align-items:center',
            'justify-content:center',
            'gap:1px',
            `font:${FS.body}px/1 ${FONT}`,
            `background:${st === 'opened' ? COLORS.wood : st === 'ready' ? '#7a4a28' : '#2a1a12'}`,
            `border:3px solid ${st === 'ready' ? COLORS.gold : st === 'opened' ? COLORS.border : COLORS.woodLight}`,
            `color:${st === 'locked' ? COLORS.dim : COLORS.text}`,
            'cursor:pointer',
            st === 'ready' ? 'animation:xmas-glow 1.6s ease-in-out infinite' : '',
            popped === n ? 'animation:xmas-pop 700ms ease-out' : '',
          ].join(';'),
        );
        cell.type = 'button';
        cell.setAttribute('aria-label', tr('xmas.advent.door', { n }));
        if (st === 'opened') {
          const g = giftOf(n);
          if (g) cell.append(giftIcon(g, ICON_SIZE * 2));
          cell.append(el('div', `font-size:${FS.tiny}px;line-height:1;color:${COLORS.cream}`, String(n)));
        } else {
          cell.append(el('div', '', String(n)));
          if (st === 'ready') cell.append(el('div', `width:6px;height:6px;background:${COLORS.gold}`));
        }
        cell.addEventListener('click', () => {
          if (st !== 'ready') {
            if (st === 'locked') sound.play('tap');
            return;
          }
          const r = store.open(n);
          if (!r) return;
          sound.play('sparkle');
          setTimeout(() => sound.play('clink'), 160);
          last = r;
          popped = n;
          panel.refresh();
        });
        if (popped === n) sparkles(cell); // the door that was just opened

        grid.append(cell);
      });
      popped = -1;
      body.append(grid);
      // What the last door held.
      // A fixed-height slot, so the grid above never moves when the banner replaces the status line.
      const slot = el('div', `box-sizing:border-box;height:${BANNER_SLOT_PX}px;margin-top:4px;display:flex;flex-direction:column;justify-content:center`);
      if (last) {
        const row = el('div', `box-sizing:border-box;height:100%;display:flex;align-items:center;gap:8px;padding:4px 6px;border:2px solid ${COLORS.gold};background:#2a1a12;overflow:hidden`);
        row.append(giftIcon(last.gift, 40));
        const col = el('div', 'flex:1;min-width:0');
        col.append(el('div', `font-size:${FS.body}px;line-height:1;color:${COLORS.gold}`, last.repeat && last.gift.kind === 'coins' ? tr('xmas.advent.coins', { n: last.gift.n }) : giftText(last.gift)));
        if (last.gift.kind === 'item') col.append(el('div', `font-size:${FS.small}px;line-height:1.1;margin-top:2px;color:${COLORS.cream}`, tr('xmas.advent.wornShort')));
        row.append(col);
        slot.append(row);
      } else {
        slot.append(
          el(
            'div',
            `font-size:${FS.body}px;line-height:${LINE};color:${ready > 0 ? COLORS.gold : COLORS.cream}`,
            ready > 0 ? tr('xmas.advent.ready', { n: ready }) : opened >= ADVENT_DOORS ? tr('xmas.advent.allDone') : adventDay(today) > 0 ? tr('xmas.advent.allOpen') : '',
          ),
        );
      }
      body.append(slot);
      const col = el('div', 'display:flex;flex-direction:column;gap:6px;margin-top:8px');
      col.append(
        store.boxReady()
          ? woodButton(tr('xmas.advent.boxReady'), () => store.openBox(), { variant: ready > 0 ? 'wood' : 'gold' })
          : el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.dim}`, tr('xmas.advent.boxDone')),
        woodButton(tr('xmas.advent.close'), () => panel.close(), { variant: 'wood' }),
      );
      body.append(col);
    },
    onClose,
  );
  return panel;
}
