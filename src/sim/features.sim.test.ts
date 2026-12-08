/**
 * Sim for the water features (slice 54). The table is skipped by default; run it with
 *
 *     SIM=1 npx vitest run src/sim/features < /dev/null
 *
 * Pure core only: 1500 casts per feature through the real `step` (landed -> the hooked species), the hour cycling dawn/day/dusk/night, worms, no weather.
 * Each feature is compared with open water at the same distance (the home column). Trophies and the legendary are left out of the shares.
 */
import { describe, expect, it } from 'vitest';
import { STARTER_BAR_GEAR } from '../core/data/barGear';
import { speciesById } from '../core/data/fish';
import { QUIET_LAKE, RIVER_BEND } from '../core/data/locations';
import { RODS } from '../core/data/rods';
import { featureAt, type WaterFeature } from '../core/features';
import { step, type FishingState, type SessionContext } from '../core/fishingSession';
import { zoneAt, type Location } from '../core/location';
import { seededRng } from '../core/random';

declare const process: { env: Record<string, string | undefined> };
const ON = process.env.SIM === '1';
const N = Number(process.env.SIM_CASTS ?? 1500);
const HOURS = ['dawn', 'day', 'dusk', 'night'] as const;

/** Species counts for `n` casts landing at (x, m), the hour cycling. */
function shares(loc: Location, x: number, m: number, seed: number, n = N): Map<string, number> {
  const counts = new Map<string, number>();
  const rng = seededRng(seed);
  for (let i = 0; i < n; i++) {
    const hour = HOURS[i % 4];
    const ctx: SessionContext = { location: loc, rod: RODS[2], barGear: STARTER_BAR_GEAR, rng, timeOfDay: () => hour };
    const landing: FishingState = { kind: 'casting', power: 0.5, distanceM: m, zone: zoneAt(loc, m).fishZone, aimX: x };
    const id = (step(landing, { type: 'landed' }, ctx).state as { hooked: { speciesId: string } }).hooked.speciesId;
    if (speciesById(id)!.rarity === 'trophy' || speciesById(id)!.rarity === 'legendary') continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
const share = (m: Map<string, number>, ids: readonly string[]) => ids.reduce((a, id) => a + (m.get(id) ?? 0), 0) / Math.max(1, total(m));
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

const cases: { loc: Location; f: WaterFeature }[] = [...QUIET_LAKE.features!.map((f) => ({ loc: QUIET_LAKE, f })), ...RIVER_BEND.features!.map((f) => ({ loc: RIVER_BEND, f }))];

describe.skipIf(!ON)('water features: species share inside vs open water (slice 54)', () => {
  for (const { loc, f } of cases) {
    it(`${loc.name}: ${f.id}`, () => {
      const cx = (f.x0 + f.x1) / 2;
      const m = (f.fromM + f.toM) / 2;
      expect(featureAt(loc, cx, m)?.id).toBe(f.id);
      const inside = shares(loc, cx, m, 11);
      const open = shares(loc, loc.aim!.homeX, m, 11);
      const fav = Object.keys(f.effect.weights);
      const ids = [...new Set([...inside.keys(), ...open.keys()])].sort((a, b) => (inside.get(b) ?? 0) - (inside.get(a) ?? 0));
      const rows = ids.map((id) => `${id.padEnd(10)} ${pct((inside.get(id) ?? 0) / total(inside)).padStart(6)}  open ${pct((open.get(id) ?? 0) / total(open)).padStart(6)}`);
      console.log(`\n${loc.name} / ${f.id} (${f.fromM}-${f.toM} m, x ${f.x0}-${f.x1}, ${N} casts)  favourites: ${fav.join(', ')}\n  favourites together: ${pct(share(inside, fav))} inside vs ${pct(share(open, fav))} open\n  ${rows.slice(0, 9).join('\n  ')}`);
      expect(share(inside, fav)).toBeGreaterThan(share(open, fav));
    });
  }
});

describe('water features, a quick check (always on)', () => {
  it('the favourites of every feature are a bigger share of its casts than of open water', () => {
    for (const { loc, f } of cases) {
      const cx = (f.x0 + f.x1) / 2;
      const m = (f.fromM + f.toM) / 2;
      const fav = Object.keys(f.effect.weights);
      expect(share(shares(loc, cx, m, 3, 500), fav), `${loc.id} ${f.id}`).toBeGreaterThan(share(shares(loc, loc.aim!.homeX, m, 3, 500), fav));
    }
  });
});
