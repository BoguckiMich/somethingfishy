import { describe, expect, it } from 'vitest';
import { CAPTIONS, CAPTION_IDS, PHOTO_LIMIT, POSES, POSE_CHANCE, addPhoto, captionKind, isAutoPhoto, isProtected, normalizeAlbum, pickPose, removePhoto, takePhoto, type Photo } from './album';
import { seededRng } from './random';
import { newSave, parseSave } from './save';
import { decodeSaveCode, encodeSaveCode } from './saveCode';
import { DEFAULT_PROFILE } from './profile';
import { EN_STRINGS } from '../i18n/en';
import { devAlbum } from '../scenes/devFlags';

const photo = (over: Partial<Photo> = {}): Photo => ({ species: 'roach', cm: 20, date: '2026-12-23', place: 'quiet-lake', tod: 'day', weather: 'sunny', caption: 'plain1', ...over });
const input = { species: 'roach', cm: 20, tier: 'none' as const, date: '2026-12-23', place: 'quiet-lake', minute: 12 * 60, weather: 'rain' as const, snow: false, auto: false };
const full = (p: Partial<Photo>): Photo[] => Array.from({ length: PHOTO_LIMIT }, () => photo(p));

describe('captions and poses', () => {
  it('has at least 20 captions, each with words and unique', () => {
    expect(CAPTION_IDS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(CAPTION_IDS).size).toBe(CAPTION_IDS.length);
    for (const id of CAPTION_IDS) expect(EN_STRINGS).toHaveProperty([`album.cap.${id}`]);
  });
  it('puts Bestia on about 1 photo in 4, her nose the rarest', () => {
    const rng = seededRng(1);
    const n: Record<string, number> = {};
    for (let i = 0; i < 20000; i++) {
      const p = pickPose(rng) ?? 'none';
      n[p] = (n[p] ?? 0) + 1;
    }
    expect((20000 - n.none) / 20000).toBeCloseTo(0.25, 1);
    for (const p of POSES) expect(n[p]).toBeGreaterThan(0);
    expect(Math.min(...POSES.map((p) => POSE_CHANCE[p]))).toBe(POSE_CHANCE.nose);
  });
  it('picks the caption by the kind of catch', () => {
    expect(captionKind('pale', 180, 'none')).toBe('legendary');
    expect(captionKind('mossback', 45, 'gold')).toBe('trophy');
    expect(captionKind('roach', 30, 'gold')).toBe('gold');
    expect(captionKind('pike', 1, 'none')).toBe('tiny');
    expect(captionKind('pike', 999, 'none')).toBe('big');
  });
  it('only speaks of Bestia when she is in the picture, in the same pose', () => {
    const rng = seededRng(2);
    for (let i = 0; i < 2000; i++) {
      const p = takePhoto(input, rng);
      const about = POSES.find((pose) => (CAPTIONS[pose] as readonly string[]).includes(p.caption));
      if (about) expect(p.pose).toBe(about);
    }
  });
  it('stores the time of day, not the minute, and no empty keys', () => {
    const p = takePhoto(input, () => 0.99);
    expect(p).toEqual({ species: 'roach', cm: 20, date: '2026-12-23', place: 'quiet-lake', tod: 'day', weather: 'rain', caption: p.caption });
  });
});

describe('the album limit', () => {
  it('takes trophies, legendaries and gold stars by itself', () => {
    expect(isAutoPhoto('mossback', 'none')).toBe(true);
    expect(isAutoPhoto('pale', 'none')).toBe(true);
    expect(isAutoPhoto('roach', 'gold')).toBe(true);
    expect(isAutoPhoto('roach', 'medal')).toBe(true);
    expect(isAutoPhoto('roach', 'silver')).toBe(false);
  });
  it('a full album drops the oldest ordinary automatic photo', () => {
    const album = full({});
    album[3] = photo({ auto: true, cm: 1 });
    album[7] = photo({ auto: true, cm: 2 });
    const r = addPhoto(album, photo({ cm: 99 }));
    expect(r.added).toBe(true);
    expect(r.album).toHaveLength(PHOTO_LIMIT);
    expect(r.album.some((p) => p.cm === 1)).toBe(false);
    expect(r.album.some((p) => p.cm === 2)).toBe(true);
    expect(r.album.at(-1)!.cm).toBe(99);
  });
  it('never drops a trophy, a legendary or one she took: the full album says no and loses nothing', () => {
    for (const p of [photo({}), photo({ species: 'mossback', auto: true }), photo({ species: 'pale', auto: true })]) {
      expect(isProtected(p)).toBe(true);
      const r = addPhoto(Array.from({ length: PHOTO_LIMIT }, () => p), photo({ auto: true, cm: 99 }));
      expect(r.added).toBe(false);
      expect(r.album).toHaveLength(PHOTO_LIMIT);
      expect(r.album.some((x) => x.cm === 99)).toBe(false);
    }
  });
  it('deletes one photo', () => {
    expect(removePhoto([photo({ cm: 1 }), photo({ cm: 2 }), photo({ cm: 3 })], 1).map((p) => p.cm)).toEqual([1, 3]);
  });
});

describe('the saved album', () => {
  it('an old save loads with no album key', () => {
    const r = parseSave(JSON.stringify({ version: 1, player: { coins: 5 }, clock: {} }));
    expect(r.ok && r.save.player.album).toBeUndefined();
  });
  it('validates and clamps every photo', () => {
    const good = photo({ tier: 'gold', pose: 'nose', auto: true, snow: true });
    expect(normalizeAlbum([good])).toEqual([good]);
    expect(normalizeAlbum('x')).toEqual([]);
    expect(normalizeAlbum([null, 1, { ...good, species: 'shark' }, { ...good, place: 'mars' }, { ...good, cm: -1 }, { ...good, cm: Infinity }, { ...good, date: 'soon' }])).toEqual([]);
    expect(normalizeAlbum([{ ...good, cm: 1e9, tier: 'platinum', tod: 'noon', weather: 'hail', caption: '<b>', pose: 'fly', auto: 'yes', snow: 1, extra: 1 }])).toEqual([
      { species: 'roach', cm: 1000, date: '2026-12-23', place: 'quiet-lake', tod: 'day', weather: 'sunny', caption: 'plain1' },
    ]);
    expect(normalizeAlbum(Array.from({ length: 80 }, (_, i) => photo({ cm: i + 1 }))).map((p) => p.cm)).toEqual(Array.from({ length: 60 }, (_, i) => i + 21));
  });
  it('a full album goes through the save code unchanged', () => {
    const save = newSave();
    save.player.album = devAlbum(PHOTO_LIMIT, '2026-12-23');
    const code = encodeSaveCode(save, DEFAULT_PROFILE);
    const r = decodeSaveCode(code);
    expect(r.ok && r.save.player.album).toEqual(save.player.album);
    const added = code.length - encodeSaveCode(newSave(), DEFAULT_PROFILE).length;
    console.log(`60 photos add ${added} characters to the save code`);
    expect(added).toBeLessThan(16_000);
  });
});
