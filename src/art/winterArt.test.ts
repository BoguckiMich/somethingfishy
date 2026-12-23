import { describe, expect, it } from 'vitest';
import { inSeason, inWinter } from '../core/christmas/season';
import { chatBuckets, pickChatLine, type ChatContext } from '../core/pajkelChat';
import { SNOW_LINES } from '../core/data/pajkelLines';
import { PAL } from './palette';
import { lakeShoreRaster } from './groundArt';
import { dockRaster } from './scenery';
import { LILY_B } from './sprites';
import { Raster } from './raster';
import { bottomColor, winterDeck, winterLily, winterRecipes } from './winterArt';

const lum = (c: number) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
const colors = (r: Raster) => {
  const out = new Set<number>();
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.alphaAt(x, y) >= 200) out.add(r.get(x, y));
  return out;
};

describe('inWinter', () => {
  it('runs from December 1 to the last day of February, leap years too', () => {
    for (const d of ['2026-12-01', '2027-01-07', '2027-01-20', '2027-02-28', '2028-02-29']) expect(inWinter(d)).toBe(true);
    for (const d of ['2026-11-30', '2027-03-01', '2028-03-01', '2027-07-15', 'nonsense', '2027-02-29']) expect(inWinter(d)).toBe(false);
  });
  it('outlasts the Christmas season', () => {
    expect(inSeason('2027-01-07')).toBe(false);
    expect(inWinter('2027-01-07')).toBe(true);
  });
});

describe('winter pictures', () => {
  const summer = lakeShoreRaster(false);
  const winter = lakeShoreRaster(true);

  it('turns the grass white and takes the flowers away', () => {
    const found = colors(winter);
    for (const c of [PAL.grass0, PAL.grass1, PAL.grass2, PAL.pink, PAL.blueFlower]) expect(found.has(c)).toBe(false);
    expect(lum(bottomColor(winter))).toBeGreaterThan(180);
    expect(lum(bottomColor(summer))).toBeLessThan(140);
  });
  it('leaves only thin, see-through ice above the waterline', () => {
    for (let x = 0; x < winter.width; x++) {
      let top = 0;
      while (top < summer.height && summer.alphaAt(x, top) < 200) top++;
      for (let y = 0; y < top; y++) if (winter.alphaAt(x, y) > summer.alphaAt(x, y)) {
        expect(top - y).toBeLessThanOrEqual(6);
        expect(winter.alphaAt(x, y)).toBeLessThan(240);
      }
    }
  });
  it('is the same picture every time and keeps its size', () => {
    expect(lakeShoreRaster(true).data).toEqual(winter.data);
    for (const make of Object.values(winterRecipes())) expect(make().width).toBeGreaterThan(0);
  });
  it('lays snow on the planks but keeps their outline and most of the wood', () => {
    const deck = dockRaster();
    const snowy = winterDeck(deck);
    expect([snowy.width, snowy.height]).toEqual([deck.width, deck.height]);
    for (let i = 3; i < deck.data.length; i += 4) expect(snowy.data[i] > 0).toBe(deck.data[i] > 0);
    expect(colors(snowy).has(PAL.woodDeep)).toBe(true);
  });
  it('takes the bloom off a lily pad and keeps the pad', () => {
    const pad = winterLily(Raster.fromSprite(LILY_B));
    expect(colors(pad).has(PAL.pink)).toBe(false);
    for (const green of [PAL.lily, PAL.lilyDark]) expect(colors(pad).has(green)).toBe(false);
    for (let i = 3; i < pad.data.length; i += 4) expect(pad.data[i]).toBe(Raster.fromSprite(LILY_B).data[i]);
  });
});

describe('Pajkel in winter', () => {
  const ctx: ChatContext = { lostRecently: false, praiseRecently: false, lucky: false, bagCount: 0, bagSlots: 10, weather: 'rain', dog: [], tod: 'day', place: 'lake', snowing: true, seasonal: ['Crisp out here. Tea helps.'] };
  it('says snow lines for rain', () => {
    expect(SNOW_LINES).toContain(pickChatLine(ctx, [], () => 0).line);
    expect(chatBuckets(ctx, () => 0.5).some((b) => b.bucket === 'season')).toBe(true);
  });
});
