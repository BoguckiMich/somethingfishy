import { ribbonSprite } from '../art/ribbonArt';
import { fishIconSprite } from '../art/fishArt';
import { derbyHours, derbyOpen, standings, weekendOf, type DerbyResult, type Standing } from '../core/derby';
import { speciesById } from '../core/data/fish';
import type { PlayerState, } from '../core/inventory';
import { FS, LINE } from '../font';
import { language, tr, trList } from '../i18n';
import { PL_SPECIES } from '../i18n/pl/nouns';
import { fishCanvas } from './logPanel';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/** The weekend derby's pieces of UI (slice 62b): the notice board card (standings, ribbons) and the results card. */
export const derbyFish = (id: string): string => (language() === 'pl' ? (PL_SPECIES[id]?.nom ?? id) : (speciesById(id)?.name ?? id));
export const derbyWeight = (g: number): string => (g >= 1000 ? `${(g / 1000).toFixed(2)} kg` : `${g} g`);
const dayText = (date: string): string => date.split('-').reverse().join('.');

const line = (size: number, color: string, content: string, css = ''): HTMLElement => el('div', `font-size:${size}px;line-height:${LINE};color:${color};${css}`, content);

/** One row per angler, heaviest first, hers in gold. */
function table(rows: readonly Standing[], about: boolean): HTMLElement {
  const box = el('div', 'margin-top:4px');
  rows.forEach((r, i) => {
    const you = r.who === 'you';
    const row = el('div', `display:flex;gap:6px;align-items:baseline;padding:3px 0;border-top:1px solid ${COLORS.woodLight}`);
    const name = el('div', 'flex:1;min-width:0');
    name.append(line(FS.small, you ? COLORS.gold : COLORS.text, you ? tr('derby.you') : tr(`derby.name.${r.who}` as 'derby.name.zenon')));
    if (about && !you) name.append(line(FS.small, COLORS.dim, tr(`derby.about.${r.who}` as 'derby.about.zenon')));
    row.append(
      line(FS.small, you ? COLORS.gold : COLORS.cream, `${i + 1}.`, 'flex:none;width:18px'),
      name,
      line(FS.small, r.best ? (you ? COLORS.gold : COLORS.cream) : COLORS.dim, r.best ? derbyWeight(r.best.weightG) : tr('derby.none'), 'flex:none'),
    );
    box.append(row);
  });
  return box;
}

/** The player's own fold choice for the ribbons list this session. */
let ribbonsOpen = false;

/** The card on the notice board's quest tab: this weekend's derby, and the ribbons kept. Null when there is neither. */
export function derbyCard(p: PlayerState, today: string, hour: number, refresh: () => void): HTMLElement | null {
  const d = p.derby && !p.derby.done && weekendOf(today) === p.derby.week ? p.derby : undefined;
  const ribbons = p.ribbons ?? [];
  if (!d && ribbons.length === 0) return null;
  const card = el('div', `margin:12px 0 2px;padding:8px 10px;box-sizing:border-box;border:2px solid ${COLORS.border};background:${COLORS.outline}`);
  if (d) {
    const head = el('div', 'display:flex;align-items:center;gap:8px');
    head.append(line(FS.body, COLORS.gold, tr('derby.title'), 'flex:1;min-width:0'), fishCanvas(fishIconSprite(d.speciesId), 36, 2));
    card.append(head, line(FS.small, COLORS.text, tr('derby.rules', { fish: derbyFish(d.speciesId).toLowerCase() })));
    const open = derbyOpen(d.week, today, hour);
    if (!d.best || !open) card.append(line(FS.small, COLORS.cream, open ? tr('derby.enter') : tr('derby.closed'), 'margin-top:2px'));
    card.append(table(standings(d, derbyHours(d.week, today, hour)), true));
  }
  if (ribbons.length > 0) {
    const b = woodButton(tr('derby.ribbons', { n: ribbons.length }), () => {
      ribbonsOpen = !ribbonsOpen;
      refresh();
    }, { variant: 'wood', small: true });
    b.style.cssText += ';width:100%;margin-top:6px';
    card.append(b);
    if (ribbonsOpen) {
      const places = trList('derby.places');
      for (const r of [...ribbons].reverse()) {
        const row = el('div', 'display:flex;align-items:center;gap:8px;padding:4px 0');
        row.append(spriteCanvas(ribbonSprite(r.place), 22), line(FS.small, COLORS.cream, `${places[r.place - 1]} ${derbyFish(r.speciesId)} · ${dayText(r.week)}`, 'flex:1;min-width:0'));
        card.append(row);
      }
    }
  }
  return card;
}

/** The results, shown once: her placing, the table, the ribbon and coins, and a word from Pajkel. */
export function showDerbyResult(r: DerbyResult, companion: string, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    tr('derby.results'),
    (body) => {
      const pic = el('div', 'display:flex;justify-content:center;align-items:center;gap:14px;padding:4px 0 6px');
      pic.append(spriteCanvas(ribbonSprite(r.place), 55), fishCanvas(fishIconSprite(r.speciesId), 64, 4));
      body.append(pic);
      body.append(line(FS.body, COLORS.gold, trList('derby.placed')[r.place - 1], 'text-align:center'));
      body.append(line(FS.small, COLORS.text, derbyFish(r.speciesId), 'text-align:center'));
      body.append(table(r.rows, false));
      body.append(line(FS.body, COLORS.gold, tr('derby.prize', { n: r.coins }), 'text-align:center;margin-top:8px'));
      body.append(line(FS.small, COLORS.text, `${companion}: ${trList('derby.pajkel')[r.place - 1]}`, 'text-align:center;margin-top:6px'));
      const row = el('div', 'display:flex;flex-direction:column;margin-top:10px');
      row.append(woodButton(tr('derby.ok'), () => panel.close()));
      body.append(row);
    },
    onClose,
  );
  return panel;
}
