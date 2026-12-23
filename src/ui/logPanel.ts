import { FONT, FS, LINE } from '../font';
import { fillText, tr, tx } from '../i18n';
import { fishSizeClass, fishSprite } from '../art/fishArt';
import { fishSilhouette } from '../art/fishVariants';
import { spriteToRgba, TRANSPARENT, type Sprite } from '../art/pixelGrid';
import { PAL } from '../art/palette';
import { isLegendary, isTrophy, isUnique, COUNTED_SPECIES, POOL_SPECIES, SPECIES, type Species } from '../core/data/fish';
import { formatCatchSize } from '../core/fish';
import { ODD_TAG, bestStar, bitesNow, canMaster, filterSpecies, goldCount, isMastered, lockedHint, masteryProgress, missingBlocker, neighbourSpecies, pageMastery, pageProgress, speciesAtPlace, speciesCaught, wherePlaces, whereWhen, type FishLog, type LogFilter, type LogNow } from '../core/fishLog';
import { LOCATIONS, locationById } from '../core/data/locations';
import { likedFeatures } from '../core/features';
import { weatherSprite } from '../art/weatherArt';
import { knowledgeRows, type KnowledgeRow } from '../core/fishKnowledge';
import { shopIconSprite } from '../art/shopIconArt';
import { halfSunSprite, moonSprite, sunSprite, wavesSprite } from '../art/clockIconArt';

import { starRow } from './starRow';
import { crownSprite, starSprite } from '../art/starArt';
import { spriteCanvas } from './spriteCanvas';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { shopTab } from './bagShop';
import { stickGroundSprite } from '../art/characters';
import { sticksAt } from '../core/data/sticks';
import { normalizeSticks } from '../core/sticks';
import { shelfButton } from './treasurePanels';
import { FOSSILS } from '../core/data/fossils';
import { normalizeFossils } from '../core/fossils';
import { fossilIconSprite } from '../art/fossilArt';
import { RECIPE_CARDS, dishName } from '../core/cooking';
import { spiceById } from '../core/data/kitchen';
import { COOK } from '../core/data/kitchen';
import { albumView, type AlbumViewState } from './albumView';
import type { Photo } from '../core/album';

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

/** A small gold square in a tile's top-right corner: this species bites right now (slice 45). */
function bitesDot(): HTMLElement {
  const d = el('div', `position:absolute;top:4px;right:4px;box-sizing:border-box;width:10px;height:10px;background:${COLORS.gold};border:2px solid ${COLORS.outline}`);
  d.dataset.bitesNow = '1';
  d.setAttribute('aria-label', tr('log.filterNow'));
  return d;
}

function tile(s: Species, log: FishLog, onOpen: (id: string) => void, bites = false): HTMLElement {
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
    'position:relative',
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
    // A mastered fish wears a crown above its stars (slice 45).
    if (isMastered(log, s)) t.append(spriteCanvas(crownSprite(), 18));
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
  if (bites) t.append(bitesDot());
  return t;
}

/** What a fish card needs to step to its neighbours on the page (slice 45); the buttons are left out when there is nobody to step to. */
interface CardNav {
  onPrev: () => void;
  onNext: () => void;
}

/** Prev | Back | Next: Back keeps the width, the two steppers are small wood buttons beside it. */
function cardButtons(onBack: () => void, nav?: CardNav): HTMLElement {
  const row = el('div', 'display:flex;gap:6px;width:100%;margin-top:4px');
  const back = woodButton(tr('log.back'), onBack, { variant: 'wood' });
  back.style.cssText += ';flex:1;min-width:0';
  if (nav) {
    const step = (label: string, go: () => void) => {
      const b = woodButton(label, go, { variant: 'wood', small: true });
      b.style.cssText += ';flex:none;white-space:nowrap;padding:8px 10px';
      return b;
    };
    row.append(step(tr('log.prev'), nav.onPrev), back, step(tr('log.next'), nav.onNext));
  } else row.append(back);
  return row;
}

/** The card a tap on a locked tile opens: the depth and time spelled out at body size, and what is in her way when she can fix it. */
function lockedCard(s: Species, onBack: () => void, nav?: CardNav, blocker?: 'reach'): HTMLElement {
  const col = el('div', 'display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center');
  const rare = isTrophy(s);
  col.append(
    el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${rare ? COLORS.gold : COLORS.dim}`, rare ? '?' : '???'),
    ...(rare ? [fishCanvas(fishSilhouette(s.id), 150, 4)] : [hintIcons(s, 36)]),
    el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, lockedHint(s).text),
  );
  if (blocker === 'reach') col.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.gold}`, tr('log.rodTooShort')));
  col.append(cardButtons(onBack, nav));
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

/** The mastery line of a pool fish's card: "Mastered" with a crown, or what is left (a gold star picture between plain words; VT323 has no star or check glyph). */
function masteryLine(s: Species, log: FishLog): HTMLElement | undefined {
  if (!canMaster(s)) return undefined;
  const m = masteryProgress(log, s);
  const row = el('div', `display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 6px;font-size:${FS.small}px;line-height:${LINE}`);
  if (m.mastered) {
    row.style.color = COLORS.gold;
    row.append(spriteCanvas(crownSprite(), 18), el('span', '', tr('log.mastered')));
    return row;
  }
  row.style.color = COLORS.cream;
  const star = spriteCanvas(starSprite('gold'), 18);
  if (!m.gold) star.style.opacity = '0.4';
  // Two short lines, so a narrow card never breaks one in the middle: the gold star, then the catches.
  const goldLine = el('div', 'display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px');
  goldLine.append(el('span', '', tr('log.masteryHead')), star, el('span', `color:${m.gold ? COLORS.cream : COLORS.dim}`, tr(m.gold ? 'log.masteryGoldDone' : 'log.masteryGoldTodo')));
  const col = el('div', `display:flex;flex-direction:column;align-items:center;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`);
  col.append(goldLine, el('div', '', tr('log.masteryCaught', { n: Math.min(m.count, m.need), m: m.need })));
  return col;
}

/** "Likes: lily pads, reed bed" (slice 54): the water features that hold more of this species, from the places' data; nothing for a fish without a favourite. */
function likesLine(s: Species): HTMLElement[] {
  const names = [...new Set(likedFeatures(LOCATIONS, s.id).map((l) => tr(`feature.name.${l.feature.kind}` as 'feature.name.lilyPads')))];
  return names.length > 0 ? [el('div', `font-size:${FS.small}px;color:${COLORS.cream}`, tr('feature.likes', { list: names.join(', ') }))] : [];
}

function detail(s: Species, log: FishLog, onBack: () => void, spinRod = false, storyFacts: readonly string[] = [], nav?: CardNav, factText?: string): HTMLElement {
  const entry = log[s.id]!;
  const col = el('div', 'display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center');
  const art = el('div', `box-sizing:border-box;width:100%;height:96px;display:flex;align-items:center;justify-content:center;background:${COLORS.woodLight}`);
  art.className = isUnique(s) ? 'rb-box rb-legend' : 'rb-box';
  art.append(artOf(s, log, 150, 6));
  col.append(
    art,
    el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.text}`, s.name),
    ...(s.odd ? [el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};letter-spacing:1px`, ODD_TAG)] : []),
    el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold}`, tx('Record: {0}', formatCatchSize(entry.bestLengthCm, entry.bestWeightG))),
    ...[starRow(bestStar(log, s), 2)].filter((x): x is HTMLCanvasElement => !!x),
    ...[masteryLine(s, log)].filter((x): x is HTMLElement => !!x),
    // "Caught xN" only where the mastery line does not already say "n/25 caught".
    ...(canMaster(s) && !masteryProgress(log, s).mastered && entry.count < masteryProgress(log, s).need ? [] : [el('div', `font-size:${FS.body}px;color:${COLORS.cream}`, tx('Caught x{0}', entry.count))]),
    el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, factText ?? s.fact),
    // A line a chapter added (slice 35d: the Pale One's page after O3).
    ...storyFacts.map((f) => el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold}`, f)),
    el('div', `font-size:${FS.small}px;color:${COLORS.cream}`, whereWhen(s)),
    el('div', `font-size:${FS.small}px;color:${COLORS.dim}`, wherePlaces(s)),
    ...likesLine(s),
  );
  const rows = knowledgeRows(s, entry.count, spinRod);
  if (rows.length) {
    const know = el('div', 'display:flex;flex-direction:column;gap:3px;width:100%;margin-top:2px');
    for (const r of rows) know.append(knowledgeLine(r));
    col.append(know);
  }
  col.append(cardButtons(onBack, nav));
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
  else text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.dim}`, '???'), el('div', `font:${FS.small}px/${LINE} ${FONT};color:${COLORS.dim}`, tx('Look for a glint in the quarry wall.')));
  row.append(art, text);
  return row;
}

/** Shown on an empty Fossils page: they come with the quarry's story and, by day, a glint in the cliff. */
const FOSSIL_HINT = tx('None yet. The quarry story gets to them in a few days; by day, watch the cliff for a glint.');

/** The Fossils tab (slice 35d): the six fossils in their order, found ones with their fact; "Found n/6" on top. */
function fossilsView(body: HTMLElement, have: readonly string[]): void {
  const n = FOSSILS.filter((f) => have.includes(f.id)).length;
  body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, tx('Found {0}/{1}', n, FOSSILS.length)));
  // None yet (2026-11-29, user): say where they come from, so an empty page does not look broken.
  if (n === 0) body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};opacity:0.75`, FOSSIL_HINT));
  const col = el('div', 'display:flex;flex-direction:column;gap:6px');
  for (const f of FOSSILS) col.append(fossilRow(f, have.includes(f.id)));
  body.append(col);
}

/** One card of the recipe book (slice 40): the fish and its dish with the favourite spice, or "???" until Pajkel's recipe is found. */
function recipeRow(card: (typeof RECIPE_CARDS)[number], found: boolean, hinted: boolean): HTMLElement {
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
    text.append(el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.dim}`, tx('{0} {1}: ???', COOK[card.method].verb, sp.name.toLowerCase())), el('div', `font:${FS.small}px/${LINE} ${FONT};color:${hinted ? COLORS.gold : COLORS.dim}`, hinted ? tr('craving.hint', { family: tr(`craving.family.${spiceById(card.spice)!.family}`) }) : tx('Cook it with the right spice.')));
  }
  row.append(pic, text);
  return row;
}

/** The Recipes tab: every species x method, found ones with their spice; "Found n/m" on top. */
function recipesView(body: HTMLElement, have: readonly string[], hints: readonly string[]): void {
  body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, tx('Found {0}/{1}', have.length, RECIPE_CARDS.length)));
  if (have.length === 0) body.append(el('div', `text-align:center;margin-bottom:8px;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};opacity:0.75`, fillText('Cook a fish with the spice it loves and {companion} writes the recipe down. Miss, and you get a hint.')));
  const col = el('div', 'display:flex;flex-direction:column;gap:6px');
  for (const c of RECIPE_CARDS) col.append(recipeRow(c, have.includes(c.key), hints.includes(c.key)));
  body.append(col);
}

export type LogTab = 'fish' | 'sticks' | 'fossils' | 'recipes' | 'album';

/** What the Sticks and Fossils tabs need: the sticks she has, which place's museum it is, the fossils (the tab shows once the quarry was visited or a fossil found), and the lines chapters add to a fish's page. */
export interface LogSticks {
  sticks: () => readonly string[];
  placeId: string;
  startTab?: LogTab;
  /** The photo album (slice 58) and how to delete one (its index, oldest first). */
  album?: () => readonly Photo[];
  deletePhoto?: (index: number) => void;
  /** The recipes found (keys) and whether the Recipes tab shows at all (slice 40: once she owns a grill or smoker or found one). */
  recipes?: () => readonly string[];
  /** The recipes Pajkel hinted at (slice 57). */
  recipeHints?: () => readonly string[];
  recipeTab?: () => boolean;
  /** The fossils found, and whether the Fossils tab shows at all (slice 35d). */
  fossils?: () => readonly string[];
  fossilTab?: () => boolean;
  /** Story lines added to a species' page, by species id. */
  facts?: (speciesId: string) => readonly string[];
  /** A fact that replaces the species' own on its page (the Pale One after the epilogue, slice 51f). */
  factReplace?: (speciesId: string) => string | undefined;
}

/** The places the Fish tab has a page for (slice 34): the open ones in map order, and the one she stands at. */
export interface LogPages {
  open: () => readonly string[];
  current: string;
  /** Dev: open on this page. */
  startPage?: string;
  /** Where, when and with what she fishes right now (slice 45): the bites-now dot, the Now chip and the rod line read it fresh on every redraw. */
  now?: () => LogNow;
}

/** A filter chip (All / Missing / Now): the shop tab's look, smaller. */
function filterChip(label: string, active: boolean, onPick: () => void): HTMLButtonElement {
  const b = shopTab(label, active, onPick);
  b.style.height = '36px';
  b.style.fontSize = `${FS.small}px`;
  b.style.padding = '0 2px';
  return b;
}

/** Short tab labels, so four places fit on one line at 360 px ("Old quarry" wrapped). */
const PLACE_TAB: Record<string, string> = { 'quiet-lake': tx('Lake'), 'river-bend': tx('River'), 'old-quarry': tx('Quarry'), 'sea-pier': tx('Sea') };
/** The pond's tab (slice 60) is in the strings. */
const tabName = (placeId: string): string => (placeId === 'frozen-pond' ? tr('pond.tab') : placeId === 'underground-lake' ? tr('cave.tab') : PLACE_TAB[placeId] ?? locationById(placeId).name);

/** A place tab: the place's short name, and a small gold check when every species of its page is found. */
function placeTab(placeId: string, active: boolean, complete: boolean, onPick: () => void): HTMLButtonElement {
  const b = shopTab(tabName(placeId), active, onPick);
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
  // The filter chip (slice 45): kept while the panel is open, back to All each time it is opened.
  let filter: LogFilter = 'all';
  const photos: AlbumViewState = { open: null, confirming: false };
  let tab: LogTab = museum && (museum.startTab === 'sticks' || (museum.startTab === 'album' && museum.album) || (museum.startTab === 'fossils' && museum.fossilTab?.()) || (museum.startTab === 'recipes' && museum.recipeTab?.())) ? museum.startTab : 'fish';
  const openPlaces = (): readonly string[] => (pages ? pages.open() : []);
  let page = pages?.startPage && openPlaces().includes(pages.startPage) ? pages.startPage : pages?.current ?? 'quiet-lake';
  // Opened on a species: show the page it is on (this place's when it lives here too).
  if (selected && !speciesAtPlace(page).some((s) => s.id === selected)) page = openPlaces().find((p) => speciesAtPlace(p).some((s) => s.id === selected)) ?? page;
  const panel: PanelHandle = openPanel(
    tx('{0}/{1} species', speciesCaught(getLog()), COUNTED_SPECIES.length),
    (body, pinned) => {
      const log = getLog();
      const open = tab === 'fish' ? SPECIES.find((s) => s.id === selected) : undefined;
      // The tabs (Fish | Sticks), shown on the two main pages and not on a fish card.
      if (museum && !open && !(tab === 'album' && photos.open !== null)) {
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
        const albumHave = museum.album?.() ?? [];
        // The album's tab sits third, before the place-bound museums.
        if (museum.album) tabs.insertBefore(shopTab(tr('tabs.album', { n: albumHave.length }), tab === 'album', () => { tab = 'album'; photos.open = null; panel.refresh(true); }), tabs.children[2] ?? null);
        if (tabs.children.length > 2) {
          // Three or more tabs at 360 px: a smaller label that never wraps. Four go two by two, five three and two, so nothing is cut
          // (B1 / slice 44: a long Polish label like "Skamieniałości" keeps its full width).
          const count = tabs.children.length;
          if (count > 3) tabs.style.flexWrap = 'wrap';
          for (const b of Array.from(tabs.children) as HTMLElement[]) {
            b.style.fontSize = `${Math.round(FS.body * 0.84)}px`;
            b.style.whiteSpace = 'nowrap';
            b.style.padding = '0 2px';
            if (count > 3) b.style.flex = count === 4 ? '1 0 45%' : '1 0 30%';
          }
        }
        pinned.append(tabs);
        if (tab === 'album') {
          albumView(body, albumHave, photos, (reset) => panel.refresh(reset), (i) => museum.deletePhoto?.(i));
          return;
        }
        if (tab === 'sticks') {
          sticksView(body, museum.placeId, have);
          const shelf = shelfButton(); // Bestia's treasures (slice 62a)
          if (shelf) body.prepend(shelf);
          return;
        }
        if (tab === 'fossils') {
          fossilsView(body, fossilsHave);
          return;
        }
        if (tab === 'recipes') {
          recipesView(body, recipesHave, museum.recipeHints?.() ?? []);
          return;
        }
      }
      // A photo shown big has no tabs over it.
      if (tab === 'album' && museum) {
        albumView(body, museum.album?.() ?? [], photos, (reset) => panel.refresh(reset), (i) => museum.deletePhoto?.(i));
        return;
      }
      // The place tabs (slice 34): only once there is a second place to turn to; shown on the page, not on a fish card.
      const places = openPlaces();
      if (tab === 'fish' && !open && places.length >= 2) {
        const row = el('div', 'display:flex;gap:4px;margin:0 0 6px');
        for (const id of places) row.append(placeTab(id, id === page, pageProgress(log, id).complete, () => { page = id; selected = null; if (filter === 'now') filter = 'all'; panel.refresh(true); }));
        // At 360 px four places need a smaller label to share a line; five or six go three to a line.
        if (places.length > 3) {
          if (places.length > 4) row.style.flexWrap = 'wrap';
          for (const b of Array.from(row.children) as HTMLElement[]) {
            b.style.fontSize = `${Math.round(FS.body * 0.84)}px`;
            b.style.padding = '0 2px';
            if (places.length > 4) b.style.flex = '1 0 30%';
          }
        }
        pinned.append(row);
      }
      // Where she fishes now: the Now chip and the dot belong to the page of the place she stands at.
      const now = pages?.now?.();
      const here = !!now && page === pages?.current;
      if (filter === 'now' && !here) filter = 'all';
      const pageList = speciesAtPlace(page);
      const shown = filterSpecies(pageList, log, filter, here ? now : undefined);
      if (open) {
        // Prev / Next walk the page in log order inside the filter (the whole page when this one is not in it, e.g. it stopped biting).
        const walk = shown.some((x) => x.id === open.id) ? shown : pageList;
        const go = (step: 1 | -1) => () => { selected = neighbourSpecies(walk, open.id, step)?.id ?? selected; panel.refresh(true); };
        const nav: CardNav | undefined = walk.length > 1 ? { onPrev: go(-1), onNext: go(1) } : undefined;
        if (!log[open.id]) {
          body.append(lockedCard(open, () => { selected = null; panel.refresh(true); }, nav, now ? missingBlocker(open, page, now.reachM) : undefined));
        } else {
          body.append(detail(open, log, () => { selected = null; panel.refresh(); }, spinRod(), museum?.facts?.(open.id) ?? [], nav, museum?.factReplace?.(open.id)));
        }
        return;
      }
      // The chips under the tabs: All, Missing, and Now on the page of the place she stands at.
      const chips = el('div', 'display:flex;gap:4px;margin:0 0 6px');
      const chip = (f: LogFilter, key: 'log.filterAll' | 'log.filterMissing' | 'log.filterNow') => chips.append(filterChip(tr(key), filter === f, () => { filter = f; panel.refresh(true); }));
      chip('all', 'log.filterAll');
      chip('missing', 'log.filterMissing');
      if (here) chip('now', 'log.filterNow');
      pinned.append(chips);
      const prog = pageProgress(log, page);
      const crowns = pageMastery(log, page);
      const head = el('div', `display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:2px 6px;margin-bottom:8px;white-space:nowrap;font-size:${Math.round(FS.body * 0.66)}px;line-height:${LINE};color:${COLORS.cream}`);
      const found = el('span', '', tx('Found {0}/{1}', prog.found, prog.total));
      const gold = el('span', `display:flex;align-items:center;gap:6px;color:${COLORS.gold}`);
      gold.append(tx('Gold'), spriteCanvas(starSprite('gold'), 18), `${goldCount(log)}/${POOL_SPECIES.length}`);
      const crown = el('span', `display:flex;align-items:center;gap:6px;color:${COLORS.gold}`);
      crown.append(tr('log.crowns', { n: crowns.mastered, m: crowns.total }), spriteCanvas(crownSprite(), 18));
      head.append(found, gold, crown);
      body.append(head);
      if (shown.length === 0 && filter !== 'all') {
        body.append(el('div', `text-align:center;margin-top:12px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, tr(filter === 'now' ? 'log.emptyNow' : 'log.emptyMissing')));
        return;
      }
      const grid = el('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px');
      for (const s of shown) grid.append(tile(s, log, (id) => { selected = id; panel.refresh(); }, here && bitesNow(s, now!)));
      body.append(grid);
    },
    onClose,
  );
  return panel;
}
