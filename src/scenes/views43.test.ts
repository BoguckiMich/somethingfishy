import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { dayLook } from '../art/dayCycle';
import { newPlayer } from '../core/inventory';
import { hash01, multiply, pixelEllipse } from './fxMath';
import { CampView, POST_BASES, type CampFrame, type Firefly } from './CampView';
import { WeatherView, type WeatherFrame } from './WeatherView';

/** A Graphics that only records the rects it is asked to fill (no Phaser, no canvas). */
class FakeGfx {
  rects: { color: number; alpha: number; x: number; y: number; w: number; h: number }[] = [];
  private color = 0;
  private alpha = 1;
  depth = 0;
  setDepth(d: number) {
    this.depth = d;
    return this;
  }
  clear() {
    this.rects = [];
    return this;
  }
  fillStyle(c: number, a = 1) {
    this.color = c;
    this.alpha = a;
    return this;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.rects.push({ color: this.color, alpha: this.alpha, x, y, w, h });
    return this;
  }
  lineStyle() {
    return this;
  }
  strokeEllipse() {
    return this;
  }
}
const asG = (g: FakeGfx) => g as unknown as Phaser.GameObjects.Graphics;
const fakeScene = () => {
  const made: FakeGfx[] = [];
  const scene = { add: { graphics: () => { const g = new FakeGfx(); made.push(g); return g; } } } as unknown as Phaser.Scene;
  return { scene, made };
};

describe('fxMath', () => {
  it('multiply works per channel like a GPU tint', () => {
    expect(multiply(0xffffff, 0x336699)).toBe(0x336699);
    expect(multiply(0xff8000, 0x808080)).toBe(0x804000);
    expect(multiply(0x123456, 0x000000)).toBe(0);
  });

  it('hash01 is deterministic and stays in 0..1', () => {
    expect(hash01(3.7)).toBe(hash01(3.7));
    for (let i = 0; i < 200; i++) {
      const v = hash01(i * 1.37);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(hash01(1)).not.toBe(hash01(2));
  });

  it('pixelEllipse draws one pixel per ring step and never the same pixel twice in a row', () => {
    const g = new FakeGfx();
    pixelEllipse(asG(g), 100, 50, 6, 2, 0xffffff, 0.5);
    expect(g.rects.length).toBeGreaterThan(8);
    expect(g.rects.every((r) => r.w === 1 && r.h === 1 && r.alpha === 0.5)).toBe(true);
    for (let i = 1; i < g.rects.length; i++) expect(g.rects[i].x !== g.rects[i - 1].x || g.rects[i].y !== g.rects[i - 1].y).toBe(true);
    const xs = g.rects.map((r) => r.x);
    expect(Math.min(...xs)).toBe(94);
    expect(Math.max(...xs)).toBe(106);
  });
});

const weatherFrame = (over: Partial<WeatherFrame> = {}): WeatherFrame => ({
  look: dayLook(12 * 60),
  elapsed: 5000,
  minute: 12 * 60,
  background: 'lake',
  weatherId: undefined,
  weatherBlend: 1,
  rainVis: 0,
  fogVis: 0,
  windyVis: 0,
  skyClear: 1,
  eerieCalm: 0,
  eerieTint: 0,
  noonK: 0,
  driftT: 0,
  riverFlowRate: 1,
  ferryProgress: 0,
  ferrySway: 0,
  ...over,
});

describe('WeatherView', () => {
  const build = (river = false, over: Partial<WeatherFrame> = {}) => {
    const { scene, made } = fakeScene();
    const view = new WeatherView(scene, river, { sparkles: [], glintSpeed: [], glintPhase: [] }, weatherFrame(over));
    return { view, made };
  };

  it('makes its layers in the water stack order: water, eerie, (river, rope), fog, rain', () => {
    expect(build(false).made.map((g) => g.depth)).toEqual([8, 8.5, 9.5, 18.5]);
    expect(build(true).made.map((g) => g.depth)).toEqual([8, 8.5, 8.2, 13.2, 9.5, 18.5]);
    expect(build(true).view.hasRiver).toBe(true);
    expect(build(false).view.hasRiver).toBe(false);
  });

  it('a clear day draws no rain and no fog; rain draws drops; fog draws its bands', () => {
    const clear = build(false);
    clear.view.drawWeather();
    expect(clear.made[3].rects).toHaveLength(0);
    expect(clear.made[2].rects).toHaveLength(0);

    const rain = build(false, { weatherId: 'rain', rainVis: 1 });
    rain.view.drawWeather();
    expect(rain.made[3].rects).toHaveLength(140); // 70 drops, two rects each
    expect(rain.made[2].rects).toHaveLength(0);

    const fog = build(false, { weatherId: 'fog', fogVis: 1, minute: 6 * 60 });
    fog.view.drawWeather();
    expect(fog.made[2].rects.length).toBeGreaterThanOrEqual(24 + 6);
    expect(fog.made[3].rects).toHaveLength(0);
  });

  it('the Pale One\'s calm hides the rain a little and the fog completely', () => {
    const rain = build(false, { weatherId: 'rain', rainVis: 1, eerieCalm: 1 });
    rain.view.drawWeather();
    expect(rain.made[3].rects[0].alpha).toBeCloseTo(0, 5);
    const fog = build(false, { weatherId: 'fog', fogVis: 1, minute: 6 * 60, eerieCalm: 1 });
    fog.view.drawWeather();
    expect(fog.made[2].rects).toHaveLength(0);
  });

  it('drawEerie: nothing at rest, a green wash with the eerie tint, a pale wash in the noon window', () => {
    const rest = build();
    rest.view.drawEerie();
    expect(rest.made[1].rects).toHaveLength(0);

    const eerie = build(false, { eerieTint: 0.5 });
    eerie.view.drawEerie();
    expect(eerie.made[1].rects).toHaveLength(1);
    expect(eerie.made[1].rects[0].color).toBe(0x1e4a2c);
    expect(eerie.made[1].rects[0].alpha).toBeGreaterThan(0.4);

    const noon = build(false, { noonK: 1 });
    noon.view.drawEerie();
    expect(noon.made[1].rects[0].color).toBe(0xffffff);
  });

  it('drawWaterFx calls the quarry hook between the rain rings and the glitter, with the frame\'s numbers', () => {
    const { view } = build(false, { rainVis: 0.5 });
    const seen: number[][] = [];
    view.drawWaterFx((t, light, still, rain) => seen.push([t, light, still, rain]));
    expect(seen).toHaveLength(1);
    expect(seen[0][0]).toBe(5); // elapsed 5000 ms
    expect(seen[0][2]).toBe(1); // no calm: not still
    expect(seen[0][3]).toBe(0.5);
  });
});

const campFrame = (over: Partial<CampFrame> = {}): CampFrame => ({
  look: dayLook(23 * 60),
  deltaMs: 16,
  elapsed: 4000,
  minute: 23 * 60,
  player: newPlayer(),
  weatherId: undefined,
  rainVis: 0,
  eerieCalm: 0,
  bowlHasFood: false,
  bedOccupied: false,
  pajY: 500,
  quarry: false,
  ...over,
});

describe('CampView', () => {
  const build = (over: Partial<CampFrame> = {}, flies: Firefly[] = []) => {
    const { scene, made } = fakeScene();
    const view = new CampView({} as never, flies, () => undefined, campFrame(over));
    view.addPostLayer(scene);
    view.addFireflyLayer(scene);
    return { view, post: made[0], flies: made[1] };
  };

  it('the dock posts ripple twice each (the ring pixels), fainter in the eerie calm, and not at the quarry', () => {
    const lake = build();
    lake.view.drawPosts();
    expect(lake.post.rects.length).toBeGreaterThan(POST_BASES.length * 2 * 8);
    const maxAlpha = (g: FakeGfx) => Math.max(...g.rects.map((r) => r.alpha));
    const calm = build({ eerieCalm: 1 });
    calm.view.drawPosts();
    expect(maxAlpha(calm.post)).toBeLessThan(maxAlpha(lake.post));
    const quarry = build({ quarry: true });
    quarry.view.drawPosts();
    expect(quarry.post.rects).toHaveLength(0);
  });

  it('fireflies only glow when the look says so, and draw three rects each', () => {
    const fly: Firefly = { x: 100, y: 500, ax: 10, ay: 5, sx: 0.5, sy: 0.5, phase: 1.2, blink: 1 };
    const flies = [0, 1, 2, 3, 4, 5].map((i) => ({ ...fly, phase: 1.2 + i }));
    const night = build({ look: dayLook(23 * 60) }, flies);
    night.view.drawFireflies();
    expect(night.flies.rects.length % 3).toBe(0);
    expect(night.flies.rects.length).toBeGreaterThan(0);
    const day = build({ look: dayLook(12 * 60) }, flies);
    day.view.drawFireflies();
    expect(day.flies.rects).toHaveLength(0);
  });
});
