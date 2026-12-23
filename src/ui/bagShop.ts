import { FONT, FS, LINE } from '../font';
import { fishSizeClass, fishSprite } from '../art/fishArt';
import { coinSprite, lockSprite, wormSprite } from '../art/iconArt';
import { shopIconSprite } from '../art/shopIconArt';
import type { Sprite } from '../art/pixelGrid';
import { SHOP_BAITS } from '../core/data/baits';
import { speciesById } from '../core/data/fish';
import { SHOP } from '../core/data/shop';
import { BAGS } from '../core/data/bags';
import { bagSlotsOf, nextBag } from '../core/bags';
import { sold } from '../core/data/shopStock';
import { TREATS } from '../core/data/treats';
import { treatsOf } from '../core/feeding';
import { QUIET_LAKE } from '../core/data/locations';
import type { Location } from '../core/location';
import { bagTier } from '../core/data/stars';
import { keeperReason, ordinaryValue, sellAllOrdinary, type KeeperReason } from '../core/keepers';
import { RODS } from '../core/data/rods';
import { NIGHT_KIT } from '../core/data/nightKit';
import { CAMP_ITEMS } from '../core/data/camp';
import { RIVER_GEAR_ITEMS } from '../core/data/riverGear';
import { QUARRY_GEAR_ITEMS } from '../core/data/quarryGear';
import { SEA_GEAR_ITEMS } from '../core/data/seaGear';
import { LURES, SPIN_ROD } from '../core/data/spinning';
import { fillText, tr } from '../i18n';
import { buyCampItem, hasCamp } from '../core/camp';
import { GARDEN_ITEMS, GARDEN_STOCK_MAX } from '../core/data/garden';
import { buyGardenItem, gardenStockOf } from '../core/garden';
import type { Line, Reel, Rod } from '../core/gear';
import { gateText, gearUnlocked } from '../core/gearGates';
import {
  bagValue,
  baitCount,
  buyBag,
  buyBait,
  buyLine,
  buyNightKit,
  hasNightKit,
  nightKitForSale,
  buyReel,
  buyLure,
  buyRiverGear,
  buyQuarryGear,
  buySeaGear,
  buySpinRod,
  buyRod,
  buyTreats,
  buyWorms,
  equippedLine,
  equippedReel,
  freeWormsIfStuck,
  hasRiverGear,
  hasQuarryGear,
  hasSeaGear,
  hasSpinRod,
  lureCount,
  ownedRiverGear,
  ownedQuarryGear,
  ownedSeaGear,
  nextLine,
  nextReel,
  nextRod,
  sellOne,
  shopStartTab,
  type BagFish,
  type PlayerState,
} from '../core/inventory';
import { COOK, SPICES, SPICE_JAR_USES, spiceById, type CookMethod, type SpiceId, favouriteSpice } from '../core/data/kitchen';
import { buySpice, cooksLeft, cookCheck, cookable, dishName, dishesOf, dishesValue, jobLeft, jobsOf, jobsOn, methodsOwned, sellAllDishes, sellDish, slotsFree, spiceCount, startCooking, ownedSpices } from '../core/cooking';
import { CRAVING, giveCraving, isWanted, openCraving, reservedDishIndex, type Craving } from '../core/craving';
import { DAY_LENGTH_REAL_MS, MINUTES_PER_DAY } from '../core/clock';
import { DANCE_ITEMS } from '../core/data/dance';
import { buyDanceItem, danceCount } from '../core/dance';
import { sound } from '../audio/sound';
import { fishBoxCanvas } from './logPanel';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { installFrameStyles } from './frames';
import { spriteCanvas } from './spriteCanvas';
import { starRow } from './starRow';

/** The dark inset every shop card sits in. */
const CARD_BG = '#2a1a12';

/** The player state lives in the scene; panels read it and write it back through this. */
export interface PlayerStore {
  get(): PlayerState;
  set(p: PlayerState): void;
  /** The game clock in minutes since day 1 00:00 (cooking times); missing = cooking is not offered. */
  now?(): number;
  /** The real date (Pajkel's craving, slice 57); missing = no craving is shown. */
  today?(): string;
  /** He just ate a dish she gave him: the scene says his line once the panel is closed. */
  cravingFed?(): void;
}

/** Today's craving while he waits for it (slice 57). */
const wishOf = (store: PlayerStore) => (store.today ? openCraving(store.get(), store.today()) : undefined);
const wishText = (c: Craving, key: 'craving.wants' | 'craving.match' = 'craving.wants') => tr(key, { dish: dishName({ speciesId: c.speciesId, method: c.method }) });
const wishLine = (text: string) => {
  const line = el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold};margin:0 0 6px`, text);
  line.dataset.craving = '1';
  return line;
};

export const fishName = (f: BagFish): string => speciesById(f.speciesId)?.name ?? f.speciesId;
const sizeText = (f: BagFish): string => `${f.lengthCm} cm`;

const sectionTitle = (text: string) =>
  el('div', `font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold};margin:12px 0 6px;border-bottom:2px solid ${COLORS.woodLight};padding-bottom:3px`, text);

/** A number with the small coin icon in front (prices, purse, totals). */
export function coinAmount(n: number | string, color: string = COLORS.gold): HTMLElement {
  const box = el('span', `display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-size:${FS.body}px;color:${color}`);
  box.append(spriteCanvas(coinSprite(), 16), el('span', '', String(n)));
  return box;
}

/** Puts "prefix <coin> amount" on a button (woodButton only takes plain text). */
function coinButtonLabel(button: HTMLButtonElement, prefix: string, n: number): void {
  button.style.cssText += ';display:inline-flex;align-items:center;justify-content:center;gap:4px';
  button.replaceChildren(prefix, spriteCanvas(coinSprite(), 16), String(n));
}

/** The little tag on a keeper's row (slice 37): the wood "Fits the checklist!" one, or a gold "Keep" pip for gold, medal and trophy fish. */
function keeperPip(reason: KeeperReason): HTMLElement {
  const checklist = reason === 'checklist';
  const label = checklist ? 'Fits the checklist!' : 'Keep: trophy';
  const colors = checklist ? `background:${COLORS.woodLight};color:#f3e3bf;border:1px solid ${COLORS.outline}` : `background:${COLORS.gold};color:${COLORS.wood};border:1px solid ${COLORS.outline}`;
  const pip = el('span', `font-size:${FS.small}px;padding:0 4px;white-space:nowrap;${colors}`, label);
  pip.dataset.keeper = reason;
  return pip;
}

/** The framed dark tile of one fish or dish (the shop cards' look). */
function rowTile(): HTMLElement {
  installFrameStyles();
  const row = el('div', `display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:5px 6px;margin:0 0 6px;background:${CARD_BG}`);
  row.className = 'rb-box';
  return row;
}

function fishRow(f: BagFish, action?: HTMLElement, keeper?: KeeperReason): HTMLElement {
  const row = rowTile();
  const pic = fishBoxCanvas(fishSprite(f.speciesId, fishSizeClass(f.speciesId, f.lengthCm)), 32);
  const info = el('div', `flex:1;min-width:0;font-size:${FS.body}px`);
  const sp = speciesById(f.speciesId);
  const stars = sp ? starRow(bagTier(f), 2) : undefined;
  const size = el('div', `display:flex;flex-wrap:wrap;align-items:center;column-gap:5px;font-size:${FS.small}px;color:${COLORS.cream}`, `${sizeText(f)} · ${f.weightG}g`);
  if (stars) size.append(stars);
  info.append(el('div', `color:${COLORS.text}`, fishName(f)), size);
  row.append(pic, info, coinAmount(f.price));
  if (action) row.append(action);
  if (keeper) {
    // Its own line under the row, so it never slides beneath the button.
    const line = el('div', 'flex:1 0 100%;display:flex;line-height:1');
    line.append(keeperPip(keeper));
    row.append(line);
  }
  return row;
}

// ---- Icons, cards, the tackle strip ---------------------------------------------------------

/** The item that just got bought: its icon pops the next time it is drawn (consumed on use). */
let popId: string | undefined;

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A small pop (scale up and back, ~250 ms) with a few sparkle pixels flying out. Skipped for reduced motion. */
function popIcon(slot: HTMLElement): void {
  if (reducedMotion() || typeof slot.animate !== 'function') return;
  slot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 250, easing: 'ease-out' });
  const dirs: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.4], [1.4, 0]];
  dirs.forEach(([dx, dy], i) => {
    const spark = el('div', `position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;pointer-events:none;background:${i % 2 ? COLORS.gold : COLORS.text}`);
    slot.append(spark);
    const a = spark.animate(
      [{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx * 30}px,${dy * 30}px)`, opacity: 0 }],
      { duration: 400, easing: 'ease-out' },
    );
    a.onfinish = () => spark.remove();
  });
}

/** A framed wood slot holding a shop icon (`px` is the icon size, a multiple of 16). `dim` greys it a little. */
function iconSlot(id: string, px: number, dim = false): HTMLElement {
  installFrameStyles();
  const slot = el('div', `position:relative;flex:none;box-sizing:border-box;width:${px + 8}px;height:${px + 8}px;display:flex;align-items:center;justify-content:center;background:${COLORS.woodLight}`);
  slot.className = 'rb-box';
  slot.dataset.itemId = id;
  const sprite: Sprite | undefined = shopIconSprite(id);
  if (sprite) {
    const c = spriteCanvas(sprite, px);
    if (dim) c.style.cssText += ';opacity:0.65';
    slot.append(c);
  }
  if (popId === id) {
    popId = undefined;
    requestAnimationFrame(() => popIcon(slot));
  }
  return slot;
}

interface CardOptions {
  id: string;
  name: string;
  /** Price in coins; omit for an item that is already owned. */
  price?: number;
  effect: string;
  /** What is shown in place of the Buy button (e.g. "Best owned"). */
  note?: string;
  /** How many she has already (shown when there is nothing more pressing to say). */
  have?: number;
  coins: number;
  buy?: () => void;
  /** A locked card: dimmed icon and a disabled button saying what is missing (e.g. "Needs the Fiberglass Rod"). */
  locked?: string;
  /** A checklist gate (slice 23a): greyed card, a lock and what is missing, no button and no price button. */
  gate?: string;
  /** A reason the Buy button is off although she has the coins (e.g. "jar is full"). */
  blocked?: string;
}

/**
 * A shop card: a framed tile with the icon, the name and what it does; under them one line with how many she has (or what is
 * missing) on the left and a compact price button on the right. Owned and locked cards have no button.
 */
function itemCard(o: CardOptions): HTMLElement {
  installFrameStyles();
  const missing = o.price === undefined ? 0 : Math.max(0, o.price - o.coins);
  const lockText = o.gate ?? o.locked;
  const locked = lockText !== undefined;
  const card = el('div', `display:flex;flex-direction:column;gap:6px;padding:6px;margin:0 0 8px;background:${CARD_BG}`);
  card.className = 'rb-box';
  if (locked) card.dataset.locked = o.id;
  const top = el('div', 'display:flex;gap:8px;align-items:flex-start');
  const info = el('div', `flex:1;min-width:0;font-size:${FS.body}px;line-height:1`);
  info.append(
    el('div', `color:${locked ? COLORS.dim : COLORS.gold}`, fillText(o.name)),
    el('div', `font-size:${FS.small}px;line-height:0.95;color:${locked ? COLORS.dim : COLORS.cream};margin-top:4px`, fillText(o.effect)),
  );
  top.append(iconSlot(o.id, 48, missing > 0 || locked), info);
  card.append(top);
  const foot = el('div', `display:flex;align-items:center;gap:8px;font-size:${FS.small}px;line-height:1`);
  if (lockText !== undefined) {
    foot.append(spriteCanvas(lockSprite(), 16), el('div', `flex:1;min-width:0;color:${COLORS.cream}`, lockText));
    if (o.price !== undefined) foot.append(coinAmount(o.price, COLORS.dim));
    card.append(foot);
    return card;
  }
  const off = missing > 0 ? tr('shop.short', { n: missing }) : o.blocked;
  const left = off ?? o.note ?? (o.have ? tr('shop.have', { n: o.have }) : '');
  foot.append(el('div', `flex:1;min-width:0;color:${missing > 0 ? COLORS.amber : COLORS.cream}`, left));
  if (o.buy && o.price !== undefined) {
    const b = woodButton('Buy', o.buy, { small: true, disabledReason: off === undefined ? undefined : '', sfx: 'coin' });
    coinButtonLabel(b, tr('tabs.buy'), o.price);
    b.style.cssText += ';flex:none;min-width:112px;min-height:44px';
    b.setAttribute('aria-label', tr('shop.buyAria', { name: fillText(o.name), n: o.price }));
    foot.append(b);
  }
  if (left || foot.children.length > 1) card.append(foot);
  return card;
}

/** "Your tackle": everything she fishes with as a row of icons, the names under them. */
function tackleStrip(items: readonly ({ id: string; name: string } | undefined)[]): HTMLElement {
  installFrameStyles();
  const box = el('div', `padding:6px;margin:0 0 8px;background:${CARD_BG}`);
  box.className = 'rb-box';
  const row = el('div', 'display:flex;flex-wrap:wrap;gap:4px');
  const owned = items.filter((x) => x !== undefined);
  for (const o of owned) row.append(iconSlot(o.id, 32));
  box.append(row, el('div', `font-size:${FS.small}px;line-height:1;color:${COLORS.cream};margin-top:6px`, owned.map((o) => o.name).join(' · ')));
  return box;
}

/** The departments of the Buy tab, each behind an icon. */
type ShopDept = 'bait' | 'gear' | 'camp' | 'spices' | 'garden' | 'dance';
/** The department she looked at last: the shop opens there again. */
let lastDept: ShopDept = 'bait';

/** One department tab: a 32 px icon over a tiny label. */
function deptTab(label: string, iconId: string, active: boolean, onPick: () => void): HTMLButtonElement {
  const b = shopTab('', active, onPick);
  b.style.cssText += `;flex:1 1 0;min-width:0;height:56px;padding:2px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;overflow:hidden;font-size:${FS.tiny}px`;
  const sprite = shopIconSprite(iconId);
  if (sprite) b.append(spriteCanvas(sprite, 32));
  b.append(el('span', '', label));
  return b;
}

/** What the spinning rod does, for its shop card (slice 32). */
const SPIN_ROD_EFFECT = `Casts lures up to ${SPIN_ROD.maxCastM} m. Predators follow, then strike`;

/** A rod's red core as a share of its catch zone: "20%" (slice 23f). */
const coreText = (rod: Rod): string => `${Math.round((rod.barGear.coreShare ?? 0) * 100)}%`;

const rodEffect = (current: Rod, next: Rod): string =>
  `Reach ${current.maxCastM} to ${next.maxCastM} m${next.maxCastM > 15 && current.maxCastM <= 15 ? ' (deep water)' : ''}, catch zone ${Math.round(current.barGear.zoneSize * 100)}% to ${Math.round(next.barGear.zoneSize * 100)}%, red core ${coreText(current)} to ${coreText(next)}`;

/** A card for a line or reel: the next one up with price and effect, or the best one owned. */
function tackleCard(
  owned: Line | Reel | undefined,
  next: Line | Reel | undefined,
  coins: number,
  buy: () => void,
  gate?: string,
): HTMLElement | undefined {
  if (next) return itemCard({ id: next.id, name: next.name, price: next.price, effect: next.effect, coins, buy, gate });
  if (owned) return itemCard({ id: owned.id, name: owned.name, note: tr('shop.best'), effect: owned.effect, coins });
  return undefined;
}

const emptyNote = (text: string) => el('div', `font-size:${FS.body}px;color:${COLORS.cream};padding:6px 0`, text);

/** Real seconds a stretch of game minutes takes ("50 s", "3 min 20 s"). */
export function realTimeText(gameMinutes: number): string {
  const sec = Math.max(1, Math.round((gameMinutes * DAY_LENGTH_REAL_MS) / MINUTES_PER_DAY / 1000));
  return sec < 90 ? `${sec} s` : `${Math.floor(sec / 60)} min${sec % 60 ? ` ${sec % 60} s` : ''}`;
}

/** A selectable box (a method, a spice) on the cook card: gold edge when picked, dim when it cannot be chosen. */
function pickBox(label: string, sub: string, picked: boolean, enabled: boolean, onPick: () => void, iconId?: string): HTMLElement {
  const box = el('button', `display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;margin:0 0 4px;padding:4px 6px;text-align:left;cursor:${enabled ? 'pointer' : 'default'};font:${FS.body}px/${LINE} ${FONT};color:${enabled ? COLORS.text : COLORS.dim};background:${picked ? COLORS.woodLight : '#2a1a12'};border:2px solid ${picked ? COLORS.gold : COLORS.outline}`);
  box.type = 'button';
  box.dataset.pick = label;
  if (iconId) {
    const sprite = shopIconSprite(iconId);
    if (sprite) box.append(spriteCanvas(sprite, 32));
  }
  const text = el('div', 'flex:1;min-width:0');
  text.append(el('div', '', label), el('div', `font-size:${FS.small}px;color:${enabled ? COLORS.cream : COLORS.dim}`, sub));
  box.append(text);
  if (enabled) box.addEventListener('click', () => { sound.play('tap'); onPick(); });
  return box;
}

/**
 * The cook card (slice 40): pick the method and the spice for one bag fish. The fish leaves the bag when she starts. The price is not shown, so the
 * favourite spice is Pajkel's to hint at, not the card's.
 */
export function openCookCard(store: PlayerStore, index: number, place: Location, onDone: () => void): PanelHandle | undefined {
  const fish = store.get().bag[index];
  if (!fish || !store.now) return undefined;
  const now = store.now;
  let method: CookMethod = methodsOwned(store.get()).find((m) => slotsFree(store.get(), m) > 0 && cooksLeft(store.get(), m, now()) > 0) ?? methodsOwned(store.get())[0] ?? 'grill';
  let spice: SpiceId | undefined;
  const panel: PanelHandle = openPanel(
    'Cook',
    (body, _pinned, footer) => {
      const p = store.get();
      body.append(fishRow(fish));
      const wish = wishOf(store);
      if (wish) body.append(wishLine(wishText(wish, wish.speciesId === fish.speciesId && wish.method === method ? 'craving.match' : 'craving.wants')));
      body.append(sectionTitle('How'));
      for (const m of methodsOwned(p)) {
        const free = slotsFree(p, m);
        const first = jobsOn(p, m).map((j) => jobLeft(j, now())).sort((x, y) => x - y)[0];
        const left = cooksLeft(p, m, now());
        const status = left <= 0 ? (m === 'grill' ? fillText("{companion}'s done grilling for today.") : fillText("{companion}'s done smoking for today.")) : free > 0 ? `${left} left today, takes ${realTimeText(COOK[m].minutes)}` : `Full, next in ${realTimeText(first ?? 0)}`;
        body.append(pickBox(`${COOK[m].name} (${COOK[m].slots === 1 ? '1 fish' : `${COOK[m].slots} fish`})`, status, method === m, free > 0 && left > 0, () => { method = m; panel.refresh(); }, m));
      }
      body.append(sectionTitle('Spice'));
      body.append(pickBox('No spice', 'Just the fish', spice === undefined, true, () => { spice = undefined; panel.refresh(); }));
      for (const o of ownedSpices(p)) {
        body.append(pickBox(`${spiceById(o.id)!.name} (${o.count})`, spiceById(o.id)!.effect, spice === o.id, true, () => { spice = o.id; panel.refresh(); }, o.id));
      }
      if (ownedSpices(p).length === 0) body.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};padding:2px 0`, 'No spices yet. The shop sells them in the Buy tab.'));
      const err = cookCheck(p, index, method, spice, place.checklistId, now());
      const go = woodButton('Start cooking', () => {
        const r = startCooking(store.get(), index, method, spice, now(), place.checklistId);
        if (!r.ok) return;
        sound.play(method === 'grill' ? 'sizzle' : 'tap');
        store.set(r.state);
        panel.close();
        onDone();
      }, err ? { disabledReason: err === 'full' ? 'full' : err === 'doneToday' ? 'done for today' : err === 'dishesFull' ? 'too many dishes' : '' } : { sfx: null });
      go.style.cssText += ';width:100%;margin-top:8px';
      footer.append(go);
    },
    () => undefined,
  );
  return panel;
}

/** The kitchen's list in the bag: what is cooking and how long it has left. */
function kitchenList(p: PlayerState, now: number): HTMLElement | undefined {
  const jobs = jobsOf(p);
  if (jobs.length === 0) return undefined;
  const wrap = el('div', '');
  wrap.append(sectionTitle('In the kitchen'));
  jobs.forEach((j, n) => {
    const row = el('div', `display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid ${COLORS.woodLight};font-size:${FS.body}px`);
    const left = el('div', `color:${COLORS.cream};white-space:nowrap`, realTimeText(jobLeft(j, now)));
    left.dataset.jobTime = String(n);
    row.append(iconSlot(j.method, 32), el('div', `flex:1;min-width:0;color:${COLORS.text}`, dishName(j)), left);
    wrap.append(row);
  });
  return wrap;
}

/** The bag: what she caught, its size and price, and the total value. Once there is fish, a footer sends her to the Shop (`goShop`). A fish she may cook has a Cook button. */
export function openBagPanel(store: PlayerStore, onClose: () => void, goShop?: () => void, place: Location = QUIET_LAKE): PanelHandle {
  let timer: ReturnType<typeof setInterval> | undefined;
  let jobsShown = 0;
  const stopTimer = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
  };
  // The times in the kitchen list tick down while the bag is open: only the time texts change each second; a finished or new job rebuilds the list.
  const tick = () => {
    const p = store.get();
    const jobs = jobsOf(p);
    if (jobs.length !== jobsShown) {
      panel.refresh();
      return;
    }
    const now = store.now?.();
    if (now === undefined) return;
    jobs.forEach((j, n) => {
      const cell = document.querySelector<HTMLElement>(`[data-job-time="${n}"]`);
      if (cell) cell.textContent = realTimeText(jobLeft(j, now));
    });
  };
  const panel: PanelHandle = openPanel(
    () => `Bag (${store.get().bag.length}/${bagSlotsOf(store.get())})`,
    (body, _pinned, footer) => {
      const { bag } = store.get();
      jobsShown = jobsOf(store.get()).length;
      if (jobsShown > 0 && store.now) timer ??= setInterval(tick, 1000);
      else stopTimer();
      if (bag.length === 0) body.append(emptyNote('The bag is empty. Go catch something!'));
      bag.forEach((f, i) => {
        const cook = store.now && cookable(store.get(), i, place.checklistId)
          ? woodButton('Cook', () => { openCookCard(store, i, place, () => panel.refresh()); }, { small: true, variant: 'wood' })
          : undefined;
        body.append(fishRow(f, cook, keeperReason(store.get(), f, place.checklistId)));
      });
      const total = el('div', `margin-top:10px;font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold};display:flex;justify-content:flex-end;align-items:center;gap:6px`, 'Total value:');
      total.append(coinAmount(bagValue(bag)));
      body.append(total);
      const kitchen = store.now ? kitchenList(store.get(), store.now()) : undefined;
      if (kitchen) body.append(kitchen);
      if (bag.length > 0 && goShop) {
        const go = el('div', `display:flex;align-items:center;gap:8px;margin-top:8px;padding-top:8px;border-top:2px solid ${COLORS.woodLight}`);
        go.append(el('div', `flex:1;min-width:0;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, 'Sell fish at the Shop'));
        const b = woodButton('Go to Shop', goShop, { small: true, variant: 'wood' });
        b.style.flex = 'none';
        go.append(b);
        footer.append(go);
      }
    },
    () => {
      stopTimer();
      onClose();
    },
  );
  return panel;
}

/** One of the two shop tabs: 44 px tall, the active one lighter wood with a gold underline. */
export function shopTab(label: string, active: boolean, onPick: () => void): HTMLButtonElement {
  const b = el(
    'button',
    [
      'flex:1',
      'white-space:nowrap',
      'height:44px',
      'box-sizing:border-box',
      'padding:0 6px',
      'cursor:pointer',
      `font:${FS.body}px/${LINE} ${FONT}`,
      `color:${active ? COLORS.text : COLORS.cream}`,
      `background:${active ? COLORS.woodLight : '#2a1a12'}`,
      `border:2px solid ${COLORS.outline}`,
      `border-bottom:3px solid ${active ? COLORS.gold : COLORS.outline}`,
    ].join(';'),
    label,
  );
  b.type = 'button';
  b.setAttribute('role', 'tab');
  b.setAttribute('aria-selected', String(active));
  b.addEventListener('click', () => {
    if (!active) {
      sound.play('tap');
      onPick();
    }
  });
  return b;
}

/** The shop: Sell and Buy tabs (opens on Sell when the bag has fish, else Buy; `startTab` forces one). */
export function openShopPanel(store: PlayerStore, onClose: () => void, startTab?: 'sell' | 'buy', place: Location = QUIET_LAKE): PanelHandle {
  const stock = place.shop;
  let ownerNote = '';
  /** What happened when she gave Pajkel his dish (slice 57); stays until the panel closes. */
  let fed: HTMLElement | undefined;
  let tab: 'sell' | 'buy' = startTab ?? shopStartTab(store.get());
  const apply = (r: { ok: boolean; state: PlayerState }, boughtId?: string) => {
    store.set(r.state);
    if (r.ok && boughtId) popId = boughtId;
  };
  const panel: PanelHandle = openPanel(
    `Shop · ${place.name}`,
    (body, pinned) => {
      // Soft-lock guard: runs every time the shop is (re)drawn.
      const guard = freeWormsIfStuck(store.get());
      if (guard.granted) {
        store.set(guard.state);
        ownerNote = 'The bait shop owner slips you a few worms';
      }
      // One height for every tab, so the tabs stay under the finger.
      body.style.height = '80vh';
      const p = store.get();
      const purse = el('div', `display:flex;align-items:center;gap:14px;font-size:${FS.body}px;color:${COLORS.cream}`);
      const worms = el('span', 'display:inline-flex;align-items:center;gap:4px');
      worms.append(spriteCanvas(wormSprite(), 16), el('span', '', String(p.worms)));
      purse.append(coinAmount(p.coins, COLORS.cream), worms);
      pinned.append(purse);
      if (ownerNote) pinned.append(el('div', `font-size:${FS.body}px;color:${COLORS.gold};margin-top:6px`, ownerNote));

      const tabs = el('div', 'display:flex;gap:4px;margin:8px 0 6px');
      tabs.append(
        shopTab(tr('tabs.sell', { n: p.bag.length + dishesOf(p).length }), tab === 'sell', () => {
          tab = 'sell';
          panel.refresh(true);
        }),
        shopTab(tr('tabs.buy'), tab === 'buy', () => {
          tab = 'buy';
          panel.refresh(true);
        }),
      );
      pinned.append(tabs);

      if (tab === 'sell') {
        const dishes = dishesOf(p);
        const wish = wishOf(store);
        const reserved = store.today ? reservedDishIndex(p, store.today()) : -1;
        const give = (i: number) => {
          const r = giveCraving(store.get(), i, store.today!());
          if (!r.ok) return;
          store.set(r.state);
          store.cravingFed?.();
          fed = el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold};margin:0 0 6px`);
          fed.dataset.cravingFed = '1';
          const paid = el('div', 'display:flex;align-items:center;flex-wrap:wrap;gap:6px', tr('craving.ate'));
          paid.append(coinAmount(r.coins));
          fed.append(paid);
          if (r.reward?.kind === 'hint') {
            const [speciesId, method] = r.reward.key.split(':') as [string, CookMethod];
            const family = tr(`craving.family.${spiceById(favouriteSpice(speciesId, method))!.family}`);
            fed.append(el('div', '', tr('craving.newHint', { dish: dishName({ speciesId, method }), family })));
          } else if (r.reward) fed.append(el('div', '', tr('craving.extra', { n: r.reward.coins })));
          panel.refresh(true);
        };
        if (fed) body.append(fed);
        else if (wish) body.append(wishLine(wishText(wish)));
        const dishBlock = () => {
          if (dishes.length === 0) return;
          body.append(sectionTitle(`Dishes (${dishes.length})`));
          dishes.forEach((d, i) => {
            const row = rowTile();
            row.append(iconSlot(d.method, 32), el('div', `flex:1;min-width:0;font-size:${FS.body}px;color:${COLORS.text}`, dishName(d)), coinAmount(d.price));
            row.append(woodButton('Sell', () => {
              const r = sellDish(store.get(), i);
              if (r.ok) store.set(r.state);
              panel.refresh();
            }, { small: true, sfx: 'coin', variant: 'wood' }));
            body.append(row);
            if (isWanted(wish, d)) {
              const b = woodButton(tr('craving.give'), () => give(i), { sfx: 'coin' });
              b.style.cssText += ';width:100%;margin:4px 0 6px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 8px';
              const pay = el('span', 'display:inline-flex;align-items:center;gap:4px', tr('craving.pays'));
              pay.append(spriteCanvas(coinSprite(), 16), String(d.price * CRAVING.payMultiplier));
              b.append(pay);
              b.dataset.give = '1';
              body.append(b);
            }
          });
        };
        const bulk = dishes.filter((_, i) => i !== reserved);
        if (bulk.length > 0) {
          const allDishes = woodButton('Sell dishes', () => {
            const r = sellAllDishes(store.get(), store.today ? reservedDishIndex(store.get(), store.today()) : -1);
            if (r.ok) store.set(r.state);
            panel.refresh();
          }, { sfx: 'coin', variant: 'wood' });
          coinButtonLabel(allDishes, 'Sell dishes +', dishesValue(bulk));
          allDishes.style.cssText += ';width:100%;margin-bottom:4px';
          pinned.append(allDishes);
          if (reserved >= 0) pinned.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};margin-bottom:4px`, tr('craving.kept')));
        }
        // The dish he is waiting for goes above the fish, where she sees it.
        const dishesFirst = reserved >= 0;
        if (dishesFirst) dishBlock();
        if (p.bag.length === 0) {
          if (dishes.length === 0) body.append(emptyNote('Nothing to sell.'));
          if (!dishesFirst) dishBlock();
          return;
        }
        // "Sell all" is pinned above the list; each row's own Sell is wood so it is the only gold button.
        const ordinary = ordinaryValue(p, place.checklistId);
        const onlyKeepers = ordinary === 0 && sellAllOrdinary(p, place.checklistId).ok === false;
        const all = woodButton('Sell all', () => {
          apply(sellAllOrdinary(store.get(), place.checklistId));
          panel.refresh();
        }, onlyKeepers ? { disabledReason: 'Only keepers left' } : { sfx: 'coin' });
        if (!onlyKeepers) coinButtonLabel(all, 'Sell all +', ordinary);
        all.style.cssText += ';width:100%;margin-bottom:4px';
        pinned.append(all);
        if (!onlyKeepers && p.bag.some((f) => keeperReason(p, f, place.checklistId))) {
          pinned.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};margin-bottom:4px`, 'Keepers stay. Sell them one by one.'));
        }
        p.bag.forEach((f, i) => {
          body.append(
            fishRow(
              f,
              woodButton('Sell', () => {
                apply(sellOne(store.get(), i));
                panel.refresh();
              }, { small: true, sfx: 'coin', variant: 'wood' }),
              keeperReason(p, f, place.checklistId),
            ),
          );
        });
        if (!dishesFirst) dishBlock();
        return;
      }

      // The Buy tab is split into departments, each behind an icon; an empty one gets no tab.
      const dept: Record<ShopDept, HTMLElement> = { bait: el('div'), gear: el('div'), camp: el('div'), spices: el('div'), garden: el('div'), dance: el('div') };
      // Dog treats for Bestia's bowl (slice 30): a basic, sold at every place, first in the list under its own small heading.
      if (sold(stock, TREATS.id)) {
        dept.camp.append(
          sectionTitle(tr('common.feedHeading')),
          itemCard({
            id: TREATS.id,
            name: `${TREATS.name} x${TREATS.packSize}`,
            have: treatsOf(p),
            price: TREATS.price,
            effect: fillText("For {dog}'s bowl by the car. She will be so pleased."),
            coins: p.coins,
            buy: () => {
              apply(buyTreats(store.get(), stock), TREATS.id);
              panel.refresh();
            },
          }),
        );
      }
      dept.bait.append(
        itemCard({
          id: 'worms',
          name: 'Worm pack',
          have: p.worms,
          price: SHOP.wormPackPrice,
          effect: `${SHOP.wormPackSize} worms for bait`,
          coins: p.coins,
          buy: () => {
            apply(buyWorms(store.get(), stock), 'worms');
            panel.refresh();
          },
        }),
      );

      // The special baits (slice 15c), packs of 10; glow bait is not sold.
      for (const bait of SHOP_BAITS.filter((b) => sold(stock, b.id))) {
        const pack = bait.pack!;
        dept.bait.append(
          itemCard({
            id: bait.id,
            name: bait.name,
            have: baitCount(p, bait.id),
            price: pack.price,
            effect: `${pack.size} per pack. ${bait.effect}`,
            coins: p.coins,
            buy: () => {
              apply(buyBait(store.get(), bait.id, stock), bait.id);
              panel.refresh();
            },
          }),
        );
      }

      // The spices (slice 40): jars of five, by place; shown once she owns a grill or a smoker.
      if (stock.spices.length > 0 && methodsOwned(p).length > 0) {
        dept.spices.append(sectionTitle('Spices'));
        for (const sp of SPICES.filter((x) => sold(stock, x.id))) {
          dept.spices.append(
            itemCard({
              id: sp.id,
              name: sp.name,
            have: spiceCount(p, sp.id),
              price: sp.price,
              effect: `${SPICE_JAR_USES} uses. ${sp.effect}`,
              coins: p.coins,
              blocked: (() => { const t = buySpice(p, sp.id, stock); return !t.ok && t.error === 'jarFull' ? 'jar is full' : undefined; })(),
              buy: () => {
                apply(buySpice(store.get(), sp.id, stock), sp.id);
                panel.refresh();
              },
            }),
          );
        }
      }

      // The weather dance's ingredients (slice 46): sold at every place, one of each makes one dance.
      if (stock.dance.length > 0) {
        dept.dance.append(sectionTitle(tr('dance.shopHeading')), el('div', `font-size:${FS.small}px;color:${COLORS.cream};margin:-2px 0 2px`, tr('dance.shopNote')));
        for (const item of DANCE_ITEMS.filter((x) => sold(stock, x.id))) {
          const name = tr(`dance.${item.id}.name`);
          dept.dance.append(
            itemCard({
              id: item.id,
              name: name,
            have: danceCount(p, item.id),
              price: item.price,
              effect: tr(`dance.${item.id}.effect`),
              coins: p.coins,
              blocked: (() => { const t = buyDanceItem(p, item.id, stock); return !t.ok && t.error === 'full' ? 'enough' : undefined; })(),
              buy: () => {
                apply(buyDanceItem(store.get(), item.id, stock), item.id);
                panel.refresh();
              },
            }),
          );
        }
      }

      // The garden (slice 47): seeds, fertiliser and compost for the glasshouse, once she owns it (sold at every place).
      if (hasCamp(p, 'glasshouse')) {
        dept.garden.append(sectionTitle(tr('garden.shopHeading')));
        for (const item of GARDEN_ITEMS.filter((x) => sold(stock, x.id))) {
          const have = gardenStockOf(p, item.id);
          dept.garden.append(
            itemCard({
              id: item.id,
              name: `${item.name} x${item.pack}`,
            have: have,
              price: item.price,
              effect: fillText(item.effect),
              coins: p.coins,
              blocked: have >= GARDEN_STOCK_MAX ? 'stock is full' : undefined,
              buy: () => {
                apply(buyGardenItem(store.get(), item.id, stock), item.id);
                panel.refresh();
              },
            }),
          );
        }
      }

      const rodNow = RODS.find((r) => r.id === p.rodId) ?? RODS[0];
      // Rods, lines and reels are the lake's section ("Upgrades"); the river sells its own items under `stock.gearTitle` ("River tackle", slice 25g).
      const lakeGear = stock.gear.some((id) => RODS.some((r) => r.id === id));
      dept.gear.append(sectionTitle(lakeGear ? 'Upgrades' : stock.gearTitle ?? 'River gear'));
      if (stock.gear.length === 0) dept.gear.append(emptyNote(stock.gearEmpty ?? 'Nothing for sale here yet.'));
      const rod = nextRod(p);
      const gateOf = (id: string) => (gearUnlocked(id, p) ? undefined : gateText(id, p));
      if (lakeGear) dept.gear.append(
        rod
          ? itemCard({
              gate: gateOf(rod.id),
              id: rod.id,
              name: rod.name,
              price: rod.price,
              effect: rodEffect(rodNow, rod),
              coins: p.coins,
              buy: () => {
                apply(buyRod(store.get(), stock), rod.id);
                panel.refresh();
              },
            })
          : itemCard({
              id: rodNow.id,
              name: rodNow.name,
              note: tr('shop.best'),
              effect: `Reach ${rodNow.maxCastM} m, catch zone ${Math.round(rodNow.barGear.zoneSize * 100)}%, red core ${coreText(rodNow)}`,
              coins: p.coins,
            }),
      );
      const line = nextLine(p);
      const reel = nextReel(p);
      const lineCard = lakeGear && (!line || sold(stock, line.id)) ? tackleCard(equippedLine(p), line, p.coins, () => {
        apply(buyLine(store.get(), stock), line?.id);
        panel.refresh();
      }, line ? gateOf(line.id) : undefined) : undefined;
      const reelCard = lakeGear && (!reel || sold(stock, reel.id)) ? tackleCard(equippedReel(p), reel, p.coins, () => {
        apply(buyReel(store.get(), stock), reel?.id);
        panel.refresh();
      }, reel ? gateOf(reel.id) : undefined) : undefined;
      if (lineCard) dept.gear.append(lineCard);
      if (reelCard) dept.gear.append(reelCard);

      // River tackle (slice 25g): the trotting float and the heavy lead, bought once each, behind river checklist bundles.
      for (const item of RIVER_GEAR_ITEMS.filter((g) => sold(stock, g.id))) {
        dept.gear.append(
          hasRiverGear(p, item.id)
            ? itemCard({ id: item.id, name: item.name, note: 'Owned', effect: item.effect, coins: p.coins })
            : itemCard({
                gate: gateOf(item.id),
                id: item.id,
                name: item.name,
                price: item.price,
                effect: item.effect,
                coins: p.coins,
                buy: () => {
                  apply(buyRiverGear(store.get(), item.id, stock), item.id);
                  panel.refresh();
                },
              }),
        );
      }

      // Quarry tackle (slice 35f): the polarised glasses and the deep sinker, bought once each, behind quarry checklist bundles.
      for (const item of QUARRY_GEAR_ITEMS.filter((g) => sold(stock, g.id))) {
        dept.gear.append(
          hasQuarryGear(p, item.id)
            ? itemCard({ id: item.id, name: item.name, note: 'Owned', effect: item.effect, coins: p.coins })
            : itemCard({
                gate: gateOf(item.id),
                id: item.id,
                name: item.name,
                price: item.price,
                effect: item.effect,
                coins: p.coins,
                buy: () => {
                  apply(buyQuarryGear(store.get(), item.id, stock), item.id);
                  panel.refresh();
                },
              }),
        );
      }

      // Sea tackle (slice 51e): the grip lead and the bait spade, bought once each, behind sea checklist bundles.
      for (const item of SEA_GEAR_ITEMS.filter((g) => sold(stock, g.id))) {
        dept.gear.append(
          hasSeaGear(p, item.id)
            ? itemCard({ id: item.id, name: item.name, note: 'Owned', effect: item.effect, coins: p.coins })
            : itemCard({
                gate: gateOf(item.id),
                id: item.id,
                name: item.name,
                price: item.price,
                effect: item.effect,
                coins: p.coins,
                buy: () => {
                  apply(buySeaGear(store.get(), item.id, stock), item.id);
                  panel.refresh();
                },
              }),
        );
      }

      // The spinning rod and its lures (slice 32), in the River tackle: the rod once (behind a river bundle), the lures one at a time and as often as she likes.
      if (sold(stock, SPIN_ROD.id)) {
        dept.gear.append(
          hasSpinRod(p)
            ? itemCard({ id: SPIN_ROD.id, name: SPIN_ROD.name, note: 'Owned', effect: SPIN_ROD_EFFECT, coins: p.coins })
            : itemCard({
                gate: gateOf(SPIN_ROD.id),
                id: SPIN_ROD.id,
                name: SPIN_ROD.name,
                price: SPIN_ROD.price,
                effect: SPIN_ROD_EFFECT,
                coins: p.coins,
                buy: () => {
                  apply(buySpinRod(store.get(), stock), SPIN_ROD.id);
                  panel.refresh();
                },
              }),
        );
      }
      for (const lure of LURES.filter((l) => sold(stock, l.id))) {
        const have = lureCount(p, lure.id);
        dept.gear.append(
          itemCard({
            gate: hasSpinRod(p) ? gateOf(lure.id) : undefined,
            id: lure.id,
            name: lure.name,
            price: lure.price,
            ...(have > 0 ? { note: `Owned: ${have}` } : {}),
            effect: lure.effect,
            coins: p.coins,
            ...(hasSpinRod(p) ? {} : { locked: `Needs the ${SPIN_ROD.name}` }),
            buy: () => {
              apply(buyLure(store.get(), lure.id, stock), lure.id);
              panel.refresh();
            },
          }),
        );
      }

      // The night kit (slice 16): always shown; locked until the fiberglass rod (or better) is owned.
      if (sold(stock, NIGHT_KIT.id)) dept.gear.append(
        hasNightKit(p)
          ? itemCard({ id: NIGHT_KIT.id, name: NIGHT_KIT.name, note: 'Owned', effect: NIGHT_KIT.effect, coins: p.coins })
          : itemCard({
              id: NIGHT_KIT.id,
              name: NIGHT_KIT.name,
              price: NIGHT_KIT.price,
              effect: NIGHT_KIT.effect,
              coins: p.coins,
              locked: nightKitForSale(p) ? undefined : `Needs the ${RODS.find((r) => r.id === NIGHT_KIT.needsRodId)?.name ?? 'Fiberglass Rod'}`,
              buy: () => {
                apply(buyNightKit(store.get(), stock), NIGHT_KIT.id);
                panel.refresh();
              },
            }),
      );

      // Bags (slice 36): sold at every place, each replaces the last. The ones she has outgrown show as owned; a bigger one behind the checklist is locked.
      if (stock.bags.length > 0) dept.gear.append(sectionTitle(tr('common.bagsHeading')));
      for (const bag of BAGS.filter((b) => sold(stock, b.id))) {
        dept.gear.append(
          bag.slots <= bagSlotsOf(p)
            ? itemCard({ id: bag.id, name: bag.name, note: 'Owned', effect: bag.effect, coins: p.coins })
            : itemCard({
                gate: gateOf(bag.id),
                // In order (2026-11-29): a bigger bag waits until the one before it is bought.
                ...(nextBag(p)?.id === bag.id ? {} : { locked: `Buy the ${BAGS[BAGS.findIndex((b) => b.id === bag.id) - 1]?.name ?? 'smaller bag'} first` }),
                id: bag.id,
                name: bag.name,
                price: bag.price,
                effect: bag.effect,
                coins: p.coins,
                buy: () => {
                  apply(buyBag(store.get(), bag.id, stock), bag.id);
                  panel.refresh();
                },
              }),
        );
      }

      // Your tackle: the rod, line and reel she owns (slice 15b), under what is for sale.
      dept.gear.append(sectionTitle('Your tackle'));
      dept.gear.append(
        tackleStrip([
          rodNow,
          equippedLine(p),
          equippedReel(p),
          ...(hasNightKit(p) ? [NIGHT_KIT] : []),
          ...ownedRiverGear(p),
          ...ownedQuarryGear(p),
          ...ownedSeaGear(p),
          ...(hasSpinRod(p) ? [SPIN_ROD] : []),
        ]),
      );

      // The camp (slice 23e): small things for the grass by the car, mostly cosmetic; each is bought once.
      if (stock.camp.length > 0) dept.camp.append(sectionTitle('Camp'));
      for (const item of CAMP_ITEMS.filter((c) => sold(stock, c.id))) {
        dept.camp.append(
          hasCamp(p, item.id)
            ? itemCard({ id: item.id, name: item.name, note: 'Owned', effect: item.effect, coins: p.coins })
            : itemCard({
                id: item.id,
                name: item.name,
                price: item.price,
                effect: item.effect,
                coins: p.coins,
                buy: () => {
                  apply(buyCampItem(store.get(), item.id, stock), item.id);
                  panel.refresh();
                },
              }),
        );
      }

      const depts: { id: ShopDept; label: string; icon: string }[] = [
        { id: 'bait', label: tr('shop.cat.bait'), icon: 'worms' },
        { id: 'gear', label: tr('shop.cat.gear'), icon: rodNow.id },
        stock.camp.length > 0 ? { id: 'camp', label: tr('shop.cat.camp'), icon: 'tent' } : { id: 'camp', label: tr('shop.cat.dog'), icon: TREATS.id },
        { id: 'spices', label: tr('shop.cat.spices'), icon: 'paprika' },
        { id: 'garden', label: tr('shop.cat.garden'), icon: 'seeds' },
        { id: 'dance', label: tr('shop.cat.dance'), icon: 'owlFeather' },
      ];
      const open = depts.filter((d) => dept[d.id].children.length > 0);
      const shown = open.find((d) => d.id === lastDept) ?? open[0];
      const row = el('div', 'display:flex;gap:3px;margin:0 0 8px');
      for (const d of open) row.append(deptTab(d.label, d.icon, d === shown, () => { lastDept = d.id; panel.refresh(true); }));
      pinned.append(row);
      // A department that opens with a heading needs no gap above it.
      const first = dept[shown.id].firstElementChild as HTMLElement | null;
      if (first) first.style.marginTop = '0';
      body.append(dept[shown.id]);
    },
    onClose,
  );
  return panel;
}
