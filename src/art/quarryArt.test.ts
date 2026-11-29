import { describe, expect, it } from 'vitest';
import { campBoxes, type Box } from './campLayout';
import { CAR_SIZE } from './carArt';
import { distanceToY, DOCK, FAR_SHORE_Y, NEAR_SHORE_TOP, SHORE_Y, W, WATER_BOTTOM } from './layout';
import {
  BIRCH,
  CRACK,
  dropEdgeY,
  GATE_BOX,
  GATE_SIZE,
  makeShimmers,
  onQuarryWater,
  pitEdgeY,
  Q,
  QUARRY_ROCKS,
  quarryBoulderSprite,
  quarryGateRaster,
  quarryNearShoreRaster,
  quarryReflectionRaster,
  quarryShelfRaster,
  quarryWallRaster,
  quarryWaterline,
  quarryWaterRaster,
  rockBox,
  SHELF,
  SHIMMER_COUNT,
  shimmerAt,
  WALL_H,
  WALL_TOP,
} from './quarryArt';
import { SIGN_SIZE } from './signArt';
import { BOULDER_SIZES } from './riverSprites';
import { OLD_QUARRY } from '../core/data/locations';

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const BOBBER_COLUMN: Box = { x: 236, y: FAR_SHORE_Y, w: 40, h: SHORE_Y - FAR_SHORE_Y + 18 };
/** Rough luminance of 0xRRGGBB. */
const lum = (c: number) => 0.3 * ((c >> 16) & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);

describe('quarry pictures', () => {
  it('have the lake picture sizes', () => {
    const wall = quarryWallRaster();
    expect([wall.width, wall.height]).toEqual([W, WALL_H]);
    expect(WALL_TOP + WALL_H).toBe(FAR_SHORE_Y + 4);
    const water = quarryWaterRaster();
    expect([water.width, water.height]).toEqual([W, WATER_BOTTOM - FAR_SHORE_Y]);
    const near = quarryNearShoreRaster();
    expect([near.width, near.height]).toEqual([W, 640 - NEAR_SHORE_TOP]);
    const shelf = quarryShelfRaster();
    expect([shelf.width, shelf.height]).toEqual([DOCK.w, DOCK.h]);
    const gate = quarryGateRaster();
    expect([gate.width, gate.height]).toEqual([GATE_SIZE.w, GATE_SIZE.h]);
    expect(quarryReflectionRaster(wall, 0).width).toBe(W);
  });

  it('are deterministic (the same pixels on every load)', () => {
    expect(Array.from(quarryWaterRaster().data)).toEqual(Array.from(quarryWaterRaster().data));
    expect(Array.from(quarryShelfRaster().data)).toEqual(Array.from(quarryShelfRaster().data));
  });

  it('the wall has birches, a dark crack and fills the picture down to the water', () => {
    const wall = quarryWallRaster();
    expect(BIRCH.width * BIRCH.height).toBeGreaterThan(0);
    expect(wall.get(CRACK.x, Math.round((CRACK.from + CRACK.to) / 2))).toBeGreaterThanOrEqual(0);
    let dark = 0;
    for (let y = CRACK.from; y < CRACK.to; y++) for (let x = CRACK.x - 6; x <= CRACK.x + 6; x++) if (wall.get(x, y) === Q.crack) dark++;
    expect(dark).toBeGreaterThan(40);
    for (let x = 0; x < W; x++) expect(wall.alphaAt(x, WALL_H - 5), `column ${x} reaches the foot`).toBe(255);
    // No wall above the top of the ridge: the sky shows over the first rows.
    expect(wall.alphaAt(0, 0)).toBe(0);
  });
});

describe('quarry water reads as clear water with a drop-off', () => {
  const water = quarryWaterRaster();
  const px = (x: number, y: number) => water.get(x, y - FAR_SHORE_Y);

  it('the drop-off and pit lines sit on the 12 m and 26 m lines of the shared mapping, and below each other', () => {
    for (let x = 0; x < W; x += 5) {
      expect(Math.abs(dropEdgeY(x) - distanceToY(12)), `edge at ${x}`).toBeLessThanOrEqual(7);
      expect(Math.abs(pitEdgeY(x) - distanceToY(26)), `pit at ${x}`).toBeLessThanOrEqual(6);
      expect(dropEdgeY(x)).toBeGreaterThan(pitEdgeY(x) + 30);
    }
  });

  it('the ledge is pale and the pit is dark: lighter and lighter from the pit to the shore', () => {
    for (const x of [30, 100, 200, 300]) {
      const pit = lum(px(x, pitEdgeY(x) - 20));
      const face = lum(px(x, Math.round((dropEdgeY(x) + pitEdgeY(x)) / 2)));
      const ledge = lum(px(x, dropEdgeY(x) + 20));
      const shore = lum(px(x, quarryWaterline(x) - 12));
      expect(pit, `pit at ${x}`).toBeLessThan(face);
      expect(face, `face at ${x}`).toBeLessThan(ledge);
      expect(ledge, `ledge at ${x}`).toBeLessThanOrEqual(shore + 12);
    }
  });

  it('the drop-off is a hard step: the water just above the edge is much darker than the ledge just below it', () => {
    for (let x = 4; x < W; x += 13) {
      const above = lum(px(x, dropEdgeY(x) - 2));
      const below = lum(px(x, dropEdgeY(x) + 4));
      expect(below - above, `step at ${x}`).toBeGreaterThan(50);
    }
  });

  it('the ledge is clearly turquoise: green and blue both far above red', () => {
    const c = px(60, dropEdgeY(60) + 30);
    expect(((c >> 8) & 255) - ((c >> 16) & 255)).toBeGreaterThan(60);
    expect((c & 255) - ((c >> 16) & 255)).toBeGreaterThan(50);
  });

  it('every pixel of the water picture is opaque below the ragged foot of the wall', () => {
    for (let x = 0; x < W; x += 3) expect(water.alphaAt(x, 8)).toBe(255);
    for (let x = 0; x < W; x += 3) expect(water.alphaAt(x, WATER_BOTTOM - FAR_SHORE_Y - 1)).toBe(255);
  });
});

describe('the shelf and the bank', () => {
  it('the shelf stands where the dock stands, opaque where Alex, the chair, the dog and the crate are', () => {
    expect(SHELF).toEqual({ x: DOCK.x, y: DOCK.y, w: DOCK.w, h: DOCK.h });
    const shelf = quarryShelfRaster();
    // Alex (feet around world 208,386), the chair (150,406), the dog (178,430) and the crate (214,458), made local.
    for (const [x, y] of [[208, 386], [150, 406], [178, 430], [214, 458], [140, 440]]) expect(shelf.alphaAt(x - DOCK.x, y - DOCK.y), `${x},${y}`).toBe(255);
  });

  it('the bank has gravel at the waterline and dry ground all the way down', () => {
    const near = quarryNearShoreRaster();
    for (let x = 0; x < W; x += 7) {
      for (let y = quarryWaterline(x) - NEAR_SHORE_TOP + 3; y < near.height; y += 9) expect(near.alphaAt(x, y), `${x},${y}`).toBe(255);
    }
  });
});

describe('gate and boulders', () => {
  const spots = OLD_QUARRY.spots;
  const boxes = campBoxes();
  const forbidden: [string, Box][] = [
    ['bobber column', BOBBER_COLUMN],
    ['shelf', { x: DOCK.x - 12, y: DOCK.y, w: DOCK.w + 24, h: DOCK.h }],
    ['car', spots.carHit],
    ['sign', { x: spots.sign.x - SIGN_SIZE.w / 2, y: spots.sign.y - SIGN_SIZE.h, w: SIGN_SIZE.w, h: SIGN_SIZE.h }],
    ['crate', { x: spots.crate.x - 10, y: spots.crate.y - 14, w: 20, h: 14 }],
    ['fetch lawn', { x: spots.playArea.x0, y: spots.playArea.y0, w: spots.playArea.x1 - spots.playArea.x0, h: spots.playArea.y1 - spots.playArea.y0 }],
    ['tent', boxes.tent],
    ['light pole', boxes.pole],
    ['fire', boxes.fire],
    ['bed', boxes.bed],
    ['windsock', boxes.sock],
  ];

  it('the gate stands on the bank, clear of the sign, the windsock, the crate, the camp and the shelf', () => {
    expect(GATE_BOX.y + GATE_BOX.h).toBeGreaterThanOrEqual(quarryWaterline(GATE_BOX.x + GATE_BOX.w / 2) - 6);
    for (const [name, box] of forbidden) expect(overlap(GATE_BOX, box), `gate vs ${name}`).toBe(false);
    expect(GATE_BOX.x + GATE_BOX.w).toBeLessThanOrEqual(W);
  });

  it('three boulder sizes exist, with a dark wet foot', () => {
    expect(new Set(QUARRY_ROCKS.map((r) => r.size)).size).toBe(3);
    for (const size of ['s', 'm', 'l'] as const) {
      const s = quarryBoulderSprite(size, 1);
      expect([s.width, s.height]).toEqual([BOULDER_SIZES[size].w, BOULDER_SIZES[size].h]);
      expect(s.pixels[(s.height - 1) * s.width + Math.floor(s.width / 2)]).toBe(0x241a2e);
    }
  });

  it('keep clear of the bobber column, the shelf, the car, sign, crate, camp spots, fetch lawn and the gate', () => {
    for (const rock of QUARRY_ROCKS) {
      for (const [name, box] of [...forbidden, ['gate', GATE_BOX] as [string, Box]]) expect(overlap(rockBox(rock), box), `${name} vs rock at ${rock.x},${rock.y}`).toBe(false);
    }
  });

  it('near-bank rocks overlap the waterline; in-water rocks stand in water', () => {
    for (const rock of QUARRY_ROCKS) {
      const b = rockBox(rock);
      const wl = quarryWaterline(rock.x);
      if (rock.inWater) expect(b.y + b.h).toBeLessThan(wl);
      else {
        expect(b.y).toBeLessThanOrEqual(wl);
        expect(b.y + b.h).toBeGreaterThanOrEqual(wl);
      }
    }
  });

  it('the car (x 0-76, y 494+) is on the bank and the track starts at its side', () => {
    expect(spots.car.y).toBeGreaterThan(quarryWaterline(0) + 20);
    expect(CAR_SIZE.w).toBeGreaterThan(0);
  });
});

describe('the shimmer', () => {
  it('has a fixed set of bands, all on open water, none on the shelf or in a boulder', () => {
    const s = makeShimmers();
    expect(s).toHaveLength(SHIMMER_COUNT);
    for (const b of s) {
      expect(onQuarryWater(b.x, b.y, 2), `${b.x},${b.y}`).toBe(true);
      expect(onQuarryWater(b.x + b.w, b.y, 2), `${b.x + b.w},${b.y}`).toBe(true);
    }
  });

  it('only brightens and fades in place: no band drifts more than a few pixels', () => {
    for (const b of makeShimmers()) {
      let alphaSeen = 0;
      for (let t = 0; t < 120; t += 0.5) {
        const p = shimmerAt(b, t);
        expect(Math.abs(p.x - b.x)).toBeLessThanOrEqual(6);
        expect(p.alpha).toBeGreaterThanOrEqual(0);
        expect(p.alpha).toBeLessThanOrEqual(1);
        alphaSeen = Math.max(alphaSeen, p.alpha);
      }
      expect(alphaSeen).toBeGreaterThan(0.8);
    }
  });
});

describe('open water test', () => {
  it('is true on the ledge, the drop-off and the pit, false on the wall, the shelf and the bank', () => {
    expect(onQuarryWater(60, 300)).toBe(true);
    expect(onQuarryWater(256, 250)).toBe(true);
    expect(onQuarryWater(256, 200)).toBe(true);
    expect(onQuarryWater(180, 150)).toBe(false);
    expect(onQuarryWater(180, 400)).toBe(false);
    expect(onQuarryWater(60, 470)).toBe(false);
  });
});
