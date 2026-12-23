import { FISH_PATTERNS, type FishPattern } from '../core/catchBar';
import { CATCH_STYLES, type CatchStyle } from '../core/fight';
import { isTrophy, POOL_SPECIES, speciesById, SPECIES } from '../core/data/fish';
import { KNOWLEDGE_TIERS } from '../core/data/fishKnowledge';
import { BAGS } from '../core/data/bags';
import { BAITS } from '../core/data/baits';
import { CHAPTERS } from '../core/data/story';
import { FOSSILS } from '../core/data/fossils';
import { PALE_ONE } from '../core/data/legendary';
import { ALL_LOCATIONS, LOCATIONS, QUIET_LAKE } from '../core/data/locations';
import { MOMENT_KINDS, type MomentKind } from '../core/data/moments';
import { RODS } from '../core/data/rods';
import { LINES, REELS } from '../core/data/tackle';
import { WEATHER_IDS, type WeatherId } from '../core/data/weather';
import { allButPetrol, withBundlesDone } from '../core/checklist/checklist';
import type { GameClock } from '../core/clock';
import { allCamp } from '../core/camp';
import { DECORATIONS, GARDEN_UPGRADES } from '../core/data/gardenUpgrades';
import { grantDecor, grantUpgrade } from '../core/gardenUpgrades';
import { addGardenItem, buyBed, gardenOf, gardenStockOf, presetGarden, withGarden } from '../core/garden';
import { EXTRA_BEDS, type BedKindId } from '../core/data/garden';
import { allRecipes, allSpices, devDishes, gameMinute, startCooking } from '../core/cooking';
import { forceCraving, parseCravingFlag } from '../core/craving';
import { findDef, FINDS, forceFind, type FindId } from '../core/morningFind';
import { giveDanceKit } from '../core/dance';
import { forceDerby } from '../core/derby';
import type { CookMethod } from '../core/data/kitchen';
import { addDays } from '../core/daily/dates';
import { FOSSIL_TOTAL } from '../core/fossils';
import type { FishLog } from '../core/fishLog';
import { speciesAtPlace } from '../core/fishLog';
import { addBait, type PlayerState } from '../core/inventory';
import { isSandbox } from '../core/save';
import { fullBoard } from '../core/rare';
import { FROSTJAW } from '../core/data/ice';
import { CAVE_ID, FIRSTBORN } from '../core/data/cave';
import { locationOf } from '../core/place';
import { isTideState, type TideState } from '../core/tide';
import { questsOf } from '../core/quests/quests';
import { firstSticks } from '../core/sticks';
import { blinkLines, markSeen, storyOf, type StoryState } from '../core/story/story';
import { seasonYear, yearOf } from '../core/christmas/season';
import { giveItem, ownEverything } from '../core/christmas/state';
import { PENDANT_ID } from '../core/christmas/items';
import { weeklyDevFlags } from './weeklyDev';
import { CAPTIONS, PHOTO_LIMIT, POSES, captionKind, isAutoPhoto, takePhoto, type Photo } from '../core/album';
import { tierFor } from '../core/data/stars';
import { seededRng } from '../core/random';
import { luckyDevFlag } from './luckyStoneDev';
import { spinDevFlags } from './RigChip';

/**
 * The page's URL dev flags, parsed once (slice 43, moved out of LakeScene.create). `parseDevFlags` is a pure function of the params: it only reads
 * them and the game's data tables, so the same query always gives the same plain object. The scene reads this object instead of the URL.
 * Flags that put something on the player (`devPlayerSteps`, `devQuestSteps`) are pure `PlayerState -> PlayerState` steps, applied in the order
 * they always were.
 *
 * Any URL parameter except `?skipnames` / `?reset=` makes the run a sandbox: the save is neither loaded nor written (`sandbox`). In a production build
 * `pageParams()` is empty, so every flag is off and there is no sandbox.
 */
export interface DevFlags {
  /** The raw params, for the older per-slice helpers (`spinDevFlags`, `luckyDevFlag`, `weeklyDevFlags`) that read their own keys. */
  readonly raw: URLSearchParams;
  /** The run never loads or writes the save. */
  readonly sandbox: boolean;
  /** `?reset=save|profile` */
  readonly reset: string | null;
  /** `?names=a,b,c` */
  readonly names: string | null;
  /** `?names`, `?skipnames`, `?debug=` or `?story=` skip the first-launch name card. */
  readonly skipNameCard: boolean;
  /** The sandbox pretends every hint was seen ('all'); `?debug=fresh` none ('fresh', or the first three casts done with `&casts=3`). */
  readonly hints: 'all' | 'fresh' | 'fresh3';
  /** Only `?weather=` or `?debug=weatherline` lets Pajkel say his weather line in the sandbox. */
  readonly weatherLine: boolean;
  /** `?time=HH`: the start hour (0 <= h < 24), or null. */
  readonly startHour: number | null;
  /** `?time=` has some value (even a bad one). */
  readonly timeGiven: boolean;
  /** `?debug=` ('' when absent). */
  readonly debug: string;
  /** `?advent=all`: every door open, every Christmas thing owned and worn (slice 48). */
  readonly adventAll: boolean;
  /** `?debug=advent|wardrobe|fireworks|birthday=alex|pajkel` (slice 48). */
  readonly xmasDebug: 'advent' | 'wardrobe' | 'fireworks' | 'birthday-alex' | 'birthday-pajkel' | null;
  /** `?debug=moment=<kind>` */
  readonly momentKind: MomentKind | undefined;
  /** `?debug=look=left|right` */
  readonly lookOverride: 'left' | 'right' | null;
  /** `?toast=<ms>` (default 1000). */
  readonly toastMs: number | null;
  /** `?catch=line|classic|line0` */
  readonly catchStyle: CatchStyle | null;
  /** `?catch=line0`: the Line fight without the lean and the cover (slice 56), to compare. */
  readonly plainLine: boolean;
  /** `?treasure=1`: every fight of an ordinary fish carries a chest (slice 53; sandboxed). */
  readonly treasure: boolean;
  /** `?fish=<pattern>&diff=<0..1>` */
  readonly fishOverride: { readonly pattern: FishPattern; readonly difficulty: number } | null;
  /** `?fotd=<species id>` */
  readonly fotd: string | undefined;
  /** `?weather=` and the seconds of `?weatherflip=`. */
  readonly weather: WeatherId | null;
  readonly weatherFlipSec: number | null;
  /** `?dance=1` gives one set of the weather dance's ingredients (slice 46). */
  readonly dance: boolean;
  /** `?debug=dance=<weather>` also gives the set and starts that dance about 1 s after load. */
  readonly danceWeather: WeatherId | null;
  /** `?species=<id>` (`legendary` is the Pale One) when it is a real species. */
  readonly species: string | undefined;
  /** `?species=` as typed, for the log panel's detail card. */
  readonly speciesRaw: string | null;
  readonly rod: string | undefined;
  readonly line: string | undefined;
  readonly reel: string | undefined;
  readonly bag: string | undefined;
  readonly bait: string | undefined;
  readonly baitsAll: boolean;
  readonly welcome: 'back' | 'away' | null;
  readonly rare: string | undefined;
  readonly ferry: boolean;
  readonly noon: boolean;
  /** `?album=N|all|protected` fills the photo album with varied samples (slice 58; `all` = 60, `protected` = 60 she "took", so a full album keeps them all). */
  readonly album: number | 'protected' | null;
  /** `?pendant=1` owns and wears the Pale Scale pendant (slice 51f). */
  readonly pendant: boolean;
  /** `?lantern=1` holds the Other Angler's lantern window open at the sea (slice 51d). */
  readonly lantern: boolean;
  readonly flow: number | undefined;
  /** `?gear=float,lead,glasses,sinker,grip,spade` */
  readonly gear: { readonly float: boolean; readonly lead: boolean; readonly glasses: boolean; readonly sinker: boolean; readonly grip: boolean; readonly spade: boolean };
  /** `?dig=1`: the lugworm dig spot shows on the sand at the sea at once, at any tide, and may be dug again and again (slice 51e; also gives the bait spade; sandboxed). */
  readonly dig: boolean;
  readonly kit: boolean;
  readonly trophiesAll: boolean;
  /** `?camp=all` or `?debug=bedrest` */
  readonly campAll: boolean;
  readonly kitchen: boolean;
  /** `?glasshouse=1`, `?garden=` or `?debug=glasshouse`: she owns the glasshouse (with some seeds, fertiliser and compost). */
  readonly glasshouse: boolean;
  /** `?garden=ripe|dry|empty|mixed`: every bed in that state (`mixed` shows one of each). */
  readonly garden: 'ripe' | 'dry' | 'empty' | 'mixed' | null;
  /** `?bed=flybox,tank`: she owns those extra beds (slice 49; implies the glasshouse; `?garden=` presets them too). */
  readonly extraBeds: BedKindId[];
  /** `?gupgrades=all` (slice 50): every glasshouse upgrade and decoration, or a list of their ids (`bigCan,soil,gnome`); implies the glasshouse. */
  readonly gupgrades: 'all' | readonly string[] | null;
  readonly spicesAll: boolean;
  readonly cooking: 'grill' | 'smoker' | 'both' | null;
  readonly dishes: number | undefined;
  /** `?craving=<species>[:grill|smoker]` forces today's craving; any other value (`?craving=1`) lets the sandbox roll one (slice 57). */
  readonly craving: string | null;
  /** `?cravingsmet=N`: cravings already fulfilled (4 = the next one is the recipe hint). */
  readonly cravingsMet: number | undefined;
  readonly recipesAll: boolean;
  readonly sticks: number | undefined;
  /** `?find=<id>` (slice 62a): that find waits today; `?find=1` lets the sandbox roll one. */
  readonly find: string | null;
  /** `?treasures=all|N`: that many things on Bestia's shelf. */
  readonly treasures: number | undefined;
  readonly coins: number | undefined;
  /** `?derby=<species>` (slice 62b) forces this weekend's derby (the last one on a weekday); `?derby=1` lets the sandbox roll one. */
  readonly derby: string | null;
  /** `?derbybest=<grams>`: her biggest, with `?derby=<species>`. */
  readonly derbyBest: number | undefined;
  /** `?ribbons=N`: that many derby ribbons kept. */
  readonly ribbons: number | undefined;
  readonly fossils: number | undefined;
  readonly worms: number | undefined;
  /** `?pondend=1` (slice 60): she was at the Frozen pond when winter ended; she wakes at Quiet Lake. */
  readonly pondEnd: boolean;
  /** `?drill=1` (slice 60): owns the ice drill. */
  readonly drill: boolean;
  /** `?place=<id>` when it is a real place. */
  readonly place: string | undefined;
  readonly cl: 'done' | 'all' | null;
  readonly bundles: number | undefined;
  /** `?story=` as typed. */
  readonly story: string | null;
  readonly milestonesAll: boolean;
  readonly boxtier: number | undefined;
  readonly seen: string | null;
  /** `?finale=1`, or a cave flag: see the finale step. */
  readonly finaleSeen: boolean;
  readonly seentoday: number;
  readonly q4day: boolean;
  readonly journalAll: boolean;
  /** `?log=` as typed (`all`, `lake`, `river`, `quarry`, `sea`). */
  readonly log: string | null;
  readonly perfect: boolean;
  readonly logcount: number | undefined;
  /** `?mastered=all`: every pool species is in the log with 25 catches and a gold best (slice 45's crowns). */
  readonly masteredAll: boolean;
  readonly travel: boolean;
  /** `?dist=N` when positive. */
  readonly dist: number | null;
  readonly aim: number | null;
  readonly shadows: { readonly n: number; readonly fish: string | undefined } | null;
  readonly qdone: '1' | 'all' | null;
  readonly star: 'gold' | 'silver' | 'bronze' | 'none' | undefined;
  readonly drive: string | null;
  /** `?tide=rising|high|falling|low` holds the Sea pier's tide at that state (slice 51a). */
  readonly tide: TideState | null;
  readonly giveback: boolean;
  readonly pebbleAt: number | null;
  readonly select: string | undefined;
  readonly logpage: string | undefined;
  readonly bagn: string | null;
  readonly boxbait: string | null;
}

const num = (params: URLSearchParams, key: string): number => Number(params.get(key));
const whole = (params: URLSearchParams, key: string): number => Math.floor(Number(params.get(key)) || 0);
const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

export function parseDevFlags(params: URLSearchParams): DevFlags {
  const get = (k: string) => params.get(k);
  const debug = get('debug') ?? '';
  const time = get('time');
  const startHour = Number(time);
  // `?story=S5` plays the finale at the sea at dawn (slice 51f): the place and the hour default to that, whatever else is given wins.
  const finaleDev = (get('story') ?? '').toUpperCase() === 'S5';
  const gear = (get('gear') ?? '').split(',');
  const diff = Number(get('diff') ?? 0.5);
  const flipSec = num(params, 'weatherflip');
  const speciesParam = get('species') === 'legendary' ? PALE_ONE.speciesId : get('species');
  const fotd = get('fotd');
  const rare = get('rare');
  const flow = num(params, 'flow');
  const coins = num(params, 'coins');
  const worms = num(params, 'worms');
  const place = get('place');
  const logcount = num(params, 'logcount');
  const shadowsN = num(params, 'shadows');
  const aim = num(params, 'aim');
  const qd = get('qdone');
  const cooking = get('cooking');
  const welcome = get('welcome');
  const pebbleAt = num(params, 'pebbleAt');
  return {
    raw: params,
    sandbox: isSandbox([...params.keys()]),
    reset: get('reset'),
    names: get('names'),
    skipNameCard: params.has('names') || params.has('skipnames') || params.has('debug') || params.has('story'),
    hints: debug === 'fresh' ? (get('casts') === '3' ? 'fresh3' : 'fresh') : 'all',
    weatherLine: params.has('weather') || debug === 'weatherline',
    startHour: startHour >= 0 && startHour < 24 && !!time ? startHour : finaleDev ? 5.5 : null,
    timeGiven: !!time || finaleDev,
    debug,
    adventAll: get('advent') === 'all',
    xmasDebug: debug === 'advent' || debug === 'wardrobe' || debug === 'fireworks' ? debug : debug === 'birthday=alex' ? 'birthday-alex' : debug === 'birthday=pajkel' ? 'birthday-pajkel' : null,
    momentKind: debug.startsWith('moment=') ? MOMENT_KINDS.find((k) => k === debug.slice(7)) : undefined,
    lookOverride: debug === 'look=left' || debug === 'look=right' ? (debug.slice(5) as 'left' | 'right') : null,
    toastMs: params.has('toast') ? Number(get('toast')) || 1000 : null,
    catchStyle: get('catch') === 'line0' ? 'line' : CATCH_STYLES.find((s) => s === get('catch')) ?? null,
    plainLine: get('catch') === 'line0',
    treasure: get('treasure') === '1',
    fishOverride:
      params.has('fish') || params.has('diff')
        ? { pattern: FISH_PATTERNS.find((p) => p === get('fish')) ?? 'smooth', difficulty: clamp(Number.isFinite(diff) ? diff : 0.5, 0, 1) }
        : null,
    fotd: fotd && speciesById(fotd) ? fotd : undefined,
    weather: WEATHER_IDS.find((w) => w === get('weather')) ?? null,
    dance: get('dance') === '1',
    danceWeather: debug.startsWith('dance=') ? WEATHER_IDS.find((w) => w === debug.slice(6)) ?? null : null,
    weatherFlipSec: params.has('weatherflip') && Number.isFinite(flipSec) && flipSec >= 0 ? flipSec : null,
    species: speciesParam && speciesById(speciesParam) ? speciesParam : undefined,
    speciesRaw: get('species'),
    rod: RODS.find((r) => r.id === get('rod'))?.id,
    line: LINES.find((l) => l.id === get('line'))?.id,
    reel: REELS.find((r) => r.id === get('reel'))?.id,
    bag: BAGS.find((b) => b.id === get('bag') && b.price > 0)?.id,
    bait: BAITS.find((b) => b.id === get('bait'))?.id,
    baitsAll: get('baits') === 'all',
    welcome: welcome === 'away' ? 'away' : welcome === '1' || welcome === 'back' ? 'back' : null,
    rare: rare && (isTrophy(speciesById(rare)) || rare === FROSTJAW.speciesId || rare === FIRSTBORN.speciesId) ? rare : undefined,
    ferry: get('ferry') === '1',
    noon: get('noon') === '1',
    lantern: get('lantern') === '1',
    album: get('album') === 'protected' ? 'protected' : get('album') === 'all' ? PHOTO_LIMIT : params.has('album') ? Math.min(PHOTO_LIMIT, Math.max(0, whole(params, 'album'))) : null,
    pendant: get('pendant') === '1',
    flow: flow > 0 ? flow : undefined,
    gear: { float: gear.includes('float'), lead: gear.includes('lead'), glasses: gear.includes('glasses'), sinker: gear.includes('sinker'), grip: gear.includes('grip'), spade: gear.includes('spade') || get('dig') === '1' },
    dig: get('dig') === '1',
    kit: get('kit') === '1',
    trophiesAll: get('trophies') === 'all',
    campAll: get('camp') === 'all' || debug === 'bedrest',
    kitchen: get('kitchen') === '1',
    extraBeds: EXTRA_BEDS.map((k) => k.id).filter((id) => (get('bed') ?? '').split(',').includes(id)),
    gupgrades: get('gupgrades') === 'all' ? 'all' : (get('gupgrades') ?? '') !== '' ? (get('gupgrades') ?? '').split(',') : null,
    glasshouse: get('glasshouse') === '1' || (get('bed') ?? '') !== '' || (get('gupgrades') ?? '') !== '' || debug === 'gupgrades' || ['ripe', 'dry', 'empty', 'mixed'].includes(get('garden') ?? '') || debug === 'glasshouse',
    garden: (['ripe', 'dry', 'empty', 'mixed'] as const).find((g) => g === get('garden')) ?? null,
    spicesAll: get('spices') === 'all',
    cooking: cooking === 'grill' || cooking === 'smoker' || cooking === 'both' ? cooking : null,
    dishes: params.has('dishes') ? Math.max(0, whole(params, 'dishes')) : undefined,
    craving: get('craving'),
    cravingsMet: params.has('cravingsmet') ? Math.max(0, whole(params, 'cravingsmet')) : undefined,
    recipesAll: get('recipes') === 'all',
    find: get('find'),
    treasures: params.has('treasures') ? (get('treasures') === 'all' ? FINDS.length : Math.max(0, whole(params, 'treasures'))) : undefined,
    sticks: params.has('sticks') ? (get('sticks') === 'all' ? Infinity : Math.max(0, whole(params, 'sticks'))) : undefined,
    coins: params.has('coins') && Number.isFinite(coins) ? Math.max(0, Math.floor(coins)) : undefined,
    fossils: params.has('fossils') ? (get('fossils') === 'all' ? FOSSIL_TOTAL : Math.max(0, Math.min(FOSSIL_TOTAL, whole(params, 'fossils')))) : undefined,
    worms: params.has('worms') && Number.isFinite(worms) ? Math.max(0, Math.floor(worms)) : undefined,
    pondEnd: get('pondend') === '1',
    drill: get('drill') === '1',
    place: place && ALL_LOCATIONS.some((l) => l.id === place) ? place : finaleDev ? 'sea-pier' : undefined,
    cl: get('cl') === 'done' ? 'done' : get('cl') === 'all' ? 'all' : null,
    bundles: params.has('bundles') ? Math.max(0, whole(params, 'bundles')) : undefined,
    story: get('story'),
    milestonesAll: get('milestones') === 'all',
    boxtier: params.has('boxtier') ? Math.max(0, Math.min(5, whole(params, 'boxtier'))) : undefined,
    seen: get('seen'),
    finaleSeen: get('finale') === '1' || place === CAVE_ID || get('story') === 'firstborn',
    seentoday: Math.max(0, whole(params, 'seentoday')),
    q4day: get('q4day') === '1',
    journalAll: get('journal') === 'all',
    log: get('log'),
    perfect: get('perfect') === '1',
    logcount: logcount >= 1 ? Math.floor(logcount) : undefined,
    masteredAll: get('mastered') === 'all',
    derby: get('derby'),
    derbyBest: num(params, 'derbybest') > 0 ? num(params, 'derbybest') : undefined,
    ribbons: params.has('ribbons') ? Math.min(20, Math.max(0, whole(params, 'ribbons'))) : undefined,
    travel: get('travel') === '1',
    dist: Number(get('dist')) > 0 ? Number(get('dist')) : null,
    aim: get('aim') !== null && Number.isFinite(aim) ? aim : null,
    shadows: get('shadows') !== null && Number.isFinite(shadowsN) ? { n: Math.max(0, Math.min(3, Math.floor(shadowsN))), fish: get('shadowFish') ?? undefined } : null,
    qdone: qd === '1' || qd === 'all' ? qd : null,
    star: (['gold', 'silver', 'bronze', 'none'] as const).find((s) => s === get('star')),
    drive: get('drive'),
    tide: ((v) => (isTideState(v) ? v : null))(get('tide')),
    giveback: get('giveback') === '1',
    pebbleAt: params.has('pebbleAt') && Number.isFinite(pebbleAt) ? pebbleAt : null,
    select: get('select') ?? undefined,
    logpage: get('logpage') ?? undefined,
    bagn: get('bagn'),
    boxbait: get('boxbait'),
  };
}

/** One dev flag acting on the player. The scene applies each through its own `setPlayer`, as before; `undefined` means "nothing to do" (no `setPlayer`). */
export type PlayerStep = (p: PlayerState) => PlayerState | undefined;

/** What the player steps need from the scene when it opens. */
export interface DevEnv {
  /** Today's date (`YYYY-MM-DD`). */
  today: string;
  /** The game clock after `?time=` and the clock debug flags. */
  clock: GameClock;
  /** The place the scene starts with (before `?place=` moves her). */
  locId: string;
  /** She arrives from a drive or a load: `?place=` is ignored. */
  handoff: boolean;
}

/** Dev flag `?seen`: a comma list of chapter ids and ranges (`Q1-Q7`); the last `today` of them are dated today, the others long ago. */
export function devSeen(s: StoryState, spec: string, today: number, date: string): StoryState {
  const list = Object.values(CHAPTERS).flat().map((c) => c.id);
  const ids: string[] = [];
  for (const part of spec.split(',')) {
    const [a, b] = part.trim().toUpperCase().split('-');
    const from = list.indexOf(a);
    const to = b === undefined ? from : list.indexOf(b);
    if (from >= 0 && to >= from) ids.push(...list.slice(from, to + 1));
  }
  const done = { ...s.done };
  ids.forEach((id, i) => (done[id] = i >= ids.length - today ? date : `2026-10-${String(Math.min(28, i + 1)).padStart(2, '0')}`));
  return { ...s, done };
}

/** Dev-only: a made-up log for ?debug=log (about half the species) and ?log=all. */
export function debugLog(which: 'half' | 'all'): FishLog {
  const log: FishLog = {};
  SPECIES.forEach((sp, i) => {
    if (which === 'half' && (i % 2 === 1 || sp.rarity === 'legendary')) return; // half: the legendary stays "???"
    const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * (0.25 + ((i * 37) % 70) / 100));
    log[sp.id] = { count: 1 + ((i * 5) % 9), bestLengthCm: lengthCm, bestWeightG: Math.round(sp.bodyFactor * lengthCm ** 3) };
  });
  return log;
}

/** Made-up photos for `?album=`: the newest (last) ones show each of Bestia's poses; places, times, weathers and fish vary. */
export function devAlbum(n: number, today: string, allHers = false): Photo[] {
  const rng = seededRng(58);
  const poses = [undefined, ...POSES] as const;
  return Array.from({ length: n }, (_, i) => {
    const back = n - 1 - i; // 0 = the newest
    const sp = SPECIES[(back * 7 + 3) % SPECIES.length];
    const cm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * ((back % 9) / 8));
    const tier = tierFor(sp, cm, back % 11 === 5);
    const photo = takePhoto(
      { species: sp.id, cm, tier, date: addDays(today, -back), place: LOCATIONS[(back + Math.floor(back / 4)) % LOCATIONS.length].id, minute: [720, 1140, 1380, 375][back % 4], weather: WEATHER_IDS[back % WEATHER_IDS.length], snow: back % 6 === 5, auto: !allHers && isAutoPhoto(sp.id, tier) },
      rng,
    );
    const pose = poses[back % poses.length];
    const kind = pose && back % 2 === 0 ? pose : captionKind(sp.id, cm, photo.tier);
    const list = CAPTIONS[kind];
    return { ...photo, pose, caption: list[back % list.length] };
  }).map(({ pose, ...p }) => (pose ? { ...p, pose } : p));
}

/** The first-launch story chapters ?journal=all marks as seen. */
const JOURNAL_IDS = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'S1', 'S2', 'S3', 'S4'];

/**
 * The flags that put things on the player, in the order they were applied in `create()` (each one a step the scene feeds through `setPlayer`).
 * Steps for absent flags are left out; `?spinrod` & co. and `?lucky=` are always in (they check their own keys and change nothing without them).
 */
export function devPlayerSteps(f: DevFlags, env: DevEnv): PlayerStep[] {
  const steps: PlayerStep[] = [];
  const add = (cond: unknown, step: PlayerStep) => {
    if (cond) steps.push(step);
  };
  // Slice 16 and 25g, 35f: the night kit and the river and quarry gear.
  add(f.kit, (p) => ({ ...p, nightKit: true }));
  add(f.gear.float, (p) => ({ ...p, riverFloat: true }));
  add(f.gear.lead, (p) => ({ ...p, riverLead: true }));
  add(f.gear.glasses, (p) => ({ ...p, glasses: true }));
  add(f.gear.sinker, (p) => ({ ...p, sinker: true }));
  add(f.gear.grip, (p) => ({ ...p, gripLead: true }));
  add(f.gear.spade, (p) => ({ ...p, baitSpade: true }));
  add(f.adventAll || f.xmasDebug === 'advent' || f.xmasDebug === 'wardrobe', (p) => ownEverything(p, seasonYear(env.today) || yearOf(env.today)));
  add(f.debug === 'incar', (p) => ({ ...p, nightKit: true }));
  // Tackle and bait.
  add(f.rod, (p) => ({ ...p, rodId: f.rod! }));
  add(f.line, (p) => ({ ...p, lineId: f.line! }));
  add(f.reel, (p) => ({ ...p, reelId: f.reel! }));
  add(f.bag, (p) => ({ ...p, bagId: f.bag! }));
  add(f.bait, (p) => ({ ...addBait(p, f.bait!, 10), baitId: f.bait! }));
  if (f.baitsAll) for (const b of BAITS) steps.push((p) => addBait(p, b.id, 10));
  steps.push((p) => spinDevFlags(p, f.raw));
  steps.push((p) => luckyDevFlag(p, f.raw));
  add(f.drill, (p) => ({ ...p, iceDrill: true }));
  // Trophies, camp and kitchen.
  add(f.trophiesAll, (p) => {
    const board = fullBoard(env.today);
    const log = { ...p.log };
    for (const [id, t] of Object.entries(board)) log[id] ??= { count: 1, bestLengthCm: t.lengthCm, bestWeightG: t.weightG };
    log.pale ??= { count: 1, bestLengthCm: 182, bestWeightG: 64000 };
    log.ferryman ??= { count: 1, bestLengthCm: 262, bestWeightG: 196000 };
    log.ironjaw ??= { count: 1, bestLengthCm: 332, bestWeightG: 201000 };
    log.otherAngler ??= { count: 1, bestLengthCm: 176, bestWeightG: 90000 };
    log.frostjaw ??= { count: 1, bestLengthCm: 164, bestWeightG: 30000 };
    log.firstborn ??= { count: 1, bestLengthCm: 278, bestWeightG: 133000 };
    return { ...p, trophies: board, log };
  });
  add(f.campAll, (p) => ({ ...p, camp: allCamp() }));
  add(f.kitchen, (p) => ({ ...p, camp: [...new Set([...(p.camp ?? []), 'grill', 'smoker'])], spices: { ...p.spices, salt: Math.max(5, p.spices?.salt ?? 0) } }));
  // The glasshouse (slice 47): owned with some stock to play with, and every bed in a preset state.
  add(f.glasshouse, (p) => {
    let q: PlayerState = { ...p, camp: [...new Set([...(p.camp ?? []), 'glasshouse'])] };
    for (const [id, n] of [['seeds', 8], ['fertiliser', 3], ['compost', 6], ['fishfood', 6]] as const) q = addGardenItem(q, id, Math.max(0, n - gardenStockOf(q, id)));
    return q;
  });
  add(f.garden, (p) => withGarden(p, presetGarden(f.garden!, gameMinute(env.clock), f.extraBeds)));
  // The extra beds she owns (slice 49): added to whatever garden there is, unless the preset already made them.
  add(f.extraBeds.length > 0, (p) => {
    const now = gameMinute(env.clock);
    let q = p;
    for (const id of f.extraBeds) {
      const g = gardenOf(q, now);
      if (g.beds.some((b) => b.kind === id)) continue;
      const bought = buyBed({ ...q, coins: q.coins + 10_000 }, now, id);
      q = { ...bought.state, coins: q.coins };
    }
    return q;
  });
  // Glasshouse upgrades and decorations (slice 50), after the garden preset so the extra plots are not wiped; no coins spent.
  add(f.gupgrades, (p) => {
    const now = gameMinute(env.clock);
    const only = f.gupgrades === 'all' ? null : f.gupgrades;
    let q = p;
    for (const u of GARDEN_UPGRADES) if (!only || only.includes(u.id)) q = grantUpgrade(q, now, u.id);
    for (const d of DECORATIONS) if (!only || only.includes(d.id)) q = grantDecor(q, d.id);
    return q;
  });
  add(f.spicesAll, (p) => allSpices(p));
  add(f.dance || f.danceWeather, (p) => giveDanceKit(p));
  add(f.cooking, (p) => {
    let q: PlayerState = { ...p, camp: [...new Set([...(p.camp ?? []), 'grill', 'smoker'])] };
    const methods: CookMethod[] = f.cooking === 'both' ? ['grill', 'smoker', 'smoker'] : [f.cooking!];
    const ids = ['perch', 'eel', 'roach'];
    methods.forEach((m, i) => {
      const sp = SPECIES.find((x) => x.id === ids[i])!;
      q = startCooking({ ...q, bag: [{ speciesId: sp.id, lengthCm: sp.lengthCm[0], weightG: 200, price: Math.max(8, sp.basePrice) }] }, 0, m, i === 0 ? 'salt' : undefined, gameMinute(env.clock) + i * 20 - 15, null).state;
    });
    return { ...q, bag: [] };
  });
  add(f.dishes !== undefined, (p) => devDishes(p, f.dishes!));
  add(f.recipesAll, (p) => allRecipes(p));
  const wish = parseCravingFlag(f.craving);
  add(wish !== null, (p) => forceCraving(p, wish!.speciesId, wish!.method, env.today));
  add(f.cravingsMet !== undefined, (p) => ({ ...p, cravingsMet: f.cravingsMet! }));
  // Bestia's finds (slice 62a).
  add(findDef(f.find), (p) => forceFind(p, f.find as FindId, env.today));
  add(f.treasures !== undefined, (p) => ({ ...p, treasures: Object.fromEntries(FINDS.slice(0, f.treasures!).map((x, i) => [x.id, addDays(env.today, -i)])) }));
  // The purse and the museums.
  add(f.sticks !== undefined, (p) => ({ ...p, sticks: firstSticks(env.locId, f.sticks!) }));
  add(f.coins !== undefined, (p) => ({ ...p, coins: f.coins! }));
  add(f.fossils !== undefined, (p) => ({ ...p, fossils: FOSSILS.slice(0, f.fossils!).map((x) => x.id) }));
  add(f.worms !== undefined, (p) => ({ ...p, worms: f.worms! }));
  // The checklist of the place she starts at (?place= is read again by the scene).
  const flagPlace = (p: PlayerState) => (f.place && !env.handoff ? f.place : locationOf(p).id);
  add(f.cl === 'done', (p) => allButPetrol(p, false, flagPlace(p)));
  add(f.cl === 'all', (p) => allButPetrol(flagPlace(p) === QUIET_LAKE.id ? { ...p, checklist: undefined } : p, true, flagPlace(p)));
  add(f.bundles !== undefined, (p) => withBundlesDone(p, f.bundles!, flagPlace(p)));
  // Story and the daily bait box.
  add(f.boxtier !== undefined, (p) => ({ ...p, daily: { lastBoxDate: addDays(env.today, -1), streakTier: f.boxtier! } }));
  add(f.seen !== null, (p) => ({ ...p, story: devSeen(storyOf(p), f.seen!, f.seentoday, env.today) }));
  add(f.pendant, (p) => giveItem(p, PENDANT_ID));
  // `?story=E1` shows the epilogue card; the finale counts as told, so the Pale One's page and the morning line follow.
  add((f.story ?? '').toUpperCase() === 'E1', (p) => ({ ...p, story: markSeen(storyOf(p), 'S5', env.today) }));
  // `?finale=1` (slice 61): the finale counts as seen, so the doorstep at the quarry stands open; `?place=underground-lake` and `?story=firstborn` mean it too.
  add(f.finaleSeen, (p) => ({ ...p, story: markSeen(storyOf(p), 'S5', env.today) }));
  add(f.q4day, (p) => ({ ...p, story: markSeen(storyOf(p), 'Q4', env.today, blinkLines(false)) }));
  add(f.journalAll, (p) => {
    const done = Object.fromEntries(JOURNAL_IDS.map((id, i) => [id, `2026-11-${String(i + 1).padStart(2, '0')}`]));
    return { ...p, story: { done, queue: [], pale: true, paleOn: '2026-11-04', blinkNight: true, eyeNight: true, ferryman: true, ferrymanOn: '2026-11-12' } };
  });
  // The photo album (slice 58).
  add(f.album !== null, (p) => ({ ...p, album: devAlbum(f.album === 'protected' ? PHOTO_LIMIT : f.album!, env.today, f.album === 'protected') }));
  // The fish log.
  add(f.debug === 'log', (p) => ({ ...p, log: debugLog('half') }));
  add(f.log === 'all', (p) => ({ ...p, log: debugLog('all') }));
  for (const [pid, placeId] of [['lake', 'quiet-lake'], ['river', 'river-bend'], ['quarry', 'old-quarry'], ['sea', 'sea-pier']]) {
    add(f.log === pid, (p) => ({ ...p, log: Object.fromEntries(speciesAtPlace(placeId).map((s) => [s.id, debugLog('all')[s.id]])) }));
  }
  add(f.perfect, (p) => {
    if (Object.keys(p.log).length === 0) return undefined;
    const log: FishLog = {};
    for (const [id, e] of Object.entries(p.log)) log[id] = { ...e, bestTier: 'medal' };
    return { ...p, log };
  });
  add(f.logcount !== undefined, (p) => {
    const log: FishLog = {};
    for (const [id, e] of Object.entries(p.log)) log[id] = { ...e, count: f.logcount! };
    return { ...p, log };
  });
  // The weekend derby (slice 62b): after the log flags, so `?log=` leaves it alone.
  add(f.derby !== null && speciesById(f.derby), (p) => forceDerby(p, f.derby!, env.today, f.derbyBest));
  add(f.ribbons !== undefined, (p) => ({ ...p, ribbons: Array.from({ length: f.ribbons! }, (_, i) => ({ week: addDays('2026-08-01', 7 * i), speciesId: POOL_SPECIES[i % POOL_SPECIES.length].id, place: (i % 5) + 1 })) }));
  // Slice 45: every pool species mastered (25 catches, gold best), on top of whatever the log has.
  add(f.masteredAll, (p) => {
    const filled = debugLog('all');
    const log: FishLog = { ...p.log };
    for (const s of POOL_SPECIES) log[s.id] = { ...(log[s.id] ?? filled[s.id]), count: KNOWLEDGE_TIERS.gold, bestTier: 'gold' };
    return { ...p, log };
  });
  return steps;
}

/** The quest flags, applied once the day's quests exist: `?qdone=1|all` and the weekly quest flags. */
export function devQuestSteps(f: DevFlags, today: string): PlayerStep[] {
  const steps: PlayerStep[] = [];
  if (f.qdone) {
    const qd = f.qdone;
    steps.push((p) => {
      const q = questsOf(p);
      if (q.list.length === 0) return undefined;
      const list = q.list.map((x, i) => (i === 0 || qd === 'all' ? { ...x, progress: x.params.target, done: true, claimed: qd === 'all' } : x));
      return { ...p, quests: { ...q, list } };
    });
  }
  steps.push((p) => weeklyDevFlags(p, f.raw, today));
  return steps;
}
