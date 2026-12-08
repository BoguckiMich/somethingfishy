import { describe, expect, it } from 'vitest';
import { analyse, balanceReport, capSum, fromDb, median, toDb, trimFor } from './loudness';

const SR = 44_100;
const sine = (amp: number, ms: number, hz = 440): Float32Array => Float32Array.from({ length: Math.round((SR * ms) / 1000) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));

describe('loudness maths (slice 52)', () => {
  it('a full-scale sine peaks at 0 dBFS and has an RMS of -3 dB', () => {
    const l = analyse(sine(1, 500), SR);
    expect(l.peakDb).toBeCloseTo(0, 1);
    expect(l.rmsDb).toBeCloseTo(-3.01, 1);
    expect(l.loudDb).toBeCloseTo(-3.01, 1);
  });

  it('half the amplitude is 6 dB lower', () => {
    expect(analyse(sine(0.5, 500), SR).peakDb).toBeCloseTo(-6.02, 1);
  });

  it('silence at the edges does not count: the same click in a long buffer measures the same', () => {
    const click = sine(0.5, 30);
    const padded = new Float32Array(SR * 2);
    padded.set(click, SR);
    const a = analyse(click, SR);
    const b = analyse(padded, SR);
    expect(b.rmsDb).toBeCloseTo(a.rmsDb, 1);
    expect(b.activeMs).toBeCloseTo(30, 0);
  });

  it('the loudest window finds the loud part of a long sound', () => {
    const quiet = sine(0.05, 1000);
    const loud = sine(0.5, 100);
    const both = new Float32Array(quiet.length + loud.length);
    both.set(quiet);
    both.set(loud, quiet.length);
    const l = analyse(both, SR);
    expect(l.loudDb).toBeGreaterThan(l.rmsDb + 9);
    expect(l.loudDb).toBeCloseTo(toDb(0.5 / Math.SQRT2), 1);
  });

  it('an empty or silent buffer is silent, not NaN', () => {
    expect(analyse(new Float32Array(1000), SR).peakDb).toBe(-120);
  });

  it('helpers: median, db and trim', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 10])).toBe(2.5);
    expect(fromDb(6.02)).toBeCloseTo(2, 2);
    expect(trimFor(-20.2, -24.8)).toBe(-4.5);
  });

  it('capSum scales a bed that is too loud and leaves one that is not', () => {
    expect(capSum({ a: 1, b: 1 }, { a: 1, b: 1 }, 1)).toBe(0.5);
    expect(capSum({ a: 0.2 }, { a: 1 }, 1)).toBe(1);
  });

  it('balanceReport trims only the outliers, to their family target, within the limits', () => {
    const row = (name: string, loudDb: number) => ({ name, loudDb, peakDb: loudDb + 10, rmsDb: loudDb - 2, activeMs: 100 });
    const rep = balanceReport(
      [row('a', -25), row('b', -25), row('c', -25), row('click', -29), row('loudClick', -20), row('jingle', -22), row('tiny', -50)],
      { a: 'world', b: 'world', c: 'world', click: 'ui', loudClick: 'ui', jingle: 'jingle', tiny: 'world' },
      { world: 0, ui: -4, jingle: 3 },
      2,
      [-8, 6],
    );
    expect(rep.referenceDb).toBe(-25);
    const by = Object.fromEntries(rep.rows.map((r) => [r.name, r.trimDb]));
    expect(by.a).toBe(0);
    expect(by.click).toBe(0); // -29 is the ui target
    expect(by.loudClick).toBe(-9 > -8 ? -9 : -8); // 9 dB over, held to the limit
    expect(by.jingle).toBe(0); // -22 is the jingle target
    expect(by.tiny).toBe(6); // 25 dB short, held to the limit
  });
});
