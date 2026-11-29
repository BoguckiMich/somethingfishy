/**
 * Bite-time sim for the quarry's clear water (slice 35c). Skipped by default; run it with
 *
 *     SIM=1 npx vitest run src/sim/clearWater < /dev/null
 *
 * Plays the real fishing state machine at the Old quarry (carbon rod, plain worms, daytime) and measures the mean seconds from the bobber landing to the
 * first bite, per band: cast blind (no shadow near), cast near a shadow (lured: the first wait x0.35, 70 % that species), and cast on its head (spooked:
 * the normal wait). The sight is stubbed with the verdict a landing would get; the pure shadow rules have their own tests (core/clearWater.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { STARTER_BAR_GEAR } from '../core/data/barGear';
import { OLD_QUARRY } from '../core/data/locations';
import { RODS } from '../core/data/rods';
import { step, type FishingState, type SessionContext } from '../core/fishingSession';
import { zoneAt } from '../core/location';
import { seededRng } from '../core/random';
import type { SightHit } from '../core/shadows';

declare const process: { env: Record<string, string | undefined> };
const ON = process.env.SIM === '1';

describe.skipIf(!ON)('quarry bite timing (slice 35c, SIM=1)', () => {
  it('mean seconds to the first bite per band: blind, cast at a shadow, spooked; and how often the shadow\'s species is the one that bites', { timeout: 300_000 }, () => {
    const n = 1500;
    const cell = (distanceM: number, kind: 'blind' | 'lured' | 'spooked') => {
      let total = 0;
      let match = 0;
      const band = zoneAt(OLD_QUARRY, distanceM).id;
      const pool = Object.keys(OLD_QUARRY.zones.find((z) => z.id === band)!.fishPool!);
      for (let seed = 1; seed <= n; seed++) {
        const rng = seededRng(seed);
        const speciesId = pool[seed % pool.length];
        const hit: SightHit | undefined = kind === 'blind' ? undefined : { id: 1, speciesId, lengthCm: 30, spook: kind === 'spooked' };
        const ctx: SessionContext = { location: OLD_QUARRY, rod: RODS[2], barGear: STARTER_BAR_GEAR, rng, timeOfDay: () => 'day', sight: () => hit };
        let state: FishingState = step({ kind: 'casting', power: 1, distanceM, zone: zoneAt(OLD_QUARRY, distanceM).fishZone, aimX: 140 }, { type: 'landed' }, ctx).state;
        if (state.kind === 'waiting' && state.hooked.speciesId === speciesId) match++;
        let ms = 0;
        while (state.kind === 'waiting' && ms < 900_000) {
          state = step(state, { type: 'tick', dtMs: 25 }, ctx).state;
          ms += 25;
        }
        total += ms;
      }
      return { meanS: total / n / 1000, matchPct: (100 * match) / n };
    };
    const rows = ['band (cast)         blind     at a shadow   spooked    shadow species bites (blind / at a shadow)'];
    for (const [name, m] of [['ledge 6 m', 6], ['drop-off 18 m', 18]] as const) {
      const b = cell(m, 'blind');
      const l = cell(m, 'lured');
      const s = cell(m, 'spooked');
      rows.push(`${name.padEnd(18)} ${b.meanS.toFixed(1).padStart(6)}s ${l.meanS.toFixed(1).padStart(10)}s ${s.meanS.toFixed(1).padStart(10)}s     ${b.matchPct.toFixed(0)} % / ${l.matchPct.toFixed(0)} %`);
      expect(l.meanS).toBeLessThan(b.meanS * 0.75);
      expect(Math.abs(s.meanS - b.meanS)).toBeLessThan(b.meanS * 0.1);
    }
    console.log(rows.join(String.fromCharCode(10)));
  });
});
