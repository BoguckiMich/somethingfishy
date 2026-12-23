import { timeOfDay, type TimeOfDay } from './clock';
import { isLegendary, isTrophy, speciesById } from './data/fish';
import { ALL_LOCATIONS } from './data/locations';
import { isGoldOrBetter, isTier, type Tier } from './data/stars';
import { WEATHER_IDS, type WeatherId } from './data/weather';
import { isValidDate } from './daily/dates';
import { sizeShare } from './fish';
import type { Rng } from './random';

/**
 * The album (slice 58): a Polaroid is data only, never pixels. The pose and the caption are chosen once, when the
 * photo is taken, and saved with it. Pure: every function returns a new list; the list is oldest first.
 */

export const PHOTO_LIMIT = 60;

export const POSES = ['sit', 'sleep', 'run', 'nose'] as const;
/** Bestia in the picture: beside her, asleep behind, running through (blurred), or her nose in the lens. */
export type Pose = (typeof POSES)[number];

/** Out of 100 photos (rarest last); the rest have no Bestia. */
export const POSE_CHANCE: Record<Pose, number> = { sit: 9, sleep: 8, run: 6, nose: 2 };

const TODS: readonly TimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];

export interface Photo {
  species: string;
  cm: number;
  /** The catch's star or medal; no key for none. */
  tier?: Tier;
  /** Real date, `YYYY-MM-DD`. */
  date: string;
  place: string;
  tod: TimeOfDay;
  weather: WeatherId;
  snow?: true;
  caption: CaptionId;
  pose?: Pose;
  /** Taken by the game (a trophy, a legendary or a gold star); no key = she took it herself. */
  auto?: true;
}

// ---- Captions -------------------------------------------------------------------------------

/** The captions by kind; the words are `album.cap.<id>` in src/i18n. Ids are saved, so never rename one. */
export const CAPTIONS = {
  plain: ['plain1', 'plain2', 'plain3', 'plain4', 'plain5', 'plain6', 'plain7', 'plain8'],
  trophy: ['trophy1', 'trophy2', 'trophy3'],
  legendary: ['legend1', 'legend2', 'legend3'],
  gold: ['gold1', 'gold2', 'gold3'],
  tiny: ['tiny1', 'tiny2', 'tiny3', 'tiny4'],
  big: ['big1', 'big2', 'big3'],
  sit: ['sit1', 'sit2'],
  sleep: ['sleep1', 'sleep2'],
  run: ['run1', 'run2'],
  nose: ['nose1', 'nose2'],
} as const;
export type CaptionKind = keyof typeof CAPTIONS;
export type CaptionId = (typeof CAPTIONS)[CaptionKind][number];
export const CAPTION_IDS: readonly CaptionId[] = Object.values(CAPTIONS).flat();

/** A share of the species' length range below / above which a fish is "tiny" / "big". */
const TINY_SHARE = 0.2;
const BIG_SHARE = 0.8;
/** With Bestia in the picture, how often the caption is about her. */
const BESTIA_CAPTION_CHANCE = 0.5;

export function captionKind(speciesId: string, cm: number, tier: Tier | undefined): Exclude<CaptionKind, Pose> {
  const s = speciesById(speciesId);
  if (s && isLegendary(s)) return 'legendary';
  if (s && isTrophy(s)) return 'trophy';
  if (tier && isGoldOrBetter(tier)) return 'gold';
  const share = s ? sizeShare(s, cm) : 0.5;
  return share < TINY_SHARE ? 'tiny' : share > BIG_SHARE ? 'big' : 'plain';
}

const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

export function pickPose(rng: Rng): Pose | undefined {
  let roll = rng() * 100;
  for (const p of POSES) {
    roll -= POSE_CHANCE[p];
    if (roll < 0) return p;
  }
  return undefined;
}

// ---- Taking ---------------------------------------------------------------------------------

export interface PhotoInput {
  species: string;
  cm: number;
  tier: Tier;
  date: string;
  place: string;
  minute: number;
  weather: WeatherId;
  snow: boolean;
  auto: boolean;
}

/** The photo of a catch, with Bestia's pose and the caption decided now. */
export function takePhoto(input: PhotoInput, rng: Rng): Photo {
  const pose = pickPose(rng);
  const kind = pose && rng() < BESTIA_CAPTION_CHANCE ? pose : captionKind(input.species, input.cm, input.tier);
  return {
    species: input.species,
    cm: input.cm,
    ...(input.tier !== 'none' ? { tier: input.tier } : {}),
    date: input.date,
    place: input.place,
    tod: timeOfDay(input.minute),
    weather: input.weather,
    ...(input.snow ? { snow: true as const } : {}),
    caption: pick<CaptionId>(CAPTIONS[kind], rng),
    ...(pose ? { pose } : {}),
    ...(input.auto ? { auto: true as const } : {}),
  };
}

/** Whether the game takes this catch's photo by itself: a trophy, a legendary or a gold star (medal included). */
export function isAutoPhoto(speciesId: string, tier: Tier): boolean {
  const s = speciesById(speciesId);
  return (!!s && (isTrophy(s) || isLegendary(s))) || isGoldOrBetter(tier);
}

/** A photo a full album never drops: one she took, a trophy or a legendary. */
export function isProtected(p: Photo): boolean {
  const s = speciesById(p.species);
  return !p.auto || (!!s && (isTrophy(s) || isLegendary(s)));
}

/**
 * Adds a photo (newest last). A full album drops its oldest ordinary automatic photo to make room; when every photo
 * is protected nothing changes and `added` is false.
 */
export function addPhoto(album: readonly Photo[], photo: Photo): { album: Photo[]; added: boolean } {
  if (album.length < PHOTO_LIMIT) return { album: [...album, photo], added: true };
  const i = album.findIndex((p) => !isProtected(p));
  if (i < 0) return { album: [...album], added: false };
  return { album: [...album.slice(0, i), ...album.slice(i + 1), photo], added: true };
}

export const removePhoto = (album: readonly Photo[], index: number): Photo[] => album.filter((_, i) => i !== index);

// ---- Loading --------------------------------------------------------------------------------

/** One saved photo, or null when it cannot be trusted (unknown fish or place, bad length or date). Lesser fields fall back. */
function normalizePhoto(v: unknown): Photo | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  if (typeof p.species !== 'string' || !speciesById(p.species)) return null;
  if (typeof p.cm !== 'number' || !Number.isFinite(p.cm) || p.cm <= 0) return null;
  if (!isValidDate(p.date)) return null;
  if (!ALL_LOCATIONS.some((l) => l.id === p.place)) return null;
  const caption = CAPTION_IDS.find((c) => c === p.caption) ?? CAPTIONS.plain[0];
  const pose = POSES.find((x) => x === p.pose);
  return {
    species: p.species,
    cm: Math.min(1000, p.cm),
    ...(isTier(p.tier) && p.tier !== 'none' ? { tier: p.tier } : {}),
    date: p.date,
    place: p.place as string,
    tod: TODS.find((t) => t === p.tod) ?? 'day',
    weather: WEATHER_IDS.find((w) => w === p.weather) ?? 'sunny',
    ...(p.snow === true ? { snow: true as const } : {}),
    caption,
    ...(pose ? { pose } : {}),
    ...(p.auto === true ? { auto: true as const } : {}),
  };
}

/** A saved album: the usable photos, the newest `PHOTO_LIMIT` of them. */
export function normalizeAlbum(v: unknown): Photo[] {
  if (!Array.isArray(v)) return [];
  return v.map(normalizePhoto).filter((p): p is Photo => p !== null).slice(-PHOTO_LIMIT);
}
