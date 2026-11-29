import type { Spots } from '../core/location';
import { BED_SIZE } from './campArt';
import { BOWL_SIZE } from './bowlArt';
import { STONES_SIZE } from './stonesArt';
import type { Box } from './campLayout';

export interface ShoreHitBoxes {
  car: Box;
  sign: Box;
  crate: Box;
  trophy: Box;
  stones: Box | null;
  bed: Box;
  bowl: Box;
}

/**
 * The tap areas of a place's shore things (finger-sized boxes around the spots), pure so a test can keep them from overlapping.
 * LakeScene wraps these in Phaser rectangles.
 */
export function shoreHitBoxes(sp: Spots): ShoreHitBoxes {
  return {
    // The stones: the picture plus a thumb of room (not past the dock's left edge, x 116).
    stones: sp.stones ? { x: sp.stones.x - 12, y: sp.stones.y - 12, w: Math.min(STONES_SIZE.w + 24, 118 - (sp.stones.x - 12)), h: STONES_SIZE.h + 26 } : null,
    // The bed (on the dock, slice 31): its picture and a thumb of room to the left, front and back. Its right edge is the picture's
    // right edge, so the box stays 4+ px clear of the bait crate's box on the dock (slice 39).
    bed: { x: sp.camp.bed.x - 4, y: sp.camp.bed.y - 5, w: BED_SIZE.w + 0, h: BED_SIZE.h + 9 },
    // The food bowl (slice 30): its picture and a generous thumb of room all round (clear of the car's box above and the bottom bar below).
    bowl: { x: sp.bowl.x - 16, y: sp.bowl.y, w: BOWL_SIZE.w + 32, h: BOWL_SIZE.h + 20 },
    car: { x: sp.carHit.x, y: sp.carHit.y, w: sp.carHit.w, h: sp.carHit.h },
    sign: { x: sp.sign.x - 28, y: sp.sign.y - 60, w: 60, h: 62 }, // the dock's end (x 244) stays clear
    crate: { x: sp.crate.x - 22, y: sp.crate.y - 34, w: 44, h: 44 },
    trophy: { x: sp.trophy.x - 28, y: sp.trophy.y - 46, w: 56, h: 48 },
  };
}
