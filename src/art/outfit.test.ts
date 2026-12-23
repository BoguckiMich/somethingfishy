import { describe, expect, it } from 'vitest';
import { CLOTHES } from '../core/christmas/items';
import { ALEX_HEADS, PAJ_POSES, PAJ_WALK_POSES, alexKey, alexShowOffKey, allDogFrames, dogKey } from './characters';
import { TRANSPARENT } from './pixelGrid';
import { frameOf, iconSprite, outfitOverlay } from './xmasArt';

const FRAMES = {
  alex: [...ALEX_HEADS.map((h) => alexKey(h, 0)), alexShowOffKey(0), alexShowOffKey(1)],
  paj: [...PAJ_POSES.map((p) => `paj:${p}:0`), ...PAJ_WALK_POSES.filter((p) => !p.startsWith('dance')).map((p) => `pajw:${p}`)],
  dog: allDogFrames().filter((f) => f.shape !== 'curl').map(dogKey),
};

describe('the shop\'s clothes', () => {
  it.each(CLOTHES.map((c) => [c.id, c.target] as const))('%s shows on every frame of %s and has its own icon', (id, target) => {
    for (const key of FRAMES[target as keyof typeof FRAMES]) {
      const o = outfitOverlay(frameOf(key)!, [id]);
      expect(o?.pixels.filter((c) => c !== TRANSPARENT).length ?? 0, key).toBeGreaterThan(4);
    }
    expect(Array.from(iconSprite(id).pixels)).not.toEqual(Array.from(iconSprite('nothing').pixels));
  });
});

it('nothing of a person is left outside their clothes: the dressed figure covers the plain one', () => {
  for (const key of [...FRAMES.paj, ...FRAMES.alex]) {
    const f = frameOf(key)!;
    for (const id of f.actor === 'paj' ? ['navyCap', 'bucketHat', 'elfHat', 'oilskin', 'uglySweater'] : ['santaHat', 'strawHat', 'beret', 'raincoat', 'sweater']) {
      const d = f.dressed!({ wear: [id], pad: { x: 0, top: 0 } });
      expect(Array.from(f.base.pixels).filter((c, i) => c !== TRANSPARENT && d.pixels[i] === TRANSPARENT).length, `${key} ${id}`).toBeLessThanOrEqual(4);
    }
  }
});

it("Pajkel's tee is plain: no white or bone-coloured print on it", () => {
  const s = frameOf('pajw:stand')!.base;
  // The box of his chest and belly, below the beard.
  const shades = new Set<number>();
  for (let y = 75; y < 85; y++) for (let x = 38; x < 58; x++) shades.add(s.pixels[y * s.width + x]);
  expect([...shades].every((c) => ((c >> 8) & 255) < 0x50)).toBe(true);
});
