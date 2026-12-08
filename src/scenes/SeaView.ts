import Phaser from 'phaser';
import { lerpColor, type DayLook } from '../art/dayCycle';
import { W } from '../art/layout';
import { PAL } from '../art/palette';
import {
  BEAM_PERIOD, beamAt, beamStrength, boardWaterY, BUOY, DIG_SPOT, gullAt, LANTERN_SPOT, LIGHTHOUSE, makeGulls, makeSwellBands, makeWhitecaps, ROCK_POOLS, S, SEA_ROCKS, seaWaterline, swellBob, TIDE_BOARD,
  tideEdgeY, whitecapAlpha, type Gull, type SwellBand, type Whitecap,
} from '../art/seaArt';
import { seaRockKey, TEX } from '../art/textures';
import { lanternLook } from '../core/eerie';
import { tideIsIncoming, type TideState } from '../core/tide';
import { POST_BASES } from './CampView';
import { multiply } from './fxMath';
import { Z } from './layers';

/** What the sea's view needs to know about the world this frame (it never reads the scene). */
export interface SeaFrame {
  elapsed: number;
  minute: number;
  look: DayLook;
  level: number;
  tide: TideState;
  windyVis: number;
  rainVis: number;
  fogVis: number;
  /** The lugworm dig spot (slice 51e): shown (little coils of sand and a twinkle) while a dig is open; `dig` is 0..1 through the dig itself, absent when nobody is digging. */
  digOpen?: boolean;
  dig?: number;
  /** The Other Angler's lantern window (slice 51d), 0..1 eased: a faint light far out, a flatter swell, silent gulls. */
  lantern?: number;
  /** The finale (slice 51f), 0..1: the swell stops, the whitecaps and the surf's fronts go, the gulls are gone. */
  finale?: number;
}

/**
 * The Sea pier's dressing that is not the shared lake scenery (slice 51a): the pier posts and beach rocks, the swell bands bobbing on the water, whitecaps in wind,
 * the surf running up the beach, the tide (the sea's edge on the sand, the wet mark on the posts and the water in the tide board), gulls by day, the lighthouse
 * beam at night (and by day in fog) and a buoy in the bay.
 */
export class SeaView {
  private readonly swellG: Phaser.GameObjects.Graphics;
  private readonly tideG: Phaser.GameObjects.Graphics;
  private readonly postG: Phaser.GameObjects.Graphics;
  private readonly boardG: Phaser.GameObjects.Graphics;
  private readonly skyG: Phaser.GameObjects.Graphics;
  private readonly digG: Phaser.GameObjects.Graphics;
  private readonly lanternG: Phaser.GameObjects.Graphics;
  private readonly bands: SwellBand[] = makeSwellBands();
  private readonly caps: Whitecap[] = makeWhitecaps();
  private readonly gulls: Gull[] = makeGulls();
  /** The beam's own clock (seconds): it runs with the scene's clock except while the lighthouse skip holds it (slice 51c). */
  private beamT = 0;
  private lastT = -1;
  /** A hold is waiting for the beam to point across the water, how long it then stops for (ms), and how much of it is left. */
  private holdWait = 0;
  private holdLeftMs = 0;

  constructor(scene: Phaser.Scene, addWorld: (img: Phaser.GameObjects.Image) => void) {
    for (const [x, base] of POST_BASES) addWorld(scene.add.image(x, base, TEX.seaPost).setOrigin(0.5, 1).setDepth(Z.posts));
    for (const rock of SEA_ROCKS) {
      addWorld(scene.add.image(rock.x, rock.y, seaRockKey(rock.size)).setOrigin(0.5, 1).setFlipX(rock.flip).setDepth(Z.nearShore + 0.3 + rock.y / 10000));
    }
    this.swellG = scene.add.graphics().setDepth(Z.waterFx + 0.15);
    this.tideG = scene.add.graphics().setDepth(Z.nearShore + 0.1);
    this.boardG = scene.add.graphics().setDepth(Z.dock + 0.05);
    this.postG = scene.add.graphics().setDepth(Z.posts + 0.05);
    this.skyG = scene.add.graphics().setDepth(Z.waterDecor + 0.6);
    this.digG = scene.add.graphics().setDepth(Z.nearShore + 0.5);
    this.lanternG = scene.add.graphics().setDepth(Z.waterFx + 0.2);
  }

  /**
   * The lighthouse skip (slice 51c): the beam stops on the water for `ms`, a beat too long. It waits until the beam points across the sea (to the left, where it is longest), holds
   * there, then goes on from the same spot.
   */
  holdBeam(ms: number): void {
    this.holdWait = ms;
  }

  /** Advances the beam's clock by the frame's time, or holds it. */
  private tickBeam(t: number): void {
    const dt = this.lastT < 0 ? 0 : Math.max(0, t - this.lastT);
    if (this.lastT < 0) this.beamT = t;
    this.lastT = t;
    if (this.holdLeftMs > 0) {
      this.holdLeftMs -= dt * 1000;
      return;
    }
    this.beamT += dt;
    if (this.holdWait > 0) {
      const phase = (this.beamT / BEAM_PERIOD) % 1;
      if (Math.abs(phase - 0.5) < 0.02) {
        this.holdLeftMs = this.holdWait;
        this.holdWait = 0;
      }
    }
  }

  draw(f: SeaFrame): void {
    const t = f.elapsed / 1000;
    this.tickBeam(t);
    const light = Math.min(1, 0.35 + f.look.sunAlpha * 0.65 + f.look.moonAlpha * 0.25);
    this.drawSwell(f, t, light);
    this.drawTide(f, t);
    this.drawSky(f, t);
    this.drawDig(f, t);
    this.drawLantern(f, t);
  }

  /**
   * The lantern window (slice 51d): far out, a faint warm light bobs under the surface (a soft glow, a hard little core that dims and brightens on a slow breath, a thin reflection
   * streak that wavers on the swell) and drifts slowly sideways. It sits well out past the posts, under the horizon, so it reads as deep and far.
   */
  private drawLantern(f: SeaFrame, t: number): void {
    const g = this.lanternG;
    g.clear();
    const k = lanternLook(f.lantern ?? 0).glow;
    if (k <= 0.004) return;
    const x = Math.round(LANTERN_SPOT.x + Math.sin(t * 0.21) * 22);
    const y = Math.round(LANTERN_SPOT.y + Math.sin(t * 0.8) * 2 * lanternLook(f.lantern ?? 0).swell);
    const breath = 0.65 + 0.35 * Math.sin(t * 0.9);
    const a = k * breath;
    for (let i = 0; i < 5; i++) g.fillStyle(0xf2d070, a * (0.05 + 0.05 * (4 - i))).fillEllipse(x + 0.5, y + 0.5, 22 - i * 4, 16 - i * 3);
    g.fillStyle(0xfff1b0, Math.min(1, a * 1.1)).fillRect(x - 1, y - 1, 3, 3);
    for (let j = 1; j <= 7; j++) {
      const wob = Math.round(Math.sin(t * 1.7 + j) * 1.2);
      g.fillStyle(0xf2d070, a * 0.32 * (1 - j / 8)).fillRect(x - 2 + wob, y + 3 + j * 2, 5 - Math.min(3, j >> 1), 1);
    }
  }

  /**
   * The lugworm dig (slice 51e). While a dig is open: a patch of dark wet sand with a few worm-cast coils and a twinkle. During the dig (`f.dig` 0..1): the bait spade goes
   * in three times, flecks of sand fly and a pale worm wriggles up at the end.
   */
  private drawDig(f: SeaFrame, t: number): void {
    const g = this.digG;
    g.clear();
    const tint = f.look.worldTint;
    const { x, y } = DIG_SPOT;
    if (!f.digOpen && f.dig === undefined) return;
    const dark = multiply(S.wet0, tint);
    const wet = multiply(S.wet1, tint);
    const coil = multiply(S.wet2, tint);
    const lit = multiply(S.sand3, tint);
    // A patch of dark wet sand (a ring and a fill), with worm casts on it: little curls of sand.
    g.fillStyle(dark, 0.9).fillRect(x - 15, y - 3, 31, 10).fillRect(x - 12, y - 5, 25, 14).fillRect(x - 7, y + 9, 15, 1);
    g.fillStyle(wet, 0.9).fillRect(x - 13, y - 2, 27, 8).fillRect(x - 10, y - 4, 21, 12);
    for (const [dx, dy] of [[-9, 0], [-3, 3], [5, -1], [10, 3], [1, -3]]) {
      g.fillStyle(coil).fillRect(x + dx, y + dy, 4, 2).fillRect(x + dx + 1, y + dy - 1, 2, 1);
      g.fillStyle(lit).fillRect(x + dx + 1, y + dy, 2, 1);
    }
    if (f.dig === undefined) {
      // A slow twinkle of four-point stars, so the spot reads from across the beach.
      const a = 0.55 + 0.45 * Math.sin(t * 3.2);
      g.fillStyle(PAL.gold, a).fillRect(x - 1, y - 12, 3, 1).fillRect(x, y - 13, 1, 3);
      g.fillStyle(PAL.white, a).fillRect(x, y - 12, 1, 1);
      if (Math.sin(t * 3.2 + 2.4) > 0) g.fillStyle(PAL.white, 0.9).fillRect(x + 11, y - 6, 1, 1).fillRect(x - 12, y - 8, 1, 1);
      return;
    }
    // The dig: the spade plunges three times (0..0.8), then the worms show (0.8..1).
    const k = Math.min(0.8, f.dig) / 0.8;
    const stroke = (k * 3) % 1;
    const down = Math.sin(stroke * Math.PI);
    const tipY = y - 16 + Math.round(down * 14);
    g.fillStyle(multiply(PAL.woodHi, tint)).fillRect(x + 3, tipY - 14, 2, 14);
    g.fillStyle(multiply(PAL.wood, tint)).fillRect(x + 1, tipY - 15, 6, 2);
    g.fillStyle(multiply(PAL.stoneLight, tint)).fillRect(x + 1, tipY, 6, 6).fillRect(x + 2, tipY + 6, 4, 2);
    g.fillStyle(multiply(PAL.stone, tint)).fillRect(x + 5, tipY, 2, 6);
    // Sand flecks fly up as the blade goes in and comes out.
    if (stroke > 0.35 && stroke < 0.95) {
      const u = (stroke - 0.35) / 0.6;
      for (let i = 0; i < 6; i++) {
        const fx = x - 4 + i * 3 + Math.round(Math.sin(i * 2.3) * 3) * (i % 2 === 0 ? -1 : 1);
        const fy = y + 4 - Math.round(Math.sin(u * Math.PI) * (6 + (i % 3) * 4));
        g.fillStyle(multiply(i % 2 === 0 ? PAL.sandDark : PAL.sand, tint)).fillRect(fx, fy, 2, 2);
      }
    }
    if (f.dig > 0.8) {
      const u = (f.dig - 0.8) / 0.2;
      for (let i = 0; i < 4; i++) {
        const wx = x - 9 + i * 6;
        const wy = y - Math.round(Math.sin(u * Math.PI) * 3) + (i % 2);
        g.fillStyle(multiply(0xb86a52, tint)).fillRect(wx, wy, 4, 2);
        g.fillStyle(multiply(0x8c4a3a, tint)).fillRect(wx + 1, wy + 2, 3, 1);
      }
    }
  }

  private drawSwell(f: SeaFrame, t: number, light: number): void {
    const g = this.swellG;
    g.clear();
    // The lantern window flattens the swell a step (slice 51d).
    const amp = (1 + 0.9 * f.windyVis + 0.4 * f.rainVis) * lanternLook(f.lantern ?? 0).swell * (1 - 0.97 * (f.finale ?? 0));
    const lit = lerpColor(S.w9, f.look.skyBottom, 0.3);
    for (const b of this.bands) {
      const y = b.y + swellBob(b, t, amp);
      const a = (0.1 + 0.16 * b.near) * light * (1 - 0.4 * f.fogVis);
      for (const p of b.pieces) {
        g.fillStyle(lit, a).fillRect(p.x, y, p.w, 1);
        if (b.near > 0.35) g.fillStyle(S.w1, a * 0.9).fillRect(p.x + 2, y + 1, p.w - 4, 1);
      }
    }
    const caps = Math.round(this.caps.length * Math.min(1, f.windyVis + 0.3 * f.rainVis) * (1 - (f.finale ?? 0)));
    for (let i = 0; i < caps; i++) {
      const c = this.caps[i];
      const a = whitecapAlpha(c, t);
      if (a <= 0) continue;
      const y = c.y + swellBob(this.bands[Math.min(this.bands.length - 1, Math.floor((c.y - 186) / 22))], t, amp);
      g.fillStyle(PAL.white, a * 0.85 * light).fillRect(c.x, y, c.w, 1);
      g.fillStyle(PAL.white, a * 0.4 * light).fillRect(c.x + 1, y + 1, Math.max(1, c.w - 3), 1);
    }
    // The buoy in the bay: a red can with a white band and a mast, bobbing with the swell; its lamp blinks after dark.
    const by = BUOY.y + swellBob(this.bands[3], t, amp);
    const tint = f.look.worldTint;
    g.fillStyle(multiply(S.buoyRed, tint)).fillRect(BUOY.x - 3, by - 5, 7, 5);
    g.fillStyle(multiply(PAL.white, tint)).fillRect(BUOY.x - 3, by - 3, 7, 1);
    g.fillStyle(multiply(S.ply0, tint)).fillRect(BUOY.x, by - 9, 1, 4);
    g.fillStyle(multiply(S.w3, tint), 0.7).fillRect(BUOY.x - 4, by, 9, 1);
    const dark = 1 - Math.min(1, f.look.sunAlpha + 0.2);
    if (dark > 0.2 && Math.floor(t / 1.6) % 2 === 0 && t % 1.6 < 0.5) {
      g.fillStyle(0xffe9a0, 0.3 * dark).fillRect(BUOY.x - 2, by - 12, 5, 5);
      g.fillStyle(0xffe9a0, dark).fillRect(BUOY.x, by - 10, 1, 1);
    }
  }

  private drawTide(f: SeaFrame, t: number): void {
    const g = this.tideG;
    g.clear();
    const tint = f.look.waterTint;
    const water = multiply(S.w6, tint);
    const foam = multiply(S.foam, f.look.worldTint);
    // The sea on the sand: a run of columns with the same edge is one rectangle.
    g.fillStyle(water, 0.82);
    let x0 = 0;
    let e0 = tideEdgeY(0, f.level);
    for (let x = 1; x <= W; x++) {
      const e = x < W ? tideEdgeY(x, f.level) : -1;
      if (e === e0) continue;
      const top = seaWaterline(x0) - 1;
      if (e0 > top + 1) g.fillRect(x0, top, x - x0, e0 - top);
      x0 = x;
      e0 = e;
    }
    // Waves running up the beach: three fronts, each a broken line that widens and fades as it reaches the edge, then drains back.
    const calm = 1 - 0.5 * f.windyVis;
    for (let k = 0; k < 3; k++) {
      const u = (t / (8.5 * calm) + k / 3) % 1;
      const a = Math.min(1, u / 0.2) * (1 - Math.min(1, Math.max(0, (u - 0.75) / 0.25))) * 0.75 * (1 - 0.92 * (f.finale ?? 0));
      if (a <= 0.02) continue;
      const th = 1 + (u > 0.55 ? 1 : 0);
      for (let x = 0; x < W; x += 7) {
        if ((x / 7 + k) % 3 === 0) continue;
        const edge = tideEdgeY(x, f.level);
        const y = Math.round(372 + (edge - 372 - 1) * Math.pow(u, 1.25) + 1.6 * Math.sin(x / 17 + k * 2));
        g.fillStyle(foam, a).fillRect(x, y, 6, th);
      }
    }
    // The edge itself: a thin broken line of foam, drifting a pixel with the swash.
    const sw = Math.round(Math.sin(t * 0.8) * 1);
    for (let x = 0; x < W; x += 4) {
      if ((Math.floor(x / 4) + Math.floor(t * 1.5)) % 4 === 0) continue;
      g.fillStyle(foam, 0.9).fillRect(x, tideEdgeY(x, f.level) + sw, 4, 1);
    }
    // Rock pools twinkle when the tide is out.
    const open = Math.max(0, 1 - f.level * 2.5);
    if (open > 0) {
      for (let i = 0; i < ROCK_POOLS.length; i++) {
        const p = ROCK_POOLS[i];
        if (Math.sin(t * 1.3 + i * 2.1) > 0.4) g.fillStyle(PAL.white, 0.8 * open).fillRect(p.x + 2 + ((i * 3) % (p.w - 3)), p.y + 1, 1, 1);
      }
    }
    // The posts' wet mark: the sea climbs the timber with the tide.
    const pg = this.postG;
    pg.clear();
    const h = 2 + Math.round(f.level * 8);
    for (const [px, base] of POST_BASES) {
      pg.fillStyle(multiply(S.w2, tint), 0.5).fillRect(px - 3, base - h, 7, h);
      pg.fillStyle(foam, 0.6).fillRect(px - 3, base - h, 7, 1);
    }
    // The board: water in its gauge to the level, and an arrow for the way the tide goes.
    const bg = this.boardG;
    bg.clear();
    const wy = boardWaterY(f.level);
    bg.fillStyle(multiply(S.w5, tint), 0.75).fillRect(TIDE_BOARD.x, wy, TIDE_BOARD.w, TIDE_BOARD.y + TIDE_BOARD.h - wy);
    bg.fillStyle(foam, 0.9).fillRect(TIDE_BOARD.x, wy, TIDE_BOARD.w, 1);
    const up = tideIsIncoming(f.tide);
    const ax = TIDE_BOARD.x + TIDE_BOARD.w + 5;
    bg.fillStyle(multiply(up ? PAL.gold : PAL.redLight, f.look.worldTint));
    for (let i = 0; i < 3; i++) {
      const half = up ? i : 2 - i;
      bg.fillRect(ax - half, wy + (up ? i - 2 : i - 1), 2 * half + 1, 1);
    }
  }

  private drawSky(f: SeaFrame, t: number): void {
    const g = this.skyG;
    g.clear();
    // The beam: full at night, and by day it shows in fog. A thin wedge that reaches out to one side, then the other, with a glare when it points at us.
    const strength = Math.max(beamStrength(f.minute), 0.5 * f.fogVis);
    const lx = LIGHTHOUSE.x;
    const ly = LIGHTHOUSE.lampY;
    if (strength > 0.02) {
      const b = beamAt(this.beamT);
      const color = lerpColor(0xfff2c0, f.look.skyBottom, 0.15);
      if (b.length > 4) {
        for (let k = 0; k < 4; k++) {
          const spread = 0.05 * (1 - 0.22 * k) * b.length;
          const ex = lx + b.side * b.length;
          g.fillStyle(color, b.alpha * 0.24 * strength);
          g.fillTriangle(lx, ly - 0.5, ex, ly - spread, ex, ly + spread);
        }
      }
      for (let k = 0; k < 3; k++) {
        g.fillStyle(0xffe9a0, (0.12 + 0.5 * b.glare) * strength * (1 - k * 0.3)).fillRect(lx - 4 - k * 3, ly - 4 - k * 3, 9 + k * 6, 9 + k * 6);
      }
    }
    // Gulls drift by day (fewer in the fog, none in the rain).
    const vis = Math.min(1, f.look.sunAlpha * 1.4) * (1 - f.rainVis) * (1 - 0.6 * f.fogVis) * lanternLook(f.lantern ?? 0).gulls * (1 - (f.finale ?? 0));
    if (vis > 0.05) {
      for (const gu of this.gulls) {
        const p = gullAt(gu, t);
        const s = gu.size;
        const pts: [number, number][] =
          p.wing === 0 ? [[-3, -2], [-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1], [3, -2]]
          : p.wing === 1 ? [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0]]
          : [[-3, 1], [-2, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1]];
        const white = multiply(PAL.white, f.look.worldTint);
        const tip = multiply(S.rock1, f.look.worldTint);
        for (const [dx, dy] of pts) {
          const tipPx = Math.abs(dx) === 3;
          g.fillStyle(tipPx ? tip : white, vis).fillRect(p.x + dx * s, p.y + dy * s, s, s);
        }
      }
    }
  }
}
