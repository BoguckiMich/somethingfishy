import { CORN_STAGES, cornSprite } from '../art/glasshouseArt';
import { PAL } from '../art/palette';
import { spriteToRgba, type Sprite } from '../art/pixelGrid';

/** Dev-only contact sheet of the four corn stages on soil at x1, x3 and x8 (/dev/glasshouse-sheet.html). */
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
document.body.style.cssText = `margin:0;background:${hex(PAL.wood)};color:#fff;font:12px monospace`;
for (const k of [8, 3, 1]) {
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;align-items:flex-end;padding:6px 10px';
  for (let i = 0; i < CORN_STAGES; i++) {
    const s: Sprite = cornSprite(i);
    const c = document.createElement('canvas');
    c.width = s.width;
    c.height = s.height;
    c.style.cssText = `width:${s.width * k}px;height:${s.height * k}px;image-rendering:pixelated`;
    c.getContext('2d')!.putImageData(new ImageData(spriteToRgba(s) as Uint8ClampedArray<ArrayBuffer>, s.width, s.height), 0, 0);
    row.append(c);
  }
  document.body.append(row);
}
