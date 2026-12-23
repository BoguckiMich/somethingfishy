import { describe, expect, it } from 'vitest';
import { speciesById } from '../core/data/fish';
import { RODS } from '../core/data/rods';
import { LINES, REELS } from '../core/data/tackle';
import { fightProfile } from '../core/fish';
import { seededRng } from '../core/random';
import type { BarGear } from '../core/gear';
import { playClassic, playLine } from './lineFight.sim.test';

/** The Firstborn's numbers (slice 61): `SIM=1 npx vitest run src/sim/cave.sim.test.ts` (SIM_FIGHTS, default 300). */
declare const process: { env: Record<string, string | undefined>; stdout: { write(s: string): void } };
const ON = process.env.SIM === '1';
const N = Number(process.env.SIM_FIGHTS ?? 300);
const DECENT = { delayMs: 200, noise: 0.05, jitterMs: 100, lapse: 0.03 };
const TOP: BarGear = { ...RODS[2].barGear, lineDrain: RODS[2].barGear.lineDrain * LINES[1].drain, reelResponse: RODS[2].barGear.reelResponse * REELS[1].response };
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

describe.skipIf(!ON)('the Firstborn', () => {
  it('Classic and Line by gear', { timeout: 600_000 }, () => {
    const sp = speciesById('firstborn')!;
    for (const [name, gear] of [['best', TOP], ['carbon', RODS[2].barGear], ['fiber', RODS[1].barGear], ['bamboo', RODS[0].barGear]] as const) {
      for (const style of ['classic', 'line', 'line-still'] as const) {
        const won: number[] = [];
        for (let seed = 1; seed <= N; seed++) {
          const rng = seededRng(seed * 31 + 7);
          const [lo, hi] = sp.lengthCm;
          const fish = fightProfile(sp, lo + rng() * (hi - lo));
          const startM = 12 + rng() * (name === 'bamboo' ? 2 : 16);
          const r = style === 'classic' ? playClassic(fish, DECENT, seed, gear) : playLine(fish, DECENT, seed, gear, startM, sp.id, undefined, undefined, { leans: style === 'line' });
          if (r.caught) won.push(r.ms / 1000);
        }
        process.stdout.write(`${name.padEnd(7)} ${style.padEnd(10)} ${((100 * won.length) / N).toFixed(1)}% median ${median(won).toFixed(1)}s max ${Math.max(0, ...won).toFixed(1)}s\n`);
        expect(won.length).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
