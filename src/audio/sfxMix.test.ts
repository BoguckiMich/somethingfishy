import { describe, expect, it } from 'vitest';
import { FAMILY_OFFSET_DB, SFX_FAMILY, SFX_TRIM_DB, TRIM_LIMITS_DB } from '../core/data/sfxMix';
import type { AudioGraph } from './AudioEngine';
import { playSfx, SFX_NAMES } from './sfx';

/** The slice 52 sounds: events that had none. */
const NEW = ['drive', 'page', 'plant', 'snap', 'splash', 'gust', 'quest', 'dig'];

/** A context that records what a sound builds, with just enough of the Web Audio surface for the synth helpers. */
function fakeGraph(): { g: AudioGraph; made: { osc: number; src: number; gains: number; peak: number } } {
  const made = { osc: 0, src: 0, gains: 0, peak: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime(v: number) { made.peak = Math.max(made.peak, v); }, exponentialRampToValueAtTime() {} });
  const node = (): Record<string, unknown> => {
    const n: Record<string, unknown> = { connect: (d: unknown) => d, disconnect() {}, start() {}, stop() {}, frequency: param(), gain: param(), Q: param() };
    return n;
  };
  const ctx = {
    currentTime: 0,
    createOscillator: () => { made.osc++; return node(); },
    createBufferSource: () => { made.src++; return node(); },
    createBiquadFilter: () => node(),
    createGain: () => { made.gains++; return node(); },
  };
  const bus = node();
  return { g: { ctx, master: bus, sfxBus: bus, ambBus: bus, noise: { duration: 2 } } as unknown as AudioGraph, made };
}

describe('sound pass (slice 52): the effects and their loudness plan', () => {
  it('every effect has a family and no family or trim is left over for a name that is gone', () => {
    for (const n of SFX_NAMES) expect(SFX_FAMILY[n], n).toBeDefined();
    for (const n of Object.keys(SFX_FAMILY)) expect(SFX_NAMES as readonly string[], n).toContain(n);
    for (const n of Object.keys(SFX_TRIM_DB)) expect(SFX_NAMES as readonly string[], n).toContain(n);
    for (const f of Object.values(SFX_FAMILY)) expect(FAMILY_OFFSET_DB[f]).toBeDefined();
  });

  it('trims stay inside the limits', () => {
    for (const [n, db] of Object.entries(SFX_TRIM_DB)) {
      expect(db, n).toBeGreaterThanOrEqual(TRIM_LIMITS_DB[0]);
      expect(db, n).toBeLessThanOrEqual(TRIM_LIMITS_DB[1]);
    }
  });

  it('the new sounds exist (and are on the sound board, which lists every name)', () => {
    for (const n of NEW) expect(SFX_NAMES as readonly string[]).toContain(n);
  });

  it('every effect plays without throwing and makes some sound', () => {
    for (const n of SFX_NAMES) {
      const { g, made } = fakeGraph();
      playSfx(g, n, { pitch: 1, volume: 1 }, { charge: 0.5 });
      expect(made.osc + made.src, n).toBeGreaterThan(0);
    }
  });

  it('a trimmed effect goes through a gain in front of the bus, an untrimmed one does not, and the meter can switch the trim off', () => {
    const trimmed = fakeGraph();
    playSfx(trimmed.g, 'trophy', { pitch: 1, volume: 1 });
    expect(trimmed.made.gains).toBeGreaterThan(0);
    const bare = fakeGraph();
    playSfx(bare.g, 'trophy', { pitch: 1, volume: 1 }, {}, false);
    expect(bare.made.gains).toBeGreaterThan(0); // the synth's own envelopes use gains too: compare with an effect that has no trim
    const plain = fakeGraph();
    playSfx(plain.g, 'nibble', { pitch: 1, volume: 1 });
    const plainOff = fakeGraph();
    playSfx(plainOff.g, 'nibble', { pitch: 1, volume: 1 }, {}, false);
    expect(plain.made.gains).toBe(plainOff.made.gains);
    expect(trimmed.made.gains).toBe(bare.made.gains + 1);
  });
});
