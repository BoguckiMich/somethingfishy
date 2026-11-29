import { Pix } from './characters';
import { PAL } from './palette';
import type { Sprite } from './pixelGrid';

/**
 * Pure art for the camp items on the grass by the car (slice 23e): the campfire (3 flicker frames), the tent, the string-light pole,
 * Bestia's bed and the windsock (3 strengths x 2 flap frames). The deck chair is Pajkel's own sitting art (characters.ts). Feet are the
 * bottom row, centred. A contact sheet is /dev/camp-sheet.html.
 */

// ---- Campfire ------------------------------------------------------------------------------

export const CAMPFIRE_SIZE = { w: 20, h: 16 };
export const CAMPFIRE_FRAMES = 3;
/** Where the middle of the flames is (the glow and the crackle sparks are centred here). */
export const CAMPFIRE_FLAME = { x: 10, y: 8 };

/** A flame layer: a teardrop `hw` wide at the base row, `h` tall, its tip leaning `lean` px. */
function flameLayer(p: Pix, baseY: number, hw: number, h: number, lean: number, col: number): void {
  for (let r = 0; r < h; r++) {
    const t = r / h;
    const half = Math.max(0, Math.round(hw * (1 - t) ** 0.85 + (r === h - 1 ? 0 : 0.2)));
    const cx = 10 + lean * t * t;
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) p.set(x, baseY - r, col);
  }
}

/** Two crossed logs on a ring of grey stones, with flames that sway over three frames. */
export function campfireSprite(frame: number): Sprite {
  const p = new Pix(CAMPFIRE_SIZE.w, CAMPFIRE_SIZE.h);
  // Stones (a low ring, front row bigger).
  for (const [x, y, w] of [[1, 13, 3], [4, 14, 3], [8, 14, 4], [13, 14, 3], [16, 13, 3], [3, 12, 2], [15, 12, 2]]) {
    p.rect(x, y, w, 2, PAL.stone);
    p.rect(x, y, w, 1, PAL.stoneLight);
    p.rect(x, y + 1, w, 1, PAL.stoneDark);
  }
  // Logs, one rising to the right, one to the left.
  p.line(4, 13, 14, 10, PAL.woodDark);
  p.line(4, 12, 14, 9, PAL.wood);
  p.line(16, 13, 6, 10, PAL.woodDark);
  p.line(16, 12, 6, 9, PAL.woodLight);
  p.outline();
  // Flames over the logs (no outline: they glow).
  const f = frame % CAMPFIRE_FRAMES;
  const h = [9, 11, 8][f];
  const lean = [-1.2, 1.4, 0.2][f];
  flameLayer(p, 11, 4, h, lean, PAL.red);
  flameLayer(p, 11, 3, Math.round(h * 0.78), lean * 0.7, PAL.redLight);
  flameLayer(p, 11, 2, Math.round(h * 0.5), lean * 0.4, PAL.gold);
  p.set(10, 10, PAL.strawLight);
  p.set(9, 10, PAL.strawLight);
  // A second, small tongue that flips side with the frame.
  p.set(f === 0 ? 14 : f === 1 ? 6 : 13, 6 + f, PAL.redLight);
  p.set(f === 0 ? 14 : f === 1 ? 6 : 13, 7 + f, PAL.red);
  return p.done();
}

// ---- Tent ----------------------------------------------------------------------------------

export const TENT_SIZE = { w: 40, h: 44 };
/** The top of the ridge pole, where the string lights are tied (sprite pixels). */
export const TENT_ANCHOR = { x: 20, y: 1 };

/** The door: its top row, bottom row (sprite pixels) and the half width at the bottom; the tent's middle column is x 20. */
/** The row where the cloth's triangle starts. */
export const TENT_APEX = 11;
export const TENT_DOOR = { top: 20, bottom: 41, half: 7, cx: 20 };
/** The half width of the dark door at sprite row y (a triangle widening to the hem). */
export const tentDoorHalf = (y: number): number => Math.round(((y - TENT_DOOR.top) * TENT_DOOR.half) / (TENT_DOOR.bottom - TENT_DOOR.top));

/** A small cream ridge tent seen from the front, the right side in shade, red trim, a dark door with the flap pulled aside. */
export function tentSprite(): Sprite {
  const p = new Pix(TENT_SIZE.w, TENT_SIZE.h);
  const apex = TENT_APEX;
  const base = 42;
  const half = (y: number) => ((y - apex) * 19) / (base - apex);
  for (let y = apex; y <= base; y++) {
    const hw = Math.round(half(y));
    for (let x = 20 - hw; x <= 20 + hw; x++) {
      const left = x < 20;
      // Cloth with a faint seam every few pixels.
      const seam = (x + 40) % 7 === 0 && y > apex + 3;
      p.set(x, y, left ? (seam ? PAL.sandLight : PAL.cream) : seam ? PAL.sandDark : PAL.sand);
    }
    p.set(20 - hw, y, PAL.red); // the trim along both edges
    p.set(20 + hw, y, PAL.redDark);
  }
  for (let x = 1; x <= 39; x++) p.set(x, base, x < 20 ? PAL.red : PAL.redDark); // hem
  // The door: a dark triangle, a lighter flap on its left.
  const doorTop = TENT_DOOR.top;
  for (let y = doorTop; y <= TENT_DOOR.bottom; y++) {
    const dw = tentDoorHalf(y);
    for (let x = 20 - dw; x <= 20 + dw; x++) p.set(x, y, x < 20 - dw + 2 && dw > 2 ? PAL.woodLight : PAL.woodDeep);
  }
  p.set(20, doorTop - 1, PAL.red);
  // The ridge pole above the apex.
  p.rect(20, TENT_ANCHOR.y, 1, apex - TENT_ANCHOR.y, PAL.woodLight);
  p.set(20, TENT_ANCHOR.y, PAL.gold);
  p.outline();
  return p.done();
}

// ---- The pole of the string lights --------------------------------------------------------

export const POLE_SIZE = { w: 7, h: 50 };
/** Where the string is tied (sprite pixels). */
export const POLE_ANCHOR = { x: 3, y: 1 };

/** A wooden pole with a cross-piece at the top and a stone footing. */
export function lightPoleSprite(): Sprite {
  const p = new Pix(POLE_SIZE.w, POLE_SIZE.h);
  p.rect(2, 3, 3, POLE_SIZE.h - 6, PAL.wood);
  p.rect(2, 3, 1, POLE_SIZE.h - 6, PAL.woodLight);
  p.rect(4, 3, 1, POLE_SIZE.h - 6, PAL.woodDark);
  p.rect(0, 2, 7, 2, PAL.wood);
  p.rect(0, 2, 7, 1, PAL.woodLight);
  p.set(3, POLE_ANCHOR.y, PAL.gold);
  p.rect(1, POLE_SIZE.h - 4, 5, 2, PAL.stone);
  p.rect(1, POLE_SIZE.h - 4, 5, 1, PAL.stoneLight);
  p.rect(2, POLE_SIZE.h - 2, 3, 1, PAL.stoneDark);
  p.outline();
  return p.done();
}

// ---- Bestia's bed ---------------------------------------------------------------------------

export const BED_SIZE = { w: 28, h: 12 };
/** The rows from here down are the bed's front rim: drawn again over Bestia while she lies in it, so she sits IN the bed (slice 27). */
export const BED_FRONT_FROM = 7;

/**
 * A round blue dog bed seen from a little above (slice 27): a raised, puffy rim (a bolster) lit along its top edge and in shade along
 * its front wall, around a visible hollow that is darker inside (the back wall in shadow, a warm cushion on the floor). Big enough for
 * Bestia to lie curled up in the middle.
 */
export function dogBedSprite(): Sprite {
  const p = new Pix(BED_SIZE.w, BED_SIZE.h);
  const cx = 13.5;
  // The outer wall of the bolster (dark; it shows as a band along the front) and the rounded top of the bolster over it.
  p.ell(cx, 6.2, 13, 4.9, PAL.denimDark);
  p.ell(cx, 5.2, 13, 4.4, (_x, y) => (y <= 2 ? PAL.denimLight : PAL.denim)); // lit along the back
  p.ell(cx, 4.9, 11.6, 3.4, (_x, y) => (y <= 2 ? PAL.denimLight : PAL.denim)); // a second, softer band so the rim reads round
  // The hollow: the back wall of the bolster inside is in shadow, then the cushion on the floor.
  p.ell(cx, 5.6, 9.6, 3.0, PAL.denimDark);
  p.ell(cx, 6.5, 8.8, 2.4, (_x, y) => (y <= 5 ? PAL.sandDark : PAL.sand));
  p.ell(cx, 7, 6.4, 1.1, PAL.sandLight); // where she lies, the cushion is pressed lighter
  // Stitches along the rim top, and a pinch of light on the highlight.
  for (const x of [4, 8, 19, 23]) p.set(x, Math.round(2.4 + Math.abs(x - cx) / 6), PAL.blueFlower);
  for (const x of [10, 11, 12, 13, 14, 15, 16]) p.set(x, 1, PAL.blueFlower);
  p.outline();
  return p.done();
}

// ---- Windsock ---------------------------------------------------------------------------------

export const WINDSOCK_SIZE = { w: 32, h: 44 };
export const WINDSOCK_LEVELS = 3;
/** Where the ring on top of the pole is (the cone hangs from here). */
export const WINDSOCK_RING = { x: 4, y: 5 };

/**
 * A pole with a striped orange and white cone. `level` 0 hangs limp (a short, slack cone pointing down), 1 is half blown out (about 40
 * degrees below the horizontal), 2 is blown straight out. `flap` alternates the tip by a pixel so the sock looks alive.
 */
export function windsockSprite(level: number, flap: 0 | 1): Sprite {
  const p = new Pix(WINDSOCK_SIZE.w, WINDSOCK_SIZE.h);
  // The pole.
  p.rect(3, 4, 2, WINDSOCK_SIZE.h - 6, PAL.woodLight);
  p.rect(4, 4, 1, WINDSOCK_SIZE.h - 6, PAL.wood);
  p.rect(1, WINDSOCK_SIZE.h - 3, 6, 2, PAL.stone);
  p.rect(1, WINDSOCK_SIZE.h - 3, 6, 1, PAL.stoneLight);
  // The ring.
  p.rect(WINDSOCK_RING.x, WINDSOCK_RING.y - 1, 3, 1, PAL.stoneLight);
  const lv = Math.max(0, Math.min(2, Math.round(level)));
  // The direction of the cone (unit vector) and its length; the radius shrinks from 4.2 to 2.2 towards the tip.
  const ang = [Math.PI / 2 - 0.12, Math.PI / 4, 0.05][lv]; // 0 = right, PI/2 = straight down
  const len = [15, 21, 24][lv];
  const wob = (flap ? 1 : -1) * [0.5, 0.9, 1.1][lv];
  const ox = WINDSOCK_RING.x + 2;
  const oy = WINDSOCK_RING.y;
  const n = len * 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // The cone sags a little (more when limp) and waves at the tip.
    const a = ang + Math.sin(t * Math.PI) * 0.0 + wob * 0.05 * t * (lv === 0 ? 3 : 1);
    const cx = ox + Math.cos(a) * len * t;
    const cy = oy + Math.sin(a) * len * t + (lv === 2 ? 3 * t * t : 0) + wob * t * t * 0.8;
    const rad = 4.4 - 2.2 * t;
    const stripe = Math.floor(t * 6) % 2 === 0;
    const col = stripe ? PAL.redLight : PAL.white;
    // The cross-section runs across the direction of the cone.
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    for (let k = -Math.floor(rad); k <= Math.floor(rad); k++) {
      p.set(cx + nx * k, cy + ny * k, k > Math.floor(rad) - 1 && stripe ? PAL.red : col);
    }
  }
  p.outline();
  return p.done();
}

// ---- Pajkel's kitchen (slice 40): the grill and the smoker -------------------------------------------

export const GRILL_SIZE = { w: 22, h: 22 };
export const GRILL_FRAMES = 3;
/** Where the coals are (the glow, the sparks and the smoke are centred here, sprite pixels). */
export const GRILL_COALS = { x: 11, y: 9 };

/**
 * A small kettle grill seen from the front, 22 x 22: a red bowl on two legs with side handles and a grate over the coals. Frame 0 is cold (dark
 * coals, an empty grate); frames 1 and 2 are lit (the coals glow red and gold, flip a little, and a fish lies on the grate).
 */
export function grillSprite(frame: number): Sprite {
  const p = new Pix(GRILL_SIZE.w, GRILL_SIZE.h);
  const f = ((frame % GRILL_FRAMES) + GRILL_FRAMES) % GRILL_FRAMES;
  // Legs and a small foot each.
  for (const x of [5, 15]) {
    p.rect(x, 14, 2, 7, PAL.stoneDark);
    p.rect(x - 1, 20, 4, 1, PAL.stone);
  }
  // The bowl: lit on the left, shaded on the right, a dark rim line under the opening.
  p.ell(10.5, 11.5, 9.5, 5.8, (x) => (x <= 6 ? PAL.redLight : x >= 16 ? PAL.redDark : PAL.red));
  // Side handles.
  p.rect(0, 10, 2, 2, PAL.stoneDark);
  p.rect(20, 10, 2, 2, PAL.stoneDark);
  // The opening: a dark ellipse with the coals in it.
  p.ell(10.5, 9, 8, 2.6, PAL.outlineSoft);
  const lit = f > 0;
  const coals = lit ? [PAL.red, PAL.gold, PAL.redLight, PAL.red, PAL.gold, PAL.redLight, PAL.red] : [PAL.stoneDark, PAL.stone, PAL.stoneDark, PAL.stoneDark, PAL.stone, PAL.stoneDark, PAL.stoneDark];
  for (let i = 0; i < coals.length; i++) {
    const x = 5 + i * 2 + (lit && f === 2 ? 1 : 0);
    p.set(x, 9 + ((i + f) % 2), coals[(i + (lit ? f : 0)) % coals.length]);
  }
  // The grate: three bars across the opening.
  for (const y of [8, 10]) p.rect(4, y, 13, 1, PAL.stoneLight);
  p.rect(3, 9, 1, 1, PAL.stone);
  p.rect(17, 9, 1, 1, PAL.stone);
  // The fish on the grate while it cooks.
  if (lit) {
    p.rect(7, 6, 7, 2, PAL.straw);
    p.rect(8, 6, 5, 1, PAL.strawLight);
    p.set(14, 6, PAL.strawDark);
    p.set(15, 5, PAL.strawDark);
    p.set(15, 7, PAL.strawDark);
    p.set(8, 6, PAL.red); // the eye side stripe
    p.rect(10, 7, 2, 1, PAL.strawDark);
  }
  p.outline();
  return p.done();
}

export const SMOKER_SIZE = { w: 18, h: 28 };
export const SMOKER_FRAMES = 3;
/** The top of the chimney: the smoke puffs rise from here (sprite pixels). */
export const SMOKER_CHIMNEY = { x: 13, y: 1 };
/** The firebox window at the foot of the cabinet (the ember glow is centred here). */
export const SMOKER_FIREBOX = { x: 8, y: 22 };

/**
 * A tall wooden smoker, 18 x 28: a chimney on a roof, a cabinet of planks with a door and a small window, a firebox at the foot with a glow
 * slit, and short legs. Frame 0 is cold; frames 1 and 2 are lit (the embers in the firebox and the door's window glow, flickering).
 */
export function smokerSprite(frame: number): Sprite {
  const p = new Pix(SMOKER_SIZE.w, SMOKER_SIZE.h);
  const f = ((frame % SMOKER_FRAMES) + SMOKER_FRAMES) % SMOKER_FRAMES;
  const lit = f > 0;
  // The chimney (stone) and the roof.
  p.rect(12, 1, 3, 5, PAL.stoneDark);
  p.rect(12, 1, 1, 5, PAL.stone);
  p.rect(11, 0, 5, 1, PAL.stoneLight);
  p.rect(1, 5, 16, 2, PAL.woodDark);
  p.rect(1, 5, 16, 1, PAL.wood);
  // The cabinet: vertical planks in two woods.
  for (let x = 2; x <= 15; x++) p.rect(x, 7, 1, 17, x % 3 === 0 ? PAL.woodLight : x % 3 === 1 ? PAL.wood : PAL.woodHi);
  p.rect(2, 7, 14, 1, PAL.woodDark);
  // The door with its window, a handle, and a plank band across.
  p.rect(4, 9, 10, 9, PAL.woodDark);
  p.rect(5, 10, 8, 7, PAL.woodDeep);
  p.rect(6, 11, 6, 3, lit ? (f === 1 ? PAL.redLight : PAL.gold) : PAL.stoneDark);
  p.rect(6, 11, 6, 1, lit ? PAL.gold : PAL.stone);
  p.set(12, 15, PAL.gold); // the handle
  // The band between the door and the firebox, and the firebox with its glow slit.
  p.rect(2, 19, 14, 1, PAL.woodDark);
  p.rect(4, 20, 10, 4, PAL.stoneDark);
  p.rect(5, 21, 8, 2, PAL.outlineSoft);
  if (lit) {
    p.rect(6, 22, 6, 1, f === 1 ? PAL.red : PAL.redLight);
    p.set(8 + f, 22, PAL.gold);
    p.set(10 - f, 21, PAL.redLight);
  } else {
    p.rect(6, 22, 6, 1, PAL.stoneDark);
  }
  // The legs.
  for (const x of [3, 13]) {
    p.rect(x, 24, 2, 3, PAL.woodDark);
    p.rect(x, 26, 2, 1, PAL.woodDeep);
  }
  p.outline();
  return p.done();
}
