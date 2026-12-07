import { bedKindById, type BedKindId, type GardenTool } from '../core/data/garden';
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

/** The two bed sizes: a corn plot and a wide worm box (a bed kind says which it is). */
export const PLOT_SIZE = { w: 152, h: 84 };
export const BOX_SIZE = { w: 324, h: 72 };
const GRID_X0 = 18;
const GRID_Y0 = 270;
const PLOT_GAP_X = 20;
const PLOT_ROW = 102;
const BOX_ROW = 92;

/** The beds' boxes, in bed order: small plots two to a row, wide boxes a row each, top to bottom. */
export function bedRects(kinds: readonly BedKindId[]): Box[] {
  const out: Box[] = [];
  let y = GRID_Y0;
  let col = 0;
  for (const id of kinds) {
    const wide = bedKindById(id)?.layout === 'box';
    if (wide) {
      if (col > 0) {
        y += PLOT_ROW;
        col = 0;
      }
      out.push({ x: Math.round((GH_W - BOX_SIZE.w) / 2), y, ...BOX_SIZE });
      y += BOX_ROW;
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

/** Where a plant's feet stand in a plot (px from the plot's top-left): three plants in a row, the middle one a little back. */
export const PLANT_FEET: readonly { x: number; y: number }[] = [
  { x: 40, y: 66 },
  { x: 76, y: 60 },
  { x: 112, y: 66 },
];

export const TOOL_ORDER: readonly GardenTool[] = ['hoe', 'seeds', 'can', 'feed', 'harvest'];

/** The tool bar: five 64 x 44 buttons across the bottom (the hit area is the whole 44 px strip). */
export const TOOL_BAR = { y: 596, h: 44, w: 64, gap: 4 };
export function toolRect(i: number): Box {
  const total = TOOL_ORDER.length * TOOL_BAR.w + (TOOL_ORDER.length - 1) * TOOL_BAR.gap;
  return { x: Math.round((GH_W - total) / 2) + i * (TOOL_BAR.w + TOOL_BAR.gap), y: TOOL_BAR.y, w: TOOL_BAR.w, h: TOOL_BAR.h };
}

/** The Back button (top left) and the three stock chips (seeds, fertiliser, compost) beside it. */
export const BACK_BOX: Box = { x: 4, y: 4, w: 72, h: 44 };
export const CHIP_BOXES: readonly Box[] = [0, 1, 2].map((i) => ({ x: 82 + i * 92, y: 8, w: 88, h: 36 }));
/** The line under the beds: the hint, a toast or Pajkel's words. */
export const INFO_BOX: Box = { x: 8, y: 551, w: 344, h: 40 };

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
