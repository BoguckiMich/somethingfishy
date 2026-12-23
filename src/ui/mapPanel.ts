import { mapLabel } from '../i18n/places';
import { BARRIER_SIZE, HERE_SIZE, PIN_SIZE, RING_SIZE, barrierSprite, hereCarSprite, mapSprite, pinSprite, selectRingSprite } from '../art/mapArt';
import { spriteToRgba, type Sprite } from '../art/pixelGrid';
import type { NapStatus } from '../core/carMap';
import { ICE_DRILL_COST, POND_ID } from '../core/data/ice';
import { MAP_PLACES, MAP_SIZE, POND_MAP_PLACE } from '../core/data/locations';
import type { PondStatus } from '../core/pond';
import { FS, LINE } from '../font';
import { fillText, tr, tx } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';

/** A sprite as a canvas the map canvas can draw from. */
function asCanvas(s: Sprite): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = s.width;
  c.height = s.height;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(spriteToRgba(s)), s.width, s.height), 0, 0);
  return c;
}

/** Hit squares are 32 css px: the map is shown at 2 css px per art pixel. */
const HIT = 32;
const SHADOW = `1px 0 ${COLORS.outline},-1px 0 ${COLORS.outline},0 1px ${COLORS.outline},0 -1px ${COLORS.outline},1px 1px ${COLORS.outline},-1px -1px ${COLORS.outline},1px -1px ${COLORS.outline},-1px 1px ${COLORS.outline}`;

/**
 * The road map (slice 18), opened by tapping the car: the map picture with a pin per place, a work-in-progress
 * barrier next to each place that is "coming soon" and a tiny car where she is. Tap a pin to read about the
 * place below the map (Quiet Lake is selected at first). "Take a nap..." closes the map and calls `onNap`.
 */
export interface MapOptions {
  onNap: () => void;
  /** Opens the Quiet Lake checklist (the map closes first). */
  onChecklist: () => void;
  /** Bundles done (of `total`) and whether the road is fixed (all done): they change the River bend pin. */
  checklist: { done: number; total: number };
  /** The River bend checklist (slice 25e): the Old quarry's hint on the map follows it, and at the river its button replaces the lake's. */
  river: { done: number; total: number };
  /** The Old quarry checklist (slice 35d): its button at the quarry, and the Sea pier's "checking the tide tables" line once it is done. */
  quarry: { done: number; total: number };
  /** Whether a nap is possible right now, and why not (read on every render). */
  nap: () => NapStatus;
  /** The place she is at (slice 25a), and the dev flag ?travel=1 that opens the River bend regardless of the checklist. */
  current: string;
  travelAny: boolean;
  /** Whether she can drive right now, and why not (read on every render); `onTravel` closes the map's work and starts the drive. */
  travel: () => { available: boolean; reason: string };
  onTravel: (placeId: string) => void;
  /** Dev flag ?select=<id>: the place that is selected when the map opens (default: where she is). */
  select?: string;
  /** The Frozen pond (slice 60): a side place with a pin of its own once she knows it; the drill is bought on its card. */
  pond?: { status: () => PondStatus; coins: () => number; onBuy: () => void };
}

export function showMapPanel(opts: MapOptions, onClose: () => void): PanelHandle {
  const { onNap, onChecklist, checklist } = opts;
  const roadFixed = checklist.done >= checklist.total;
  const riverDone = opts.river.done >= opts.river.total;
  const quarryDone = opts.quarry.done >= opts.quarry.total;
  const pondNow = (): PondStatus => opts.pond?.status() ?? 'hidden';
  const places = pondNow() === 'hidden' && opts.current !== POND_ID ? MAP_PLACES : [...MAP_PLACES, POND_MAP_PLACE];
  /** Open = she can fish there: Quiet Lake always, the River bend once the road is fixed, the Old quarry once the River checklist is done, the Sea pier once the Quarry checklist is done (any of them with ?travel=1). */
  const isOpen = (p: (typeof MAP_PLACES)[number]): boolean =>
    p.id === opts.current
      ? true
      : p.id === POND_ID ? pondNow() === 'open'
      : p.id === 'river-bend' ? roadFixed || opts.travelAny
      : p.id === 'old-quarry' ? riverDone || opts.travelAny
      : p.id === 'sea-pier' ? quarryDone || opts.travelAny
      : p.status === 'open';
  const blurbOf = (p: (typeof MAP_PLACES)[number]): string => {
    if (p.id === 'river-bend' && !isOpen(p)) return tx('Finish the Quiet Lake checklist to fix the road ({0}/{1})', checklist.done, checklist.total);
    // The Old quarry opens when the River checklist is done (slice 25e hint, slice 35a opening; R6 hands her the gate tag).
    if (p.id === 'old-quarry' && !isOpen(p)) {
      return isOpen(MAP_PLACES.find((q) => q.id === 'river-bend')!) ? tx('Past the River bend, behind a gate. Finish the River bend checklist ({0}/{1})', opts.river.done, opts.river.total) : p.blurb;
    }
    // The Sea pier opens when the Quarry checklist is done (slice 51a); until then the blurb says what is missing.
    if (p.id === 'sea-pier' && !isOpen(p)) return `${p.blurb} ${tr('map.seaPier.locked', { done: opts.quarry.done, total: opts.quarry.total })}`;
    if (p.id === POND_ID && !isOpen(p)) return `${p.blurb} ${pondNow() === 'thawed' ? tr('pond.map.thawed') : tr('pond.map.needDrill')}`;
    return p.blurb;
  };
  let selected: string = opts.select && places.some((p) => p.id === opts.select) ? opts.select : opts.current;
  const pins = { open: asCanvas(pinSprite(true)), soon: asCanvas(pinSprite(false)) };
  const ring = asCanvas(selectRingSprite());
  const barrier = asCanvas(barrierSprite());
  const car = asCanvas(hereCarSprite());
  const base = asCanvas(mapSprite());

  const panel: PanelHandle = openPanel(
    tx('Road map'),
    (body) => {
      const map = el('div', `position:relative;width:100%;max-width:${MAP_SIZE.w * 2}px;margin:0 auto 8px;aspect-ratio:${MAP_SIZE.w}/${MAP_SIZE.h}`);
      const canvas = document.createElement('canvas');
      canvas.width = MAP_SIZE.w;
      canvas.height = MAP_SIZE.h;
      canvas.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated';
      const g = canvas.getContext('2d')!;
      g.drawImage(base, 0, 0);
      for (const p of places) {
        const { x, y } = p.pin;
        if (p.id === selected) g.drawImage(ring, x - Math.floor(RING_SIZE.w / 2), y - Math.floor(RING_SIZE.h / 2));
        if (!isOpen(p)) g.drawImage(barrier, x - BARRIER_SIZE.w - 5, y - BARRIER_SIZE.h + 1);
        if (p.id === opts.current) g.drawImage(car, x - HERE_SIZE.w - 7, y - HERE_SIZE.h);
        g.drawImage(pins[isOpen(p) ? 'open' : 'soon'], x - Math.floor(PIN_SIZE.w / 2), y - PIN_SIZE.h + 1);
      }
      map.append(canvas);

      for (const p of places) {
        const left = (p.pin.x / MAP_SIZE.w) * 100;
        const top = (p.pin.y / MAP_SIZE.h) * 100;
        const on = p.id === selected;
        // Label under the pin (not a hit target itself: the pin's square is).
        const label = el(
          'div',
          [
            'position:absolute',
            `left:${left}%`,
            `top:calc(${top}% + 6px)`,
            'transform:translateX(-50%)',
            'white-space:nowrap',
            'pointer-events:none',
            `font-size:${FS.small}px`,
            `line-height:${LINE}`,
            `color:${on ? COLORS.gold : COLORS.text}`,
            `text-shadow:${SHADOW}`,
          ].join(';'),
          mapLabel(p.id, p.name),
        );
        const hit = el(
          'button',
          [
            'position:absolute',
            `left:calc(${left}% - ${HIT / 2}px)`,
            `top:calc(${top}% - ${HIT - 6}px)`,
            `width:${HIT}px`,
            `height:${HIT}px`,
            'padding:0',
            'border:0',
            'background:transparent',
            'cursor:pointer',
          ].join(';'),
        );
        hit.type = 'button';
        hit.setAttribute('aria-label', p.name);
        hit.addEventListener('click', () => {
          if (selected === p.id) return;
          selected = p.id;
          panel.refresh();
        });
        map.append(label, hit);
      }
      body.append(map);

      const place = places.find((q) => q.id === selected) ?? places[0];
      const info = el('div', 'margin-bottom:8px');
      info.append(
        el('div', `font-size:${FS.heading}px;line-height:${LINE};color:${COLORS.gold}`, place.name),
        el(
          'div',
          `font-size:${FS.body}px;line-height:${LINE};color:${isOpen(place) ? COLORS.cream : COLORS.amber}`,
          place.id === opts.current ? tx('You are here') : isOpen(place) ? tx('Open') : place.id !== POND_ID ? tx('Coming soon') : pondNow() === 'thawed' ? tr('pond.map.frozenTag') : tr('pond.map.winterOnly'),
        ),
        el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};margin-top:2px`, blurbOf(place)),
      );
      body.append(info);

      const napNow = opts.nap();
      const nap = el('div', 'display:flex;flex-direction:column;gap:8px');
      if (place.id !== opts.current && isOpen(place)) {
        const t = opts.travel();
        nap.append(
          woodButton(tx('Drive there'), () => {
            panel.close();
            opts.onTravel(place.id);
          }, t.available ? {} : { disabledReason: fillText(t.reason) }),
        );
      }
      if (place.id === POND_ID && pondNow() === 'needDrill' && opts.pond) {
        const enough = opts.pond.coins() >= ICE_DRILL_COST;
        nap.append(
          woodButton(tr('pond.map.buy', { n: ICE_DRILL_COST }), () => {
            opts.pond!.onBuy();
            panel.refresh();
          }, enough ? {} : { disabledReason: tr('pond.map.needCoins') }),
        );
      }
      const atRiver = opts.current === 'river-bend';
      const atQuarry = opts.current === 'old-quarry';
      // The Sea pier has no checklist yet (slice 51c), so no button there.
      if (opts.current !== 'sea-pier' && opts.current !== POND_ID) nap.append(
        woodButton(
          atQuarry ? tx('Quarry checklist {0}/{1}', opts.quarry.done, opts.quarry.total) : atRiver ? tx('River bend checklist {0}/{1}', opts.river.done, opts.river.total) : tx('Quiet Lake checklist {0}/{1}', checklist.done, checklist.total),
          () => {
            panel.close();
            onChecklist();
          },
        ),
      );
      nap.append(
        woodButton(tx('Nap in the car...'), () => {
          panel.close();
          onNap();
        }, napNow.available ? { variant: 'wood' } : { variant: 'wood', disabledReason: fillText(napNow.reason) }),
      );
      body.append(
        nap,
        el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.dim};text-align:center;margin-top:8px`, tx('New places are on the way. Check back soon!')),
      );
    },
    onClose,
  );
  return panel;
}
