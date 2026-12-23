import { firstbornSpent, glowPickState, pickGlow } from '../../core/cave';
import { timeOfDay } from '../../core/clock';
import { FIRSTBORN, GLOW_PICK } from '../../core/data/cave';
import { sound } from '../../audio/sound';
import { GLOW_CLUSTER, ROPE, WALL_H } from '../../art/caveArt';
import type { DayLook } from '../../art/dayCycle';
import { FAR_SHORE_Y } from '../../art/layout';
import { createCaveTextures, TEX } from '../../art/textures';
import { tr, trList } from '../../i18n';
import { CaveView } from '../CaveView';
import { dogVisible } from '../companions/behaviour';
import { Z } from '../layers';
import { LAKE_LOOK, Place, type AddWorld, type PlaceLook, type PlaceThing } from './Place';

const GROUND = 0x141b2c;

/** The Underground lake (slice 61): no sky, the glowing caps, the rope back up, and Bestia's echo. */
export class UndergroundLakePlace extends Place {
  readonly look: PlaceLook = {
    ...LAKE_LOOK,
    farShore: TEX.caveWall,
    water: TEX.caveWater,
    reflection: TEX.caveReflection,
    nearShore: TEX.caveFloor,
    dock: TEX.quarryShelf,
    post: null,
    textures: createCaveTextures,
    farShoreAt: { y: FAR_SHORE_Y + 4 - WALL_H, depth: Z.farShore },
    reflectionAt: { ...LAKE_LOOK.reflectionAt, alpha: 0.5 },
    sky: false,
    fireflies: false,
    camp: false,
    ambience: ['quarry', 'cave'],
  };
  override readonly things: readonly PlaceThing[] = [
    { id: 'rope', under: (x, y) => x >= ROPE.x - 26 && x <= ROPE.x + 26 && y >= ROPE.top - 18 && y <= ROPE.foot + 12, act: () => this.h.cave.goUnder(false) },
    { id: 'caps', under: (x, y) => Math.abs(x - GLOW_CLUSTER.x) <= 34 && y >= GLOW_CLUSTER.y - 30 && y <= GLOW_CLUSTER.y + 18, act: () => this.pickCaps() },
  ];
  private view!: CaveView;
  private echoInMs = 20_000;

  override build(world: AddWorld): void {
    this.view = new CaveView(this.h, this.h.spots.lantern);
    world(this.h.add.image(ROPE.x - 9, ROPE.top, TEX.caveRope).setOrigin(0, 0).setDepth(Z.nearShore + 0.4));
  }

  override groundColor(): number | undefined {
    return GROUND;
  }

  override draw(_look: DayLook, deltaMs: number): void {
    this.view.update({
      elapsed: this.h.elapsed,
      deltaMs,
      ripe: glowPickState(this.h.player, this.h.clock) === 'give',
      stir: timeOfDay(this.h.clock.minute) === 'night' && !this.h.player.log[FIRSTBORN.speciesId] && !firstbornSpent(this.h.player, this.h.clock),
    });
    this.echo(deltaMs);
  }

  /** Now and then Bestia boofs at her own echo. */
  private echo(deltaMs: number): void {
    this.echoInMs -= deltaMs;
    if (this.echoInMs > 0) return;
    this.echoInMs = 50_000 + Math.random() * 50_000;
    const c = this.h.companions.state;
    if (this.h.state.kind !== 'idle' || this.h.panel || this.h.sleep.sleepFade || !dogVisible(c) || c.mode === 'bed') return;
    sound.play('boof');
    this.h.time.delayedCall(650, () => sound.play('sleepyBoof'));
    this.sayOnce('caveEcho', tr('cave.boofEcho'));
  }

  /** The glowing caps: once a night they give up a little glow bait. */
  private pickCaps(): void {
    if (this.h.panel || this.h.sleep.sleepFade) return;
    const state = glowPickState(this.h.player, this.h.clock);
    if (state !== 'give') return this.h.hud.showToast(tr(state === 'tonight' ? 'cave.tonight' : 'cave.enough'));
    this.h.setPlayer(pickGlow(this.h.player, this.h.clock));
    sound.play('tap');
    this.h.hud.showToast(tr('cave.picked', { n: GLOW_PICK.give }));
    if (this.h.talk.pajCanSpeak() && this.h.companions.state.bubble === null) this.h.companions.say(tr('cave.pickedLine'));
  }

  override hints(): readonly string[] {
    return this.h.player.log[FIRSTBORN.speciesId] ? [] : trList('cave.hint');
  }
}
