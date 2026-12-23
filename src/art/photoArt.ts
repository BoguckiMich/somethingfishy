import { isTrophy, speciesById } from '../core/data/fish';
import { locationById } from '../core/data/locations';
import { WEATHER_LOOK } from '../core/data/weather';
import type { Photo } from '../core/album';
import type { TimeOfDay } from '../core/clock';
import { PEOPLE_DENSITY } from './ink';
import { ALEX_CENTRE_X, alexShowOffHandsSprite, alexShowOffSprite, dogSprite, SHOW_OFF_FISH_ANCHOR } from './characters';
import { dayLook, lerpColor } from './dayCycle';
import { fishHugSprite, fishSizeClass, fishSprite, isHugged } from './fishArt';
import { PAL } from './palette';
import { TRANSPARENT, type Sprite } from './pixelGrid';
import { mulberry32, Raster } from './raster';

/**
 * The picture inside a Polaroid (slice 58), drawn from the game's own sprites: a simple backdrop of the place, Alex
 * holding the fish, and Bestia when she is in it. Pure and deterministic: the same photo is always the same pixels.
 */

export const PHOTO_W = 68;
export const PHOTO_H = 66;

const HORIZON = 30;
/** Where the ground (dock, bank, ledge, pier) starts. */
const GROUND = 52;
/** The picture's own pixels per place on this grid: fine enough for Alex, who is drawn finer than the world (`ink.ts`). */
export const PHOTO_DETAIL = 3;

const MINUTE: Record<TimeOfDay, number> = { dawn: 6 * 60 + 15, day: 12 * 60, dusk: 19 * 60, night: 23 * 60 };

const multiply = (c: number, t: number): number => {
  const ch = (s: number) => Math.round((((c >> s) & 255) * ((t >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

function paintBackdrop(r: Raster, photo: Photo): void {
  const look = dayLook(MINUTE[photo.tod]);
  const grey = WEATHER_LOOK.grey[photo.weather];
  const gloom = (c: number) => lerpColor(c, multiply(0x8b939c, look.worldTint), grey * 0.75);
  const lit = (c: number) => gloom(multiply(c, look.worldTint));
  const water = (c: number) => gloom(multiply(c, look.waterTint));
  const bg = locationById(photo.place).background;
  const rand = mulberry32(bg.length * 977 + bg.charCodeAt(0));

  // Underground (slice 61): rock, glowing caps and black water, whatever the hour or the weather.
  if (bg === 'cave') {
    for (let y = 0; y < GROUND; y++) r.rect(0, y, PHOTO_W, 1, y < HORIZON ? lerpColor(0x090d18, 0x222d45, y / HORIZON) : lerpColor(0x102a38, 0x0a1622, (y - HORIZON) / (GROUND - HORIZON)));
    for (let x = 0; x < PHOTO_W; x += 6) r.rect(x + 1, 0, 2, 3 + Math.floor(rand() * 12), 0x05070d);
    for (const [x, y] of [[8, HORIZON - 3], [17, HORIZON - 1], [58, HORIZON - 5]]) {
      r.rect(x - 2, y - 2, 6, 3, 0x4fd8c0);
      r.rect(x, y + 1, 2, 3, 0xc8dcd8);
      for (let k = 0; k < 5; k++) r.rect(x - 2 + (k % 2), HORIZON + 3 + k * 3, 4, 1, 0x2a7a70);
    }
    r.rect(0, GROUND, PHOTO_W, PHOTO_H - GROUND, 0x2a3450);
    r.rect(0, GROUND, PHOTO_W, 1, 0x4a5a7c);
    return;
  }

  for (let y = 0; y < HORIZON; y++) r.rect(0, y, PHOTO_W, 1, gloom(lerpColor(look.skyTop, look.skyBottom, y / (HORIZON - 1))));
  if (grey < 0.4) {
    if (look.starAlpha > 0.5) for (let i = 0; i < 14; i++) r.set(rand() * PHOTO_W, rand() * 16, 0xffffff, 220);
    if (look.moonAlpha > 0.5) {
      r.rect(53, 5, 5, 7, 0xf4f0d8);
      r.rect(52, 6, 7, 5, 0xf4f0d8);
    } else {
      const sun = photo.tod === 'day' ? 0xfff2a8 : 0xffb060;
      const sy = photo.tod === 'day' ? 4 : 17;
      r.rect(54, sy, 5, 7, sun);
      r.rect(53, sy + 1, 7, 5, sun);
    }
  }

  const waterFrom = bg === 'sea' ? HORIZON - 2 : HORIZON;
  const [w0, w1, glint] =
    bg === 'quarry' ? [0x2f7a78, 0x1f5a62, 0x7fd0c0] : bg === 'sea' ? [0x2e6f9e, 0x1d4a76, 0xbfe4ee] : bg === 'river' ? [0x4a8a86, 0x2f6668, 0xd8f0e8] : bg === 'pond' ? [0x9fbbd4, 0xd5e6f1, 0xf4faff] : [0x4a86b8, 0x2c5a8c, 0xa8d8f0];
  for (let y = waterFrom; y < GROUND; y++) r.rect(0, y, PHOTO_W, 1, water(lerpColor(w0, w1, (y - waterFrom) / (GROUND - waterFrom))));
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand() * PHOTO_W);
    const y = waterFrom + 2 + Math.floor(rand() * (GROUND - waterFrom - 3));
    r.rect(x, y, bg === 'river' ? 6 : 3, 1, water(glint));
  }

  if (bg === 'lake') {
    // A dark tree line on the far shore and its shade on the water.
    for (let x = 0; x < PHOTO_W; x += 4) {
      const h = 5 + Math.floor(rand() * 7);
      for (let i = 0; i < h; i++) {
        const half = Math.min(3, Math.floor(i / 2));
        r.rect(x + 1 - half, HORIZON - h + i, 1 + 2 * half, 1, lit(i < 2 ? 0x3f7a44 : 0x2c5c38));
      }
    }
    r.rect(0, HORIZON, PHOTO_W, 1, lit(0x23482e));
    r.rect(0, HORIZON + 1, PHOTO_W, 2, water(0x2c5670));
  } else if (bg === 'river') {
    // The far bank, green and round, with two willows.
    for (let x = 0; x < PHOTO_W; x++) {
      const h = 6 + Math.round(2 * Math.sin(x / 7) + Math.sin(x / 3));
      r.rect(x, HORIZON - h, 1, h + 1, lit(x % 5 === 0 ? 0x5a9a48 : 0x4a8440));
    }
    for (const tx of [9, 58]) {
      r.rect(tx, HORIZON - 9, 2, 10, lit(0x5c3a22));
      // A round drooping crown: the edge columns hang lower than the middle of the dome.
      for (let i = -8; i <= 9; i++) {
        const top = HORIZON - 20 + Math.round(((i - 0.5) * (i - 0.5)) / 11);
        const len = 9 + ((i * i) % 5) - Math.abs(i) / 3;
        r.rect(tx + i, top, 1, len, lit(i % 3 === 0 ? 0xa4c868 : 0x7fae50));
      }
    }
  } else if (bg === 'quarry') {
    // A tall cut rock wall with strata and ledges.
    for (let x = 0; x < PHOTO_W; x++) {
      const top = 8 + Math.round(3 * Math.sin(x / 9)) + (x % 17 < 6 ? 3 : 0);
      for (let y = top; y <= HORIZON; y++) {
        const band = (y + Math.floor(x / 11)) % 6;
        r.set(x, y, lit(band === 0 ? 0x6e655c : band < 3 ? 0x9a8e7e : 0x877b6d));
      }
      r.set(x, top, lit(0xc0b4a0));
    }
    for (let i = 0; i < 9; i++) r.rect(rand() * PHOTO_W, 14 + rand() * 14, 1, 4, lit(0x5a524c));
  } else if (bg === 'pond') {
    // Snowy firs on the far shore and the hole in the ice she pulled it from.
    for (let x = 0; x < PHOTO_W; x += 5) {
      const h = 7 + Math.floor(rand() * 8);
      for (let i = 0; i < h; i++) {
        const half = Math.min(3, Math.floor(i / 2));
        r.rect(x + 1 - half, HORIZON - h + i, 1 + 2 * half, 1, lit(i % 3 === 0 ? 0xeef4fa : 0x3d5568));
      }
    }
    r.rect(48, HORIZON + 6, 12, 3, lit(0xf6fbff));
    r.rect(50, HORIZON + 6, 8, 2, lit(0x24405e));
  } else {
    // A flat horizon, a far headland with the lighthouse, and breakers.
    r.rect(0, waterFrom, PHOTO_W, 1, water(0x9fc8dc));
    r.rect(0, waterFrom - 3, 17, 3, lit(0x4a5a52));
    r.rect(5, waterFrom - 12, 4, 9, lit(0xf0e8dc));
    r.rect(5, waterFrom - 9, 4, 2, lit(0xc8503c));
    r.rect(5, waterFrom - 14, 4, 2, look.starAlpha > 0.5 ? 0xffe27a : lit(0x3a3438));
    for (let i = 0; i < 8; i++) r.rect(rand() * PHOTO_W, 36 + rand() * 12, 5, 1, water(0xe8f6f8));
  }

  // The ground in front.
  if (bg === 'quarry') {
    r.rect(0, GROUND, PHOTO_W, PHOTO_H - GROUND, lit(0x8a7f70));
    r.rect(0, GROUND, PHOTO_W, 1, lit(0xc0b4a0));
    for (let i = 0; i < 30; i++) r.rect(rand() * PHOTO_W, GROUND + 2 + rand() * 11, 2, 1, lit(rand() > 0.5 ? 0x6e655c : 0xa89c8a));
  } else if (bg === 'river') {
    r.rect(0, GROUND, PHOTO_W, PHOTO_H - GROUND, lit(0x56963e));
    r.rect(0, GROUND, PHOTO_W, 1, lit(0x8cc058));
    for (let i = 0; i < 34; i++) r.rect(rand() * PHOTO_W, GROUND + 2 + rand() * 11, 1, 2, lit(rand() > 0.5 ? 0x3a7436 : 0x8cc058));
  } else {
    const [a, b, gap] = bg === 'sea' ? [0x8a7a6a, 0x76685a, 0x3a3230] : [0xa8743e, 0x8c5c30, 0x4a2c18];
    for (let y = GROUND; y < PHOTO_H; y += 4) {
      r.rect(0, y, PHOTO_W, 3, lit((y - GROUND) % 8 === 0 ? a : b));
      r.rect(0, y + 3, PHOTO_W, 1, lit(gap));
      for (let x = (y * 7) % 23; x < PHOTO_W; x += 23) r.rect(x, y, 1, 3, lit(gap));
    }
    if (bg === 'sea') {
      // The pier's rail posts behind her.
      r.rect(0, 45, PHOTO_W, 2, lit(0x76685a));
      for (let x = 3; x < PHOTO_W; x += 20) r.rect(x, 43, 3, GROUND - 43, lit(0x5e5248));
    }
  }

  if (photo.snow) {
    r.rect(0, GROUND, PHOTO_W, 2, lit(0xf2f6ff));
    for (let i = 0; i < 40; i++) r.rect(rand() * PHOTO_W, GROUND + 2 + rand() * 12, 2, 1, lit(0xe4ecfa));
  }
}

/** The weather in front of everything: falling snow or rain, a fog veil, gusts. */
function paintWeather(r: Raster, photo: Photo): void {
  const rand = mulberry32(4231);
  if (photo.weather === 'fog') for (let y = 0; y < PHOTO_H; y++) r.rect(0, y, PHOTO_W, 1, 0xd8dee4, y > 18 && y < 50 ? 60 : 30);
  if (photo.snow) {
    const n = photo.weather === 'rain' ? 70 : 32;
    for (let i = 0; i < n; i++) r.set(rand() * PHOTO_W, rand() * PHOTO_H, 0xffffff, 235);
  } else if (photo.weather === 'rain') {
    for (let i = 0; i < 34; i++) {
      const x = rand() * PHOTO_W;
      const y = rand() * (PHOTO_H - 4);
      for (let k = 0; k < 4; k++) r.set(x - (k >> 1), y + k, 0xc8e0ff, 170);
    }
  }
  if (photo.weather === 'windy') {
    for (let i = 0; i < 6; i++) r.rect(rand() * (PHOTO_W - 14), 4 + rand() * 40, 6 + rand() * 9, 1, 0xffffff, 120);
  }
}

/** A sprite with the time of day on it; faces and fish stay readable, so the tint is only part of the world's. */
function shaded(s: Sprite, tint: number): Sprite {
  return { width: s.width, height: s.height, pixels: Int32Array.from(s.pixels, (c) => (c === TRANSPARENT ? c : multiply(c, tint))) };
}

const scaled = (s: Sprite, k: number): Sprite => {
  const pixels = new Int32Array(s.width * k * s.height * k);
  for (let y = 0; y < s.height * k; y++) for (let x = 0; x < s.width * k; x++) pixels[y * s.width * k + x] = s.pixels[Math.floor(y / k) * s.width + Math.floor(x / k)];
  return { width: s.width * k, height: s.height * k, pixels };
};

/** An ellipse with a 1 px dark rim, for the close-up (too big for any of the dog's sprites). */
function blob(r: Raster, cx: number, cy: number, rx: number, ry: number, color: (x: number, y: number) => number): void {
  const inside = (x: number, y: number, a: number, b: number) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) {
    for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      if (inside(x, y, rx, ry)) r.set(x, y, color(x, y));
      else if (inside(x, y, rx + 1, ry + 1)) r.set(x, y, PAL.outline);
    }
  }
}

/** Her nose in the lens: far too close, coming in from the bottom corner, one eye trying to look at the camera. */
function paintNose(r: Raster, tint: number): void {
  const rand = mulberry32(77);
  const coat = Array.from({ length: PHOTO_W * PHOTO_H }, () => rand());
  const fur = (base: number) => (x: number, y: number) => {
    const n = coat[(Math.max(0, y) * PHOTO_W + Math.max(0, x)) % coat.length];
    return multiply(n > 0.82 ? PAL.gingerLight : n < 0.14 ? PAL.gingerDark : base, tint);
  };
  const flat = (c: number) => () => multiply(c, tint);
  blob(r, 2, 52, 7, 13, flat(PAL.gingerDark)); // the ear
  blob(r, 10, 66, 18, 19, fur(PAL.ginger)); // the head
  blob(r, 22, 63, 14, 10, fur(PAL.gingerLight)); // the snout
  blob(r, 14, 52, 3, 3, flat(PAL.outline)); // the eye
  r.rect(15, 50, 2, 2, 0xffffff);
  blob(r, 31, 56, 8, 6, flat(PAL.outline)); // the big wet nose
  r.rect(27, 53, 4, 2, 0x8a7a8a);
  r.rect(27, 58, 2, 2, 0x5a4450);
  r.rect(34, 58, 2, 2, 0x5a4450);
  r.rect(30, 63, 1, 3, PAL.outline); // the line down to the mouth
}

/** Where Alex stands: centred, a little to the right when Bestia sits beside her. */
const alexX = (photo: Photo): number => (photo.pose === 'sit' ? 28 : photo.pose === 'sleep' ? 12 : photo.pose === 'nose' ? 31 : 18);

/** The fish in her hands: small ones at twice their size, so they can be seen in a picture this small. */
export function photoFish(photo: Photo): Sprite {
  if (isHugged(photo.species)) return fishHugSprite(photo.species);
  const sp = speciesById(photo.species);
  const s = fishSprite(photo.species, sp && isTrophy(sp) ? 2 : fishSizeClass(photo.species, photo.cm));
  return s.width <= 19 ? scaled(s, 2) : s;
}

/** The picture of one photo, `PHOTO_W` x `PHOTO_H` times `PHOTO_DETAIL`, opaque. */
export function photoRaster(photo: Photo): Raster {
  const out = new Raster(PHOTO_W * PHOTO_DETAIL, PHOTO_H * PHOTO_DETAIL);
  let r = new Raster(PHOTO_W, PHOTO_H);
  /** Puts what was painted so far into the picture and starts a clear sheet on top of it. */
  const lay = () => {
    for (let y = 0; y < PHOTO_H; y++) for (let x = 0; x < PHOTO_W; x++) {
      const a = r.alphaAt(x, y);
      if (a > 0) out.rect(x * PHOTO_DETAIL, y * PHOTO_DETAIL, PHOTO_DETAIL, PHOTO_DETAIL, r.get(x, y), a);
    }
    r = new Raster(PHOTO_W, PHOTO_H);
  };
  paintBackdrop(r, photo);
  const tint = lerpColor(0xffffff, dayLook(MINUTE[photo.tod]).worldTint, 0.55);
  const ax = alexX(photo);
  const blit = (s: Sprite, x: number, y: number) => r.blit(shaded(s, tint), x, y);
  /** A soft shadow under somebody's feet. */
  const shadow = (cx: number, y: number, w: number) => r.rect(cx - w / 2, y, w, 2, 0x241a2e, 80);

  // Asleep behind her: drawn first, so Alex stands in front.
  if (photo.pose === 'sleep') {
    shadow(52, 60, 24);
    blit(dogSprite({ shape: 'sleep', tail: 0, perked: false, step: 0 }), 37, 38);
  }

  shadow(ax + 16, 62, 18);
  lay();
  /** Alex's frame: its bottom row is where her soles stand, just above the picture's edge. */
  const alex = (s: Sprite) => {
    const k = PHOTO_DETAIL / PEOPLE_DENSITY;
    const big = scaled(shaded(s, tint), k);
    out.blit(big, (ax + 16 - ALEX_CENTRE_X) * PHOTO_DETAIL, 64 * PHOTO_DETAIL - big.height);
  };
  alex(alexShowOffSprite(0));
  const fish = photoFish(photo);
  const fx = ax + 16 - Math.floor(fish.width / 2);
  const fy = isHugged(photo.species) ? 35 : SHOW_OFF_FISH_ANCHOR.y - Math.floor(fish.height / 2);
  blit(fish, Math.max(0, Math.min(PHOTO_W - fish.width, fx)), fy);
  lay();
  alex(alexShowOffHandsSprite());

  if (photo.pose === 'sit') {
    shadow(16, 62, 20);
    blit(dogSprite({ shape: 'sit', tail: 0, perked: true, step: 0 }), 1, 40);
  } else if (photo.pose === 'run') {
    // A blurred run-through: faint copies trailing behind her.
    const dog = shaded(dogSprite({ shape: 'run', tail: 0, perked: false, step: 3 }), tint);
    for (const [dx, a] of [[-20, 45], [-13, 70], [-7, 105], [0, 200]] as const) {
      for (let y = 0; y < dog.height; y++) {
        for (let x = 0; x < dog.width; x++) {
          const c = dog.pixels[y * dog.width + x];
          if (c !== TRANSPARENT) r.set(34 + dx + x, 43 + y, c, a);
        }
      }
    }
    for (const [y, len] of [[48, 14], [54, 20], [61, 11]] as const) r.rect(30 - len, y, len, 1, 0xffffff, 130);
  } else if (photo.pose === 'nose') {
    paintNose(r, tint);
  }

  paintWeather(r, photo);
  lay();
  return out;
}
