import { FONT, FS, LINE } from '../font';
import { fillText, tr } from '../i18n';
import { fishSizeClass, fishSprite } from '../art/fishArt';
import { fishSilhouette } from '../art/fishVariants';
import { spriteToRgba, TRANSPARENT, type Sprite } from '../art/pixelGrid';
import { PAL } from '../art/palette';
import { isLegendary, isTrophy, isUnique, POOL_SPECIES, SPECIES, type Species } from '../core/data/fish';
import { formatCatchSize } from '../core/fish';
import { ODD_TAG, bestStar, goldCount, lockedHint, pageProgress, speciesAtPlace, speciesCaught, wherePlaces, whereWhen, type FishLog } from '../core/fishLog';
import { locationById } from '../core/data/locations';
import { weatherSprite } from '../art/weatherArt';
import { knowledgeRows, type KnowledgeRow } from '../core/fishKnowledge';
import { shopIconSprite } from '../art/shopIconArt';
import { halfSunSprite, moonSprite, sunSprite, wavesSprite } from '../art/clockIconArt';

import { starRow } from './starRow';
import { starSprite } from '../art/starArt';
import { spriteCanvas } from './spriteCanvas';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { shopTab } from './bagShop';
import { stickGroundSprite } from '../art/characters';
import { sticksAt } from '../core/data/sticks';
import { normalizeSticks } from '../core/sticks';
import { FOSSILS } from '../core/data/fossils';
import { normalizeFossils } from '../core/fossils';
import { fossilIconSprite } from '../art/fossilArt';
import { RECIPE_CARDS, dishName } from '../core/cooking';
import { COOK } from '../core/data/kitchen';

/** A fish sprite on a canvas, scaled by whole pixels. */
export function fishCanvas(sprite: Sprite, maxW: number, maxScale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = sprite.width;
  canvas.height = sprite.height;
  const rgba = spriteToRgba(sprite);
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), sprite.width, sprite.height), 0, 0);
  const scale = Math.max(1, Math.min(maxScale, Math.floor(maxW / sprite.width), Math.floor(40 / sprite.height)));
  canvas.style.cssText = `width:${sprite.width * scale}px;height:${sprite.height * scale}px;image-rendering:pixelated`;
  return canvas;
}

/** A fish sprite fitted into a `box` x `box` px square (a whole-pixel scale when it fits at 1x or more, else shrunk), for the bag and shop lists. */
export function fishBoxCanvas(sprite: Sprite, box: number): HTMLElement {
  const canvas = fishCanvas(sprite, box, 1);
  const fit = Math.min(box / sprite.width, box / sprite.height);
  const scale = Math.min(3, fit);
  canvas.style.cssText = `width:${Math.round(sprite.width * scale)}px;height:${Math.round(sprite.height * scale)}px;image-rendering:pixelated`;
  const slot = el('div', `flex:none;width:${box}px;height:${box}px;display:flex;align-items:center;justify-content:center`);
  slot.append(canvas);
  return slot;
}

const artOf =(s: Species, log: FishLog, maxW: number, maxScale: number): HTMLCanvasElement => {
  const entry = log[s.id];
  if (!entry) return fishCanvas(fishSilhouette(s.id), maxW, maxScale);
  // A legendary always shows at its full size: it is a huge fish whatever the record says.
  return fishCanvas(fishSprite(s.id, isLegendary(s) ? 2 : fishSizeClass(s.id, entry.bestLengthCm)), maxW, maxScale);
};

const TIME_SPRITES = { sun: sunSprite, half: halfSunSprite, moon: moonSprite } as const;

/** The depth icon and the time icons of a locked species, each 9 x 9 drawn at 2x (18 px). */
function hintIcons(s: Species, px: number): HTMLElement {
  const h = lockedHint(s);
  const row = el('div', 'display:flex;align-items:center;justify-content:center;gap:4px');
  row.append(spriteCanvas(wavesSprite(h.depth === 'deep' ? 3 : 1), px));
  for (const t of h.times) row.append(spriteCanvas(TIME_SPRITES[t](), px));
  return row;
}

function tile(s: Species, log: FishLog, onOpen: (id: string) => void): HTMLElement {
  const entry = log[s.id];
  const base = [
    'box-sizing:border-box',
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'justify-content:flex-start',
    'gap:2px',
    'padding:6px 3px',
    'min-height:112px',
    'min-width:0',
    `background:${entry ? COLORS.woodLight : '#2a1a12'}`,
    `color:${COLORS.text}`,
    `font:${FS.small}px/${LINE} ${FONT}`,
    'text-align:center',
  ].join(';');
  const t = el('button', base + ';cursor:pointer');
  t.className = entry && isUnique(s) ? 'rb-box rb-legend' : 'rb-box';
  t.type = 'button';
  t.addEventListener('click', () => onOpen(s.id));
  const art = el('div', 'height:44px;display:flex;align-items:center;justify-content:center');
  art.append(artOf(s, log, 66, 3));
  t.append(art);
  if (entry) {
    t.append(el('div', 'line-height:1', s.name));
    const stars = starRow(bestStar(log, s), 2);
    if (stars) t.append(stars);
  } else {
    if (isTrophy(s)) {
      // A rare fish she has only heard of: a "?" silhouette and a rumour tag; the hint line is on the card.
      t.append(el('div', `color:${COLORS.gold};line-height:0.8`, '?'));
      t.append(el('div', `color:${COLORS.dim};line-height:1`, 'rumour'));
    } else {
      t.append(el('div', `color:${COLORS.dim};line-height:0.8`, '???'));
      t.append(hintIcons(s, 18));
    }
  }
  return t;
}

/** The card a tap on a locked tile opens: the depth and time spelled out at body size. */
function lockedCard(s: Species, onBack: () => void): HTMLElement {
  const col = el('div', 'display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center');
  const rare = isTrophy(s);
  col.append(
    el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${rare ? COLORS.gold : COLORS.dim}`, rare ? '?' : '???'),
    ...(rare ? [fishCanvas(fishSilhouette(s.id), 150, 4)] : [hintIcons(s, 36)]),
    el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, lockedHint(s).text),
  );
  const back = woodButton('Back', onBack, { variant: 'wood' });
  back.style.cssText += ';width:100%;margin-top:4px';
  col.append(back);
  return col;
}

/** One knowledge line: dim "???" when locked, else the text (with the bait's icon). */
function knowledgeLine(r: KnowledgeRow): HTMLElement {
  const row = el('div', `display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 6px;font-size:${FS.small}px;line-height:${LINE};color:${r.unlocked ? COLORS.cream : COLORS.dim}`);
  for (const id of r.baitIds) {
    const icon = shopIconSprite(id);
    if (icon) row.append(spriteCanvas(icon, 16));
  }
  for (const id of r.weatherIds) row.append(spriteCanvas(weatherSprite(id), 16));
  row.append(el('span', '', r.text));
  return row;
}

function detail(s: Species, log: FishLog, onBack: () => void, spinRod = false, storyFacts: readonly string[] = []): HTMLElement {
  const entry = log[s.id]!;
  const col = el('div', 'display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center');
  const art = el('div', `box-sizing:border-box;width:100%;height:96px;display:flex;align-items:center;justify-content:center;background:${COLORS.woodLight}`);
  art.className = isUnique(s) ? 'rb-box rb-legend' : 'rb-box';
  art.append(artOf(s, log, 150, 6));
  col.append(
    art,
    el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.text}`, s.name),
    ...(s.odd ? [el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};letter-spacing:1px`, ODD_TAG)] : []),
    el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold}`, `Record: ${formatCatchSize(entry.bestLengthCm, entry.bestWeightG)}`),
    ...[starRow(bestStar(log, s), 2)].filter((x): x is HTMLCanvasElement => !!x),
    el('div', `font-size:${FS.body}px;color:${COLORS.cream}`, `Caught x${entry.count}`),
    el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, s.fact),
    // A line a chapter added (slice 35d: the Pale One's page after O3).
    ...storyFacts.map((f) => el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold}`, f)),
    el('div', `font-size:${FS.small}px;color:${COLORS.cream}`, whereWhen(s)),
    el('div', `font-size:${FS.small}px;color:${COLORS.dim}`, wherePlaces(s)),
  );
  const rows = knowledgeRows(s, entry.count, spinRod);
  if (rows.length) {
    const know = el('div', 'display:flex;flex-direction:column;gap:3px;width:100%;margin-top:2px');
    for (const r of rows) know.append(knowledgeLine(r));
    col.append(know);
  }
  const back = woodButton('Back', onBack, { variant: 'wood' });
  back.style.cssText += ';width:100%;margin-top:4px';
  col.append(back);
  return col;
}

/** One row of the Stick Museum: the stick's picture with its name and review, or a dim "???" for a stick not found yet. */
function stickRow(def: { name: string; review: string; variant: 0 | 1 | 2 }, found: boolean, index: number): HTMLElement {
  const row = el('div', `box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:6px 8px;min-height:52px;background:${found ? COLORS.woodLight : '#2a1a12'};color:${COLORS.text}`);
  row.className = 'rb-box';
  const art = el('div', 'flex:none;width:56px;height:30px;display:flex;align-items:center;justify-content:center');
  // The picture without its grass shadow row (that one is for the lawn).
  const stick = stickGroundSprite(def.variant);
  const pic = spriteCanvas({ ...stick, pixels: Int32Array.from(stick.pixels, (c) => (c === PAL.grass0 ? TRANSPARENT : c)) }, 52);
  // Each stick lies at its own little angle; a stick not found yet is only a dark shape.
  pic.style.transform = `rotate(${(index % 3 - 1) * 9 + (index % 2) * 4}deg)`;
  if (!found) pic.style.filter = 'brightness(0) opacity(0.45)';
  art.append(pic);
  const text = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:1px');
  if (found) {
    text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold}`, def.name), el('div', `font:${FS.small}px/${LINE} ${FONT};color:${COLORS.cream}`, def.review));
  } else {
    text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.dim}`, '???'));
  }
  row.append(art, text);
  return row;
}

/** The Sticks tab: every stick of the place, found ones with their review, the rest dim; "n/10" on top. */
function sticksView(body: HTMLElement, placeId: string, have: readonly string[]): void {
  const list = sticksAt(placeId);
  const n = list.filter((d) => have.includes(d.id)).length;
  const col = el('div', 'display:flex;flex-direction:column;gap:6px');
  list.forEach((d, i) => col.append(stickRow(d, have.includes(d.id), i)));
  body.append(col);
  if (n === 0) body.append(el('div', `margin-top:8px;text-align:center;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, fillText('{dog} brings one now and then, when you leave them to play on the grass.')));
}

/** One row of the Fossils tab: the fossil's icon with its name and one-line fact, or a dim "???" for one not found yet. */
function fossilRow(def: { id: string; name: string; fact: string }, found: boolean): HTMLElement {
  const row = el('div', `box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:6px 8px;min-height:52px;background:${found ? COLORS.woodLight : '#2a1a12'};color:${COLORS.text}`);
  row.className = 'rb-box';
  const pic = spriteCanvas(fossilIconSprite(def.id), 64);
  if (!found) pic.style.filter = 'brightness(0) opacity(0.4)';
  const art = el('div', 'flex:none;width:68px;display:flex;align-items:center;justify-content:center');
  art.append(pic);
  const text = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:1px');
  if (found) text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold}`, def.name), el('div', `font:${FS.small}px/${LINE} ${FONT};color:${COLORS.cream}`, def.fact));
  else text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.dim}`, '???'), el('div', `font:${FS.small}px/${LINE} ${FONT};color:${COLORS.dim}`, 'Look for a glint in the quarry wall.'));
  row.append(art, text);
  return row;
}

/** Shown on an empty Fossils page: they come with the quarry's story and, by day, a glint in the cliff. */
const FOSSIL_HINT = 'None yet. The quarry story gets to them in a few days; by day, watch the cliff for a glint.';

/** The Fossils tab (slice 35d): the six fossils in their order, found ones with their fact; "Found n/6" on top. */
function fossilsView(body: HTMLElement, have: readonly string[]): void {
  const n = FOSSILS.filter((f) => have.includes(f.id)).length;
  body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, `Found ${n}/${FOSSILS.length}`));
  // None yet (2026-11-29, user): say where they come from, so an empty page does not look broken.
  if (n === 0) body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};opacity:0.75`, FOSSIL_HINT));
  const col = el('div', 'display:flex;flex-direction:column;gap:6px');
  for (const f of FOSSILS) col.append(fossilRow(f, have.includes(f.id)));
  body.append(col);
}

/** One card of the recipe book (slice 40): the fish and its dish with the favourite spice, or "???" until Pajkel's recipe is found. */
function recipeRow(card: (typeof RECIPE_CARDS)[number], found: boolean): HTMLElement {
  const row = el('div', `box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:6px 8px;min-height:44px;background:${found ? COLORS.woodLight : '#2a1a12'};color:${COLORS.text}`);
  row.className = 'rb-box';
  row.dataset.recipe = card.key;
  const sp = SPECIES.find((x) => x.id === card.speciesId)!;
  const pic = fishBoxCanvas(fishSprite(card.speciesId, fishSizeClass(card.speciesId, sp.lengthCm[1])), 32);
  if (!found) (pic as HTMLElement).style.filter = 'brightness(0) opacity(0.4)';
  const text = el('div', 'flex:1;min-width:0');
  if (found) {
    text.append(el('div', `font:${FS.small}px/${LINE} ${FONT};color:${COLORS.cream}`, fillText("{companion}'s recipe")), el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold}`, dishName({ speciesId: card.speciesId, method: card.method, spice: card.spice })));
  } else {
    text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.dim}`, `${COOK[card.method].verb} ${sp.name.toLowerCase()}: ???`), el('div', `font:${FS.small}px/${LINE} ${FONT};color:${COLORS.dim}`, 'Cook it with the right spice.'));
  }
  row.append(pic, text);
  return row;
}

/** The Recipes tab: every species x method, found ones with their spice; "Found n/m" on top. */
function recipesView(body: HTMLElement, have: readonly string[]): void {
  body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, `Found ${have.length}/${RECIPE_CARDS.length}`));
  if (have.length === 0) body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};opacity:0.75`, fillText('Cook a fish with the spice it loves and {companion} writes the recipe down. Miss, and you get a hint.')));
  const col = el('div', 'display:flex;flex-direction:column;gap:6px');
  for (const c of RECIPE_CARDS) col.append(recipeRow(c, have.includes(c.key)));
  body.append(col);
}

/** What the Sticks and Fossils tabs need: the sticks she has, which place's museum it is, the fossils (the tab shows once the quarry was visited or a fossil found), and the lines chapters add to a fish's page. */
export interface LogSticks {
  sticks: () => readonly string[];
  placeId: string;
  startTab?: 'fish' | 'sticks' | 'fossils' | 'recipes';
  /** The recipes found (keys) and whether the Recipes tab shows at all (slice 40: once she owns a grill or smoker or found one). */
  recipes?: () => readonly string[];
  recipeTab?: () => boolean;
  /** The fossils found, and whether the Fossils tab shows at all (slice 35d). */
  fossils?: () => readonly string[];
  fossilTab?: () => boolean;
  /** Story lines added to a species' page, by species id. */
  facts?: (speciesId: string) => readonly string[];
}

/** The places the Fish tab has a page for (slice 34): the open ones in map order, and the one she stands at. */
export interface LogPages {
  open: () => readonly string[];
  current: string;
  /** Dev: open on this page. */
  startPage?: string;
}

/** Short tab labels, so three places fit on one line at 360 px ("Old quarry" wrapped). */
const PLACE_TAB: Record<string, string> = { 'quiet-lake': 'Lake', 'river-bend': 'River', 'old-quarry': 'Quarry' };

/** A place tab: the place's short name, and a small gold check when every species of its page is found. */
function placeTab(placeId: string, active: boolean, complete: boolean, onPick: () => void): HTMLButtonElement {
  const b = shopTab(PLACE_TAB[placeId] ?? locationById(placeId).name, active, onPick);
  b.style.height = '38px';
  b.style.display = 'flex';
  b.style.alignItems = 'center';
  b.style.justifyContent = 'center';
  b.style.gap = '4px';
  if (complete) b.append(spriteCanvas(starSprite('gold'), 16));
  return b;
}

/** The fish log: a page per open place (3x4-ish grid of species), and a detail card for the ones she has caught. */
export function openLogPanel(getLog: () => FishLog, onClose: () => void, startWith?: string, museum?: LogSticks, spinRod: () => boolean = () => false, pages?: LogPages): PanelHandle {
  let selected: string | null = startWith ?? null;
  let tab: 'fish' | 'sticks' | 'fossils' | 'recipes' = museum && (museum.startTab === 'sticks' || (museum.startTab === 'fossils' && museum.fossilTab?.()) || (museum.startTab === 'recipes' && museum.recipeTab?.())) ? museum.startTab : 'fish';
  const openPlaces = (): readonly string[] => (pages ? pages.open() : []);
  let page = pages?.startPage && openPlaces().includes(pages.startPage) ? pages.startPage : pages?.current ?? 'quiet-lake';
  // Opened on a species: show the page it is on (this place's when it lives here too).
  if (selected && !speciesAtPlace(page).some((s) => s.id === selected)) page = openPlaces().find((p) => speciesAtPlace(p).some((s) => s.id === selected)) ?? page;
  const panel: PanelHandle = openPanel(
    `${speciesCaught(getLog())}/${SPECIES.length} species`,
    (body, pinned) => {
      const log = getLog();
      const open = tab === 'fish' ? SPECIES.find((s) => s.id === selected) : undefined;
      // The tabs (Fish | Sticks), shown on the two main pages and not on a fish card.
      if (museum && !open) {
        const have = normalizeSticks(museum.sticks());
        const total = sticksAt(museum.placeId);
        const tabs = el('div', 'display:flex;gap:4px;margin:2px 0 6px');
        tabs.append(
          shopTab(tr('tabs.fish'), tab === 'fish', () => { tab = 'fish'; panel.refresh(true); }),
          shopTab(tr('tabs.sticks', { n: total.filter((d) => have.includes(d.id)).length, m: total.length }), tab === 'sticks', () => { tab = 'sticks'; panel.refresh(true); }),
        );
        const fossilsHave = normalizeFossils(museum.fossils?.() ?? []);
        const recipesHave = museum.recipes?.() ?? [];
        if (museum.fossilTab?.()) tabs.append(shopTab(tr('tabs.fossils', { n: fossilsHave.length, m: FOSSILS.length }), tab === 'fossils', () => { tab = 'fossils'; panel.refresh(true); }));
        if (museum.recipeTab?.()) tabs.append(shopTab(tr('tabs.recipes', { n: recipesHave.length, m: RECIPE_CARDS.length }), tab === 'recipes', () => { tab = 'recipes'; panel.refresh(true); }));
        if (tabs.children.length > 2) {
          // Three or four tabs on one line at 360 px: a smaller label that never wraps.
          for (const b of Array.from(tabs.children) as HTMLElement[]) {
            b.style.fontSize = `${Math.round(FS.body * 0.84)}px`;
            b.style.whiteSpace = 'nowrap';
            b.style.padding = '0 2px';
            // Never cut (B1 / slice 44): no min-width:0 and no overflow:hidden, so a long Polish label ("Skamieniałości") keeps its
            // full width (flex:1 shares the rest equally, so the English row looks as it always did).
            if (tabs.children.length > 3) {
              // Four tabs: the count goes on a second line so no label is cut or runs past the card.
              b.style.fontSize = `${Math.round(FS.body * 0.72)}px`;
              b.style.whiteSpace = 'pre-line';
              b.style.lineHeight = '1.15';
              b.textContent = (b.textContent ?? '').replace(/ (\d+\/\d+)$/, '\n$1');
            }
          }
        }
        pinned.append(tabs);
        if (tab === 'sticks') {
          sticksView(body, museum.placeId, have);
          return;
        }
        if (tab === 'fossils') {
          fossilsView(body, fossilsHave);
          return;
        }
        if (tab === 'recipes') {
          recipesView(body, recipesHave);
          return;
        }
      }
      // The place tabs (slice 34): only once there is a second place to turn to; shown on the page, not on a fish card.
      const places = openPlaces();
      if (tab === 'fish' && !open && places.length >= 2) {
        const row = el('div', 'display:flex;gap:4px;margin:0 0 6px');
        for (const id of places) row.append(placeTab(id, id === page, pageProgress(log, id).complete, () => { page = id; selected = null; panel.refresh(true); }));
        pinned.append(row);
      }
      if (open && !log[open.id]) {
        body.append(lockedCard(open, () => { selected = null; panel.refresh(true); }));
        return;
      }
      if (open && log[open.id]) {
        body.append(detail(open, log, () => { selected = null; panel.refresh(); }, spinRod(), museum?.facts?.(open.id) ?? []));
        return;
      }
      const list = speciesAtPlace(page);
      const prog = pageProgress(log, page);
      const head = el('div', `display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:8px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`);
      const found = el('span', '', `Found ${prog.found}/${prog.total}`);
      const gold = el('span', `display:flex;align-items:center;gap:6px;color:${COLORS.gold}`);
      gold.append('Gold', spriteCanvas(starSprite('gold'), 18), `${goldCount(log)}/${POOL_SPECIES.length}`);
      head.append(found, gold);
      body.append(head);
      const grid = el('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px');
      for (const s of list) grid.append(tile(s, log, (id) => { selected = id; panel.refresh(); }));
      body.append(grid);
    },
    onClose,
  );
  return panel;
}
