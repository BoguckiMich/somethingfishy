/**
 * Fish shadows (slice 35c, docs/OLD_QUARRY.md section 4), pure. By day the Old quarry's clear water shows 1-3 fish cruising under the surface
 * over the ledge and the drop-off (never the pit). Each shadow is a real fish: its species and length are rolled from that band's own pool
 * when it appears, with the usual time-of-day and weather rules. They swim slowly, turn and pause; a new one fades in every 20-40 s (at most 3).
 *
 * The state is a plain mutable object that `tickShadows` advances (the scene owns one); every random choice comes from the injected rng.
 * Positions are screen pixels (x across, y down) inside a `ShadowField` the scene builds from the place's bands, so the core needs no art.
 */
import type { TimeOfDay } from './clock';
import type { WeatherId } from './data/weather';
import { pickSpecies, rollLength } from './fish';
import { poolAt, zoneAt, type Location } from './location';
import type { Rng } from './random';
import { randInt, randRange } from './random';
import { speciesById } from './data/fish';
import { QUARRY_GEAR } from './quarryGear';

export const SHADOW_TUNING = {
  /** Shadows show from 07:00 to 19:00 (minutes of the in-game day). */
  fromMinute: 7 * 60,
  toMinute: 19 * 60,
  maxCount: 3,
  /** A new shadow fades in after this long (ms), while there are fewer than `maxCount`. */
  spawnMs: [20000, 40000] as [number, number],
  /** Cruising speed in px/s (small fish are quicker). */
  cruisePxS: [7, 13] as [number, number],
  /** One stretch of swimming before it turns or pauses (ms), and a pause (ms). */
  legMs: [3000, 8000] as [number, number],
  pauseMs: [1500, 4000] as [number, number],
  pauseChance: 0.3,
  /** How fast the heading eases to the turn target (rad/s). */
  turnRadS: 1.4,
  /** How fast a shadow fades in, out (s to full). */
  fadeInS: 2.5,
  fadeOutS: 1.5,
  /** A shadow that was shown the bait swims to it at this speed (px/s). */
  luredPxS: 24,
  /** A spooked shadow darts off at this speed (px/s) and fades within this long (ms). */
  spookPxS: 120,
  spookMs: 700,
  /** One that took the bait fades fast (ms). */
  takenMs: 350,
  /** Vertical speed is flatter than horizontal (the water is seen at a slant). */
  slant: 0.45,
  /** Overcast shadows are this faint; sunny ones are crisp (1). */
  overcastClarity: 0.7,
  /** Windy: the surface ripples hide a shadow about half the time; one cycle lasts this long (ms). */
  windCycleMs: 9000,
} as const;

/** The casting rules around a shadow (OLD_QUARRY.md section 4). */
export const SIGHT_TUNING = {
  /** A bobber landing this close (px) shows the fish the bait. */
  lureRadiusPx: 22,
  /** ...and this close it spooks it. */
  spookRadiusPx: 6,
  /** The first bite wait is this much of the normal wait. */
  waitMul: 0.35,
  /** The hooked fish is the shadow's species with this chance (else the normal roll). */
  speciesChance: 0.7,
} as const;

export type ShadowMode = 'cruise' | 'pause' | 'lured' | 'spooked' | 'taken' | 'leaving';

export interface Shadow {
  id: number;
  speciesId: string;
  lengthCm: number;
  /** Index into the field's bands: it stays in this band. */
  band: number;
  x: number;
  y: number;
  /** Swimming direction (radians; 0 = right, y grows downward) and the direction it is turning to. */
  heading: number;
  turnTo: number;
  cruisePxS: number;
  mode: ShadowMode;
  /** ms left of the current leg / pause / spook. */
  modeMs: number;
  /** 0..1 fade (in at the start, out when it leaves, is spooked or taken). */
  life: number;
  /** Per-shadow offset of the wind's hide-and-show cycle (0..1). */
  phase: number;
  /** Where a lured shadow is swimming to. */
  target?: { x: number; y: number };
}

export interface ShadowsState {
  shadows: Shadow[];
  nextId: number;
  /** ms until the next shadow may appear. */
  spawnInMs: number;
  /** The first 1-3 shadows of the day have been placed. */
  seeded: boolean;
  /** Total ms ticked (drives the wind cycle). */
  clockMs: number;
}

export const newShadows = (): ShadowsState => ({ shadows: [], nextId: 1, spawnInMs: 0, seeded: false, clockMs: 0 });

/** One band the shadows may swim over: its distance span (for the fish pool) and the screen rectangle it fills. */
export interface ShadowBand {
  id: string;
  distFrom: number;
  distTo: number;
  y0: number;
  y1: number;
}

export interface ShadowField {
  x0: number;
  x1: number;
  bands: ShadowBand[];
  /** Is this screen point open water? (Keeps shadows off the shelf and the boulders.) Absent = yes. */
  water?: (x: number, y: number) => boolean;
}

/** Builds the field of a place from its `shadowBands`, with `yOf` turning a distance in meters into a screen y (the scene passes `distanceToY`). */
export function shadowField(loc: Location, yOf: (distanceM: number) => number, x0: number, x1: number, water?: ShadowField['water']): ShadowField {
  const bands = (loc.shadowBands ?? [])
    .map((id) => loc.zones.find((z) => z.id === id))
    .filter((z): z is NonNullable<typeof z> => z !== undefined)
    // A hair inside each band, so a shadow never sits on the line between two bands (the first meter is under the shelf).
    .map((z) => ({ id: z.id, distFrom: z.fromM, distTo: z.toM, y0: yOf(z.toM) + 2, y1: yOf(Math.max(z.fromM, 1.5)) - 2 }));
  return { x0, x1, bands, ...(water ? { water } : {}) };
}

/** What the world looks like to the shadows right now. */
export interface ShadowEnv {
  field: ShadowField;
  location: Location;
  timeOfDay: TimeOfDay;
  /** Minute of the in-game day. */
  minute: number;
  /** Today's weather; undefined = no weather (counts as sunny). */
  weather: WeatherId | undefined;
  /** She wears the polarised glasses (slice 35f; the scene passes it only at the quarry): dawn and dusk shadows, no wind hiding. */
  glasses?: boolean;
}

/** Do shadows show now (day, and no rain or fog)? With the polarised glasses (slice 35f) dawn and dusk count too. */
export function shadowsActive(minute: number, weather: WeatherId | undefined, glasses = false): boolean {
  const day = minute >= SHADOW_TUNING.fromMinute && minute < SHADOW_TUNING.toMinute;
  if (!day && !(glasses && QUARRY_GEAR.glassesExtraWindows.some(([from, to]) => minute >= from && minute < to))) return false;
  return weather !== 'rain' && weather !== 'fog';
}

/** How clearly the weather lets a shadow be seen, 0..1: sunny crisp, overcast faint, windy ripples hide it half the time (fading in and out), rain and fog hide it. The glasses see through the wind's ripples (clarity as if calm). */
export function weatherClarity(weather: WeatherId | undefined, clockMs: number, phase: number, glasses = false): number {
  switch (weather) {
    case 'rain':
    case 'fog':
      return 0;
    case 'overcast':
      return SHADOW_TUNING.overcastClarity;
    case 'windy': {
      if (glasses) return 1;
      const s = Math.sin(((clockMs / SHADOW_TUNING.windCycleMs) + phase) * Math.PI * 2);
      return Math.min(1, Math.max(0, 0.5 + 1.6 * s));
    }
    default:
      return 1;
  }
}

/** The 0..1 value the renderer draws a shadow with: its own fade times the weather's clarity. */
export function shadowVisibility(state: ShadowsState, shadow: Shadow, weather: WeatherId | undefined, glasses = false): number {
  return shadow.life * weatherClarity(weather, state.clockMs, shadow.phase, glasses);
}

/** The drawn length (px) of a shadow for a fish of `lengthCm`: 10 px for the smallest, 24 px for a big pike. */
export function shadowSizePx(lengthCm: number): number {
  const t = Math.min(1, Math.max(0, (lengthCm - 8) / 102));
  return Math.round(10 + 14 * Math.sqrt(t));
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function inBand(field: ShadowField, band: number, x: number, y: number): boolean {
  const b = field.bands[band];
  return x >= field.x0 && x <= field.x1 && y >= b.y0 && y <= b.y1 && (!field.water || field.water(x, y));
}

/** Adds a shadow in a random band (or `bandId`): a real fish rolled from that band's pool. Returns it, or undefined when no free spot was found. */
export function spawnShadow(state: ShadowsState, env: ShadowEnv, rng: Rng, opts: { speciesId?: string; bandId?: string; fadeIn?: boolean } = {}): Shadow | undefined {
  const { field } = env;
  const choices = field.bands.map((_, i) => i).filter((i) => !opts.bandId || field.bands[i].id === opts.bandId);
  if (choices.length === 0) return undefined;
  for (let tries = 0; tries < 30; tries++) {
    const band = choices[Math.floor(rng() * choices.length)];
    const b = field.bands[band];
    const x = randRange(rng, field.x0, field.x1);
    const y = randRange(rng, b.y0, b.y1);
    if (!inBand(field, band, x, y)) continue;
    const mid = (b.distFrom + b.distTo) / 2;
    const zone = zoneAt(env.location, mid);
    const pool = poolAt(env.location, mid);
    const species = (opts.speciesId ? speciesById(opts.speciesId) : undefined) ?? pickSpecies(zone.fishZone, env.timeOfDay, rng, undefined, undefined, undefined, pool);
    const lengthCm = rollLength(species, rng, pool);
    const heading = rng() * Math.PI * 2;
    const shadow: Shadow = {
      id: state.nextId++,
      speciesId: species.id,
      lengthCm,
      band,
      x,
      y,
      heading,
      turnTo: heading,
      cruisePxS: randRange(rng, ...SHADOW_TUNING.cruisePxS),
      mode: 'cruise',
      modeMs: randRange(rng, ...SHADOW_TUNING.legMs),
      life: opts.fadeIn === false ? 1 : 0,
      phase: rng(),
    };
    state.shadows.push(shadow);
    return shadow;
  }
  return undefined;
}

const alive = (s: Shadow): boolean => s.mode === 'cruise' || s.mode === 'pause' || s.mode === 'lured';

/** Shadows that may still be found by a cast (not leaving, spooked or taken, and mostly faded in). */
export const castable = (s: Shadow): boolean => alive(s) && s.life >= 0.5;

/** Dev: puts exactly `n` shadows in the water now (fully faded in), optionally all of one species. */
export function forceShadows(state: ShadowsState, env: ShadowEnv, rng: Rng, n: number, speciesId?: string): void {
  state.shadows = [];
  for (let i = 0; i < n; i++) spawnShadow(state, env, rng, { speciesId, fadeIn: false });
  state.seeded = true;
  state.spawnInMs = randRange(rng, ...SHADOW_TUNING.spawnMs);
}

/** Advances every shadow by `dtMs` of game time: spawns, swims, fades and removes. Mutates and returns `state`. */
export function tickShadows(state: ShadowsState, dtMs: number, env: ShadowEnv, rng: Rng): ShadowsState {
  const dt = dtMs / 1000;
  state.clockMs += dtMs;
  const active = shadowsActive(env.minute, env.weather, env.glasses === true) && env.field.bands.length > 0;

  if (active) {
    if (!state.seeded) {
      // The day starts (or she arrives) with one to three shadows already out there, fading in.
      const n = randInt(rng, 1, SHADOW_TUNING.maxCount);
      for (let i = 0; i < n; i++) spawnShadow(state, env, rng);
      state.seeded = true;
      state.spawnInMs = randRange(rng, ...SHADOW_TUNING.spawnMs);
    } else {
      state.spawnInMs -= dtMs;
      if (state.spawnInMs <= 0) {
        if (state.shadows.filter(alive).length < SHADOW_TUNING.maxCount) spawnShadow(state, env, rng);
        state.spawnInMs = randRange(rng, ...SHADOW_TUNING.spawnMs);
      }
    }
  } else {
    // Night, rain, fog: every shadow slips away; the next good day starts fresh.
    state.seeded = false;
    for (const s of state.shadows) if (alive(s)) s.mode = 'leaving';
  }

  for (const s of state.shadows) stepShadow(state, s, dt, dtMs, env, rng);
  state.shadows = state.shadows.filter((s) => s.life > 0 || s.mode === 'cruise' || s.mode === 'pause' || s.mode === 'lured');
  return state;
}

function stepShadow(_state: ShadowsState, s: Shadow, dt: number, dtMs: number, env: ShadowEnv, rng: Rng): void {
  const T = SHADOW_TUNING;
  if (s.mode === 'leaving') s.life = Math.max(0, s.life - dt / T.fadeOutS);
  else if (s.mode === 'spooked') s.life = Math.max(0, s.life - dtMs / T.spookMs);
  else if (s.mode === 'taken') s.life = Math.max(0, s.life - dtMs / T.takenMs);
  else s.life = Math.min(1, s.life + dt / T.fadeInS);

  if (s.mode === 'spooked') {
    // A dart away from the splash, at full tilt, not held to the band.
    s.x += Math.cos(s.heading) * T.spookPxS * dt;
    s.y += Math.sin(s.heading) * T.spookPxS * dt * T.slant;
    return;
  }
  if (s.mode === 'taken') return;

  // The heading eases to its target the short way round.
  const diff = Math.atan2(Math.sin(s.turnTo - s.heading), Math.cos(s.turnTo - s.heading));
  s.heading += clamp(diff, -T.turnRadS * dt, T.turnRadS * dt);

  let speed = 0;
  if (s.mode === 'lured' && s.target) {
    const dx = s.target.x - s.x;
    const dy = (s.target.y - s.y) / T.slant;
    const d = Math.hypot(dx, dy);
    s.turnTo = Math.atan2(dy, dx);
    // It swims to the bobber and hovers beside it.
    speed = d > 4 ? Math.min(T.luredPxS, d * 3) : 0;
  } else if (s.mode === 'cruise' || s.mode === 'leaving') {
    speed = s.cruisePxS;
  }
  const nx = s.x + Math.cos(s.heading) * speed * dt;
  const ny = s.y + Math.sin(s.heading) * speed * dt * T.slant;
  if (s.mode === 'leaving' || inBand(env.field, s.band, nx, ny)) {
    s.x = nx;
    s.y = ny;
  } else {
    // At the edge of its water it turns back toward the middle of the band.
    const b = env.field.bands[s.band];
    s.turnTo = Math.atan2(((b.y0 + b.y1) / 2 - s.y) / T.slant, (env.field.x0 + env.field.x1) / 2 - s.x);
    if (s.mode === 'lured') s.mode = 'cruise';
  }

  if (s.mode === 'cruise' || s.mode === 'pause') {
    s.modeMs -= dtMs;
    if (s.modeMs <= 0) {
      if (s.mode === 'pause') {
        s.mode = 'cruise';
        s.turnTo = s.heading + (rng() < 0.5 ? -1 : 1) * randRange(rng, 0.4, 1.6);
        s.modeMs = randRange(rng, ...T.legMs);
      } else if (rng() < T.pauseChance) {
        s.mode = 'pause';
        s.modeMs = randRange(rng, ...T.pauseMs);
      } else {
        s.turnTo = s.heading + (rng() < 0.5 ? -1 : 1) * randRange(rng, 0.5, 2.2);
        s.modeMs = randRange(rng, ...T.legMs);
      }
    }
  }
}

// ---- Casting at a shadow ---------------------------------------------------------------------------

/** What the bobber landing at a screen point makes of the nearest shadow. */
export interface SightHit {
  id: number;
  speciesId: string;
  lengthCm: number;
  /** Landed right on its head: it darts off. */
  spook: boolean;
}

/** The "show it the bait" radius: 22 px, 30 px with the polarised glasses (slice 35f). The spook radius never changes. */
export const lureRadius = (glasses: boolean): number => (glasses ? QUARRY_GEAR.glassesLureRadiusPx : SIGHT_TUNING.lureRadiusPx);

/** The nearest castable shadow within `radiusPx` of (`x`,`y`), or undefined. `spook` when it is within the spook radius. */
export function sightAt(state: ShadowsState, x: number, y: number, radiusPx: number = SIGHT_TUNING.lureRadiusPx): SightHit | undefined {
  let best: Shadow | undefined;
  let bestD = Infinity;
  for (const s of state.shadows) {
    if (!castable(s)) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= radiusPx && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best ? { id: best.id, speciesId: best.speciesId, lengthCm: best.lengthCm, spook: bestD <= SIGHT_TUNING.spookRadiusPx } : undefined;
}

const byId = (state: ShadowsState, id: number): Shadow | undefined => state.shadows.find((s) => s.id === id);

/** The shadow turns toward the bobber at (`x`,`y`) and hovers there. */
export function lureShadow(state: ShadowsState, id: number, x: number, y: number): void {
  const s = byId(state, id);
  if (!s || !alive(s)) return;
  s.mode = 'lured';
  s.target = { x, y };
}

/** The bobber was reeled in or the wait ended without the fish: it goes back to cruising. */
export function releaseShadow(state: ShadowsState, id: number, rng: Rng): void {
  const s = byId(state, id);
  if (!s || s.mode !== 'lured') return;
  s.mode = 'cruise';
  s.target = undefined;
  s.turnTo = s.heading + (rng() < 0.5 ? -1 : 1) * randRange(rng, 0.5, 1.5);
  s.modeMs = randRange(rng, ...SHADOW_TUNING.legMs);
}

/** A splash right on its head: it darts away from (`x`,`y`) and fades. */
export function spookShadow(state: ShadowsState, id: number, x: number, y: number): void {
  const s = byId(state, id);
  if (!s || !alive(s)) return;
  s.mode = 'spooked';
  // Straight away from the splash (a shadow right under it picks its own heading).
  s.heading = Math.hypot(s.x - x, s.y - y) < 0.5 ? s.heading : Math.atan2((s.y - y) / SHADOW_TUNING.slant, s.x - x);
  s.turnTo = s.heading;
  s.target = undefined;
}

/** The fish took the bait: its shadow fades out. */
export function takeShadow(state: ShadowsState, id: number): void {
  const s = byId(state, id);
  if (!s) return;
  s.mode = 'taken';
  s.target = undefined;
}
