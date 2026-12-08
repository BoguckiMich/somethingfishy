import { FONT, FS, LINE } from '../font';
import { coinSprite } from '../art/iconArt';
import { fossilIconSprite } from '../art/fossilArt';
import type { Sprite } from '../art/pixelGrid';
import { shopIconSprite } from '../art/shopIconArt';
import { chestSprite } from '../art/treasureArt';
import { iconSprite as xmasIconSprite } from '../art/xmasArt';
import { baitById } from '../core/data/baits';
import { fossilById } from '../core/data/fossils';
import type { Loot } from '../core/treasure';
import { tr, trList } from '../i18n';
import { sound } from '../audio/sound';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/** The picture of what was inside (a coin, the bait's own shop icon, the treats, the lucky stone, the fossil's slab). */
export function lootSprite(loot: Loot): Sprite {
  switch (loot.kind) {
    case 'coins':
      return coinSprite();
    case 'bait':
      return shopIconSprite(loot.baitId) ?? coinSprite();
    case 'treats':
      return shopIconSprite('treats') ?? coinSprite();
    case 'lucky':
      return xmasIconSprite('lucky');
    case 'fossil':
      return fossilIconSprite(loot.fossilId);
  }
}

/** What the card says about the loot, one line. */
export function lootText(loot: Loot): string {
  switch (loot.kind) {
    case 'coins':
      return tr(loot.big ? 'treasure.coinsBig' : 'treasure.coins', { n: loot.coins });
    case 'bait':
      return tr('treasure.bait', { name: baitById(loot.baitId)?.name ?? loot.baitId, n: loot.n });
    case 'treats':
      return tr('treasure.treats', { n: loot.n });
    case 'lucky':
      return tr('treasure.lucky', { n: loot.charges });
    case 'fossil':
      return tr('treasure.fossil', { name: fossilById(loot.fossilId)?.name ?? loot.fossilId });
  }
}

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The chest picture box: the chest at 6x, closed at first; `open()` swaps to the open chest with a hop and a few sparks. */
function chestBox(): { box: HTMLElement; open: () => void } {
  const box = el('div', `position:relative;box-sizing:border-box;width:100%;height:124px;display:flex;align-items:center;justify-content:center;background:${COLORS.woodLight};overflow:hidden`);
  box.className = 'rb-box';
  box.dataset.chest = 'closed';
  let pic = spriteCanvas(chestSprite(false), 96);
  box.append(pic);
  const open = (): void => {
    const next = spriteCanvas(chestSprite(true), 96);
    pic.replaceWith(next);
    pic = next;
    box.dataset.chest = 'open';
    if (reducedMotion() || typeof next.animate !== 'function') return;
    next.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-10px) scale(1.08)' }, { transform: 'translateY(0) scale(1)' }], { duration: 320, easing: 'ease-out' });
    const dirs: [number, number][] = [[-1, -1.2], [1, -1.2], [-1.6, -0.2], [1.6, -0.2], [-0.5, -1.8], [0.5, -1.8]];
    dirs.forEach(([dx, dy], i) => {
      const spark = el('div', `position:absolute;left:50%;top:44%;width:5px;height:5px;margin:-2px;pointer-events:none;background:${i % 2 ? COLORS.gold : COLORS.text}`);
      box.append(spark);
      const a = spark.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx * 44}px,${dy * 44}px)`, opacity: 0 }], { duration: 650, easing: 'ease-out' });
      a.onfinish = () => spark.remove();
    });
  };
  return { box, open };
}

/** How long the closed chest sits before the lid opens (ms). */
export const CHEST_OPEN_DELAY_MS = 450;

/**
 * The "Treasure!" card (slice 53): shown after the catch screen of a fight that held a chest. The chest sits closed for a moment, the lid flips open
 * with a hop and some sparks, then what was inside fades in under it. Only a view: the scene has already put the loot in the player's pocket.
 * `chests` is her lifetime count, shown small at the bottom.
 */
export function showTreasureCard(loot: Loot, chests: number, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    tr('treasure.title'),
    (body) => {
      const col = el('div', 'display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center');
      const { box, open } = chestBox();
      const reveal = el('div', 'display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;opacity:0;transition:opacity 0.35s');
      reveal.dataset.loot = loot.kind;
      const icon = spriteCanvas(lootSprite(loot), 48);
      reveal.append(
        icon,
        el('div', `font:${FS.heading}px/${LINE} ${FONT};color:${COLORS.gold}`, lootText(loot)),
        el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, pickFlavour()),
        el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, tr('treasure.found', { n: chests })),
      );
      const close = woodButton(tr('treasure.close'), () => panel.close());
      close.style.cssText += ';width:100%;margin-top:4px';
      col.append(box, reveal, close);
      body.append(col);
      const reveal2 = (): void => {
        open();
        sound.play(loot.kind === 'coins' ? 'coin' : 'sparkle');
        reveal.style.opacity = '1';
      };
      if (reducedMotion()) reveal2();
      else setTimeout(reveal2, CHEST_OPEN_DELAY_MS);
    },
    onClose,
  );
  return panel;
}

function pickFlavour(): string {
  const lines = trList('treasure.flavour');
  return lines[Math.floor(Math.random() * lines.length)] ?? '';
}
