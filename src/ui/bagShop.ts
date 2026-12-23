import { FONT, FS, LINE } from '../font';
import { fishSizeClass, fishSprite } from '../art/fishArt';
import { coinSprite, lockSprite, wormSprite } from '../art/iconArt';
import { shopIconSprite } from '../art/shopIconArt';
import { iconSprite } from '../art/xmasArt';
import { itemById } from '../core/christmas/items';
import type { Sprite } from '../art/pixelGrid';
import { speciesById } from '../core/data/fish';
import { bagSlotsOf } from '../core/bags';
import { TREATS } from '../core/data/treats';
import { QUIET_LAKE } from '../core/data/locations';
import type { Location } from '../core/location';
import { bagTier } from '../core/data/stars';
import { keeperReason, ordinaryValue, sellAllOrdinary, type KeeperReason } from '../core/keepers';
import { fillText, tr, tx } from '../i18n';
import { bagValue, freeWormsIfStuck, sellOne, shopStartTab, type BagFish, type PlayerState } from '../core/inventory';
import { COOK, spiceById, type CookMethod, type SpiceId, favouriteSpice } from '../core/data/kitchen';
import { cooksLeft, cookCheck, cookable, dishName, dishesOf, dishesValue, jobLeft, jobsOf, jobsOn, methodsOwned, sellAllDishes, sellDish, slotsFree, startCooking, ownedSpices } from '../core/cooking';
import { CRAVING, giveCraving, isWanted, openCraving, reservedDishIndex, type Craving } from '../core/craving';
import { DAY_LENGTH_REAL_MS, MINUTES_PER_DAY } from '../core/clock';
import { sound } from '../audio/sound';
import { fishBoxCanvas } from './logPanel';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { installFrameStyles } from './frames';
import { spriteCanvas } from './spriteCanvas';
import { starRow } from './starRow';
import { rodInHand, shopCatalogue, tackleOf, type ShopDept, type ShopItem } from './shopCatalogue';

/** The icon of anything on sale: the clothes have theirs with the rest of the wardrobe. */
const goodsIcon = (id: string): Sprite | undefined => shopIconSprite(id) ?? (itemById(id) ? iconSprite(id, 16) : undefined);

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
  const label = checklist ? tx('Fits the checklist!') : tx('Keep: trophy');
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
  const sprite: Sprite | undefined = goodsIcon(id);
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

/**
 * A shop card: a framed tile with the icon, the name and what it does; under them one line with how many she has (or what is
 * missing) on the left and a compact price button on the right. Owned and locked cards have no button.
 */
function itemCard(o: ShopItem, coins: number, onBuy: () => void): HTMLElement {
  installFrameStyles();
  const missing = o.price === undefined ? 0 : Math.max(0, o.price - coins);
  const locked = o.locked !== undefined;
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
  if (locked) {
    foot.append(spriteCanvas(lockSprite(), 16), el('div', `flex:1;min-width:0;color:${COLORS.cream}`, o.locked));
    if (o.price !== undefined) foot.append(coinAmount(o.price, COLORS.dim));
    card.append(foot);
    return card;
  }
  const off = missing > 0 ? tr('shop.short', { n: missing }) : o.blocked;
  const left = off ?? o.note ?? (o.have ? tr('shop.have', { n: o.have }) : '');
  foot.append(el('div', `flex:1;min-width:0;color:${missing > 0 ? COLORS.amber : COLORS.cream}`, left));
  if (o.buy && o.price !== undefined) {
    const b = woodButton(tx('Buy'), onBuy, { small: true, disabledReason: off === undefined ? undefined : '', sfx: 'coin' });
    coinButtonLabel(b, tr('tabs.buy'), o.price);
    b.style.cssText += ';flex:none;min-width:112px;min-height:44px';
    b.setAttribute('aria-label', tr('shop.buyAria', { name: fillText(o.name), n: o.price }));
    foot.append(b);
  }
  if (left || foot.children.length > 1) card.append(foot);
  return card;
}

/** "Your tackle": everything she fishes with as a row of icons, the names under them. */
function tackleStrip(owned: readonly { id: string; name: string }[]): HTMLElement {
  installFrameStyles();
  const box = el('div', `padding:6px;margin:0 0 8px;background:${CARD_BG}`);
  box.className = 'rb-box';
  const row = el('div', 'display:flex;flex-wrap:wrap;gap:4px');
  for (const o of owned) row.append(iconSlot(o.id, 32));
  box.append(row, el('div', `font-size:${FS.small}px;line-height:1;color:${COLORS.cream};margin-top:6px`, owned.map((o) => o.name).join(' · ')));
  return box;
}

/** The department she looked at last: the shop opens there again. */
let lastDept: ShopDept = 'bait';

/** One department tab: a 32 px icon over a tiny label. */
function deptTab(label: string, iconId: string, active: boolean, onPick: () => void): HTMLButtonElement {
  const b = shopTab('', active, onPick);
  b.style.cssText += `;flex:1 1 0;min-width:0;height:56px;padding:2px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;overflow:hidden;font-size:${FS.tiny}px`;
  const sprite = goodsIcon(iconId);
  if (sprite) b.append(spriteCanvas(sprite, 32));
  b.append(el('span', '', label));
  return b;
}

const emptyNote = (text: string) => el('div', `font-size:${FS.body}px;color:${COLORS.cream};padding:6px 0`, text);

/** Real seconds a stretch of game minutes takes ("50 s", "3 min 20 s"). */
export function realTimeText(gameMinutes: number): string {
  const sec = Math.max(1, Math.round((gameMinutes * DAY_LENGTH_REAL_MS) / MINUTES_PER_DAY / 1000));
  return sec < 90 ? tx('{0} s', sec) : sec % 60 ? tx('{0} min {1} s', Math.floor(sec / 60), sec % 60) : tx('{0} min', Math.floor(sec / 60));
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
    tx('Cook'),
    (body, _pinned, footer) => {
      const p = store.get();
      body.append(fishRow(fish));
      const wish = wishOf(store);
      if (wish) body.append(wishLine(wishText(wish, wish.speciesId === fish.speciesId && wish.method === method ? 'craving.match' : 'craving.wants')));
      body.append(sectionTitle(tx('How')));
      for (const m of methodsOwned(p)) {
        const free = slotsFree(p, m);
        const first = jobsOn(p, m).map((j) => jobLeft(j, now())).sort((x, y) => x - y)[0];
        const left = cooksLeft(p, m, now());
        const status = left <= 0 ? (m === 'grill' ? fillText("{companion}'s done grilling for today.") : fillText("{companion}'s done smoking for today.")) : free > 0 ? tx('{0} left today, takes {1}', left, realTimeText(COOK[m].minutes)) : tx('Full, next in {0}', realTimeText(first ?? 0));
        body.append(pickBox(tx('{1} ({0} fish)', COOK[m].slots, COOK[m].name), status, method === m, free > 0 && left > 0, () => { method = m; panel.refresh(); }, m));
      }
      body.append(sectionTitle(tx('Spice')));
      body.append(pickBox(tx('No spice'), tx('Just the fish'), spice === undefined, true, () => { spice = undefined; panel.refresh(); }));
      for (const o of ownedSpices(p)) {
        body.append(pickBox(`${spiceById(o.id)!.name} (${o.count})`, spiceById(o.id)!.effect, spice === o.id, true, () => { spice = o.id; panel.refresh(); }, o.id));
      }
      if (ownedSpices(p).length === 0) body.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};padding:2px 0`, tx('No spices yet. The shop sells them in the Buy tab.')));
      const err = cookCheck(p, index, method, spice, place.checklistId, now());
      const go = woodButton(tx('Start cooking'), () => {
        const r = startCooking(store.get(), index, method, spice, now(), place.checklistId);
        if (!r.ok) return;
        sound.play(method === 'grill' ? 'sizzle' : 'tap');
        store.set(r.state);
        panel.close();
        onDone();
      }, err ? { disabledReason: err === 'full' ? tx('full') : err === 'doneToday' ? tx('done for today') : err === 'dishesFull' ? tx('too many dishes') : '' } : { sfx: null });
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
  wrap.append(sectionTitle(tx('In the kitchen')));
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
    () => tx('Bag ({0}/{1})', store.get().bag.length, bagSlotsOf(store.get())),
    (body, _pinned, footer) => {
      const { bag } = store.get();
      jobsShown = jobsOf(store.get()).length;
      if (jobsShown > 0 && store.now) timer ??= setInterval(tick, 1000);
      else stopTimer();
      if (bag.length === 0) body.append(emptyNote(tx('The bag is empty. Go catch something!')));
      bag.forEach((f, i) => {
        const cook = store.now && cookable(store.get(), i, place.checklistId)
          ? woodButton(tx('Cook'), () => { openCookCard(store, i, place, () => panel.refresh()); }, { small: true, variant: 'wood' })
          : undefined;
        body.append(fishRow(f, cook, keeperReason(store.get(), f, place.checklistId)));
      });
      const total = el('div', `margin-top:10px;font:${FS.body}px/${LINE} ${FONT};color:${COLORS.gold};display:flex;justify-content:flex-end;align-items:center;gap:6px`, tx('Total value:'));
      total.append(coinAmount(bagValue(bag)));
      body.append(total);
      const kitchen = store.now ? kitchenList(store.get(), store.now()) : undefined;
      if (kitchen) body.append(kitchen);
      if (bag.length > 0 && goShop) {
        const go = el('div', `display:flex;align-items:center;gap:8px;margin-top:8px;padding-top:8px;border-top:2px solid ${COLORS.woodLight}`);
        go.append(el('div', `flex:1;min-width:0;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream}`, tx('Sell fish at the Shop')));
        const b = woodButton(tx('Go to Shop'), goShop, { small: true, variant: 'wood' });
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
    tx('Shop · {0}', place.name),
    (body, pinned) => {
      // Soft-lock guard: runs every time the shop is (re)drawn.
      const guard = freeWormsIfStuck(store.get());
      if (guard.granted) {
        store.set(guard.state);
        ownerNote = tx('The bait shop owner slips you a few worms');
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
          body.append(sectionTitle(tx('Dishes ({0})', dishes.length)));
          dishes.forEach((d, i) => {
            const row = rowTile();
            row.append(iconSlot(d.method, 32), el('div', `flex:1;min-width:0;font-size:${FS.body}px;color:${COLORS.text}`, dishName(d)), coinAmount(d.price));
            row.append(woodButton(tx('Sell'), () => {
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
          const allDishes = woodButton(tx('Sell dishes'), () => {
            const r = sellAllDishes(store.get(), store.today ? reservedDishIndex(store.get(), store.today()) : -1);
            if (r.ok) store.set(r.state);
            panel.refresh();
          }, { sfx: 'coin', variant: 'wood' });
          coinButtonLabel(allDishes, tx('Sell dishes +'), dishesValue(bulk));
          allDishes.style.cssText += ';width:100%;margin-bottom:4px';
          pinned.append(allDishes);
          if (reserved >= 0) pinned.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};margin-bottom:4px`, tr('craving.kept')));
        }
        // The dish he is waiting for goes above the fish, where she sees it.
        const dishesFirst = reserved >= 0;
        if (dishesFirst) dishBlock();
        if (p.bag.length === 0) {
          if (dishes.length === 0) body.append(emptyNote(tx('Nothing to sell.')));
          if (!dishesFirst) dishBlock();
          return;
        }
        // "Sell all" is pinned above the list; each row's own Sell is wood so it is the only gold button.
        const ordinary = ordinaryValue(p, place.checklistId);
        const onlyKeepers = ordinary === 0 && sellAllOrdinary(p, place.checklistId).ok === false;
        const all = woodButton(tx('Sell all'), () => {
          apply(sellAllOrdinary(store.get(), place.checklistId));
          panel.refresh();
        }, onlyKeepers ? { disabledReason: tx('Only keepers left') } : { sfx: 'coin' });
        if (!onlyKeepers) coinButtonLabel(all, tx('Sell all +'), ordinary);
        all.style.cssText += ';width:100%;margin-bottom:4px';
        pinned.append(all);
        if (!onlyKeepers && p.bag.some((f) => keeperReason(p, f, place.checklistId))) {
          pinned.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};margin-bottom:4px`, tx('Keepers stay. Sell them one by one.')));
        }
        p.bag.forEach((f, i) => {
          body.append(
            fishRow(
              f,
              woodButton(tx('Sell'), () => {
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
      const shelves = shopCatalogue(p, stock, store.today?.());
      const depts: { id: ShopDept; label: string; icon: string }[] = [
        { id: 'bait', label: tr('shop.cat.bait'), icon: 'worms' },
        { id: 'gear', label: tr('shop.cat.gear'), icon: rodInHand(p).id },
        stock.camp.length > 0 ? { id: 'camp', label: tr('shop.cat.camp'), icon: 'tent' } : { id: 'camp', label: tr('shop.cat.dog'), icon: TREATS.id },
        { id: 'spices', label: tr('shop.cat.spices'), icon: 'paprika' },
        { id: 'garden', label: tr('shop.cat.garden'), icon: 'seeds' },
        { id: 'clothes', label: tr('shop.cat.clothes'), icon: 'strawHat' },
        { id: 'dance', label: tr('shop.cat.dance'), icon: 'owlFeather' },
      ];
      const open = depts.filter((d) => shelves[d.id].length > 0);
      const shown = open.find((d) => d.id === lastDept) ?? open[0];
      const row = el('div', 'display:flex;gap:3px;margin:0 0 8px');
      for (const d of open) row.append(deptTab(d.label, d.icon, d === shown, () => { lastDept = d.id; panel.refresh(true); }));
      pinned.append(row);
      for (const shelf of shelves[shown.id]) {
        if (shelf.heading) body.append(sectionTitle(shelf.heading));
        if (shelf.note) body.append(el('div', `font-size:${FS.small}px;color:${COLORS.cream};margin:-2px 0 2px`, shelf.note));
        if (shelf.empty) body.append(emptyNote(shelf.empty));
        for (const item of shelf.items) {
          body.append(itemCard(item, p.coins, () => {
            apply(item.buy!(store.get()), item.id);
            panel.refresh();
          }));
        }
      }
      if (shown.id === 'gear') body.append(sectionTitle(tx('Your tackle')), tackleStrip(tackleOf(p)));
      // A department that opens with a heading needs no gap above it.
      const first = body.firstElementChild as HTMLElement | null;
      if (first) first.style.marginTop = '0';
    },
    onClose,
  );
  return panel;
}
