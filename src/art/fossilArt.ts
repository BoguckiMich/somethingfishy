import { PAL } from './palette';
import { sprite, type Sprite } from './pixelGrid';
import { Q } from './quarryArt';
import { scaleSprite } from './riverSprites';

/**
 * The six fossils' 16 x 16 icons (slice 35d, docs/OLD_QUARRY.md section 7), pure: each is a small slate slab with a cream fossil pressed into it, drawn from a
 * 12 x 12 picture inside a dark outline (so they read as "a piece of rock" next to one another in the Log's Fossils tab and on the "Fossil found!" card).
 * The same eye fish, scaled up, is the fossil in the quarry wall (O3).
 */

const COLORS = { o: PAL.outline, r: Q.slate, R: Q.slateDark, l: Q.slateLight, c: PAL.cream, d: PAL.sandDark, w: PAL.white, k: PAL.outline };

/** The 12 x 12 pictures inside the slab: r = rock, c = bone, d = a darker line, w = a bright edge, k = an eye. */
const INSIDE: Record<string, readonly string[]> = {
  // A fish with one eye too many: three eyes on its head.
  eyeFish: [
    'rrrrrrrrrrrr',
    'rrrrrrrrrrrr',
    'rrrrrrrrrrrr',
    'rrddddddrrdr',
    'rdckckckdrdd',
    'rdcccccccddd',
    'rcccdcdcdcdr',
    'rdcccccccddd',
    'rrdddddddrdd',
    'rrrrrrrrrrdr',
    'rrrrrrrrrrrr',
    'rrrrrrrrrrrr',
  ],
  ammonite: [
    'rrrrrrrrrrrr',
    'rrrccccccrrr',
    'rrccddddccrr',
    'rccdccccddcr',
    'rcdccddccdcr',
    'rcdcdccdcdcr',
    'rcdcdccdcdcr',
    'rcdccddcddcr',
    'rccdcccccdcr',
    'rrccdddddcrr',
    'rrrccccccrrr',
    'rrrrrrrrrrrr',
  ],
  trilobite: [
    'rrrrrrrrrrrr',
    'rrrccdcdcrrr',
    'rrccdcdcdcrr',
    'rcckcdcdcdcr',
    'rccccdcdcdcr',
    'rccccdcdcdcr',
    'rcdcddcdcdcr',
    'rccccdcdcdcr',
    'rrcccdcdcdrr',
    'rrrcccdcdrrr',
    'rrrrrcccrrrr',
    'rrrrrrrrrrrr',
  ],
  fern: [
    'rrrrrrdrrrrr',
    'rrrrrcdcrrrr',
    'rrrrccdccrrr',
    'rrrcccdcccrr',
    'rrccrcdcrccr',
    'rrcrrcdcrrcr',
    'rrrrrcdcrrrr',
    'rrrrrcdcrrrr',
    'rrrrrrdrrrrr',
    'rrrrrrdrrrrr',
    'rrrrrrdrrrrr',
    'rrrrrrrrrrrr',
  ],
  sharkTooth: [
    'rrrrrrrrrrrr',
    'rrrrrrcrrrrr',
    'rrrrrrccrrrr',
    'rrrrrcccrrrr',
    'rrrrrccccrrr',
    'rrrrcccwcrrr',
    'rrrrccccccrr',
    'rrrcccccccrr',
    'rrcccccccccr',
    'rrdddddddddr',
    'rrrdddddddrr',
    'rrrrrrrrrrrr',
  ],
  dinoFish: [
    'rrrrrrrrrrrr',
    'rrrrrrrrrrrr',
    'rrwrwrwrwrrr',
    'rrcrcrcrcrrr',
    'rccccccccccr',
    'rcdccccccccr',
    'rcdddddddcrr',
    'rrcddddddrrr',
    'rrrcccccrrrr',
    'rrrrrrrrrrrr',
    'rrrrrrrrrrrr',
    'rrrrrrrrrrrr',
  ],
};

const hash = (x: number, y: number, s: number): number => {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(s + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** A fossil's 16 x 16 icon (the slab's speckle is seeded by the id, so it is the same every time). */
export function fossilIconSprite(id: string): Sprite {
  const inside = INSIDE[id] ?? INSIDE.ammonite;
  const seed = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const shade = (row: string, y: number): string =>
    [...row]
      .map((ch, x) => {
        if (ch !== 'r') return ch;
        if (y <= 2 && x < 7 && hash(x, y, seed) < 0.28) return 'l';
        if (y >= 8 && x > 4 && hash(x, y, seed + 7) < 0.3) return 'R';
        return ch;
      })
      .join('');
  const rows = ['................', '..oooooooooooo..', ...inside.map((r, y) => `.o${shade(r, y)}o.`), '..oooooooooooo..', '................'];
  return sprite(rows.join('\n'), COLORS);
}

/** The eye fish in the quarry wall (O3): the icon at double size, a lighter patch of rock round it. */
export const FOSSIL_WALL: Sprite = scaleSprite(fossilIconSprite('eyeFish'), 2);
