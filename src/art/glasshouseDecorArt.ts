import { DECOR_IDS, type DecorId } from '../core/data/gardenUpgrades';
import { dogSprite, Pix } from './characters';
import { PAL } from './palette';
import type { Sprite } from './pixelGrid';
import { BULBS } from './xmasArt';

/**
 * Pure art for the glasshouse upgrades and decorations (slice 50), drawn like the rest of the interior. Everything stands on the bench top or on
 * the floor in front of it, above the first bed row (`DECOR_SPOTS`: feet at y <= 261, the beds start at 270), so no decoration ever covers a bed,
 * a tool or a button. Contact sheet: /dev/glasshouse-sheet.html.
 */

/** The upgrade button's icon (16 x 16): a gold arrow over a strip of earth. */
export function upgradeIconSprite(): Sprite {
  const p = new Pix(16, 16);
  const q = new Pix(14, 14);
  for (let i = 0; i < 6; i++) q.rect(6 - i, 1 + i, 2 * i + 2, 1, PAL.gold);
  q.rect(4, 7, 6, 4, PAL.gold);
  for (let i = 0; i < 6; i++) q.set(6 - i, 1 + i, PAL.strawLight);
  q.rect(4, 7, 1, 4, PAL.strawLight);
  q.rect(9, 7, 1, 4, PAL.strawDark);
  q.rect(0, 11, 14, 2, PAL.woodLight);
  q.rect(0, 12, 14, 1, PAL.wood);
  q.set(1, 10, PAL.leafLight);
  q.set(12, 10, PAL.leaf);
  p.blit(q.done(), 1, 1);
  return p.outline().done();
}

// ---- The decorations -------------------------------------------------------------------------------

/** The rocking chair (32 x 38): spindle back, a red seat cushion, arms and two curved runners. */
function rockerSprite(): Sprite {
  const p = new Pix(32, 38);
  // Runners under the legs: a curve rising at both ends.
  for (let x = 2; x < 30; x++) {
    const y = 33 - Math.round(((x - 15.5) / 13.5) ** 2 * 3);
    p.rect(x, y, 1, 2, PAL.woodDark);
    p.set(x, y, PAL.wood);
  }
  // Legs, seat, back posts, top rail and spindles.
  for (const lx of [7, 23]) p.rect(lx, 24, 3, 9, PAL.wood);
  p.rect(5, 21, 22, 3, PAL.woodLight);
  p.rect(5, 23, 22, 1, PAL.wood);
  for (const bx of [6, 24]) {
    p.rect(bx, 3, 3, 19, PAL.wood);
    p.rect(bx, 3, 1, 19, PAL.woodLight);
  }
  p.rect(5, 2, 22, 3, PAL.woodLight);
  p.rect(5, 2, 22, 1, PAL.woodHi);
  p.rect(5, 4, 22, 1, PAL.wood);
  for (const sx of [10, 14, 18, 22]) p.rect(sx, 5, 1, 16, PAL.woodDark);
  p.rect(7, 12, 18, 2, PAL.wood);
  // Arms with a little post each.
  for (const ax of [2, 25]) {
    p.rect(ax, 13, 5, 2, PAL.woodLight);
    p.rect(ax + 1, 15, 2, 6, PAL.wood);
  }
  // The red seat cushion and a folded blanket over the right arm.
  p.rect(8, 18, 16, 4, PAL.red);
  p.rect(8, 18, 16, 1, PAL.redLight);
  p.rect(8, 21, 16, 1, PAL.redDark);
  p.rect(26, 11, 4, 8, PAL.denim);
  p.rect(26, 11, 4, 1, PAL.denimLight);
  p.rect(26, 14, 4, 1, PAL.cream);
  p.rect(26, 17, 4, 1, PAL.cream);
  return p.outline().done();
}

/** A garden gnome (16 x 28): a tall red hat, a big white beard, a blue coat and brown boots. */
function gnomeSprite(): Sprite {
  const p = new Pix(16, 28);
  for (let i = 0; i < 10; i++) {
    const half = Math.floor(i * 0.55);
    p.rect(7 - half, 1 + i, 2 * half + 2, 1, PAL.red);
    p.set(7 - half, 1 + i, PAL.redLight);
    p.set(8 + half, 1 + i, PAL.redDark);
  }
  p.set(7, 0, PAL.redLight);
  p.rect(3, 10, 10, 2, PAL.redDark);
  p.rect(3, 10, 10, 1, PAL.red);
  p.rect(5, 12, 6, 3, PAL.skin);
  p.set(6, 13, PAL.outline);
  p.set(9, 13, PAL.outline);
  p.set(8, 14, PAL.pink);
  p.ell(7.5, 18, 4.5, 4.5, PAL.white);
  p.rect(4, 13, 2, 3, PAL.white);
  p.rect(10, 13, 2, 3, PAL.white);
  p.rect(9, 17, 3, 5, PAL.whiteShade);
  p.rect(5, 21, 6, 4, PAL.denim);
  p.rect(5, 21, 1, 4, PAL.denimLight);
  p.rect(5, 24, 6, 1, PAL.gold);
  p.rect(4, 25, 3, 2, PAL.woodDark);
  p.rect(9, 25, 3, 2, PAL.woodDark);
  return p.outline().done();
}

/** Bestia's cushion (36 x 14): a plump red pillow with cream stripes and gold tassels. `dog`: she is curled up asleep on it (36 x 24). */
function cushionSprite(dog: boolean): Sprite {
  const h = dog ? 24 : 14;
  const p = new Pix(36, h);
  const top = h - 14;
  const pillow = new Pix(36, 14);
  pillow.ell(17.5, 7.5, 16, 6, PAL.redDark);
  pillow.ell(17.5, 6.5, 15.5, 5.5, PAL.red);
  pillow.ell(17.5, 5, 12.5, 3.2, PAL.redLight);
  for (const x of [11, 17, 23]) pillow.rect(x, 3, 1, 3, PAL.cream);
  pillow.rect(5, 9, 26, 1, PAL.redDark);
  for (const [tx, ty] of [[1, 8], [34, 8]] as const) {
    pillow.set(tx, ty, PAL.gold);
    pillow.set(tx, ty + 1, PAL.strawDark);
  }
  if (!dog) {
    p.blit(pillow.outline().done(), 0, top);
    return p.done();
  }
  // Bestia curled up on the pillow (her own art): the pillow, then her, then the pillow's front half again over her paws so she lies IN it.
  const pil = pillow.outline().done();
  p.blit(pil, 0, top);
  p.blit(dogSprite({ shape: 'curl', tail: 0, perked: false, step: 0 }), 2, -8); // her ball is rows 14-23 of her own picture
  for (let y = 5; y < pil.height; y++) for (let x = 0; x < pil.width; x++) if (pil.pixels[y * pil.width + x] !== -1) p.set(x, top + y, pil.pixels[y * pil.width + x]);
  return p.done();
}

/** A cat-shaped watering can (26 x 24): a blue cat with ears, whiskers, a handle behind and a spout with a rose on its raised side. */
function catCanSprite(): Sprite {
  const p = new Pix(26, 24);
  // The handle: an arch behind the body on the left.
  for (const [x, y] of [[4, 8], [3, 9], [3, 10], [3, 11], [3, 12], [3, 13], [4, 14], [5, 15]] as const) {
    p.set(x, y, PAL.stone);
    p.set(x + 1, y, PAL.stoneDark);
  }
  p.set(5, 7, PAL.stone);
  p.set(6, 7, PAL.stone);
  // The spout: a pipe from the cat's side up to a rose.
  p.line(19, 15, 23, 8, PAL.stoneLight);
  p.line(20, 15, 24, 8, PAL.stone);
  p.rect(22, 5, 4, 3, PAL.foam);
  p.rect(22, 5, 4, 1, PAL.white);
  p.set(23, 4, PAL.shallow3);
  p.set(25, 4, PAL.shallow3);
  // Body and head.
  p.ell(12.5, 16, 8, 6.5, PAL.shallow1);
  p.ell(11, 14, 5, 3.5, PAL.shallow3);
  p.ell(12.5, 17, 8, 5.5, (_x, y) => (y >= 19 ? PAL.deep2 : PAL.shallow1));
  p.ell(12.5, 8, 6, 5, PAL.shallow1);
  p.ell(11, 7, 4, 3, PAL.shallow3);
  // Ears.
  for (const [ex, dir] of [[8, 1], [17, -1]] as const) {
    p.rect(ex - (dir > 0 ? 1 : 0), 3, 3, 3, PAL.shallow1);
    p.set(ex + (dir > 0 ? 0 : 1), 2, PAL.shallow1);
    p.set(ex + (dir > 0 ? 0 : 1), 4, PAL.pink);
  }
  // Face: eyes, nose, whiskers.
  p.set(10, 8, PAL.outline);
  p.set(15, 8, PAL.outline);
  p.set(12, 10, PAL.pink);
  p.set(13, 10, PAL.pink);
  for (const dy of [0, 2]) {
    p.set(6, 9 + dy, PAL.white);
    p.set(7, 9 + dy, PAL.white);
    p.set(18, 9 + dy, PAL.white);
    p.set(19, 9 + dy, PAL.white);
  }
  // A cream bib and little paws.
  p.rect(10, 15, 6, 5, PAL.cream);
  p.rect(9, 21, 3, 2, PAL.cream);
  p.rect(14, 21, 3, 2, PAL.cream);
  return p.outline().done();
}

/** A little radio (20 x 18): a wooden box with a speaker grille, a gold dial, two knobs and an antenna. */
function radioSprite(): Sprite {
  const p = new Pix(20, 18);
  p.line(15, 5, 19, 0, PAL.stoneLight);
  p.rect(1, 5, 18, 12, PAL.woodLight);
  p.rect(1, 5, 18, 1, PAL.woodHi);
  p.rect(1, 16, 18, 1, PAL.wood);
  p.rect(18, 6, 1, 10, PAL.wood);
  p.rect(3, 7, 8, 7, PAL.woodDark);
  for (let y = 8; y < 14; y += 2) for (let x = 4; x < 10; x += 2) p.set(x, y, PAL.woodHi);
  p.ell(14.5, 9, 2.5, 2.2, PAL.cream);
  p.set(14, 9, PAL.red);
  p.set(15, 9, PAL.red);
  p.rect(13, 13, 2, 2, PAL.gold);
  p.rect(16, 13, 2, 2, PAL.gold);
  p.rect(4, 3, 12, 2, PAL.wood);
  return p.outline().done();
}

export const DECOR_SPRITES: Record<Exclude<DecorId, 'fairyLights'>, () => Sprite> = {
  rocker: rockerSprite,
  gnome: gnomeSprite,
  cushion: () => cushionSprite(false),
  catCan: catCanSprite,
  radio: radioSprite,
};
export { cushionSprite };

/** Where each decoration stands (its feet, bottom middle) in the 360 x 640 glasshouse: on the floor in front of the bench, or on the bench top. */
export const DECOR_SPOTS: Record<Exclude<DecorId, 'fairyLights'>, { x: number; y: number }> = {
  rocker: { x: 34, y: 262 },
  gnome: { x: 66, y: 262 },
  cushion: { x: 100, y: 262 },
  catCan: { x: 181, y: 239 },
  radio: { x: 275, y: 239 },
};

/** The decorations that are pictures on a spot (all but the lights, which span the roof). */
export const SPOT_DECOR: readonly Exclude<DecorId, 'fairyLights'>[] = DECOR_IDS.filter((id): id is Exclude<DecorId, 'fairyLights'> => id !== 'fairyLights');

// ---- Fairy lights -------------------------------------------------------------------------------------

export interface Bulb {
  x: number;
  y: number;
  color: number;
}

const SWAGS = [[16, 124], [124, 236], [236, 344]] as const;
const SWAG_Y = 52;
const SWAG_DIP = 10;
const BULBS_PER_SWAG = 7;

/** The wire's height at x (a sagging curve between two hooks under the roof beam). */
function swagY(x: number, x0: number, x1: number): number {
  const t = (x - x0) / (x1 - x0);
  return SWAG_Y + Math.sin(t * Math.PI) * SWAG_DIP;
}

/** The bulbs along the three swags under the roof beam, in colour order (the scene makes them glow at night). */
export const FAIRY_BULBS: readonly Bulb[] = SWAGS.flatMap(([x0, x1], s) =>
  Array.from({ length: BULBS_PER_SWAG }, (_, i) => {
    const x = Math.round(x0 + ((i + 0.5) * (x1 - x0)) / BULBS_PER_SWAG);
    return { x, y: Math.round(swagY(x, x0, x1)) + 3, color: BULBS[(s * BULBS_PER_SWAG + i) % BULBS.length] };
  }),
);

export const FAIRY_SIZE = { w: 360, h: 72 };

/** The wire and the unlit bulbs, one 360 x 72 picture across the glass, under the buttons. */
export function fairyLightsSprite(): Sprite {
  const p = new Pix(FAIRY_SIZE.w, FAIRY_SIZE.h);
  for (const [x0, x1] of SWAGS) {
    for (let x = x0; x <= x1; x++) p.set(x, Math.round(swagY(x, x0, x1)), PAL.leafDeep);
    p.rect(x0 - 1, SWAG_Y - 3, 3, 4, PAL.stoneDark);
  }
  for (const b of FAIRY_BULBS) {
    p.rect(b.x, b.y - 2, 1, 2, PAL.leafDeep);
    p.rect(b.x - 1, b.y, 3, 4, b.color);
    p.set(b.x - 1, b.y, PAL.white);
    p.set(b.x, b.y + 4, PAL.outlineSoft);
  }
  return p.done();
}

// ---- The sprinkler ----------------------------------------------------------------------------------

export const SPRINKLER_SIZE = { w: 14, h: 28 };
/** Where the two sprinkler heads hang (x middle, y top) from the glass frame's middle bar; the mist starts at their nozzles. */
export const SPRINKLER_SPOTS: readonly { x: number; y: number }[] = [
  { x: 124, y: 90 },
  { x: 240, y: 90 },
];
/** The nozzle of a head, in the sprite (px from its top left). */
export const SPRINKLER_NOZZLE = { x: 7, y: 25 };

/** A brass sprinkler head on a short pipe from the frame: a collar, a domed nozzle with slits and a drip. */
export function sprinklerSprite(): Sprite {
  const p = new Pix(SPRINKLER_SIZE.w, SPRINKLER_SIZE.h);
  p.rect(5, 0, 4, 14, PAL.stoneLight);
  p.rect(5, 0, 1, 14, PAL.white);
  p.rect(8, 0, 1, 14, PAL.stoneDark);
  p.rect(3, 2, 8, 2, PAL.stone);
  p.rect(3, 2, 8, 1, PAL.stoneLight);
  p.rect(4, 14, 6, 3, PAL.strawDark);
  p.rect(4, 14, 6, 1, PAL.straw);
  p.ell(7, 20, 5, 4, PAL.gold);
  p.ell(6, 19, 3, 2, PAL.strawLight);
  p.rect(2, 21, 10, 3, PAL.strawDark);
  for (const x of [3, 6, 9]) p.set(x, 22, PAL.woodDark);
  p.set(7, 25, PAL.shallow3);
  return p.outline().done();
}

/** A short string of lights for the upgrades card's icon (16 x 12); the real lights span the roof. */
export function fairyIconSprite(): Sprite {
  const p = new Pix(16, 12);
  const sag = (x: number) => 2 + Math.round(Math.sin((x / 15) * Math.PI) * 3);
  for (let x = 0; x < 16; x++) p.set(x, sag(x), PAL.leafDeep);
  [2, 6, 10, 14].forEach((x, i) => {
    p.rect(x - 1, sag(x) + 1, 3, 4, BULBS[i % BULBS.length]);
    p.set(x - 1, sag(x) + 1, PAL.white);
  });
  return p.outline().done();
}
