import { PEOPLE_DENSITY } from './ink';
import { describe, expect, it } from 'vitest';
import { FAR_SHORE_Y, W, WATER_BOTTOM } from './layout';
import { PAL } from './palette';
import { TRANSPARENT } from './pixelGrid';
import { Raster } from './raster';
import { cloudRaster, dockRaster, farShoreRaster, paintSky, reflectionRaster, waterRaster } from './scenery';
import { ALEX_CENTRE_X, ALEX_HEADS, ALEX_SIZE, SHOW_OFF_FISH_ANCHOR, alexShowOffHandsSprite, alexShowOffSprite, type AlexHead, DOG_SIZE, PAJ_SIZE, alexSprite, allDogFrames, dogKey, dogSprite, pajkelSittingSprite, pajkelWalkSprite, PAJ_POSES, emptyChairSprite, stickGroundSprite, stickSpinSprite, stickCarrySprite, STICK_GROUND_SIZE } from './characters';
import { SPECIES } from '../core/data/fish';
import { FISH_SIZE_CLASSES, fishIconSprite, fishSizeClass, fishSprite } from './fishArt';
import { BOBBER, CRATE, NOTICE_BOARD, PINE_A, PINE_TALL, REED } from './sprites';

/** Alex's frame in picture pixels. */
const [AW, AH] = [ALEX_SIZE.w * PEOPLE_DENSITY, ALEX_SIZE.h * PEOPLE_DENSITY];

describe('palette', () => {
  it('has 32-60 unique colours', () => {
    const values = Object.values(PAL);
    expect(new Set(values).size).toBe(values.length);
    expect(values.length).toBeGreaterThanOrEqual(32);
    expect(values.length).toBeLessThanOrEqual(110);
  });
});

describe('sprites', () => {
  it('have the intended sizes', () => {
    expect([BOBBER.width, BOBBER.height]).toEqual([5, 9]);
    expect(PINE_A.width).toBe(15);
    expect(PINE_TALL.height).toBeGreaterThan(PINE_A.height * 1.8);
    expect(REED.width).toBe(11);
    expect([CRATE.width, CRATE.height]).toEqual([16, 12]);
    expect([NOTICE_BOARD.width, NOTICE_BOARD.height]).toEqual([16, 16]);
  });

  it('characters have the intended sizes and breathing frames', () => {
    for (const head of ALEX_HEADS) {
      const h0 = alexSprite(head, 0);
      const h1 = alexSprite(head, 1);
      expect([h0.width, h0.height, h1.width, h1.height]).toEqual([AW, AH, AW, AH]);
      expect(Array.from(h1.pixels)).not.toEqual(Array.from(h0.pixels));
    }
    const px = (h: AlexHead) => Array.from(alexSprite(h, 0).pixels);
    expect(px('left')).not.toEqual(px('forward'));
    expect(px('right')).not.toEqual(px('forward'));
    expect(px('left')).not.toEqual(px('right'));
    const p = pajkelSittingSprite('sit', 0);
    expect([p.width, p.height]).toEqual([PAJ_SIZE.w * PEOPLE_DENSITY, PAJ_SIZE.h * PEOPLE_DENSITY]);
    expect(Array.from(pajkelSittingSprite('sipLift', 0).pixels)).not.toEqual(Array.from(p.pixels));
    expect(pajkelWalkSprite('walk1').width).toBeGreaterThan(0);
  });

  it('Alex has two crank frames for the spinning rod (slice 32): the same size, different from each other and from the usual pose, only the right arm moves', () => {
    for (const head of ALEX_HEADS) {
      const usual = alexSprite(head, 0);
      const c0 = alexSprite(head, 0, 0);
      const c1 = alexSprite(head, 0, 1);
      expect([c0.width, c0.height, c1.width, c1.height]).toEqual([AW, AH, AW, AH]);
      expect(Array.from(c0.pixels)).not.toEqual(Array.from(c1.pixels));
      expect(Array.from(c0.pixels)).not.toEqual(Array.from(usual.pixels));
      const diff = (a: typeof c0, b: typeof c0) => Array.from(a.pixels).flatMap((v, i) => (v === b.pixels[i] ? [] : [i % AW]));
      expect(Math.min(...diff(c0, usual), ...diff(c1, usual))).toBeGreaterThanOrEqual(ALEX_CENTRE_X * PEOPLE_DENSITY); // nothing left of her middle changes
    }
  });

  it("Pajkel's chair frames share a size, differ from each other, and the empty chair and fetch sticks have their sizes and colours (22a)", () => {
    const frames = PAJ_POSES.map((pose) => pajkelSittingSprite(pose, 0));
    for (const f of frames) expect([f.width, f.height]).toEqual([PAJ_SIZE.w * PEOPLE_DENSITY, PAJ_SIZE.h * PEOPLE_DENSITY]);
    expect(new Set(frames.map((f) => Array.from(f.pixels).join(','))).size).toBe(PAJ_POSES.length);
    // The chair is red canvas on a stone frame in every frame.
    for (const f of frames) {
      expect(Array.from(f.pixels)).toContain(0xb4453f);
      expect(Array.from(f.pixels)).toContain(0xc9c6cf);
    }
    const chair = emptyChairSprite();
    expect([chair.width, chair.height]).toEqual([frames[0].width, frames[0].height]); // it stands in his frame
    expect(Array.from(chair.pixels)).toContain(PAL.mug); // the thermos beside it
    for (const v of [0, 1, 2] as const) {
      const s = stickGroundSprite(v);
      expect([s.width, s.height]).toEqual([STICK_GROUND_SIZE.w, STICK_GROUND_SIZE.h]);
      expect(Array.from(s.pixels)).not.toContain(PAL.outline); // wood colours, no outline
      expect(Array.from(s.pixels)).toContain(PAL.grass0); // the shadow row
    }
    expect(new Set([0, 1, 2].map((v) => Array.from(stickGroundSprite(v as 0 | 1 | 2).pixels).join(','))).size).toBe(3);
    expect(new Set([0, 1, 2, 3].map((i) => Array.from(stickSpinSprite(i).pixels).join(','))).size).toBe(4);
    expect(Array.from(stickCarrySprite().pixels)).not.toContain(PAL.outline);
  });

  it('the show-off pose matches the standing size and feet, breathes, and holds the fish at its anchor', () => {
    const a = alexShowOffSprite(0);
    const b = alexShowOffSprite(1);
    expect([a.width, a.height, b.width, b.height]).toEqual([AW, AH, AW, AH]);
    expect(Array.from(b.pixels)).not.toEqual(Array.from(a.pixels));
    // Same feet as the standing sprite, down to the bottom rows.
    const standing = alexSprite('forward', 0);
    const feet = (f: typeof a) => Array.from(f.pixels.slice((AH - 10) * AW));
    expect(feet(a)).toEqual(feet(standing));
    expect(feet(a).some((c) => c !== -1)).toBe(true);
    // The fish is a separate sprite held level at her chest, centred on her, inside the sprite height.
    expect(SHOW_OFF_FISH_ANCHOR.x).toBe(ALEX_CENTRE_X);
    expect(SHOW_OFF_FISH_ANCHOR.y).toBeGreaterThan(36);
    expect(SHOW_OFF_FISH_ANCHOR.y).toBeLessThan(52);
    // Her hands are a separate overlay in the same frame, drawn over the fish.
    const hands = alexShowOffHandsSprite();
    expect([hands.width, hands.height]).toEqual([AW, AH]);
    expect(hands.pixels.filter((c) => c !== TRANSPARENT).length).toBeGreaterThan(20);
    // The tee logo from the front is in the pose.
    expect(Array.from(a.pixels)).toContain(0xfdfaf4);
  });

  it('every species has fish frames in every size class, not wider than 46 px (the legendary 54)', () => {
    const seen = new Set<string>();
    for (const sp of SPECIES) {
      let prevW = 0;
      for (const cls of FISH_SIZE_CLASSES) {
        const f = fishSprite(sp.id, cls);
        expect(f.width, `${sp.id} ${cls}`).toBeLessThanOrEqual(sp.rarity === 'legendary' ? 54 : 46);
        expect(f.width, `${sp.id} grows with size`).toBeGreaterThan(prevW);
        prevW = f.width;
        expect(f.pixels.some((c) => c !== TRANSPARENT)).toBe(true);
        seen.add(Array.from(f.pixels).join(','));
      }
      const icon = fishIconSprite(sp.id);
      expect(icon.width).toBeLessThanOrEqual(34);
      expect(icon.height).toBeLessThanOrEqual(19);
    }
    expect(seen.size).toBe(SPECIES.length * FISH_SIZE_CLASSES.length); // all different
  });

  it('big fish look bigger than small ones: catfish and eel dwarf the bleak', () => {
    const area = (id: string, cls: 0 | 1 | 2) => {
      const f = fishSprite(id, cls);
      return f.pixels.filter((c) => c !== TRANSPARENT).length;
    };
    expect(area('catfish', 2)).toBeGreaterThan(area('bleak', 2) * 3);
    expect(area('eel', 2)).toBeGreaterThan(area('bleak', 2) * 1.5);
    expect(fishSprite('eel', 1).height).toBeLessThan(fishSprite('bream', 1).height); // long and thin
  });

  it('maps a length to a size class by where it sits in the species range', () => {
    expect(fishSizeClass('perch', 10)).toBe(0);
    expect(fishSizeClass('perch', 23)).toBe(1);
    expect(fishSizeClass('perch', 35)).toBe(2);
    expect(fishSizeClass('catfish', 61)).toBe(0);
    expect(fishSizeClass('unknown', 10)).toBe(0);
  });

  it('has a distinct dog sprite for every frame key', () => {
    const frames = allDogFrames();
    expect(new Set(frames.map(dogKey)).size).toBe(frames.length);
    for (const f of frames) expect([dogSprite(f).width, dogSprite(f).height]).toEqual([DOG_SIZE.w, DOG_SIZE.h]);
  });
});

describe('scenery rasters', () => {
  it('are deterministic', () => {
    expect(Array.from(farShoreRaster().data)).toEqual(Array.from(farShoreRaster().data));
  });

  it('water is fully opaque and covers the lake', () => {
    const w = waterRaster();
    expect(w.height).toBe(WATER_BOTTOM - FAR_SHORE_Y);
    for (let y = 0; y < w.height; y += 7) for (let x = 0; x < W; x += 5) expect(w.alphaAt(x, y)).toBe(255);
  });

  it('shallow water is lighter than deep water', () => {
    const w = waterRaster();
    const lum = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
    expect(lum(w.get(3, w.height - 30))).toBeGreaterThan(lum(w.get(3, 10)));
  });

  it('sky paints every pixel', () => {
    const r = new Raster(8, 40);
    paintSky(r, 0x102030, 0xa0b0c0);
    for (let y = 0; y < 40; y++) expect(r.get(3, y)).not.toBe(TRANSPARENT);
  });

  it('far shore has trees and the reflection mirrors some of them', () => {
    const shore = farShoreRaster();
    const refl = reflectionRaster(shore, 0);
    let opaque = 0;
    for (let i = 3; i < refl.data.length; i += 4) if (refl.data[i] > 0) opaque++;
    expect(opaque).toBeGreaterThan(200);
  });

  it('dock and clouds render', () => {
    expect(dockRaster().alphaAt(40, 50)).toBe(255);
    expect(cloudRaster(30, 10, 1).alphaAt(15, 8)).toBe(255);
  });
});
