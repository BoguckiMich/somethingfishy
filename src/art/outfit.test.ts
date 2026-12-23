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

it('no hair sticks out beyond the hats on Pajkel', () => {
  for (const key of FRAMES.paj) {
    const { base, capped } = frameOf(key)!;
    const out = Array.from(base.pixels).filter((c, i) => c !== TRANSPARENT && capped!.pixels[i] === TRANSPARENT);
    expect(out.length, key).toBe(0);
  }
});
