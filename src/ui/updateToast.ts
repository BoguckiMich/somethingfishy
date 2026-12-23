/**
 * "New version - tap to reload": registers the service worker (production only) and shows a small
 * pixel-framed toast when an update is waiting. It never reloads by itself, so no fight gets cut off.
 */
import { tx } from '../i18n';
import { registerSW } from 'virtual:pwa-register';
import { FONT, FS, LINE } from '../font';
import { H } from '../art/layout';
import { HUD_BUTTON } from '../art/glasshouseLayout';
import { installFrameStyles } from './frames';

export const UPDATE_TOAST_TEXT = tx('New version — tap to reload');

/** If the service worker hand-over has not reloaded the page by then, reload it ourselves. */
const RELOAD_FALLBACK_MS = 1500;

/** Game y of the toast's top edge: below the glasshouse button (y 38-82, art/glasshouseLayout.ts HUD_BUTTON). */
const TOAST_TOP_Y = HUD_BUTTON.y + HUD_BUTTON.h + 8;

/**
 * Sits the toast on the right of the game, just under the glasshouse button (fix 2026-12-08: it used to sit in the
 * very corner, on top of that button, so with an update waiting the glasshouse could not be opened). Measured from
 * the canvas's own on-screen rect so it follows the letterbox on tall phones. Safe-area insets keep it clear of notches.
 */
function placeTopRight(btn: HTMLButtonElement): void {
  const canvas = document.querySelector('#game canvas');
  if (!canvas) return;
  const r = canvas.getBoundingClientRect();
  const scale = r.height / H;
  const fromTop = r.top + TOAST_TOP_Y * scale;
  const fromRight = window.innerWidth - r.right + 8 * scale;
  btn.style.top = `max(${Math.round(fromTop)}px, calc(8px + env(safe-area-inset-top, 0px)))`;
  btn.style.right = `max(${Math.round(fromRight)}px, calc(8px + env(safe-area-inset-right, 0px)))`;
}

/** Builds the (hidden) toast button; `onTap` runs when it is pressed. */
function buildToast(onTap: () => void): HTMLButtonElement {
  installFrameStyles();
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rb-btn rb-gold';
  btn.textContent = UPDATE_TOAST_TEXT;
  btn.style.cssText = [
    'position:fixed',
    'top:calc(8px + env(safe-area-inset-top, 0px))', // placed by placeTopRight() once the canvas exists
    'right:8px',
    'z-index:20', // above the canvas and the panels (z-index 10)
    'display:none', // hidden: takes no taps from the game
    'padding:6px 10px',
    'max-width:calc(100vw - 16px)',
    `font:${FS.body}px/${LINE} ${FONT}`,
    'color:#241a2e',
    'touch-action:manipulation',
    '-webkit-user-select:none',
    'user-select:none',
  ].join(';');
  btn.addEventListener('click', () => {
    if (btn.disabled) return; // a second tap must not start a second reload
    btn.disabled = true;
    onTap();
  });
  document.body.append(btn);
  return btn;
}

/** Registers the service worker and wires the update toast. Does nothing outside a production build. */
export function setupUpdateToast(): void {
  if (!import.meta.env.PROD || typeof document === 'undefined' || !('serviceWorker' in navigator)) return;
  let toast: HTMLButtonElement | undefined;
  let resizeHooked = false;
  const updateSW = registerSW({
    onNeedRefresh() {
      toast ??= buildToast(() => {
        // updateSW(true) asks the waiting worker to take over and reloads on workbox's `controlling`
        // event, but that event never comes for a tab first opened uncontrolled (first visit, no
        // clientsClaim) and kept open: the tap then did nothing. So reload anyway shortly after;
        // the new worker is active by then, or the network serves the new build.
        void updateSW(true);
        window.setTimeout(() => window.location.reload(), RELOAD_FALLBACK_MS);
      });
      toast.style.display = 'block';
      placeTopRight(toast);
      if (!resizeHooked) {
        resizeHooked = true;
        window.addEventListener('resize', () => toast && placeTopRight(toast));
      }
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Check at launch (the browser does) and whenever the app comes back to the foreground.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void registration.update().catch(() => undefined);
      });
    },
  });
}
