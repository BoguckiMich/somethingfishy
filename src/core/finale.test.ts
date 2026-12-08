import { describe, expect, it } from 'vitest';
import { AMBIENT_LAYERS, AMBIENT_SUM_CAP, bedGains, finishBed, levelSum, type BedInput } from './ambientBed';
import { PENDANT_ID, ADVENT_ITEM_IDS, itemById } from './christmas/items';
import { christmasIsEmpty, christmasOf, giveItem, isOwned, isWorn, normalizeChristmas, setWorn, wornOn } from './christmas/state';
import { FINALE, finaleBed, finaleFrame, pendantGlinting, PENDANT_GLINT, reliefFlat } from './finale';
import { newPlayer } from './inventory';
import { normalizeSave } from './save';
import { EYE, eyePixel, eyeRuns, lidAt, pendantOverlay, scaleSprite } from '../art/finaleArt';
import { Pix } from '../art/characters';

describe('the finale timeline (S5 "In Waves")', () => {
  it('goes in order: flat sea, the eye opens, the gaze finds her, one blink, the wave, the eye closes, the shine, the tap, the line', () => {
    expect(FINALE.flatMs).toBeLessThan(FINALE.eyeStartMs);
    expect(FINALE.eyeStartMs).toBeLessThan(FINALE.eyePeekMs);
    expect(FINALE.eyePeekMs).toBeLessThan(FINALE.eyeHoldMs);
    expect(FINALE.eyeHoldMs).toBeLessThan(FINALE.eyeOpenMs);
    expect(FINALE.eyeOpenMs).toBeLessThan(FINALE.blinkAtMs);
    expect(FINALE.blinkAtMs + FINALE.blinkMs).toBeLessThan(FINALE.waveAtMs);
    expect(FINALE.waveAtMs).toBeLessThan(FINALE.eyeCloseAtMs);
    expect(FINALE.waveAtMs + FINALE.waveMs).toBeCloseTo(FINALE.shineAtMs, -2);
    expect(FINALE.eyeCloseAtMs + FINALE.eyeCloseMs).toBeLessThanOrEqual(FINALE.shineAtMs + 1000);
    expect(FINALE.shineAtMs).toBeLessThan(FINALE.tapAtMs);
    expect(FINALE.tapAtMs).toBeLessThan(FINALE.sayAtMs);
  });
  it('is unhurried: 25-40 seconds before the shine can be tapped', () => {
    expect(FINALE.tapAtMs).toBeGreaterThanOrEqual(25_000);
    expect(FINALE.tapAtMs).toBeLessThanOrEqual(40_000);
  });
  it('the sea is normal at 0, flat after the first seconds and stays flat; nothing is open until the lid starts', () => {
    const a = finaleFrame(0);
    expect(a.flat).toBe(0);
    expect(a.open).toBe(0);
    expect(a.shine).toBe(0);
    expect(a.wave).toBe(-1);
    expect(finaleFrame(FINALE.flatMs).flat).toBe(1);
    expect(finaleFrame(FINALE.eyeStartMs - 1).open).toBe(0);
    let last = 0;
    for (let t = 0; t <= 60_000; t += 100) {
      const f = finaleFrame(t);
      expect(f.flat).toBeGreaterThanOrEqual(last - 1e-9);
      last = f.flat;
    }
  });
  it('the eye opens slowly (a peek, a pause, the rest), blinks once and closes', () => {
    expect(finaleFrame(FINALE.eyePeekMs).open).toBeCloseTo(0.28, 2);
    expect(finaleFrame(FINALE.eyeHoldMs).open).toBeCloseTo(0.28, 2);
    expect(finaleFrame(FINALE.eyeOpenMs).open).toBeCloseTo(1, 2);
    // Exactly one blink: the lid goes (nearly) shut once between fully open and the closing.
    let shut = 0;
    let inShut = false;
    for (let t = FINALE.eyeOpenMs; t < FINALE.eyeCloseAtMs; t += 20) {
      const o = finaleFrame(t).open;
      if (o < 0.08 && !inShut) shut++;
      inShut = o < 0.08;
    }
    expect(shut).toBe(1);
    expect(finaleFrame(FINALE.eyeCloseAtMs + FINALE.eyeCloseMs).open).toBeCloseTo(0, 2);
    // No jump: the lid never moves more than 10 % in 50 ms.
    for (let t = 0; t < 40_000; t += 50) expect(Math.abs(finaleFrame(t + 50).open - finaleFrame(t).open)).toBeLessThan(0.1);
  });
  it('the gaze settles on her (a little down the water) and stays', () => {
    const rest = finaleFrame(FINALE.gazeRestMs + 500).gaze;
    expect(rest.y).toBeGreaterThan(0.25);
    expect(Math.abs(rest.x)).toBeLessThan(0.15);
    expect(finaleFrame(FINALE.gazeRestMs + 5000).gaze).toEqual(finaleFrame(FINALE.gazeRestMs + 5000).gaze);
    for (const g of [finaleFrame(12_000).gaze, finaleFrame(17_000).gaze]) {
      expect(Math.abs(g.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(g.y)).toBeLessThanOrEqual(1);
    }
  });
  it('the wave starts after the blink and reaches the planks with the shine; the tap and the line come after', () => {
    expect(finaleFrame(FINALE.waveAtMs - 1).wave).toBe(-1);
    expect(finaleFrame(FINALE.waveAtMs).wave).toBe(0);
    expect(finaleFrame(FINALE.waveAtMs + FINALE.waveMs).wave).toBe(1);
    expect(finaleFrame(FINALE.shineAtMs - 1).shine).toBe(0);
    expect(finaleFrame(FINALE.shineAtMs + FINALE.shineInMs).shine).toBe(1);
    expect(finaleFrame(FINALE.tapAtMs - 1).tappable).toBe(false);
    expect(finaleFrame(FINALE.tapAtMs).tappable).toBe(true);
    expect(finaleFrame(FINALE.sayAtMs - 1).sayDue).toBe(false);
    expect(finaleFrame(FINALE.sayAtMs).sayDue).toBe(true);
    // It holds: later frames show the shine and a flat sea with the eye shut.
    const late = finaleFrame(120_000);
    expect(late).toMatchObject({ flat: 1, open: 0, shine: 1, tappable: true, sayDue: true });
  });
  it('after the cards the sea comes back to life over nine seconds, smoothly', () => {
    expect(reliefFlat(0)).toBe(1);
    expect(reliefFlat(FINALE.reliefMs)).toBe(0);
    let last = 1;
    for (let t = 0; t <= FINALE.reliefMs; t += 100) {
      expect(reliefFlat(t)).toBeLessThanOrEqual(last + 1e-9);
      last = reliefFlat(t);
    }
  });
});

describe('the finale in the ambient bed', () => {
  it('surf, gulls, birds and the bell fall silent as the sea goes flat, and come back', () => {
    const k0 = finaleBed(0);
    expect(k0).toMatchObject({ surf: 1, gulls: 1, birds: 1, bell: 1, horn: 1, water: 1, tone: 0 });
    const k1 = finaleBed(1, 1);
    expect(k1.surf).toBe(0);
    expect(k1.gulls).toBe(0);
    expect(k1.birds).toBe(0);
    expect(k1.bell).toBe(0);
    expect(k1.tone).toBeGreaterThan(0);
  });
  const sea = (finale?: { flat: number; glow: number }, minute = 5.5 * 60): BedInput => ({ minute, eerie: 0, uncanny: false, weather: 'sunny', fire: false, river: false, quarry: false, sea: true, noon: 0, ...(finale ? { finale } : {}) });
  it('the bed at the sea is quiet during the finale and untouched without it', () => {
    const plain = bedGains(sea());
    const flat = bedGains(sea({ flat: 1, glow: 1 }));
    expect(plain.surf).toBeGreaterThan(0);
    expect(flat.surf).toBe(0);
    expect(flat.gulls).toBe(0);
    expect(flat.tone).toBeGreaterThan(0);
    expect(bedGains(sea({ flat: 0, glow: 0 }))).toEqual(plain);
  });
  it('the sum of the layers stays under the cap at every point of the finale and the relief', () => {
    for (const minute of [5 * 60, 5.5 * 60, 14 * 60, 23 * 60]) {
      for (let k = 0; k <= 1; k += 0.1) for (const glow of [0, 0.5, 1]) {
        const g = finishBed(bedGains(sea({ flat: k, glow }, minute)));
        expect(levelSum(g)).toBeLessThanOrEqual(AMBIENT_SUM_CAP + 1e-9);
        for (const l of AMBIENT_LAYERS) expect(g[l]).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('the pendant: the Pale Scale', () => {
  const p0 = newPlayer();
  it('is an item of Alex, in its own slot (it hangs under a scarf), and the advent calendar never gives it', () => {
    expect(itemById(PENDANT_ID)).toEqual({ id: 'paleScale', target: 'alex', slot: 'pendant' });
    expect(ADVENT_ITEM_IDS).not.toContain(PENDANT_ID);
  });
  it('is owned and worn at once when given, can be taken off and put on, and a scarf and hat do not take it off', () => {
    let p = giveItem(p0, PENDANT_ID);
    expect(isOwned(p, PENDANT_ID) && isWorn(p, PENDANT_ID)).toBe(true);
    expect(wornOn(p, 'alex')).toEqual(['paleScale']);
    p = giveItem(giveItem(p, 'scarf'), 'santaHat');
    expect(wornOn(p, 'alex').sort()).toEqual(['paleScale', 'santaHat', 'scarf']);
    p = setWorn(p, PENDANT_ID, false);
    expect(isOwned(p, PENDANT_ID)).toBe(true);
    expect(isWorn(p, PENDANT_ID)).toBe(false);
    p = setWorn(p, PENDANT_ID, true);
    expect(isWorn(p, PENDANT_ID)).toBe(true);
    expect(giveItem(p, PENDANT_ID)).toBe(p); // giving twice changes nothing (and never puts it back on after she took it off)
    const off = setWorn(p, PENDANT_ID, false);
    expect(giveItem(off, PENDANT_ID)).toBe(off);
  });
  it('survives a save round trip, worn or not; junk is dropped', () => {
    const worn = giveItem(p0, PENDANT_ID);
    const back = normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: worn, clock: { day: 1, minute: 720 } })));
    expect(isOwned(back.player, PENDANT_ID)).toBe(true);
    expect(isWorn(back.player, PENDANT_ID)).toBe(true);
    const off = setWorn(worn, PENDANT_ID, false);
    const back2 = normalizeSave(JSON.parse(JSON.stringify({ version: 1, player: off, clock: { day: 1, minute: 720 } })));
    expect(isOwned(back2.player, PENDANT_ID)).toBe(true);
    expect(isWorn(back2.player, PENDANT_ID)).toBe(false);
    expect(christmasIsEmpty(christmasOf(off))).toBe(false);
    expect(normalizeChristmas({ owned: ['paleScale'], worn: ['paleScale', 'paleScale'] })).toMatchObject({ owned: ['paleScale'], worn: ['paleScale'] });
  });
  it('glints for a moment now and then (about 3 % of the time), never at the very start', () => {
    expect(pendantGlinting(0)).toBe(false);
    expect(pendantGlinting(PENDANT_GLINT.firstMs - 1)).toBe(false);
    expect(pendantGlinting(PENDANT_GLINT.firstMs + 10)).toBe(true);
    expect(pendantGlinting(PENDANT_GLINT.firstMs + PENDANT_GLINT.ms + 10)).toBe(false);
    let on = 0;
    for (let t = 0; t < 600_000; t += 20) if (pendantGlinting(t)) on++;
    expect(on / 30_000).toBeGreaterThan(0.015);
    expect(on / 30_000).toBeLessThan(0.05);
  });
  it('draws on Alex in every pose, with a pale-blue scale, and the glint adds a white pixel', () => {
    const count = (front: boolean, side: 1 | -1, glint: boolean, color?: number) => {
      const p = new Pix(48, 72);
      pendantOverlay(p, 8, 16, front, side, glint);
      let n = 0;
      for (const c of p.px) if (c !== -1 && (color === undefined || c === color)) n++;
      return n;
    };
    for (const front of [true, false]) for (const side of [1, -1] as const) {
      expect(count(front, side, false)).toBeGreaterThan(5);
      expect(count(front, side, true, 0xffffff)).toBeGreaterThan(count(front, side, false, 0xffffff));
    }
    const s = scaleSprite();
    expect(s.width).toBe(9);
    expect(s.pixels.some((c) => c !== -1)).toBe(true);
  });
});

describe('the eye (art)', () => {
  it('stays inside its box and its width', () => {
    for (const o of [0, 0.28, 0.6, 1]) {
      for (const [x, y, w] of eyeRuns(o, 0, 0.35)) {
        expect(x).toBeGreaterThanOrEqual(-EYE.rx);
        expect(x + w).toBeLessThanOrEqual(EYE.rx + 1);
        expect(y).toBeGreaterThanOrEqual(-EYE.ry - 3);
        expect(y).toBeLessThanOrEqual(EYE.ry);
      }
    }
  });
  it('a shut eye has no iris; an open one has an iris, a pupil and highlights; a half-open one is clipped by the lids', () => {
    const colors = (o: number) => new Set(eyeRuns(o, 0, 0.35).map((r) => r[3]));
    const PUPIL = 0x0f2a3c;
    const GLINT = 0xffffff;
    expect(colors(0).has(PUPIL)).toBe(false);
    expect(colors(1).has(PUPIL)).toBe(true);
    expect(colors(1).has(GLINT)).toBe(true);
    // The more open, the more pixels of the eye.
    const area = (o: number) => eyeRuns(o, 0, 0.35).filter((r) => r[3] === PUPIL).reduce((s, r) => s + r[2], 0);
    expect(area(0.28)).toBeLessThan(area(1));
    const rows = (o: number) => new Set(eyeRuns(o, 0, 0.35).filter((r) => r[3] === PUPIL).map((r) => r[1]));
    expect(rows(1).size).toBeGreaterThan(rows(0.4).size);
  });
  it('the gaze moves the iris but never outside the eye', () => {
    const pupilX = (gx: number) => {
      const xs = eyeRuns(1, gx, 0).filter((r) => r[3] === 0x0f2a3c).map((r) => r[0] + r[2] / 2);
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(pupilX(1)).toBeGreaterThan(pupilX(0) + 20);
    expect(pupilX(-1)).toBeLessThan(pupilX(0) - 20);
    const open = lidAt(0, 1)!;
    expect(open.top).toBeLessThan(-20);
    expect(lidAt(EYE.rx + 1, 1)).toBeNull();
  });
  it('is cached: the same look gives the same array', () => {
    expect(eyeRuns(0.5, 0.1, 0.3)).toBe(eyeRuns(0.5, 0.1, 0.3));
    expect(eyePixel(0, 0, 1, 0, 0)).not.toBeNull();
  });
});
