import { BAGS } from '../core/data/bags';
import { COUNTED_SPECIES } from '../core/data/fish';
import { tr } from '../i18n';

/**
 * The bottom bar's row layout (slice 44, B1). Pure: no Phaser, no DOM.
 *
 * The row is 352 px of the 360 px screen: Bag, Shop, Log, the bait chip (54 px, a 16 px icon and up to three digits) and the gear
 * (34 px, square), with 4 px gaps. The chip and the gear are fixed; Bag, Shop and Log share the other 248 px by what their labels
 * need. VT323 is monospace: 10 px per character at the body size (measured: "Bag 10/10" is 90 px). The frame needs 3 px of air on each
 * side of the letters, so a label of `c` characters needs `10c + 6` px. "Shop" keeps a comfortable minimum of 52 px (a tap target that
 * has always been this wide); whatever is left over goes to Bag and Log in equal parts. With the English words this gives exactly the
 * widths the bar always had: 98, 52, 98.
 */
export const BAR = { row: 352, bait: 54, gear: 34, gap: 4, charPx: 10, pad: 6, shopMin: 52 } as const;

/** Pixels three labels (bag, shop, log) may share: the row minus the fixed buttons and the four gaps. */
export const BAR_SHARED = BAR.row - BAR.bait - BAR.gear - BAR.gap * 4;

export interface BarLabels {
  bag: string;
  shop: string;
  log: string;
}

export interface BarWidths {
  bag: number;
  shop: number;
  log: number;
  /** False when the labels need more than the row has (they would run past their frames): shorten the words. */
  fits: boolean;
}

/** Pixels a label needs at the body size, frame air included. */
export const labelNeed = (label: string): number => [...label].length * BAR.charPx + BAR.pad;

/** The widths of Bag, Shop and Log for these (worst-case) labels. */
export function barWidths(labels: BarLabels): BarWidths {
  const need = { bag: labelNeed(labels.bag), shop: Math.max(labelNeed(labels.shop), BAR.shopMin), log: labelNeed(labels.log) };
  const spare = BAR_SHARED - (need.bag + need.shop + need.log);
  if (spare < 0) return { ...need, fits: false };
  const half = Math.floor(spare / 2);
  return { bag: need.bag + half + (spare - half * 2), shop: need.shop, log: need.log + half, fits: true };
}

/** The x offset of the row's left edge on a screen of this width (the row is centred). */
export const barLeft = (screenWidth: number): number => Math.round((screenWidth - BAR.row) / 2);

/** The worst-case labels in the current language: a full bag of the biggest size ("Bag 24/24") and a finished log ("Log 38/38"). */
export function worstCaseLabels(): BarLabels {
  const bag = Math.max(...BAGS.map((b) => b.slots));
  return { bag: tr('bar.bag', { n: bag, m: bag }), shop: tr('bar.shop'), log: tr('bar.log', { n: COUNTED_SPECIES.length, m: COUNTED_SPECIES.length }) };
}
