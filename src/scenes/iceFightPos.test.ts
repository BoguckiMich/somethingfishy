import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { newLineFight, type LineFightState } from '../core/lineFight';
import { seededRng } from '../core/random';
import { depthLeft, fishScreenPos } from './LineFightView';

describe('a Line fight through the ice', () => {
  const hole = { x: 190, dy: 0, holeY: 255 };
  const at = (left: number, lateral = 0): LineFightState => ({ ...newLineFight(seededRng(1), 18), distanceM: 18 * left, lateral });

  it('never brings the fish along the ice toward the dock: it stays around the hole', () => {
    for (const left of [1.2, 1, 0.5, 0.1, 0]) for (const ms of [0, 1100, 3300]) expect(Math.abs(fishScreenPos(at(left), ms, hole).y - 255)).toBeLessThanOrEqual(5);
  });

  it('grows and closes on the hole as it rises', () => {
    expect(fishScreenPos(at(0.1, 1), 0, hole).scale).toBeGreaterThan(fishScreenPos(at(1, 1), 0, hole).scale);
    expect(fishScreenPos(at(0, 1), 0, hole).x - 190).toBeLessThan(fishScreenPos(at(1, 1), 0, hole).x - 190);
  });

  it('depth stays within the gauge when the fish takes line', () => {
    expect(depthLeft(at(1.4))).toBe(1);
  });

  it('in open water it still comes nearer', () => {
    expect(fishScreenPos(at(0.1), 0).y).toBeGreaterThan(fishScreenPos(at(1), 0).y + 20);
  });
});
