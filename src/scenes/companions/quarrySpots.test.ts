import { describe, expect, it } from 'vitest';
import { DOCK } from '../../art/layout';
import { GATE_BOX, quarryWaterline } from '../../art/quarryArt';
import { OLD_QUARRY } from '../../core/data/locations';
import { seededRng } from '../../core/random';
import { createCompanions, pebbleRequest, startNap, startPlayNow, tickCompanions, type CompanionContext, type Companions } from './behaviour';

const ctx: CompanionContext = { fishing: 'idle', night: false, bed: true, fire: true };
type P = { x: number; y: number };

describe('Old quarry companion spots', () => {
  const sp = OLD_QUARRY.spots;
  const c = sp.companions;
  /** On the stone shelf or on dry ground below the quarry's waterline. */
  const dry = (p: P) => (p.x >= DOCK.x && p.x <= DOCK.x + DOCK.w && p.y >= DOCK.y && p.y <= DOCK.y + DOCK.h) || p.y >= quarryWaterline(p.x) + 2;
  const inGate = (p: P) => p.x >= GATE_BOX.x && p.x <= GATE_BOX.x + GATE_BOX.w && p.y >= GATE_BOX.y && p.y <= GATE_BOX.y + GATE_BOX.h;

  it('every spot, waypoint and corner of the lawn is on the shelf or the bank, never in the water or the gate', () => {
    const pts: P[] = [
      c.paj, c.dog, ...c.pajDown, ...c.dogDown, c.playPaj, c.playDog, c.carStand, c.carDog, sp.camp.fire,
      { x: sp.playArea.x0, y: sp.playArea.y0 }, { x: sp.playArea.x1, y: sp.playArea.y0 },
      { x: sp.playArea.x0, y: sp.playArea.y1 }, { x: sp.playArea.x1, y: sp.playArea.y1 },
      { x: c.zigzag.leftX[0], y: c.zigzag.y[0] }, { x: c.zigzag.rightX[1], y: c.zigzag.y[1] }, { x: c.zigzag.homeX[0], y: c.zigzag.homeY[0] },
    ];
    for (const p of pts) {
      expect(dry(p), `${p.x},${p.y} is dry`).toBe(true);
      expect(inGate(p), `${p.x},${p.y} is out of the gate`).toBe(false);
    }
  });

  it('the stones, the shore outing points and the lane are on dry ground', () => {
    const st = sp.stones!;
    const sh = c.shore!;
    expect(st).toBeDefined();
    const pts: P[] = [{ x: st.x, y: st.y }, { x: st.x + 22, y: st.y + 10 }, sh.stand, sh.dogSit, sh.pajDockVia, sh.dogDockVia, sh.dogVia, { x: sh.pajLane.minX, y: sh.pajLane.y }];
    for (const p of pts) {
      expect(dry(p), `${p.x},${p.y} is dry`).toBe(true);
      expect(inGate(p)).toBe(false);
    }
  });

  it("Bestia's bed lies on the shelf, on her dock lying spot", () => {
    const bed = sp.camp.bed;
    expect({ x: bed.x + 14, y: bed.y + 9 }).toEqual(c.dog);
    expect(bed.y + 12).toBeLessThan(sp.playArea.y0);
  });

  function run(s: Companions, ms: number, rng: () => number): void {
    for (let t = 0; t < ms; t += 50) {
      tickCompanions(s, 50, ctx, rng);
      for (const a of [s.paj, s.dog]) {
        if (s.mode === 'bed' && s.bed?.phase === 'asleep') continue;
        expect(dry(a), `${s.mode} ${a.x.toFixed(0)},${a.y.toFixed(0)} on dry ground`).toBe(true);
      }
    }
  }

  it('they fetch on the gravel flat without ever stepping into the water', () => {
    for (const seed of [1, 2, 3]) {
      const rng = seededRng(seed);
      const s = createCompanions(rng, sp);
      startPlayNow(s);
      run(s, 90_000, rng);
    }
  });

  it('a pebble outing and a nap walk stay on the shelf and the bank', () => {
    for (const seed of [1, 2]) {
      const rng = seededRng(seed);
      const s = createCompanions(rng, sp);
      expect(pebbleRequest(s, { skips: 3, side: 0, big: false }, 'idle')).not.toBe('no');
      run(s, 30_000, rng);
      expect(s.mode).toBe('dock');
    }
    const rng = seededRng(5);
    const s = createCompanions(rng, sp);
    expect(startNap(s)).toBe(true);
    run(s, 20_000, rng);
    expect(s.mode).toBe('bed');
  });
});
