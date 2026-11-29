import Phaser from 'phaser';
import { SHADOW_TUNING, shadowSizePx, type Shadow, type ShadowsState } from '../core/shadows';

/**
 * Draws the quarry's fish shadows (slice 35c): small dark fish shapes seen through clear water, under the surface shimmer, the bobber, the
 * characters and the UI. Each is a few soft layers of pixels along its swimming line: a rounded head, a body that tapers to a narrow tail
 * and a forked tail fin that wags. Pure drawing, no rules: `core/shadows.ts` decides where they are and how visible.
 */

/** The shadow's body outline along its length: half-width (px) at `u` 0 (nose) .. 1 (tail tip), for a fish `len` px long. */
export function shadowHalfWidth(u: number, len: number): number {
  const girth = Math.max(1.2, len * 0.17);
  if (u < 0.12) return girth * Math.sqrt(u / 0.12) * 0.75; // the rounded nose
  if (u < 0.45) return girth * (0.75 + 0.25 * ((u - 0.12) / 0.33)); // swells to the belly
  if (u < 0.78) return girth * (1 - 0.72 * ((u - 0.45) / 0.33)); // tapers to the tail wrist
  return girth * (0.28 + 1.0 * ((u - 0.78) / 0.22)) * (1 - 0.35 * ((u - 0.78) / 0.22)); // the tail fin flares then closes
}

/** Pixel keys pack (x, y) into one number; the offset keeps negative coordinates (a shadow off the left edge) from wrapping. */
const KEY_OFF = 4096;
const KEY_SPAN = 8192;

/** Every pixel a shadow covers: [x, y, layer] with layer 0 the dark core and 1 the soft rim; `wag` bends the tail (-1..1). Whole pixels, no duplicates. */
export function shadowPixels(s: Pick<Shadow, 'x' | 'y' | 'heading' | 'lengthCm'>, wag: number): Array<[number, number, 0 | 1]> {
  const len = shadowSizePx(s.lengthCm);
  const cos = Math.cos(s.heading);
  const sin = Math.sin(s.heading);
  const seen = new Map<number, 0 | 1>();
  const put = (x: number, y: number, layer: 0 | 1) => {
    const key = (Math.round(x) + KEY_OFF) * KEY_SPAN + (Math.round(y) + KEY_OFF);
    const had = seen.get(key);
    if (had === undefined || layer < had) seen.set(key, layer);
  };
  // The fish is drawn from the nose backwards: its axis points the way it swims. The view is slanted (the water is seen from the side), so y is flatter.
  const steps = Math.ceil(len * 1.6);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const along = (0.5 - u) * len; // nose at +len/2
    const bend = wag * u * u * len * 0.14;
    const hw = shadowHalfWidth(u, len);
    for (let w = -hw - 1; w <= hw + 1; w += 0.5) {
      const across = w + bend;
      const px = s.x + cos * along - sin * across;
      const py = s.y + (sin * along + cos * across) * SHADOW_TUNING.slant;
      put(px, py, Math.abs(w) <= hw ? 0 : 1);
    }
  }
  return [...seen.entries()].map(([key, layer]) => [Math.floor(key / KEY_SPAN) - KEY_OFF, (key % KEY_SPAN) - KEY_OFF, layer]);
}

export class ShadowView {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** `clarityOf` is how strongly one shadow shows (its fade times the weather's clarity, see `shadowVisibility`); `tint` is the time-of-day look's world tint (applied to the shadow colour so it sits in the dusk light like the rest of the water). */
  draw(state: ShadowsState, clarityOf: (s: Shadow) => number, tint: (c: number) => number): void {
    const g = this.g;
    g.clear();
    const core = tint(0x0b2733);
    const rim = tint(0x123846);
    for (const s of state.shadows) {
      const vis = clarityOf(s);
      if (vis < 0.03) continue;
      // The tail wags faster when it swims, and barely when it hovers or pauses.
      const swimming = s.mode === 'cruise' || s.mode === 'spooked' ? 1 : s.mode === 'lured' ? 0.5 : 0.15;
      const wag = Math.sin(state.clockMs / (s.mode === 'spooked' ? 70 : 420) + s.phase * 6.28) * swimming;
      for (const [x, y, layer] of shadowPixels(s, wag)) {
        g.fillStyle(layer === 0 ? core : rim, (layer === 0 ? 0.5 : 0.22) * vis).fillRect(x, y, 1, 1);
      }
    }
  }

  destroy(): void {
    this.g.destroy();
  }
}
