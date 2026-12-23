import { fishIconSprite } from '../art/fishArt';
import { findSprite } from '../art/findArt';
import { MAX_PLAYERS, NAME_MAX, ROUND_CHOICES, cleanNames, type Placing, type TableMemory } from '../core/party/contest';
import type { CreatureKind, Turn } from '../core/party/iceRace';
import { FONT, FS, LINE } from '../font';
import { fillText, tr, trList } from '../i18n';
import { fishCanvas } from './logPanel';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';

/** The cards of the table contest (slice 65): who plays, whose turn it is, what a turn brought and who won. */
const text = (size: number, color: string, content: string, css = ''): HTMLElement => el('div', `font-size:${size}px;line-height:${LINE};color:${color};${css}`, content);
const CENTRE = 'text-align:center;overflow-wrap:anywhere';

function button(label: string, onClick: () => void, wood = false): HTMLButtonElement {
  const b = woodButton(label, onClick, wood ? { variant: 'wood' } : {});
  b.style.width = '100%';
  b.style.marginTop = '8px';
  return b;
}

/** Closes the card, then goes on: the next card opens only after this one has gone. */
const then = (panel: () => PanelHandle, go: () => void) => () => {
  panel().close();
  go();
};

export interface SetupChoice {
  names: string[];
  rounds: number;
  guest: boolean;
}

export function showSetupCard(memory: TableMemory, firstName: string, onStart: (c: SetupChoice) => void, onBack: (c: SetupChoice) => void): PanelHandle {
  const names = memory.names.length > 0 ? [...memory.names] : [firstName, ''];
  let { rounds, guest } = memory;
  let left = false;
  const leave = (go: () => void) => {
    left = true;
    panel.close();
    go();
  };
  const panel: PanelHandle = openPanel(
    tr('table.title'),
    (body, _pinned, footer) => {
      body.append(text(FS.small, COLORS.cream, tr('table.intro')));
      if (memory.best) body.append(text(FS.small, COLORS.gold, tr('table.record', { name: memory.best.name, n: memory.best.points }), 'margin-top:4px'));
      body.append(text(FS.body, COLORS.gold, tr('table.players'), 'margin-top:8px'));
      names.forEach((name, i) => {
        const row = el('div', 'display:flex;gap:6px;margin-top:4px');
        const input = el('input', `flex:1;min-width:0;box-sizing:border-box;padding:7px 8px;font:${FS.body}px/${LINE} ${FONT};color:#3a2318;background:#f3e3bf;border:2px solid #84582f;border-radius:0;outline:none`);
        input.value = name;
        input.maxLength = NAME_MAX;
        input.placeholder = tr('table.namePh', { n: i + 1 });
        input.setAttribute('aria-label', tr('table.namePh', { n: i + 1 }));
        input.autocomplete = 'off';
        input.addEventListener('input', () => {
          names[i] = input.value;
          start.disabled = cleanNames(names).length === 0;
        });
        row.append(input);
        if (names.length > 1) {
          const x = woodButton('X', () => {
            names.splice(i, 1);
            panel.refresh();
          }, { variant: 'wood', small: true });
          x.setAttribute('aria-label', tr('table.remove', { name: name || `${i + 1}` }));
          row.append(x);
        }
        body.append(row);
      });
      if (names.length < MAX_PLAYERS) body.append(button(tr('table.add'), () => {
        names.push('');
        panel.refresh();
      }, true));
      const r = el('div', 'display:flex;gap:6px;align-items:center;margin-top:10px');
      r.append(text(FS.body, COLORS.text, tr('table.rounds'), 'flex:1'));
      for (const n of ROUND_CHOICES) {
        const b = woodButton(String(n), () => {
          rounds = n;
          panel.refresh();
        }, { variant: 'wood', small: true });
        b.setAttribute('aria-pressed', String(n === rounds));
        if (n === rounds) b.style.cssText += `;color:${COLORS.gold};outline:2px solid ${COLORS.gold}`;
        r.append(b);
      }
      body.append(r);
      body.append(button(tr('table.guestAsk', { v: tr(guest ? 'table.on' : 'table.off') }), () => {
        guest = !guest;
        panel.refresh();
      }, true));
      const start = button(tr('table.start'), () => leave(() => onStart({ names: cleanNames(names), rounds, guest })));
      start.disabled = cleanNames(names).length === 0;
      footer.append(start);
    },
    () => {
      if (!left) onBack({ names: cleanNames(names), rounds, guest }); // a stray tap outside the card must not lose the names
    },
  );
  return panel;
}

/** "Pass the phone to": it waits for a tap, so nobody's time runs while the phone goes round. */
export function showPassCard(o: { name: string; round: number; rounds: number; solo: boolean; rules: boolean }, onReady: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    o.rounds > 1 ? tr('table.round', { n: o.round, max: o.rounds }) : tr('table.title'),
    (body) => {
      body.append(text(FS.body, COLORS.cream, tr(o.solo ? 'table.solo' : 'table.pass'), CENTRE), text(FS.title, COLORS.gold, o.name, `${CENTRE};margin:4px 0 8px`));
      if (o.rules) for (const l of trList('table.how')) body.append(text(FS.small, COLORS.text, l, 'padding:5px 0;border-top:1px solid #5c3a22'));
      body.append(button(tr('table.ready'), then(() => panel, onReady)));
    },
    () => undefined,
    false,
  );
  return panel;
}

const ORDER: readonly CreatureKind[] = ['carp', 'catfish', 'pike', 'zander', 'bream', 'perch', 'roach', 'bleak', 'boot'];

export function showTurnCard(o: { name: string; turn: Turn; record: boolean; companion: string; last: boolean }, onNext: () => void): PanelHandle {
  const { turn } = o;
  const tier = turn.score < 60 ? 0 : turn.score < 300 ? 1 : turn.score < 550 ? 2 : 3;
  const lines = trList(`table.say${tier}` as 'table.say0');
  const say = lines[(turn.score + turn.stolen) % lines.length];
  const panel: PanelHandle = openPanel(
    o.name,
    (body) => {
      body.append(text(FS.title, COLORS.gold, tr('table.pts', { n: turn.score }), CENTRE));
      if (o.record) body.append(text(FS.body, COLORS.gold, tr('table.newRecord'), CENTRE));
      const got = ORDER.filter((k) => turn.caught[k]);
      if (got.length === 0) body.append(text(FS.body, COLORS.cream, tr('table.nothing'), CENTRE));
      else {
        const grid = el('div', 'display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;margin:8px 0');
        for (const k of got) {
          const cell = el('div', 'display:flex;align-items:center;gap:5px');
          cell.append(fishCanvas(k === 'boot' ? findSprite('boot') : fishIconSprite(k), 40, 2), text(FS.body, COLORS.text, `x${turn.caught[k]}`));
          grid.append(cell);
        }
        body.append(grid, text(FS.small, COLORS.cream, tr('table.bestTrip', { n: turn.bestTrip }), CENTRE));
      }
      body.append(text(FS.small, COLORS.text, `${o.companion}: ${say}`, `${CENTRE};margin-top:6px`));
      body.append(button(tr(o.last ? 'table.results' : 'table.next'), then(() => panel, onNext)));
    },
    () => undefined,
    false,
  );
  return panel;
}

export function showStandings(o: { rows: readonly Placing[]; task: string }, go: { again(): void; change(): void; back(): void }): PanelHandle {
  const winners = o.rows.filter((r) => r.place === 1);
  const people = o.rows.filter((r) => !r.guest);
  const loser = people.at(-1)!;
  const panel: PanelHandle = openPanel(
    tr('table.results'),
    (body) => {
      body.append(text(FS.heading, COLORS.gold, winners.length > 1 ? tr('table.tie', { names: winners.map((w) => w.name).join(', ') }) : tr('table.winner', { name: winners[0].name }), CENTRE));
      if (winners.length === 1 && winners[0].guest) body.append(text(FS.small, COLORS.cream, tr('table.guestWon'), CENTRE));
      const box = el('div', 'margin:8px 0');
      for (const r of o.rows) {
        const color = r.place === 1 ? COLORS.gold : COLORS.text;
        const row = el('div', `display:flex;gap:8px;padding:5px 0;border-top:1px solid ${COLORS.woodLight}`);
        row.append(text(FS.body, color, `${r.place}.`, 'flex:none;width:22px'), text(FS.body, color, r.name, 'flex:1;min-width:0;overflow-wrap:anywhere'), text(FS.body, color, String(r.total), 'flex:none'));
        box.append(row);
      }
      body.append(box);
      // The last of the people has a task, unless they share the first place or play alone.
      if (people.length > 1 && loser.place > 1) body.append(text(FS.small, COLORS.cream, tr('table.lastPlace', { name: loser.name }), CENTRE), text(FS.body, COLORS.gold, fillText(o.task), CENTRE));
      body.append(button(tr('table.again'), then(() => panel, go.again)), button(tr('table.change'), then(() => panel, go.change), true), button(tr('table.back'), then(() => panel, go.back), true));
    },
    () => undefined,
    false,
  );
  return panel;
}

export function showPauseCard(onResume: () => void, onQuit: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    tr('table.paused'),
    (body) => body.append(button(tr('table.resume'), then(() => panel, onResume)), button(tr('table.quit'), then(() => panel, onQuit), true)),
    () => undefined,
    false,
  );
  return panel;
}
