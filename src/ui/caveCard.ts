import { FONT, FS, LINE } from '../font';
import { tr } from '../i18n';
import { COLORS, el } from './panel';
import type { RoadCardHandle } from './roadCard';

/** How long the way down (or back up) takes (ms). A tap skips it. */
export const CAVE_MS = 2200;

const SIZE = { w: 90, h: 120 };

/** The road card's little brother (slice 61): a rock shaft with a lantern going down (or up) it, over a dark backdrop. */
export function showCaveCard(down: boolean, onDone: () => void): RoadCardHandle {
  const root = el(
    'div',
    ['position:fixed', 'inset:0', 'z-index:20', 'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center', 'gap:10px', 'background:#05070d', `font-family:${FONT}`, `color:${COLORS.text}`, 'opacity:0', 'transition:opacity .35s', 'touch-action:manipulation', 'cursor:pointer'].join(';'),
  );
  const canvas = document.createElement('canvas');
  canvas.width = SIZE.w;
  canvas.height = SIZE.h;
  canvas.style.cssText = `display:block;width:min(60vw,${SIZE.w * 2.5}px);aspect-ratio:${SIZE.w}/${SIZE.h};image-rendering:pixelated;border:2px solid ${COLORS.border}`;
  const g = canvas.getContext('2d')!;
  const box = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const draw = (t: number) => {
    const k = down ? t : 1 - t;
    box(0, 0, SIZE.w, SIZE.h, '#151d30');
    // The shaft: black, with uneven walls; daylight at the top, the cave's teal glow at the foot.
    for (let y = 0; y < SIZE.h; y += 2) {
      const half = 24 + Math.sin(y / 9) * 4 + Math.sin(y / 3.7) * 2;
      box(SIZE.w / 2 - half, y, half * 2, 2, y < 16 ? '#3a5a78' : y > SIZE.h - 18 ? '#123a40' : '#05070d');
    }
    for (let y = 0; y < SIZE.h; y += 4) box(SIZE.w / 2 + 9, y, 1, 2, '#8a6c42');
    for (const [x, y] of [[20, 104], [68, 110], [27, 112]]) {
      box(x - 2, y - 2, 6, 3, '#4fd8c0');
      box(x, y + 1, 2, 3, '#c8dcd8');
    }
    const y = 12 + k * (SIZE.h - 34);
    g.fillStyle = 'rgba(255,176,96,0.16)';
    for (const r of [18, 12, 7]) {
      g.beginPath();
      g.arc(SIZE.w / 2, y + 3, r, 0, Math.PI * 2);
      g.fill();
    }
    box(SIZE.w / 2 - 2, y, 5, 6, '#ffd35a');
    box(SIZE.w / 2 - 3, y - 2, 7, 2, '#5c3a22');
    box(SIZE.w / 2 - 3, y + 6, 7, 2, '#5c3a22');
  };
  draw(0);
  const label = el('div', `font-size:${FS.heading}px;line-height:${LINE};color:${COLORS.gold};text-align:center;padding:0 12px`, tr(down ? 'cave.down' : 'cave.up'));
  const hint = el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.dim}`, tr('cave.skip'));
  root.append(canvas, label, hint);
  document.body.append(root);
  requestAnimationFrame(() => (root.style.opacity = '1'));

  let done = false;
  let closed = false;
  let raf = 0;
  const started = performance.now();
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    draw(1);
    onDone();
  };
  const tick = (now: number) => {
    const t = Math.min(1, (now - started) / CAVE_MS);
    draw(t);
    if (t >= 1) finish();
    else raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  root.addEventListener('click', finish);
  return {
    close: () => {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(raf);
      root.style.opacity = '0';
      setTimeout(() => root.remove(), 400);
    },
  };
}
