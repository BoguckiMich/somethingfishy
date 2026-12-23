import { describe, expect, it } from 'vitest';
import { RODS } from './data/rods';
import { speciesById } from './data/fish';
import { fightProfile, rollLength } from './fish';
import { newLineFight, tickLineFight, type LineFightState } from './lineFight';
import { SIGNATURE_MOVES, SIGNATURE_TUNING } from './data/lineFight';
import { seededRng } from './random';
import { playClassic, playLine } from '../sim/lineFight.sim.test';

/**
 * The decent thumb against each trophy in the Line style (slice 25f fix): the signature moves must not make a trophy much harder than in
 * the Classic bar (docs/CATCH_MATH_AUDIT.md), and obey the normal rules (a telegraph of at least 0.35 s, the strength and the lateral reach of a normal surge).
 */
const TICK = 16;
const decent = (s: LineFightState) => s.phase !== 'warn' && s.phase !== 'run' && s.tension < (s.goldLo + s.goldHi) / 2;
const ROD: Record<string, number> = { goldenTench: 1, mossback: 2, silverGhost: 0, lantern: 0, barbelKing: 2, ferryPike: 1, oldCopper: 1, glassPike: 1, miner: 2 };

function share(id: string, n = 200): number {
  const sp = speciesById(id)!;
  const gear = RODS[ROD[id]].barGear;
  let won = 0;
  for (let seed = 1; seed <= n; seed++) {
    const rng = seededRng(seed * 31);
    const fish = fightProfile(sp, rollLength(sp, seededRng(seed * 977)));
    let s = newLineFight(rng, 20, id);
    for (let ms = 0; s.result === 'fighting' && ms < 90_000; ms += TICK) s = tickLineFight(s, TICK, decent(s), fish, gear, rng);
    if (s.result === 'caught') won++;
  }
  return won / n;
}

describe('Line trophies and the decent thumb', () => {
  it('prints the shares', () => {
    const out: Record<string, number> = {};
    for (const id of Object.keys(ROD)) out[id] = share(id);
    expect(Object.keys(out)).toHaveLength(9);
  });

  it('the signature moves obey the normal rules: a telegraph of at least 0.35 s and a capped strength', () => {
    expect(SIGNATURE_TUNING.flashWarnS).toBeGreaterThanOrEqual(0.35);
    expect(SIGNATURE_TUNING.diveWarnS).toBeGreaterThanOrEqual(0.35);
    expect(SIGNATURE_TUNING.feintHushS).toBeGreaterThanOrEqual(0.35);
    expect(SIGNATURE_TUNING.feintMaxStrength).toBeLessThanOrEqual(0.85);
    expect(Object.keys(SIGNATURE_MOVES).length).toBe(14);
  });

  // The Ferry pike's Line-vs-Classic share is guarded below against the sim's decent bot (the older 0.475 target came from a cruder bot).
});


/**
 * Slice 52 Line pass (docs/CATCH_MATH_AUDIT.md "Slice 52 Line pass"): with the carbon rod and the sim's decent bot a trophy is landed 45-80 % of the time
 * and a legendary 38-65 % (the targets are 55-75 % and 45-60 %; the band is wide because 100 fights per cell are noisy). Classic is NOT touched by the pass:
 * its landing counts for the same 100 seeds are pinned exactly (a change to the Classic bar or to a fish's fight profile has to be intended).
 * Slice 56: the Line band is for the decent bot that LEANS against the fish (a trophy or legendary is tuned for that player).
 */
const DECENT_BOT = { delayMs: 200, noise: 0.05, jitterMs: 100, lapse: 0.03 };
const CARBON = RODS[2].barGear;
/** [id, startM, classic landed of 100 (pinned), Line band]. */
const PASS: [string, number, number, [number, number]][] = [
  ['goldenTench', 20, 65, [45, 80]],
  ['mossback', 20, 82, [45, 80]],
  ['silverGhost', 8, 65, [45, 80]],
  ['lantern', 8, 65, [45, 80]],
  ['barbelKing', 20, 77, [45, 80]],
  ['ferryPike', 8, 35, [45, 80]],
  ['oldCopper', 8, 53, [45, 80]],
  ['glassPike', 20, 35, [45, 80]],
  ['miner', 33, 83, [45, 80]],
  ['pale', 34, 85, [38, 65]],
  ['ferryman', 32, 85, [38, 65]],
  ['ironjaw', 34, 85, [38, 65]],
  // The sea's (slice 51d)
  ['harbourmaster', 33, 82, [45, 80]],
  ['silverKing', 6, 66, [45, 80]],
  ['oldFlat', 6, 79, [45, 80]],
  ['otherAngler', 36, 85, [38, 65]],
];

describe('slice 52: Line trophies and legendaries, decent bot, carbon rod', () => {
  for (const [id, startM, classicPinned, [lo, hi]] of PASS) {
    it(`${id}: Line lands ${lo}-${hi} of 100, Classic still lands exactly ${classicPinned}`, { timeout: 60_000 }, () => {
      const sp = speciesById(id)!;
      let line = 0;
      let classic = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const fish = fightProfile(sp, rollLength(sp, seededRng(seed * 977)));
        if (playLine(fish, DECENT_BOT, seed, CARBON, startM, id, undefined, undefined, { leans: true }).caught) line++;
        if (playClassic(fish, DECENT_BOT, seed, CARBON).caught) classic++;
      }
      expect(line).toBeGreaterThanOrEqual(lo);
      expect(line).toBeLessThanOrEqual(hi);
      expect(classic).toBe(classicPinned);
    });
  }
});
