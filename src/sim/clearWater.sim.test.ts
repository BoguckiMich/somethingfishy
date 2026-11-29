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
import { distanceToY } from '../art/layout';
import { onQuarryWater } from '../art/quarryArt';
import { forceShadows, lureRadius, newShadows, shadowField, sightAt, shadowsActive, tickShadows, weatherClarity, type ShadowEnv, type SightHit } from '../core/shadows';
import { QUARRY_GEAR, type QuarryGearOwned } from '../core/quarryGear';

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

describe.skipIf(!ON)('quarry tackle (slice 35f, SIM=1)', () => {
  it('the polarised glasses: lure radius, dawn and dusk shadows, no wind hiding', { timeout: 300_000 }, () => {
    const field = shadowField(OLD_QUARRY, distanceToY, 30, 330, (x, y) => onQuarryWater(x, y, 4));
    const env = (over: Partial<ShadowEnv>): ShadowEnv => ({ field, location: OLD_QUARRY, timeOfDay: 'day', minute: 12 * 60, weather: 'sunny', ...over });
    const rows: string[] = [];
    // 1. A thumb that lands anywhere in a 45 px disc round a shadow: how often it shows the fish the bait, and how often it spooks it.
    const n = 20000;
    const frac = (glasses: boolean) => {
      const rng = seededRng(5);
      const st = newShadows();
      forceShadows(st, env({}), seededRng(2), 1, 'pike');
      const sh = st.shadows[0];
      let lured = 0;
      let spooked = 0;
      for (let i = 0; i < n; i++) {
        const r = 45 * Math.sqrt(rng());
        const a = rng() * Math.PI * 2;
        const hit = sightAt(st, sh.x + r * Math.cos(a), sh.y + r * Math.sin(a), lureRadius(glasses));
        if (hit && hit.spook) spooked++;
        else if (hit) lured++;
      }
      return { lured: (100 * lured) / n, spooked: (100 * spooked) / n };
    };
    const a = frac(false);
    const b = frac(true);
    rows.push(`lure radius (landing within 45 px of a shadow): lured ${a.lured.toFixed(1)} % -> ${b.lured.toFixed(1)} %, spooked ${a.spooked.toFixed(1)} % -> ${b.spooked.toFixed(1)} % (22 -> ${QUARRY_GEAR.glassesLureRadiusPx} px)`);
    expect(b.lured).toBeGreaterThan(a.lured * 1.6);
    expect(b.spooked).toBeCloseTo(a.spooked, 5);
    // 2. Hours with shadows on a sunny day (of 24), and the mean number swimming at a few clock times after 4 minutes of play.
    const hours = (glasses: boolean) => Array.from({ length: 24 * 60 }, (_, m) => (shadowsActive(m, 'sunny', glasses) ? 1 : 0)).reduce<number>((t, v) => t + v, 0) / 60;
    rows.push(`hours of shadows on a sunny day: ${hours(false).toFixed(0)} h -> ${hours(true).toFixed(0)} h`);
    for (const [label, minute, tod] of [['05:30 dawn', 5.5 * 60, 'dawn'], ['06:30 dawn', 6.5 * 60, 'dawn'], ['12:00 day', 12 * 60, 'day'], ['19:30 dusk', 19.5 * 60, 'dusk'], ['20:30 dusk', 20.5 * 60, 'dusk']] as const) {
      const cnt = (glasses: boolean) => {
        let total = 0;
        const runs = 60;
        for (let seed = 1; seed <= runs; seed++) {
          const st = newShadows();
          const rng = seededRng(seed);
          for (let i = 0; i < 4 * 60 * 20; i++) tickShadows(st, 50, env({ minute, timeOfDay: tod, glasses }), rng);
          total += st.shadows.filter((s) => s.life > 0.5).length;
        }
        return total / runs;
      };
      rows.push(`shadows in view at ${label.padEnd(11)} without ${cnt(false).toFixed(1)}  with glasses ${cnt(true).toFixed(1)}`);
    }
    // 3. A windy day: the share of the time a shadow can be seen (clarity above 0.35).
    const windyShare = (glasses: boolean) => {
      let seen = 0;
      const steps = 20000;
      for (let i = 0; i < steps; i++) if (weatherClarity('windy', i * 50, 0.37, glasses) > 0.35) seen++;
      return (100 * seen) / steps;
    };
    rows.push(`windy day, time a shadow can be seen: ${windyShare(false).toFixed(0)} % -> ${windyShare(true).toFixed(0)} %`);
    console.log(rows.join(String.fromCharCode(10)));
  });

  it('the deep sinker: mean seconds to the first bite, by band, without and with', { timeout: 300_000 }, () => {
    const n = 1500;
    const meanS = (distanceM: number, gear?: QuarryGearOwned) => {
      let total = 0;
      for (let seed = 1; seed <= n; seed++) {
        const ctx: SessionContext = { location: OLD_QUARRY, rod: RODS[2], barGear: STARTER_BAR_GEAR, rng: seededRng(seed), timeOfDay: () => 'day', ...(gear ? { quarryGear: () => gear } : {}) };
        let state: FishingState = step({ kind: 'casting', power: 1, distanceM, zone: zoneAt(OLD_QUARRY, distanceM).fishZone }, { type: 'landed' }, ctx).state;
        let ms = 0;
        while (state.kind === 'waiting' && ms < 900_000) {
          state = step(state, { type: 'tick', dtMs: 25 }, ctx).state;
          ms += 25;
        }
        total += ms;
      }
      return total / n / 1000;
    };
    const rows = ['band (cast)        without    sinker'];
    for (const [name, m] of [['ledge 6 m', 6], ['drop-off 18 m', 18], ['pit 30 m', 30], ['pit 38 m', 38]] as const) {
      const a = meanS(m);
      const b = meanS(m, { glasses: false, sinker: true });
      rows.push(`${name.padEnd(16)} ${a.toFixed(1).padStart(7)}s ${b.toFixed(1).padStart(8)}s`);
      if (m >= 26) expect(b).toBeLessThan(a * 0.85);
      else expect(b).toBeCloseTo(a, 5);
    }
    console.log(rows.join(String.fromCharCode(10)));
  });
});
