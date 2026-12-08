import { DECOR_SPRITES, fairyIconSprite, upgradeIconSprite } from '../art/glasshouseDecorArt';
import { shopIconSprite } from '../art/shopIconArt';
import { canIconSprite } from '../art/glasshouseArt';
import { DECORATIONS, GARDEN_UPGRADES, type DecorId, type GardenUpgradeId } from '../core/data/gardenUpgrades';
import { decorOn, hasDecor, upgradeStatus } from '../core/gardenUpgrades';
import type { PlayerState } from '../core/inventory';
import { FS, LINE } from '../font';
import { tr, type LineKey } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';
import type { Sprite } from '../art/pixelGrid';

/** What the card needs from the scene (it never saves by itself). */
export interface UpgradesStore {
  player(): PlayerState;
  /** Buys one; the scene saves, plays the coin and redraws. Returns false when the rules refused (the card then just refreshes). */
  buyUpgrade(id: GardenUpgradeId): boolean;
  buyDecor(id: DecorId): boolean;
  setDecor(id: DecorId, on: boolean): void;
}

/** The icon of an upgrade: the plots, the can, the sprinkler and the soil each get a small picture (16 px, shown 2x). */
function upgradeSprite(id: GardenUpgradeId): Sprite {
  if (id === 'plot5' || id === 'plot6') return shopIconSprite('seeds') ?? upgradeIconSprite();
  if (id === 'bigCan' || id === 'sprinkler') return canIconSprite();
  return shopIconSprite('compost') ?? upgradeIconSprite();
}

const heading = (text: string): HTMLElement =>
  el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold};margin:10px 0 2px;border-bottom:2px solid ${COLORS.woodLight};padding-bottom:3px`, text);

/**
 * The glasshouse upgrades card (slice 50): the five upgrades with price, effect and state (owned / buy / needs another first), then the
 * decorations, each bought once and then switched on and off. A tap on a Buy button buys at once (the price is on the button, the coins
 * are shown at the top).
 */
export function openUpgradesCard(store: UpgradesStore, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    () => tr('garden.upCard.title'),
    (body, pinned) => {
      const p = store.player();
      pinned.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.gold};margin:0 0 4px`, tr('garden.upCard.coins', { n: p.coins })));
      const row = (icon: HTMLElement, name: string, effect: string, action: HTMLElement, note = ''): HTMLElement => {
        const r = el('div', 'display:flex;align-items:center;gap:8px;margin-top:6px;padding:4px 0');
        const text = el('div', 'flex:1;min-width:0;overflow-wrap:anywhere');
        text.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, name), el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, effect));
        if (note) text.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.amber}`, note));
        r.append(icon, text, action);
        return r;
      };
      const tag = (label: string): HTMLElement => el('div', `flex:none;width:88px;text-align:center;font-size:${FS.body}px;color:${COLORS.dim}`, label);
      const sized = (b: HTMLButtonElement): HTMLButtonElement => {
        b.style.minWidth = '88px';
        b.style.minHeight = '44px';
        b.style.flex = 'none';
        return b;
      };

      body.append(heading(tr('garden.upCard.upgrades')));
      for (const u of GARDEN_UPGRADES) {
        const name = tr(`garden.up.${u.id}.name` as LineKey);
        const status = upgradeStatus(p, u.id);
        let action: HTMLElement;
        if (status === 'owned') action = tag(tr('garden.upCard.owned'));
        else {
          const afford = p.coins >= u.price;
          action = sized(
            woodButton(tr('garden.upCard.buy', { price: u.price }), () => {
              store.buyUpgrade(u.id);
              panel.refresh();
            }, afford && status === 'available' ? { sfx: null } : { disabledReason: '' }),
          );
          action.dataset.buyUpgrade = u.id;
        }
        const r = row(spriteCanvas(upgradeSprite(u.id), 32), name, tr(`garden.up.${u.id}.effect` as LineKey), action, status === 'needsFirst' ? tr('garden.upCard.needs', { name: tr(`garden.up.${u.needs}.name` as LineKey) }) : '');
        r.dataset.upgrade = u.id;
        body.append(r);
      }

      body.append(heading(tr('garden.upCard.decor')));
      for (const d of DECORATIONS) {
        const name = tr(`garden.decor.${d.id}.name` as LineKey);
        let action: HTMLElement;
        if (hasDecor(p, d.id)) {
          const on = decorOn(p, d.id);
          action = sized(
            woodButton(on ? tr('garden.upCard.on') : tr('garden.upCard.off'), () => {
              store.setDecor(d.id, !on);
              panel.refresh();
            }, { variant: on ? 'gold' : 'wood', small: true }),
          );
          action.dataset.toggleDecor = d.id;
        } else {
          const afford = p.coins >= d.price;
          action = sized(
            woodButton(tr('garden.upCard.buy', { price: d.price }), () => {
              store.buyDecor(d.id);
              panel.refresh();
            }, afford ? { sfx: null, variant: 'wood' } : { disabledReason: '' }),
          );
          action.dataset.buyDecor = d.id;
        }
        const icon = d.id === 'fairyLights' ? spriteCanvas(fairyIconSprite(), 32) : spriteCanvas(DECOR_SPRITES[d.id](), 32);
        const r = row(icon, name, tr(`garden.decor.${d.id}.effect` as LineKey), action);
        r.dataset.decor = d.id;
        body.append(r);
      }
      body.append(el('div', 'height:10px'));
      body.append(woodButton(tr('garden.upCard.close'), () => panel.close(), { variant: 'wood' }));
    },
    onClose,
  );
  return panel;
}
