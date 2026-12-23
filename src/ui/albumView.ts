import { FONT, FS, LINE } from '../font';
import { tr, type LineKey } from '../i18n';
import { PHOTO_W, photoRaster } from '../art/photoArt';
import { PHOTO_LIMIT, type Photo } from '../core/album';
import { speciesById } from '../core/data/fish';
import { locationById } from '../core/data/locations';
import { COLORS, el, woodButton } from './panel';
import { starRow } from './starRow';

/** The Log's Album tab (slice 58): a grid of small Polaroids, newest first; tap one for the big one, which can be deleted. */

const INK = '#2c2a52';
const PAPER = '#fbf3dc';

function photoCanvas(photo: Photo, scale: number): HTMLCanvasElement {
  const raster = photoRaster(photo);
  const canvas = document.createElement('canvas');
  canvas.width = raster.width;
  canvas.height = raster.height;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(raster.data), raster.width, raster.height), 0, 0);
  canvas.style.cssText = `display:block;width:${PHOTO_W * scale}px;max-width:100%;height:auto;image-rendering:pixelated`;
  return canvas;
}

const paperCss = (pad: number) => `box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:2px;padding:${pad}px;background:${PAPER};border:2px solid ${COLORS.outline};box-shadow:0 3px 0 rgba(36,26,46,.8);color:${INK};font:${FS.small}px/1 ${FONT};text-align:center`;

const speciesName = (p: Photo): string => speciesById(p.species)?.name ?? p.species;
const dateText = (date: string): string => date.split('-').reverse().join('.');

/** A small one in the grid: the picture and the fish's name, a little askew. */
function thumb(photo: Photo, index: number, onOpen: () => void): HTMLElement {
  const b = el('button', `${paperCss(3)};margin:0;min-width:0;cursor:pointer;transform:rotate(${index % 2 === 0 ? -1.2 : 1.2}deg)`);
  b.type = 'button';
  b.dataset.photo = String(index);
  b.append(photoCanvas(photo, 2), el('div', 'width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:2px 0', speciesName(photo)));
  b.addEventListener('click', onOpen);
  return b;
}

/** The big one: the picture, {companion}'s handwritten caption, then what, where and when. */
function bigPhoto(photo: Photo): HTMLElement {
  const card = el('div', `${paperCss(8)};align-self:center;max-width:100%`);
  const what = el('div', `display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:0 8px;opacity:.75`, '');
  what.append(el('span', '', `${speciesName(photo)} · ${photo.cm} cm`));
  const stars = photo.tier ? starRow(photo.tier, 2) : null;
  if (stars) what.append(stars);
  card.append(
    photoCanvas(photo, 4),
    el('div', `max-width:${PHOTO_W * 4}px;padding:8px 0 6px;font-size:${FS.body}px;line-height:${LINE};transform:rotate(-1.5deg)`, tr(`album.cap.${photo.caption}` as LineKey)),
    what,
    el('div', 'opacity:.75;padding-top:2px', `${locationById(photo.place).name} · ${dateText(photo.date)}`),
  );
  return card;
}

export interface AlbumViewState {
  /** The photo shown big (an index into the album), or null for the grid. */
  open: number | null;
  confirming: boolean;
}

export function albumView(body: HTMLElement, album: readonly Photo[], state: AlbumViewState, redraw: (resetScroll?: boolean) => void, onDelete: (index: number) => void): void {
  const photo = state.open === null ? undefined : album[state.open];
  if (photo) {
    const col = el('div', 'display:flex;flex-direction:column;gap:10px;padding:2px 0 6px');
    col.append(bigPhoto(photo));
    const row = el('div', 'display:flex;gap:6px');
    const button = (label: string, go: () => void) => {
      const b = woodButton(label, go, { variant: 'wood' });
      b.style.cssText += ';flex:1;min-width:0';
      row.append(b);
    };
    if (state.confirming) {
      col.append(el('div', `text-align:center;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold}`, tr('album.confirm')));
      button(tr('album.keep'), () => { state.confirming = false; redraw(); });
      button(tr('album.delete'), () => {
        const i = state.open!;
        state.open = null;
        state.confirming = false;
        onDelete(i);
        redraw(true);
      });
    } else {
      button(tr('log.back'), () => { state.open = null; redraw(true); });
      button(tr('album.delete'), () => { state.confirming = true; redraw(); });
    }
    col.append(row);
    body.append(col);
    // The question and its buttons sit under the picture: bring them into view.
    if (state.confirming) requestAnimationFrame(() => (body.scrollTop = body.scrollHeight));
    return;
  }
  body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, tr('album.count', { n: album.length, m: PHOTO_LIMIT })));
  if (album.length === 0) {
    body.append(el('div', `text-align:center;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};opacity:0.8`, tr('album.empty')));
    return;
  }
  const grid = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 8px;padding:2px 2px 6px');
  // Newest first; the album is stored oldest first.
  for (let i = album.length - 1; i >= 0; i--) grid.append(thumb(album[i], i, () => { state.open = i; redraw(true); }));
  body.append(grid);
}
