import { describe, expect, it } from 'vitest';
import { DECOR_IDS } from '../core/data/gardenUpgrades';
import type { Box } from './campLayout';
import {
  DECOR_SPOTS,
  DECOR_SPRITES,
  FAIRY_BULBS,
  FAIRY_SIZE,
  SPOT_DECOR,
  SPRINKLER_NOZZLE,
  SPRINKLER_SIZE,
  SPRINKLER_SPOTS,
  cushionSprite,
  fairyIconSprite,
  fairyLightsSprite,
  sprinklerSprite,
  upgradeIconSprite,
} from './glasshouseDecorArt';
import { BACK_BOX, BAY_BOX, CHIP_BOXES, FLOOR_TOP, GH_W, INFO_BOX, UPGRADE_BOX, bedRects, toolRect } from './glasshouseLayout';
import { isBlank } from './glasshouseArt';
import { TRANSPARENT, type Sprite } from './pixelGrid';

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const box = (spot: { x: number; y: number }, s: Sprite): Box => ({ x: spot.x - Math.floor(s.width / 2), y: spot.y - s.height, w: s.width, h: s.height });
const opaque = (s: Sprite) => s.pixels.filter((c) => c !== TRANSPARENT).length;

describe('the decorations', () => {
  it('every decoration has a picture and a spot, except the lights which span the roof', () => {
    expect(SPOT_DECOR).toEqual(DECOR_IDS.filter((id) => id !== 'fairyLights'));
    for (const id of SPOT_DECOR) {
      expect(isBlank(DECOR_SPRITES[id]())).toBe(false);
      expect(opaque(DECOR_SPRITES[id]())).toBeGreaterThan(60);
    }
    expect(isBlank(cushionSprite(true))).toBe(false);
    expect(opaque(cushionSprite(true))).toBeGreaterThan(opaque(cushionSprite(false)));
  });

  it('stand inside the room, above the first bed row, and never on a button', () => {
    const everyBedKind = bedRects(['corn', 'corn', 'worms']);
    const buttons = [BACK_BOX, UPGRADE_BOX, BAY_BOX, INFO_BOX, ...CHIP_BOXES, ...[0, 1, 2, 3, 4].map(toolRect)];
    for (const id of SPOT_DECOR) {
      const s = id === 'cushion' ? cushionSprite(true) : DECOR_SPRITES[id]();
      const b = box(DECOR_SPOTS[id], s);
      expect(b.x, id).toBeGreaterThanOrEqual(14);
      expect(b.x + b.w, id).toBeLessThanOrEqual(GH_W - 14);
      // The bed rows start at 270 (a tap counts from 262): the feet are on the bench top or the floor strip above them.
      expect(DECOR_SPOTS[id].y, id).toBeLessThanOrEqual(FLOOR_TOP);
      for (const r of everyBedKind) expect(overlap(b, { ...r, y: r.y - 8, h: r.h + 8 }), id).toBe(false);
      for (const r of buttons) expect(overlap(b, r), id).toBe(false);
    }
  });

  it('keep clear of each other', () => {
    const boxes = SPOT_DECOR.map((id) => box(DECOR_SPOTS[id], id === 'cushion' ? cushionSprite(true) : DECOR_SPRITES[id]()));
    boxes.forEach((a, i) => boxes.forEach((b, j) => i < j && expect(overlap(a, b)).toBe(false)));
  });
});

describe('the fairy lights', () => {
  it('hang below the buttons across the glass, inside the picture, in several colours', () => {
    expect(FAIRY_BULBS.length).toBeGreaterThanOrEqual(15);
    for (const b of FAIRY_BULBS) {
      expect(b.y).toBeGreaterThan(BACK_BOX.y + BACK_BOX.h);
      expect(b.y).toBeLessThan(FAIRY_SIZE.h - 4);
      expect(b.x).toBeGreaterThan(14);
      expect(b.x).toBeLessThan(GH_W - 14);
    }
    expect(new Set(FAIRY_BULBS.map((b) => b.color)).size).toBeGreaterThanOrEqual(4);
    const s = fairyLightsSprite();
    expect([s.width, s.height]).toEqual([FAIRY_SIZE.w, FAIRY_SIZE.h]);
    expect(opaque(s)).toBeGreaterThan(300);
    // Nothing is drawn under the buttons.
    for (let y = 0; y < BACK_BOX.y + BACK_BOX.h; y++) for (let x = 0; x < s.width; x++) expect(s.pixels[y * s.width + x]).toBe(TRANSPARENT);
  });
});

describe('the sprinkler', () => {
  it('has two heads on the frame, clear of the baskets, with the nozzle inside the picture', () => {
    const s = sprinklerSprite();
    expect([s.width, s.height]).toEqual([SPRINKLER_SIZE.w, SPRINKLER_SIZE.h]);
    expect(SPRINKLER_NOZZLE.y).toBeLessThan(s.height);
    expect(SPRINKLER_SPOTS).toHaveLength(2);
    for (const h of SPRINKLER_SPOTS) for (const basket of [66, 182, 298]) expect(Math.abs(h.x - basket)).toBeGreaterThan(30);
  });
});

describe('the icons', () => {
  it('are 16 px outlined pictures', () => {
    expect([upgradeIconSprite().width, upgradeIconSprite().height]).toEqual([16, 16]);
    expect(opaque(upgradeIconSprite())).toBeGreaterThan(60);
    expect(opaque(fairyIconSprite())).toBeGreaterThan(20);
  });
});
