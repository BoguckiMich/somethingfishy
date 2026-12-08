import { GARDEN_ITEM_IDS, bedKindById, type BedKindId, type GardenItemId, type GardenTool } from '../core/data/garden';
import type { Box } from './campLayout';

/**
 * Where everything stands inside the glasshouse (slice 47), pure data in the 360 x 640 scene so a test can keep the beds clear of the bench,
 * the info line and the tool bar. From the top: the roof beam and the glass wall (y 0-232), the back bench with its pots (y 232-262), the
 * floor with the beds (y 268 on), the info line (y 551-591) and the tool bar (y 596-640).
 */
export const GH_W = 360;
export const GH_H = 640;
/** The floor starts below the bench. */
export const FLOOR_TOP = 262;

/** The three bed sizes: a corn plot, a wide box (the worm bed, the fly box) and the tall tank (a bed kind says which it is). */
export const PLOT_SIZE = { w: 152, h: 84 };
export const BOX_SIZE = { w: 324, h: 72 };
export const TANK_SIZE = { w: 324, h: 140 };
const GRID_X0 = 18;
const GRID_Y0 = 270;
const PLOT_GAP_X = 20;
const PLOT_ROW = 102;
const BOX_ROW = 92;
const TANK_ROW = 150;
/** The beds of one bay must end above the info line (y 551). */
export const BED_BOTTOM = 548;

/** The beds' boxes, in bed order: small plots two to a row, wide boxes a row each, top to bottom. */
export function bedRects(kinds: readonly BedKindId[]): Box[] {
  const out: Box[] = [];
  let y = GRID_Y0;
  let col = 0;
  for (const id of kinds) {
    const layout = bedKindById(id)?.layout;
    if (layout === 'box' || layout === 'tank') {
      if (col > 0) {
        y += PLOT_ROW;
        col = 0;
      }
      const size = layout === 'tank' ? TANK_SIZE : BOX_SIZE;
      out.push({ x: Math.round((GH_W - size.w) / 2), y, ...size });
      y += layout === 'tank' ? TANK_ROW : BOX_ROW;
    } else {
      out.push({ x: GRID_X0 + col * (PLOT_SIZE.w + PLOT_GAP_X), y, ...PLOT_SIZE });
      col++;
      if (col === 2) {
        col = 0;
        y += PLOT_ROW;
      }
    }
  }
  return out;
}

/** One place for a bed in the glasshouse: an owned bed (`bed` = its index in the garden) or an extra bed still for sale (`bed` = -1). */
export interface BedSlot {
  kind: BedKindId;
  bed: number;
  /** Which bay (screen) it stands in: the beds fill a bay from the top and the next one starts when the floor is full. */
  bay: number;
  rect: Box;
}

/** Lays the owned beds and then the beds for sale out over as many bays as the floor needs. */
export function glasshouseSlots(owned: readonly BedKindId[], forSale: readonly BedKindId[]): BedSlot[] {
  const all = [...owned.map((kind, bed) => ({ kind, bed })), ...forSale.map((kind) => ({ kind, bed: -1 }))];
  const bays: { kind: BedKindId; bed: number }[][] = [[]];
  for (const e of all) {
    const cur = bays[bays.length - 1];
    const rects = bedRects([...cur.map((x) => x.kind), e.kind]);
    if (cur.length > 0 && Math.max(...rects.map((r) => r.y + r.h)) > BED_BOTTOM) bays.push([e]);
    else cur.push(e);
  }
  return bays.flatMap((list, bay) => bedRects(list.map((x) => x.kind)).map((rect, i) => ({ kind: list[i].kind, bed: list[i].bed, bay, rect })));
}

/** The garden items a bay's beds use (its stock chips, at most three, in shop order). */
export function chipItems(kinds: readonly BedKindId[]): GardenItemId[] {
  const used = new Set<GardenItemId>();
  for (const id of kinds) {
    const k = bedKindById(id);
    for (const st of k?.prep ?? []) if (st.use) used.add(st.use.item);
    if (k?.fertiliser) used.add('fertiliser');
  }
  return GARDEN_ITEM_IDS.filter((i) => used.has(i)).slice(0, 3);
}

/** The slot of this bay under (x, y), or -1 (an index into `slots`). */
export function slotAt(slots: readonly BedSlot[], bay: number, x: number, y: number): number {
  return slots.findIndex((s) => s.bay === bay && x >= s.rect.x && x < s.rect.x + s.rect.w && y >= s.rect.y - 8 && y < s.rect.y + s.rect.h);
}

/** Where a plant's feet stand in a plot (px from the plot's top-left): three plants in a row, the middle one a little back. */
export const PLANT_FEET: readonly { x: number; y: number }[] = [
  { x: 40, y: 66 },
  { x: 76, y: 60 },
  { x: 112, y: 66 },
];

/** The five tool-bar tools (`fish`, the tank's first step, is a tap on the tank with a pick card, not a tool). */
export const TOOL_ORDER: readonly GardenTool[] = ['hoe', 'seeds', 'can', 'feed', 'harvest'];

/** The tool bar: five 64 x 44 buttons across the bottom (the hit area is the whole 44 px strip). */
export const TOOL_BAR = { y: 596, h: 44, w: 64, gap: 4 };
export function toolRect(i: number): Box {
  const total = TOOL_ORDER.length * TOOL_BAR.w + (TOOL_ORDER.length - 1) * TOOL_BAR.gap;
  return { x: Math.round((GH_W - total) / 2) + i * (TOOL_BAR.w + TOOL_BAR.gap), y: TOOL_BAR.y, w: TOOL_BAR.w, h: TOOL_BAR.h };
}

/** The Back button (top left), the three stock chips (seeds, fertiliser, compost) beside it and the Upgrades button at the end. */
export const BACK_BOX: Box = { x: 4, y: 4, w: 72, h: 44 };
export const CHIP_BOXES: readonly Box[] = [0, 1, 2].map((i) => ({ x: 80 + i * 76, y: 8, w: 72, h: 36 }));
/** The Upgrades button (slice 50), top right of the bar: a 46 x 44 finger target with the upgrade icon. */
export const UPGRADE_BOX: Box = { x: 310, y: 4, w: 46, h: 44 };
/** The line under the beds: the hint, a toast or Pajkel's words. */
export const INFO_BOX: Box = { x: 8, y: 551, w: 262, h: 40 };
/** The bay button right of the info line (slice 49): "Bay 1/2", it flips to the next bay. */
export const BAY_BOX: Box = { x: 276, y: 549, w: 76, h: 45 };

/** The tool a tap at (x, y) on the bar picks, or null. */
export function toolAt(x: number, y: number): GardenTool | null {
  if (y < TOOL_BAR.y) return null;
  const i = TOOL_ORDER.findIndex((_, k) => {
    const r = toolRect(k);
    return x >= r.x - TOOL_BAR.gap / 2 && x < r.x + r.w + TOOL_BAR.gap / 2;
  });
  return i < 0 ? null : TOOL_ORDER[i];
}

/** The bed under (x, y), or -1. A little slack above the plot (the status icon floats there). */
export function bedAt(rects: readonly Box[], x: number, y: number): number {
  return rects.findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y - 8 && y < r.y + r.h);
}

/**
 * The glasshouse button on the lake screen (slice 47), a 44 x 44 finger target in the top right corner, under the update toast and the
 * "DEV" tag (both end by y 36) and clear of the clock panel (x 8-210) and the catch bar that opens at y 50 (the button hides then).
 */
export const HUD_BUTTON: Box = { x: GH_W - 8 - 44, y: 38, w: 44, h: 44 };
