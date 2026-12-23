import type Phaser from 'phaser';
import type { MomentKind } from '../../core/data/moments';
import type { WeatherId } from '../../core/data/weather';
import type { ShoreObject } from '../../core/tapHold';
import type { Tide } from '../../core/tide';
import { isSeen, markSeen } from '../../core/tips';
import type { DayLook } from '../../art/dayCycle';
import { FAR_SHORE_TOP, FAR_SHORE_Y } from '../../art/layout';
import { TEX } from '../../art/textures';
import type { LakeScene } from '../LakeScene';
import { Z } from '../layers';
import type { FightAnchor } from '../LineFightView';

/** How a place's scenery is put together: plain data, read by Scenery when it builds and tints the picture. */
export interface PlaceLook {
  /** The big pictures. */
  farShore: string;
  water: string;
  reflection: readonly string[];
  nearShore: string;
  dock: string;
  /** The posts under the dock; null where she stands on rock or a pier of its own. */
  post: string | null;
  /** Makes the pictures the lake's own set does not have. */
  textures?(scene: Phaser.Scene): void;
  farShoreAt: { y: number; depth: number };
  reflectionAt: { y: number; alpha: number };
  /** Lilies and reeds on the water: key, x, y. */
  decor: readonly (readonly [string, number, number])[];
  /** Is this point open water (no stones, bank or posts within `margin`)? Sparkles and fish shadows stay on it. Absent = all of it is. */
  onWater?(x: number, y: number, margin: number): boolean;
  /** Its water features are already in its own pictures. */
  featuresPainted?: boolean;
  /** Sun, moon, stars, clouds and the sky's glow on the water. */
  sky: boolean;
  /** Where the sun and the moon go down. */
  horizonY: number;
  /** The camp's fireflies come out at night. */
  fireflies: boolean;
  /** Her camp stands here: its shadows, and its lamps that light up the shore at night. */
  camp: boolean;
  /** The lamps glitter on the water (ice does not). */
  glitter: boolean;
  /** The fishing line's colour, where white would not show. */
  lineTone: number;
  /** The beds of sound under the lake's own. */
  ambience: readonly ('river' | 'sea' | 'quarry' | 'cave')[];
}

/** The lake's own look; the other places say how they differ. */
export const LAKE_LOOK: PlaceLook = {
  farShore: TEX.farShore,
  water: TEX.water,
  reflection: TEX.reflection,
  nearShore: TEX.nearShore,
  dock: TEX.dock,
  post: TEX.post,
  farShoreAt: { y: FAR_SHORE_TOP, depth: Z.farShore },
  reflectionAt: { y: FAR_SHORE_Y + 4, alpha: 0.7 },
  decor: [],
  sky: true,
  horizonY: FAR_SHORE_Y - 20,
  fireflies: true,
  camp: true,
  glitter: true,
  lineTone: 0xffffff,
  ambience: [],
};

/** Puts a picture into the scene that is tinted with the hour, like the rest of the world. */
export type AddWorld = (img: Phaser.GameObjects.Image) => void;

/** A thing only this place has that a finger can touch: a tap acts, a hold still casts. */
export interface PlaceThing {
  id: ShoreObject;
  /** Is the point on it, and is it there now? */
  under(x: number, y: number): boolean;
  act(): void;
  /** Everything else on the shore wins over it. */
  last?: boolean;
}

/** What a place reads and calls on the lake scene. */
export type PlaceHost = Phaser.Scene &
  Pick<
    LakeScene,
    | 'cave' | 'chapters' | 'clock' | 'companions' | 'ctx' | 'elapsed' | 'finale' | 'flags' | 'hud' | 'loc' | 'panel' | 'player' | 'restKind' | 'rig'
    | 'roads' | 'setPlayer' | 'sleep' | 'spots' | 'state' | 'talk' | 'today' | 'weather' | 'windows'
  >;

/**
 * One place she can be at, as the lake scene sees it: its look, what is drawn only there, what can be touched only there and what being there
 * counts for. The scene never asks where it is: it calls these at fixed moments, and a place overrides the ones it needs. A new place is a new
 * class here (and its data in core/data/locations.ts).
 */
export abstract class Place {
  abstract readonly look: PlaceLook;
  /** Things only this place has, in the order a tap tries them. */
  readonly things: readonly PlaceThing[] = [];
  /** The weathers of the fish Pajkel hints at here: he hints more often in them. */
  readonly hintWeathers: readonly WeatherId[] = ['fog'];

  constructor(protected readonly h: PlaceHost) {}

  // ---- The picture ----

  /** Puts up what only this place has, once, after the shore and before the posts and the people. */
  build(_world: AddWorld): void {}
  /** Moves and tints its own water pictures. */
  tint(_look: DayLook): void {}
  /** Inside the water pass, under the glitter: `strength` is how clearly the light plays on the water now. */
  drawUnderWater(_t: number, _strength: number, _worldTint: number, _sparkle: number): void {}
  /** On the water, under the weather. */
  drawWater(_look: DayLook): void {}
  /** Over the shore, under the people's moments. */
  draw(_look: DayLook, _deltaMs: number): void {}
  /** Over the rod and the line. */
  drawOver(_look: DayLook, _tintFx: (c: number) => number): void {}
  /** The ground's colour below the picture on a tall phone, where winter does not decide it. */
  groundColor(): number | undefined {
    return undefined;
  }

  // ---- Fishing ----

  /** How far the water's bands bend down at this x. */
  bend(_x: number): number {
    return 0;
  }
  /** Where the line meets the water, when the place decides it: null = no line out, undefined = like at the lake. */
  lineEnd(): { x: number; y: number } | null | undefined {
    return undefined;
  }
  /** Where a line fight is centred, when the place decides it. */
  fightAnchor(): FightAnchor | undefined {
    return undefined;
  }
  /** May a press here start a cast? Returns what the cast has to know, or null for no. */
  castSpot(_x: number, _y: number): { hole?: number } | null {
    return {};
  }
  /** Is this the place's own button to bring the line in? */
  reelTapped(_x: number, _y: number): boolean {
    return false;
  }
  /** She cast: a line of Pajkel's about the gear or the water, once each. */
  onCast(_distanceM: number): void {}
  /** The bobber came to rest in slack water. */
  onSettled(): void {}

  // ---- Time and the story ----

  update(_deltaMs: number): void {}
  /** Records what being here now counts for in the story. */
  visit(_deltaMs: number): void {}
  /** The tide, where there is one. */
  tide(): Tide | undefined {
    return undefined;
  }
  /** A moment is due: true when the place used its turn for something of its own. */
  takesMoment(): boolean {
    return false;
  }
  /** Moments that must not come by chance here yet. */
  momentsHeldBack(): MomentKind[] {
    return [];
  }
  /** What Pajkel may hint at here in place of the usual trophy hints; an empty list = he keeps quiet. */
  hints(): readonly string[] | undefined {
    return undefined;
  }
  /** Stops the light out at sea from turning for a while. */
  holdBeam(_ms: number): void {}

  // ---- For the places ----

  /** Pajkel says it, once ever; when he cannot speak now nothing is marked, so it waits for the next time. */
  protected sayOnce(seenId: string, line: string): boolean {
    if (this.seen(seenId) || !this.h.talk.pajCanSpeak() || this.h.companions.state.bubble !== null) return false;
    this.markSeen(seenId);
    this.h.companions.say(line);
    return true;
  }
  protected seen(id: string): boolean {
    return isSeen(this.h.player.seen, id);
  }
  protected markSeen(id: string): void {
    this.h.setPlayer({ ...this.h.player, seen: markSeen(this.h.player.seen, id) });
  }
}
