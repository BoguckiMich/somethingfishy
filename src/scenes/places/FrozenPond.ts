import Phaser from 'phaser';
import { CATCH_BAR_TUNING } from '../../core/catchBar';
import { FROSTJAW } from '../../core/data/ice';
import type { DayLook } from '../../art/dayCycle';
import { BOBBER_X } from '../../art/layout';
import { holePos } from '../../art/pondArt';
import { createPondTextures, pondBottomColor, TEX } from '../../art/textures';
import { trList } from '../../i18n';
import { dogVisible } from '../companions/behaviour';
import { NIBBLE_ANIM_MS } from '../lake/shared';
import { depthLeft, type FightAnchor } from '../LineFightView';
import { PondView } from '../PondView';
import { LAKE_LOOK, Place, type AddWorld, type PlaceLook } from './Place';

/** The Frozen pond (slice 60): holes in the ice in place of open water, and a line that goes straight down. */
export class FrozenPondPlace extends Place {
  readonly look: PlaceLook = {
    ...LAKE_LOOK,
    farShore: TEX.pondFar,
    water: TEX.pondIce,
    reflection: TEX.pondReflection,
    nearShore: TEX.pondNear,
    dock: TEX.pondDock,
    post: TEX.pondPost,
    textures: createPondTextures,
    reflectionAt: { ...LAKE_LOOK.reflectionAt, alpha: 0.18 },
    fireflies: false,
    glitter: false,
    lineTone: 0x4a5a78, // a white line vanishes on snow
    ambience: ['quarry'],
  };
  private view!: PondView;
  /** The hole her line is, or was last, in. */
  private hole = 0;
  /** How deep the bait hung when the fish took it (0..1): where its way up starts on the gauge. */
  private hookDepth = 0.6;

  override build(world: AddWorld): void {
    this.view = new PondView(this.h, world);
  }

  override groundColor(): number | undefined {
    return pondBottomColor();
  }

  /** A press must be on a hole; anywhere else does nothing. */
  override castSpot(x: number, y: number): { hole: number } | null {
    const hole = this.view.holeAt(x, y);
    if (hole === undefined) return null;
    this.hole = hole;
    return { hole };
  }

  /** "Pull up": every other touch with a line down is a hold or a jig. */
  override reelTapped(x: number, y: number): boolean {
    return this.view.pullHit(x, y);
  }

  /** The float sits in the hole she chose, and comes up to the rod as she pulls it in. */
  override lineEnd(): { x: number; y: number } | null {
    const s = this.h.state;
    if (s.kind === 'idle' || s.kind === 'charging' || s.kind === 'caught') return null;
    const p = holePos(s.kind === 'jigging' ? s.jig.hole : this.hole);
    if (s.kind === 'retrieving') {
      const t = this.h.rig.anim * this.h.rig.anim;
      return { x: Phaser.Math.Linear(p.x, BOBBER_X, t), y: Phaser.Math.Linear(p.y, this.h.rig.rodTip().y, t) };
    }
    const bob = s.kind === 'jigging' ? (this.h.rig.nibbleAge < NIBBLE_ANIM_MS ? 2 : s.jig.sinceTapMs < 200 ? -2 : 0) : s.kind === 'bite' ? 2 : 0;
    const shake = s.kind === 'bite' || s.kind === 'fighting' ? Math.round(Math.sin(this.h.elapsed / 40)) : 0;
    return { x: p.x + shake, y: p.y + bob };
  }

  /** The fish pulls about under the hole she hooked it through. */
  override fightAnchor(): FightAnchor {
    const p = holePos(this.hole);
    return { x: p.x, dy: 0, holeY: p.y };
  }

  override drawOver(look: DayLook, tintFx: (c: number) => number): void {
    const s = this.h.state;
    if (s.kind === 'jigging') this.hookDepth = Math.max(0.15, s.jig.depth);
    const c = this.h.companions.state;
    const still = c.mode !== 'bed' && c.mode !== 'play' && dogVisible(c) && c.dog.shape !== 'sleep' && c.dog.shape !== 'curl';
    this.view.draw({
      elapsed: this.h.elapsed,
      tint: tintFx,
      worldTint: look.worldTint,
      idle: s.kind === 'idle' && !this.h.panel,
      jig: s.kind === 'jigging' ? s.jig : null,
      fishDepth: s.kind === 'fighting' ? this.hookDepth * (s.line ? depthLeft(s.line) : Math.min(1, (1 - s.bar.progress) / (1 - CATCH_BAR_TUNING.startProgress))) : null,
      hole: s.kind === 'jigging' ? s.jig.hole : null,
      dog: still ? { x: c.dog.x, y: c.dog.y, face: c.dog.face } : null,
    });
  }

  override hints(): readonly string[] | undefined {
    return this.h.player.log[FROSTJAW.speciesId] ? undefined : trList('pond.hint');
  }
}
