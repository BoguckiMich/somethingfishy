import { describe, expect, it } from 'vitest';
import { LOCATIONS } from '../core/data/locations';
import { shoreHitBoxes } from './hitBoxes';
import type { Box } from './campLayout';

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the shore tap areas (slice 39)', () => {
  for (const loc of LOCATIONS) {
    it(`never lets Bestia's bed or the food bowl overlap another tap area at ${loc.id}`, () => {
      const boxes = Object.entries(shoreHitBoxes(loc.spots)).filter((e): e is [string, Box] => e[1] !== null);
      for (const mine of ['bed', 'bowl']) {
        const me = boxes.find((e) => e[0] === mine)![1];
        for (const [name, box] of boxes) {
          if (name !== mine) expect(overlap(me, box), `${mine} vs ${name}`).toBe(false);
        }
      }
    });

    it(`keeps a gap between Bestia's bed and the bait crate at ${loc.id}`, () => {
      const b = shoreHitBoxes(loc.spots);
      expect(b.crate.x - (b.bed.x + b.bed.w)).toBeGreaterThanOrEqual(2);
    });
  }
});
