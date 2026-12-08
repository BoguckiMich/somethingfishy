import { describe, expect, it } from 'vitest';
import { STARTER_BEDS } from '../core/data/garden';
import type { Box } from './campLayout';
import {
  CORN_SIZE,
  CORN_STAGES,
  GLASS_BOX,
  HUD_ICON_SIZE,
  WORM_LEVELS,
  canIconSprite,
  cornSprite,
  dropSprite,
  glasshouseBackdrop,
  glasshouseHudSprite,
  harvestIconSprite,
  hoeIconSprite,
  isBlank,
  soilPlotSprite,
  sparkleSprite,
  wormBedSprite,
} from './glasshouseArt';
import {
  BACK_BOX,
  BOX_SIZE,
  CHIP_BOXES,
  FLOOR_TOP,
  GH_H,
  GH_W,
  HUD_BUTTON,
  INFO_BOX,
  PLANT_FEET,
  PLOT_SIZE,
  TOOL_BAR,
  TOOL_ORDER,
  bedAt,
  bedRects,
  toolAt,
  toolRect,
} from './glasshouseLayout';
import { PAL } from './palette';
import { TRANSPARENT, type Sprite } from './pixelGrid';
import { shopIconSprite } from './shopIconArt';

const opaque = (s: Sprite) => s.pixels.filter((c) => c !== TRANSPARENT).length;
const same = (a: Sprite, b: Sprite) => a.width === b.width && a.pixels.every((c, i) => c === b.pixels[i]);
const top = (s: Sprite) => s.pixels.findIndex((c) => c !== TRANSPARENT) / s.width;
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the glasshouse button icon', () => {
  it('is 18 x 18, outlined, one piece and made of glass, wood and a plant', () => {
    const s = glasshouseHudSprite();
    expect([s.width, s.height]).toEqual([HUD_ICON_SIZE.w, HUD_ICON_SIZE.h]);
    const colours = new Set(s.pixels.filter((c) => c !== TRANSPARENT));
    for (const c of [PAL.outline, PAL.foam, PAL.leaf, PAL.woodLight, PAL.pink]) expect(colours.has(c)).toBe(true);
    expect(opaque(s)).toBeGreaterThan(120);
    // The outline touches the edge only with outline pixels, and the roof tip is at the top.
    for (let i = 0; i < s.width; i++) for (const y of [0, s.height - 1]) expect([TRANSPARENT, PAL.outline]).toContain(s.pixels[y * s.width + i]);
  });
});

describe('the tool and status icons', () => {
  it('are 16 x 16 (the drop 10 x 12, the sparkle 13 x 13), outlined and all different', () => {
    const icons = [hoeIconSprite(), canIconSprite(), harvestIconSprite()];
    for (const s of icons) {
      expect([s.width, s.height]).toEqual([16, 16]);
      expect(s.pixels.includes(PAL.outline)).toBe(true);
      expect(opaque(s)).toBeGreaterThan(40);
    }
    expect([dropSprite().width, dropSprite().height]).toEqual([10, 12]);
    expect([sparkleSprite().width, sparkleSprite().height]).toEqual([13, 13]);
    const all = [...icons, dropSprite(), sparkleSprite(), shopIconSprite('seeds')!, shopIconSprite('fertiliser')!, shopIconSprite('compost')!];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(same(all[i], all[j])).toBe(false);
  });

  it('use the colours they are named for: a gold sparkle, a blue drop, pink worms in the box', () => {
    expect(sparkleSprite().pixels.includes(PAL.gold)).toBe(true);
    expect(dropSprite().pixels.includes(PAL.shallow1)).toBe(true);
    expect(canIconSprite().pixels.includes(PAL.shallow1)).toBe(true);
    expect(harvestIconSprite().pixels.includes(PAL.gold)).toBe(true);
    expect(wormBedSprite('wet', 3).pixels.includes(PAL.pink)).toBe(true);
  });
});

describe('the corn', () => {
  it('has four stages, each its own picture, growing taller, on the same feet', () => {
    const stages = Array.from({ length: CORN_STAGES }, (_, i) => cornSprite(i));
    expect(CORN_STAGES).toBe(4);
    for (const s of stages) expect([s.width, s.height]).toEqual([CORN_SIZE.w, CORN_SIZE.h]);
    for (let i = 0; i < stages.length; i++) for (let j = i + 1; j < stages.length; j++) expect(same(stages[i], stages[j])).toBe(false);
    // Each stage rises higher than the one before (the ripe one is as tall as the tall one, with ears and a tassel on top).
    expect(top(stages[1])).toBeLessThan(top(stages[0]));
    expect(top(stages[2])).toBeLessThan(top(stages[1]));
    expect(top(stages[3])).toBeLessThanOrEqual(top(stages[2]));
    for (const s of stages) expect(s.pixels.slice((s.height - 3) * s.width).some((c) => c !== TRANSPARENT)).toBe(true);
  });

  it('reads at game scale: a short sprout, a knee-high plant, a tall plant, and a ripe one with a golden-brown tassel', () => {
    const h = (i: number) => cornSprite(i).height - top(cornSprite(i));
    expect(h(0)).toBeLessThanOrEqual(12);
    expect(h(1)).toBeGreaterThanOrEqual(15);
    expect(h(1)).toBeLessThanOrEqual(24);
    expect(h(2)).toBeGreaterThanOrEqual(32);
    expect(h(3)).toBe(h(2));
    // Green tassel before, straw-brown after; the ripe plant carries far more yellow than the tall one.
    const count = (i: number, c: number) => cornSprite(i).pixels.filter((x) => x === c).length;
    expect(count(2, PAL.strawDark)).toBe(0);
    expect(count(3, PAL.strawDark)).toBeGreaterThan(10);
    expect(count(3, PAL.gold)).toBeGreaterThanOrEqual(40);
  });

  it('shows golden ears only when ripe', () => {
    for (let i = 0; i < 3; i++) expect(cornSprite(i).pixels.includes(PAL.gold)).toBe(false);
    expect(cornSprite(3).pixels.includes(PAL.gold)).toBe(true);
    // Out-of-range stages fall back to the nearest picture.
    expect(same(cornSprite(9), cornSprite(3))).toBe(true);
    expect(same(cornSprite(-2), cornSprite(0))).toBe(true);
  });

  it('keeps the plants inside the plot, feet on the soil, one clear of the next', () => {
    for (const f of PLANT_FEET) {
      expect(f.x - CORN_SIZE.w / 2).toBeGreaterThanOrEqual(6);
      expect(f.x + CORN_SIZE.w / 2).toBeLessThanOrEqual(PLOT_SIZE.w - 6);
      expect(f.y - CORN_SIZE.h).toBeGreaterThanOrEqual(0);
      expect(f.y).toBeLessThanOrEqual(PLOT_SIZE.h - 12);
    }
  });
});

describe('the soil', () => {
  it('has the sizes the layout counts on and three looks for the plot and the box', () => {
    const plots = (['hard', 'dug', 'wet'] as const).map(soilPlotSprite);
    for (const s of plots) expect([s.width, s.height]).toEqual([PLOT_SIZE.w, PLOT_SIZE.h]);
    expect(same(plots[0], plots[1])).toBe(false);
    expect(same(plots[1], plots[2])).toBe(false);
    const boxes = (['bare', 'rich', 'wet'] as const).map((k) => wormBedSprite(k, 0));
    for (const s of boxes) expect([s.width, s.height]).toEqual([BOX_SIZE.w, BOX_SIZE.h]);
    expect(same(boxes[0], boxes[1])).toBe(false);
    expect(same(boxes[1], boxes[2])).toBe(false);
  });

  it('shows more worms level by level', () => {
    const worms = (l: number) => wormBedSprite('wet', l).pixels.filter((c) => c === PAL.pink).length;
    expect(WORM_LEVELS).toBe(4);
    expect(worms(0)).toBe(0);
    expect(worms(1)).toBeGreaterThan(0);
    expect(worms(2)).toBeGreaterThan(worms(1));
    expect(worms(3)).toBeGreaterThan(worms(2));
  });
});

describe('the interior', () => {
  const back = glasshouseBackdrop(bedRects(STARTER_BEDS));

  it('is the whole 360 x 640 screen: opaque below the glass, see-through panes in it', () => {
    expect([back.width, back.height]).toEqual([GH_W, GH_H]);
    for (const [x, y] of [[180, FLOOR_TOP + 40], [20, 400], [340, 620], [180, 610]]) expect(back.alphaAt(x, y)).toBe(255);
    // The pane centres let the sky through (the streaks of light are only faint).
    const pane = (c: number, r: number) => ({ x: Math.round(GLASS_BOX.x + 4 + c * 83 + 12), y: Math.round(GLASS_BOX.y + 4 + r * 72 + 6) });
    let clear = 0;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) if (back.alphaAt(pane(c, r).x, pane(c, r).y) < 100) clear++;
    expect(clear).toBeGreaterThanOrEqual(10);
  });

  it('has the frame bars white where the glass meets, and a wooden roof beam on top', () => {
    expect(back.get(GLASS_BOX.x + 1, GLASS_BOX.y + 60)).toBeDefined();
    const bar = [back.get(GLASS_BOX.x + 83, 50), back.get(GLASS_BOX.x + 84, 50), back.get(GLASS_BOX.x + 85, 50)];
    expect(bar).toContain(PAL.whiteShade);
    expect([PAL.woodHi, PAL.woodLight, PAL.woodDark]).toContain(back.get(180, 1));
  });
});

describe('the layout', () => {
  const rects = bedRects(STARTER_BEDS);

  it('puts four corn plots two by two and the worm box under them, all on the floor and above the info line', () => {
    expect(rects).toHaveLength(5);
    expect(rects.slice(0, 4).map((r) => [r.w, r.h])).toEqual(Array(4).fill([PLOT_SIZE.w, PLOT_SIZE.h]));
    expect([rects[4].w, rects[4].h]).toEqual([BOX_SIZE.w, BOX_SIZE.h]);
    expect(rects[0].y).toBe(rects[1].y);
    expect(rects[2].y).toBe(rects[3].y);
    expect(rects[0].x).toBeLessThan(rects[1].x);
    expect(rects[4].y).toBeGreaterThan(rects[2].y + PLOT_SIZE.h);
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(16); // clear of the side posts (14 px)
      expect(r.x + r.w).toBeLessThanOrEqual(GH_W - 16);
      expect(r.y).toBeGreaterThanOrEqual(FLOOR_TOP + 4);
      expect(r.y + r.h).toBeLessThanOrEqual(INFO_BOX.y - 2);
    }
  });

  it('keeps the beds, the info line, the tool bar and the buttons from overlapping', () => {
    const tools = TOOL_ORDER.map((_, i) => toolRect(i));
    const all: Box[] = [...rects, INFO_BOX, ...tools, BACK_BOX, ...CHIP_BOXES];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(overlap(all[i], all[j]), `${i} vs ${j}`).toBe(false);
    for (const t of tools) {
      expect(t.h).toBeGreaterThanOrEqual(44);
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.w).toBeLessThanOrEqual(GH_W);
      expect(t.y + t.h).toBeLessThanOrEqual(GH_H);
    }
    expect(BACK_BOX.h).toBeGreaterThanOrEqual(44);
    expect(INFO_BOX.y + INFO_BOX.h).toBeLessThan(TOOL_BAR.y);
  });

  it('finds the tool or the bed under a finger, and nothing elsewhere', () => {
    TOOL_ORDER.forEach((tool, i) => {
      const t = toolRect(i);
      expect(toolAt(t.x + t.w / 2, t.y + t.h / 2)).toBe(tool);
    });
    expect(toolAt(4, 300)).toBeNull();
    rects.forEach((r, i) => expect(bedAt(rects, r.x + r.w / 2, r.y + r.h / 2)).toBe(i));
    expect(bedAt(rects, 2, 2)).toBe(-1);
    expect(bedAt(rects, 180, FLOOR_TOP + 2)).toBe(-1);
  });

  it('lays out any bed list: a new wide bed gets a row, small ones pair up (data, not code)', () => {
    const more = bedRects(['corn', 'corn', 'corn', 'worms', 'corn', 'worms']);
    expect(more).toHaveLength(6);
    for (let i = 0; i < more.length; i++) for (let j = i + 1; j < more.length; j++) expect(overlap(more[i], more[j])).toBe(false);
  });

  it('puts the lake screen button right of the clock, under the dev tag and the update toast, inside the screen', () => {
    expect(HUD_BUTTON.w).toBeGreaterThanOrEqual(44);
    expect(HUD_BUTTON.h).toBeGreaterThanOrEqual(44);
    expect(HUD_BUTTON.x).toBeGreaterThanOrEqual(212); // the clock panel ends near x 210
    expect(HUD_BUTTON.y).toBeGreaterThanOrEqual(38); // the dev tag and the toast end by y 36
    expect(HUD_BUTTON.x + HUD_BUTTON.w).toBeLessThanOrEqual(GH_W - 8);
    expect(isBlank(glasshouseHudSprite())).toBe(false);
  });
});
