/**
 * The "lake didn't load" card (slice 38): a plain DOM card in the panel style, shown only when the game fails
 * to start. It needs nothing from Phaser, so it still works when the game never came up.
 */
import { tx } from '../i18n';
import { FONT, FS, LINE } from '../font';
import { buildDiagnosticText, copyText } from '../errorLog';
import { COLORS, el, woodButton } from './panel';
import { installFrameStyles } from './frames';

let shown = false;

export function showBootError(): void {
  if (shown || typeof document === 'undefined') return;
  shown = true;
  installFrameStyles();
  const root = el(
    'div',
    `position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:12px;background:${COLORS.backdrop};font-family:${FONT};color:${COLORS.text}`,
  );
  root.id = 'boot-error';
  const card = el('div', 'width:100%;max-width:340px;padding:10px 12px 12px');
  card.className = 'rb-panel';
  card.append(
    el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.gold};margin-bottom:6px`, tx("The lake didn't load.")),
    el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.cream};margin-bottom:10px`, tx('Something went wrong while starting the game. Your save is safe. Try again, and if it keeps happening, copy the diagnostic log and send the details to the developer.')),
  );
  const status = el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold};min-height:${FS.body * LINE}px;margin-top:6px`);
  const row = el('div', 'display:flex;gap:8px');
  const retry = woodButton(tx('Try again'), () => location.reload(), { sfx: null });
  const copy = woodButton(
    tx('Copy diagnostic log'),
    () => {
      void copyText(buildDiagnosticText()).then((ok) => (status.textContent = ok ? tx('Copied') : tx("Couldn't copy")));
    },
    { variant: 'wood', sfx: null },
  );
  for (const b of [retry, copy]) {
    b.style.flex = '1';
    row.append(b);
  }
  card.append(row, status);
  root.append(card);
  document.body.append(root);
}
