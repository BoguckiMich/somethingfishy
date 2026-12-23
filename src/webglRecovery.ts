/**
 * WebGL context loss (slice 38): phones drop the GL context when the app is backgrounded for long or memory is
 * tight. We stop the browser's default (which would leave a dead canvas), say "Resuming...", make sure the
 * game is saved, and reload the page once the context is back (Phaser cannot rebuild its textures reliably).
 * If it does not come back within a while the overlay offers a manual reload.
 */
import { tx } from './i18n';
import { FONT, FS, LINE } from './font';
import { logError } from './errorLog';
import { COLORS, el } from './ui/panel';

const GIVE_UP_MS = 10000;

export function installWebglRecovery(canvas: HTMLCanvasElement, reload: () => void = () => location.reload()): void {
  let overlay: HTMLElement | null = null;
  let giveUp: ReturnType<typeof setTimeout> | undefined;

  const show = () => {
    if (overlay) return;
    overlay = el(
      'div',
      `position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:${COLORS.backdrop};font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.gold}`,
      'Resuming...',
    );
    overlay.id = 'webgl-resuming';
    document.body.append(overlay);
  };

  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault(); // lets the browser hand the context back
    logError('webgl', 'webglcontextlost');
    // The scene saves on pagehide (LakeScene.persist); the event is dispatched by hand so the game is stored before any reload.
    window.dispatchEvent(new Event('pagehide'));
    show();
    giveUp = setTimeout(() => {
      if (!overlay) return;
      overlay.textContent = tx('The picture was lost. Tap to reload.');
      overlay.style.cursor = 'pointer';
      overlay.addEventListener('click', reload);
    }, GIVE_UP_MS);
  });

  canvas.addEventListener('webglcontextrestored', () => {
    logError('webgl', 'webglcontextrestored');
    clearTimeout(giveUp);
    window.dispatchEvent(new Event('pagehide'));
    reload();
  });
}
