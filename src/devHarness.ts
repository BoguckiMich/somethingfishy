import Phaser from 'phaser';
import { pageParams } from './urlParams';

/**
 * Dev-only play-test hook (scripts/playtest.mjs, docs/PLAYTEST_HARNESS.md): with `?harness=1` on the dev server the
 * game's own loop is stopped and `window.__rybki` lets a headless browser step the scene by hand, because software GL
 * renders only 1-2 fps. It never exists in a production build (pageParams() is empty there and DEV is false).
 */
export interface RybkiHarness {
  game: Phaser.Game;
  scene: Phaser.Scene;
  /** Advances game time by `ms` in 50 ms ticks (tweens, timers and LakeScene.update), then renders one frame. */
  tick(ms: number): void;
  /** Draws one frame without advancing time. */
  render(): void;
}

export function installHarness(game: Phaser.Game): void {
  if (!import.meta.env.DEV || pageParams().get('harness') !== '1') return;
  let now = performance.now();
  // A drive rebuilds the Lake scene, so it is looked up each time.
  const lake = () => game.scene.getScene('Lake');
  const draw = () => game.step(now, 0.001);
  const h: RybkiHarness = {
    game,
    get scene() {
      return lake();
    },
    tick(ms: number) {
      let left = ms;
      while (left > 0) {
        const dt = Math.min(50, left);
        left -= dt;
        now += dt;
        const scene = lake();
        if (scene?.sys.isActive()) scene.sys.step(now, dt); // PRE_UPDATE/UPDATE events (input plugin, tweens, time) then scene.update
        // The glasshouse (slice 47) runs over the lake: its tweens and timers advance too while it is open.
        // The table contest (slice 65) the same, with the lake paused.
        for (const key of ['Glasshouse', 'Table']) {
          const over = game.scene.getScene(key);
          if (over?.sys.isActive()) over.sys.step(now, dt);
        }
      }
      draw();
    },
    render: draw,
  };
  // Let the real loop boot and create the scene first; it stops at the end of the scene's first frame, always the same one (scripts/golden.mjs
  // compares runs), and from then on only the harness advances time.
  const onStep = () => {
    const s = lake();
    if (!(s?.sys.isActive() || s?.sys.isPaused()) || !s.children?.length) return;
    game.events.off(Phaser.Core.Events.POST_STEP, onStep);
    window.setTimeout(() => {
      (window as unknown as { __rybki: RybkiHarness }).__rybki = h;
    }, 0);
    game.loop.stop();
  };
  game.events.on(Phaser.Core.Events.POST_STEP, onStep);
}
