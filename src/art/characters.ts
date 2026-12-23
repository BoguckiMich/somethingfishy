import { PAL } from './palette';
import { Pix } from './pix';
import { sprite, type Sprite } from './pixelGrid';

export { Pix } from './pix';
export * from './dogArt';
export * from './alexArt';
export * from './pajkelArt';

/**
 * Character sprites (Alex, Pajkel, the dog). Pure: no Phaser. The figures are composed from
 * palette-only shape painters so every pose and walk frame stays consistent; small details
 * (the band-tee logo, mug, stick, heart) are letter grids.
 */

// ---- Small details ---------------------------------------------------------------------

export const HEART = sprite(
  `
  .h.h.
  hhhhh
  hhhhh
  .hhh.
  ..h..
`,
  { h: PAL.heart },
);

/** The stick in Pajkel's fist in the throw frame (slice 17). */
export const STICK = sprite('sLsssss', { s: PAL.wood, L: PAL.woodLight });

/**
 * The stick as the dog carries it: gripped across the mouth, the front end up and ahead of the
 * snout, the back end trailing behind the head, a small twig on top. Centred on its middle
 * (the mouth); faces right, flipped with the dog. Wood colours, no outline (slice 22a).
 */
export const STICK_CARRY_SIZE = { w: 17, h: 8 };
export function stickCarrySprite(): Sprite {
  const p = new Pix(STICK_CARRY_SIZE.w, STICK_CARRY_SIZE.h);
  p.line(4, 6, 16, 3, PAL.wood);
  p.line(4, 5, 16, 2, PAL.woodLight);
  p.line(12, 3, 14, 0, PAL.woodLight); // a twig
  p.set(4, 6, PAL.woodDark);
  p.set(4, 5, PAL.woodDark);
  p.set(16, 3, PAL.woodDark);
  return p.done();
}

/** A stick lying on the grass (slice 22a): 13x4, three shapes, wood colours, no outline, a grass shadow row. */
export const STICK_GROUND_SIZE = { w: 13, h: 4 };
export const STICK_VARIANTS = 3;
export type StickVariant = 0 | 1 | 2;
export function stickGroundSprite(variant: StickVariant = 0): Sprite {
  const L = PAL.woodLight;
  const w = PAL.wood;
  const d = PAL.woodDark;
  const k = PAL.woodDeep;
  const g = PAL.grass0;
  const p = new Pix(STICK_GROUND_SIZE.w, STICK_GROUND_SIZE.h);
  if (variant === 0) {
    // straight
    p.rect(1, 0, 6, 1, L);
    p.rect(1, 1, 11, 1, w);
    p.set(0, 1, d);
    p.set(12, 1, d);
    p.set(6, 1, k);
    p.rect(1, 2, 11, 1, d);
    p.rect(2, 3, 11, 1, g);
  } else if (variant === 1) {
    // forked: a twig up at col 9
    p.rect(1, 0, 5, 1, L);
    p.rect(1, 1, 10, 1, w);
    p.set(0, 1, d);
    p.set(11, 1, d);
    p.set(9, 0, L);
    p.set(9, 1, k);
    p.rect(1, 2, 10, 1, d);
    p.rect(2, 3, 10, 1, g);
  } else {
    // bent: a kink at col 6, the right half one row lower
    p.rect(1, 0, 4, 1, L);
    p.rect(1, 1, 5, 1, w);
    p.set(0, 1, d);
    p.set(3, 1, k);
    p.set(6, 1, L);
    p.rect(1, 2, 6, 1, d);
    p.rect(7, 2, 5, 1, w);
    p.set(12, 2, d);
    p.rect(7, 3, 5, 1, d);
    p.rect(2, 3, 5, 1, g);
  }
  return p.done();
}

/** The thrown stick turns through these angles (baked as rotated copies), no shadow. */
export const STICK_SPIN_ANGLES = [0, 45, 90, 135] as const;
export const STICK_SPIN_SIZE = { w: 13, h: 13 };
export function stickSpinSprite(step: number): Sprite {
  const n = STICK_SPIN_SIZE.w;
  const c = (n - 1) / 2;
  const a = (STICK_SPIN_ANGLES[((step % 4) + 4) % 4] * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const p = new Pix(n, n);
  // The straight stick (light top, wood body, dark underside) rotated by inverse mapping.
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x - c;
      const dy = y - c;
      const u = dx * cos + dy * sin; // along the stick
      const v = -dx * sin + dy * cos; // across it
      if (Math.abs(u) > 6.2 || v < -1.55 || v > 1.55) continue;
      const col = Math.abs(u) > 5.4 ? PAL.woodDark : v < -0.5 ? PAL.woodLight : v > 0.5 ? PAL.woodDark : Math.abs(u - 0.5) < 0.6 ? PAL.woodDeep : PAL.wood;
      p.set(x, y, col);
    }
  }
  return p.done();
}

/** The little dust puff where a thrown stick lands: two frames of five or six pixels, spreading. */
export const STICK_PUFF_SIZE = { w: 11, h: 5 };
export function stickPuffSprite(frame: 0 | 1): Sprite {
  const p = new Pix(STICK_PUFF_SIZE.w, STICK_PUFF_SIZE.h);
  const c = PAL.sandLight; // pale dust: shows on every shade of the lawn
  const d = PAL.sand;
  if (frame === 0) {
    // a small cloud close to the ground
    for (const [x, y] of [[4, 3], [5, 3], [6, 3], [3, 2], [7, 2]]) p.set(x, y, c);
    p.set(5, 2, d);
  } else {
    // spread out and rising
    for (const [x, y] of [[0, 3], [2, 1], [5, 0], [8, 1], [10, 3]]) p.set(x, y, c);
    p.set(3, 3, d);
    p.set(7, 3, d);
  }
  return p.done();
}
