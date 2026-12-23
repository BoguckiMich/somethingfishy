import { caveFloorRaster, caveReflectionRaster, caveWallRaster, caveWaterRaster, ropeRaster } from './caveArt';
import { trophyBoardKey, trophyBoardSprite } from './trophyBoardArt';
import type Phaser from 'phaser';
import { CAMPFIRE_FRAMES, GRILL_FRAMES, SMOKER_FRAMES, WINDSOCK_LEVELS, grillSprite, smokerSprite, campfireSprite, dogBedSprite, lightPoleSprite, tentSprite, windsockSprite } from './campArt';
import { frameOf } from './xmasArt';
import { PEOPLE_DENSITY } from './ink';
import { PAJ_WALK_POSES, ALEX_HANDS_KEY, HEART, STICK_VARIANTS, emptyChairSprite, stickCarrySprite, stickGroundSprite, stickPuffSprite, stickSpinSprite, type StickVariant, alexShowOffHandsSprite, allDogFrames, dogKey, dogSprite, pajkelWalkSprite, type PajPose, type PajWalkPose } from './characters';
import { CAR_VARIANTS, carKey, carSprite } from './carArt';
import { lanternSprite } from './lanternArt';
import { BAR_INNER, STRIP_INNER, barFrameSprite, stripFishSprite, stripNetSprite } from './catchBarArt';
import { WEATHER_IDS, type WeatherId } from '../core/data/weather';
import { weatherSprite } from './weatherArt';
import { sunSprite, halfSunSprite, moonSprite } from './clockIconArt';
import { signKey, signSprite, type SignLook } from './signArt';
import { FISH_SIZE_CLASSES, fishHugKey, fishHugSprite, fishIconKey, fishIconSprite, fishKey, fishSprite, isHugged } from './fishArt';
import { BAITS } from '../core/data/baits';
import { SPECIES } from '../core/data/fish';
import { LURES } from '../core/data/spinning';
import { LURE_GLINT } from './spinFx';
import { FAR_SHORE_Y, W } from './layout';
import { chestSprite } from './treasureArt';
import { coinSprite, gearSprite, wormSprite, zSprite } from './iconArt';
import { MOMENT_SPRITES } from './momentArt';
import { bottomColor, winterRecipes } from './winterArt';
import { FISH_PORTRAITS, portraitKey } from './fishPortrait';
import { lakeShoreRaster } from './groundArt';
import { Raster } from './raster';
import { PAL } from './palette';
import { sprite, type Sprite } from './pixelGrid';
import { starKey, starRowSprite } from './starArt';
import { shopIconSprite } from './shopIconArt';
import { bowlSprite } from './bowlArt';
import { stonesSprite } from './stonesArt';
import {
  BOBBER,
  BOBBER_UNDER,
  STICK_FLOAT,
  STICK_FLOAT_UNDER,
  LILY_A,
  LILY_B,
  CRATE,
  NOTICE_BOARD,
  POST,
  REED,
} from './sprites';
import { boulderTextureSprite, hutRaster, riverFarBankRaster, riverLandingRaster, riverNearBankRaster, ferryRaster, ferryReflectionRaster, ferrySignRaster, jettyRaster, jettyReflectionRaster, riverFarReflectionRaster, riverRightBankRaster, riverRightReflectionRaster, riverWaterRaster, ropePostRaster } from './riverArt';
import { BOULDER_SIZES, weatheredPostSprite, type BoulderSize } from './riverSprites';
import { holeRaster, warmPatchRaster, pondDockRaster, pondFarRaster, pondIceRaster, pondNearRaster, pondPostRaster, pondReflectionRaster, SNOWMAN, THERMOS } from './pondArt';
import { seaFarRaster, seaNearShoreRaster, seaPierRaster, seaPostRaster, seaReflectionRaster, seaRockSeed, seaRockSprite, seaWaterRaster } from './seaArt';
import { eddySwirlSprite, FEATURE_TEX, GRAVEL_GLINT, gravelRunSprite, LILY_FLOWER, sunkenLogSprite, willowLimbSprite, type FeaturePlacement } from './featureArt';
import { quarryBoulderSeed, quarryBoulderSprite, quarryGateRaster, quarryNearShoreRaster, quarryReflectionRaster, quarryShelfRaster, quarryWallRaster, quarryWaterRaster } from './quarryArt';
import {
  cloudRaster,
  dockRaster,
  farShoreRaster,
  moonRaster,
  paintSky,
  reflectionRaster,
  sunRaster,
  waterRaster,
} from './scenery';

export const TEX = {
  sky: 'sky',
  farShore: 'farShore',
  reflection: ['reflect0', 'reflect1', 'reflect2'],
  water: 'water',
  nearShore: 'nearShore',
  dock: 'dock',
  /** The River bend's placeholder pictures (slice 25a). */
  riverFarBank: 'riverFarBank',
  riverReflection: ['riverReflect0', 'riverReflect1', 'riverReflect2'],
  riverWater: 'riverWater',
  riverNearBank: 'riverNearBank',
  hut: 'hut',
  /** Slice 25b: the weathered ferry landing, its stilts, the rope post and the three boulder sizes. */
  riverLanding: 'riverLanding',
  riverRightBank: 'riverRightBank',
  jetty: 'jetty',
  jettyReflection: 'jettyReflection',
  ferry: 'ferry',
  ferryReflection: 'ferryReflection',
  ferrySign: 'ferrySign',
  riverRightReflection: ['riverRightReflect0', 'riverRightReflect1', 'riverRightReflect2'],
  riverPost: 'riverPost',
  ropePost: 'ropePost',
  /** The Old quarry's pictures (slice 35a). */
  quarryWall: 'quarryWall',
  quarryReflection: ['quarryReflect0', 'quarryReflect1', 'quarryReflect2'],
  quarryWater: 'quarryWater',
  quarryNearShore: 'quarryNearShore',
  quarryShelf: 'quarryShelf',
  caveWall: 'caveWall',
  caveReflection: ['caveReflection0', 'caveReflection1', 'caveReflection2'],
  caveWater: 'caveWater',
  caveFloor: 'caveFloor',
  caveRope: 'caveRope',
  quarryGate: 'quarryGate',
  /** The Sea pier's pictures (slice 51a). */
  // The Frozen pond (slice 60).
  pondFar: 'pond:far',
  pondReflection: ['pond:reflect0', 'pond:reflect1', 'pond:reflect2'],
  pondIce: 'pond:ice',
  pondNear: 'pond:near',
  pondDock: 'pond:dock',
  pondPost: 'pond:post',
  pondHole: 'pond:hole',
  pondPatch: 'pond:patch',
  pondSnowman: 'pond:snowman',
  pondThermos: 'pond:thermos',
  seaFar: 'seaFar',
  seaReflection: ['seaReflect0', 'seaReflect1', 'seaReflect2'],
  seaWater: 'seaWater',
  seaNearShore: 'seaNearShore',
  seaPier: 'seaPier',
  seaPost: 'seaPost',
  clouds: ['cloud0', 'cloud1', 'cloud2'],
  sun: 'sun',
  moon: 'moon',
  bobber: 'bobber',
  bobberUnder: 'bobberUnder',
  stickFloat: 'stickFloat',
  stickFloatUnder: 'stickFloatUnder',
  heart: 'heart',
  lureGlint: 'lureGlint',
  stickCarry: 'stickCarry',
  stickSpin: ['stickSpin0', 'stickSpin1', 'stickSpin2', 'stickSpin3'],
  stickPuff: ['stickPuff0', 'stickPuff1'],
  emptyChair: 'emptyChair',
  emptyChairDeck: 'emptyChairDeck',
  campTent: 'camp:tent',
  campPole: 'camp:pole',
  campBed: 'camp:bed',
  bowl: 'bowl',
  bowlFull: 'bowl:full',
  steam: 'steam',
  lilyA: 'lilyA',
  lilyB: 'lilyB',
  reed: 'reed',
  post: 'post',
  crate: 'crate',
  stones: 'stones',
  board: 'board',
  barFrame: 'barFrame',
  stripFrame: 'stripFrame',
  gear: 'gear',
  worm: 'worm',
  coin: 'coin',
  /** The treasure chest in the fight (slice 53). */
  chestClosed: 'chestClosed',
  chestOpen: 'chestOpen',
  zSmall: 'zSmall',
  zBig: 'zBig',
  /** 9 x 9 icons in front of the clock (slice 22c), and at the ends of the catch strip. */
  clockSun: 'clockSun',
  clockHalf: 'clockHalf',
  clockMoon: 'clockMoon',
  stripFish: 'stripFish',
  stripNet: 'stripNet',
} as const;

/** Texture key of a weather's 9 x 9 icon (slice 23b). */
export const weatherKey = (id: WeatherId): string => `weather-${id}`;

/** Texture key of a bait's 16 x 16 icon (the bottom-bar chip); worms use the plain worm icon. */
export const baitIconKey = (id: string): string => (id === 'worm' ? TEX.worm : `bait:${id}`);
/** A lure's icon for the rig chip (slice 32). */
export const lureIconKey = (id: string): string => `lure:${id}`;

/** The notice-board sign for a look (slice 22c): baked the first time it is needed, then reused. Returns its key. */
export function ensureSignTexture(scene: Phaser.Scene, look: SignLook): string {
  const key = signKey(look);
  addRaster(scene, key, () => Raster.fromSprite(signSprite(look)));
  return key;
}

/** Makes the trophy board texture for a set of mounted fish (once per set) and returns its key. */
export function ensureTrophyBoardTexture(scene: Phaser.Scene, mounted: readonly string[]): string {
  const key = trophyBoardKey(mounted);
  addRaster(scene, key, () => Raster.fromSprite(trophyBoardSprite(mounted)));
  return key;
}

/** Texture key of a river boulder size (slice 25b). */
export const boulderKey = (size: BoulderSize) => `boulder:${size}`;

/** Texture key of a quarry boulder size (slice 35a). */
export const quarryBoulderKey = (size: BoulderSize) => `qboulder:${size}`;

/** Texture key of a beach rock size at the Sea pier (slice 51a). */
export const seaRockKey = (size: BoulderSize) => `sea:rock:${size}`;

/** Texture key of the dock lantern (unlit / lit). */
export const lanternKey = (lit: boolean) => `lantern:${lit ? 'on' : 'off'}`;

/** Texture key of a lake-moment sprite (a key of MOMENT_SPRITES). */
export const momentKey = (name: string) => `moment:${name}`;

/** Uploads a pure Raster as a Phaser canvas texture (once). */
export function addRaster(scene: Phaser.Scene, key: string, make: () => Raster): void {
  if (scene.textures.exists(key)) return;
  const r = make();
  const tex = scene.textures.createCanvas(key, r.width, r.height);
  if (!tex) throw new Error(`could not create texture ${key}`);
  const ctx = tex.getContext();
  ctx.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.width, r.height), 0, 0);
  tex.refresh();
}

/** Bakes the River bend's placeholder scenery (slice 25a); only the river scene needs it. */
export function createRiverTextures(scene: Phaser.Scene): void {
  let bankMemo: Raster | undefined;
  const bank = () => (bankMemo ??= riverFarBankRaster());
  addRaster(scene, TEX.riverFarBank, bank);
  TEX.riverReflection.forEach((key, i) => addRaster(scene, key, () => riverFarReflectionRaster(bank(), i)));
  addRaster(scene, TEX.riverWater, () => riverWaterRaster());
  addRaster(scene, TEX.riverNearBank, () => riverNearBankRaster());
  addRaster(scene, TEX.hut, () => hutRaster());
  addRaster(scene, TEX.riverLanding, () => riverLandingRaster());
  addRaster(scene, TEX.ferry, () => ferryRaster());
  addRaster(scene, TEX.ferryReflection, () => ferryReflectionRaster());
  addRaster(scene, TEX.ferrySign, () => ferrySignRaster());
  addRaster(scene, TEX.jetty, () => jettyRaster());
  addRaster(scene, TEX.jettyReflection, () => jettyReflectionRaster());
  let rightMemo: Raster | undefined;
  const rightBank = () => (rightMemo ??= riverRightBankRaster());
  addRaster(scene, TEX.riverRightBank, rightBank);
  TEX.riverRightReflection.forEach((key, i) => addRaster(scene, key, () => riverRightReflectionRaster(rightBank(), i)));
  addRaster(scene, TEX.riverPost, () => Raster.fromSprite(weatheredPostSprite(POST)));
  addRaster(scene, TEX.ropePost, () => ropePostRaster());
  for (const size of Object.keys(BOULDER_SIZES) as BoulderSize[]) addRaster(scene, boulderKey(size), () => Raster.fromSprite(boulderTextureSprite(size)));
}

/** Bakes the pictures of a place's water features (slice 54): the new sprites once, and the gravel run's patch at the size its box gives. */
export function createFeatureTextures(scene: Phaser.Scene, placements: readonly FeaturePlacement[]): void {
  addRaster(scene, FEATURE_TEX.log, () => Raster.fromSprite(sunkenLogSprite()));
  addRaster(scene, FEATURE_TEX.willow, () => Raster.fromSprite(willowLimbSprite()));
  addRaster(scene, FEATURE_TEX.swirl, () => Raster.fromSprite(eddySwirlSprite()));
  addRaster(scene, FEATURE_TEX.flower, () => Raster.fromSprite(LILY_FLOWER));
  addRaster(scene, FEATURE_TEX.glint, () => Raster.fromSprite(GRAVEL_GLINT));
  for (const p of placements) if (p.gravel) addRaster(scene, p.key, () => Raster.fromSprite(gravelRunSprite(p.gravel!.w, p.gravel!.h)));
}

/** Bakes the Underground lake's pictures (slice 61); it stands on the quarry's rock shelf, the way down. */
export function createCaveTextures(scene: Phaser.Scene): void {
  let memo: Raster | undefined;
  const wall = () => (memo ??= caveWallRaster());
  addRaster(scene, TEX.caveWall, wall);
  TEX.caveReflection.forEach((key, i) => addRaster(scene, key, () => caveReflectionRaster(wall(), i)));
  addRaster(scene, TEX.caveWater, () => caveWaterRaster());
  addRaster(scene, TEX.caveFloor, () => caveFloorRaster());
  addRaster(scene, TEX.caveRope, () => ropeRaster());
  addRaster(scene, TEX.quarryShelf, () => quarryShelfRaster());
}

/** Bakes the Old quarry's scenery (slice 35a); only the quarry scene needs it. */
export function createQuarryTextures(scene: Phaser.Scene): void {
  let wallMemo: Raster | undefined;
  const wall = () => (wallMemo ??= quarryWallRaster());
  addRaster(scene, TEX.quarryWall, wall);
  TEX.quarryReflection.forEach((key, i) => addRaster(scene, key, () => quarryReflectionRaster(wall(), i)));
  addRaster(scene, TEX.quarryWater, () => quarryWaterRaster());
  addRaster(scene, TEX.quarryNearShore, () => quarryNearShoreRaster());
  addRaster(scene, TEX.quarryShelf, () => quarryShelfRaster());
  addRaster(scene, TEX.quarryGate, () => quarryGateRaster());
  for (const size of Object.keys(BOULDER_SIZES) as BoulderSize[]) addRaster(scene, quarryBoulderKey(size), () => Raster.fromSprite(quarryBoulderSprite(size, quarryBoulderSeed(size))));
}

/** Bakes the Frozen pond's scenery (slice 60): the lake frozen over, whatever the date. */
export function createPondTextures(scene: Phaser.Scene): void {
  let farMemo: Raster | undefined;
  const far = () => (farMemo ??= pondFarRaster());
  addRaster(scene, TEX.pondFar, far);
  TEX.pondReflection.forEach((key, i) => addRaster(scene, key, () => pondReflectionRaster(far(), i)));
  addRaster(scene, TEX.pondIce, () => pondIceRaster());
  addRaster(scene, TEX.pondNear, () => pondNearRaster());
  addRaster(scene, TEX.pondDock, () => pondDockRaster());
  addRaster(scene, TEX.pondPost, () => pondPostRaster());
  addRaster(scene, TEX.pondHole, () => holeRaster());
  addRaster(scene, TEX.pondPatch, () => warmPatchRaster());
  addRaster(scene, TEX.pondSnowman, () => Raster.fromSprite(SNOWMAN));
  addRaster(scene, TEX.pondThermos, () => Raster.fromSprite(THERMOS));
}

/** The letterbox colour under the pond's snowy shore. */
export const pondBottomColor = (): number => bottomColor(pondNearRaster());

/** Bakes the Sea pier's scenery (slice 51a); only the sea scene needs it. */
export function createSeaTextures(scene: Phaser.Scene): void {
  let farMemo: Raster | undefined;
  const far = () => (farMemo ??= seaFarRaster());
  addRaster(scene, TEX.seaFar, far);
  TEX.seaReflection.forEach((key, i) => addRaster(scene, key, () => seaReflectionRaster(far(), i)));
  addRaster(scene, TEX.seaWater, () => seaWaterRaster());
  addRaster(scene, TEX.seaNearShore, () => seaNearShoreRaster());
  addRaster(scene, TEX.seaPier, () => seaPierRaster());
  addRaster(scene, TEX.seaPost, () => seaPostRaster());
  for (const size of Object.keys(BOULDER_SIZES) as BoulderSize[]) addRaster(scene, seaRockKey(size), () => Raster.fromSprite(seaRockSprite(size, seaRockSeed(size))));
}

/** The large picture of a special fish, painted when it is first shown; undefined for the other species. */
export function ensurePortrait(scene: Phaser.Scene, id: string): string | undefined {
  const make = FISH_PORTRAITS[id];
  if (!make) return undefined;
  addRaster(scene, portraitKey(id), make);
  return portraitKey(id);
}

/** Bakes every sprite and scenery raster into textures. Call once at scene start. */
export function createTextures(scene: Phaser.Scene): void {
  let shoreMemo: Raster | undefined;
  const shore = () => (shoreMemo ??= farShoreRaster());
  addRaster(scene, TEX.farShore, shore);
  TEX.reflection.forEach((key, i) => addRaster(scene, key, () => reflectionRaster(shore(), i)));
  addRaster(scene, TEX.water, () => waterRaster());
  addRaster(scene, TEX.nearShore, () => lakeShoreRaster(false));
  addRaster(scene, TEX.dock, () => dockRaster());
  addRaster(scene, TEX.clouds[0], () => cloudRaster(38, 12, 3));
  addRaster(scene, TEX.clouds[1], () => cloudRaster(26, 9, 8));
  addRaster(scene, TEX.clouds[2], () => cloudRaster(46, 13, 15));
  addRaster(scene, TEX.sun, () => sunRaster());
  addRaster(scene, TEX.moon, () => moonRaster());
  addRaster(scene, TEX.bobber, () => Raster.fromSprite(BOBBER));
  addRaster(scene, TEX.bobberUnder, () => Raster.fromSprite(BOBBER_UNDER));
  addRaster(scene, TEX.stickFloat, () => Raster.fromSprite(STICK_FLOAT));
  addRaster(scene, TEX.stickFloatUnder, () => Raster.fromSprite(STICK_FLOAT_UNDER));
  addRaster(scene, TEX.gear, () => Raster.fromSprite(gearSprite()));
  addRaster(scene, TEX.worm, () => Raster.fromSprite(wormSprite()));
  addRaster(scene, TEX.coin, () => Raster.fromSprite(coinSprite()));
  addRaster(scene, TEX.chestClosed, () => Raster.fromSprite(chestSprite(false)));
  addRaster(scene, TEX.chestOpen, () => Raster.fromSprite(chestSprite(true)));
  for (const b of BAITS) addRaster(scene, baitIconKey(b.id), () => Raster.fromSprite(shopIconSprite(b.id)!));
  for (const l of LURES) addRaster(scene, lureIconKey(l.id), () => Raster.fromSprite(shopIconSprite(l.id)!));
  addRaster(scene, TEX.zSmall, () => Raster.fromSprite(zSprite(false)));
  addRaster(scene, TEX.zBig, () => Raster.fromSprite(zSprite(true)));
  for (const star of ['bronze', 'silver', 'gold', 'medal'] as const) addRaster(scene, starKey(star), () => Raster.fromSprite(starRowSprite(star)!));
  createCharacterTextures(scene);
  addRaster(scene, TEX.lilyA, () => Raster.fromSprite(LILY_A));
  addRaster(scene, TEX.lilyB, () => Raster.fromSprite(LILY_B));
  addRaster(scene, TEX.reed, () => Raster.fromSprite(REED));
  addRaster(scene, TEX.post, () => Raster.fromSprite(POST));
  addRaster(scene, TEX.crate, () => Raster.fromSprite(CRATE));
  addRaster(scene, TEX.stones, () => Raster.fromSprite(stonesSprite()));
  addRaster(scene, TEX.board, () => Raster.fromSprite(NOTICE_BOARD));
  for (const v of CAR_VARIANTS) addRaster(scene, carKey(v), () => Raster.fromSprite(carSprite(v)));
  for (const lit of [false, true]) addRaster(scene, lanternKey(lit), () => Raster.fromSprite(lanternSprite(lit)));
  for (const [name, s] of Object.entries(MOMENT_SPRITES)) addRaster(scene, momentKey(name), () => Raster.fromSprite(s));
  addRaster(scene, TEX.clockSun, () => Raster.fromSprite(sunSprite()));
  addRaster(scene, TEX.clockHalf, () => Raster.fromSprite(halfSunSprite()));
  addRaster(scene, TEX.clockMoon, () => Raster.fromSprite(moonSprite()));
  for (const id of WEATHER_IDS) addRaster(scene, weatherKey(id), () => Raster.fromSprite(weatherSprite(id)));
  addRaster(scene, TEX.stripFish, () => Raster.fromSprite(stripFishSprite()));
  addRaster(scene, TEX.stripNet, () => Raster.fromSprite(stripNetSprite()));
  addRaster(scene, TEX.barFrame, () => Raster.fromSprite(barFrameSprite(BAR_INNER.w, BAR_INNER.h)));
  addRaster(scene, TEX.stripFrame, () => Raster.fromSprite(barFrameSprite(STRIP_INNER.w, STRIP_INNER.h, 3)));
  addRaster(scene, TEX.sky, () => {
    const sky = new Raster(W, FAR_SHORE_Y);
    paintSky(sky, 0x3f92e0, 0xaadef6);
    return sky;
  });
}

let skyBuffer: Raster | undefined;

/** Repaints the sky gradient into its canvas texture (call when the colours change). */
export function repaintSky(scene: Phaser.Scene, top: number, bottom: number): void {
  const tex = scene.textures.get(TEX.sky) as Phaser.Textures.CanvasTexture;
  // paintSky writes every pixel, so one buffer is reused instead of allocating (and copying) one per repaint.
  skyBuffer ??= new Raster(W, FAR_SHORE_Y);
  const r = skyBuffer;
  paintSky(r, top, bottom);
  tex.getContext().putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), 0, 0);
  tex.refresh();
}

export const pajSitKey = (pose: PajPose, breath: 0 | 1, deck = false) => `paj:${deck ? 'deck:' : ''}${pose}:${breath}`;
/** Camp textures (slice 23e): the campfire's flicker frames and the windsock's strength and flap. */
export const campfireKey = (frame: number) => `camp:fire:${frame}`;
export const grillKey = (frame: number) => `camp:grill:${frame}`;
export const smokerKey = (frame: number) => `camp:smoker:${frame}`;
export const windsockKey = (level: number, flap: 0 | 1) => `camp:sock:${level}:${flap}`;
export const stickGroundKey = (variant: StickVariant) => `stickGround${variant}`;
export const pajWalkKey = (pose: PajWalkPose) => `pajw:${pose}`;
export { dogKey };

/** Alex, Pajkel (seated and walking), the dog, plus the small props. */
/** An image of a person (Alex, Pajkel, his chair) is this big: their pictures are finer than the world's. */
export const PEOPLE_SCALE = 1 / PEOPLE_DENSITY;

/** The picture of a person's texture key. */
function figureSprite(key: string): Sprite {
  if (key === ALEX_HANDS_KEY) return alexShowOffHandsSprite();
  const f = frameOf(key);
  if (f) return f.base;
  const pose = key.replace(/^pajw:/, '') as PajWalkPose;
  if (!PAJ_WALK_POSES.includes(pose)) throw new Error(`no figure for ${key}`);
  return pajkelWalkSprite(pose); // the dance frames: nothing is worn over them
}

/** Draws a person's frame the first time it is asked for (a few ms each, too many to draw them all at the start) and returns its key. */
export function figure(scene: Phaser.Scene, key: string): string {
  if (!scene.textures.exists(key)) {
    addRaster(scene, key, () => Raster.fromSprite(figureSprite(key)));
    smoothFigure(scene, key);
  }
  return key;
}

/** The finer pixels only land on whole screen dots at three dots a game pixel; on a coarser screen they are blended instead of dropped. */
export function smoothFigure(scene: Phaser.Scene, key: string): void {
  if (scene.scale.width < 3 * W) scene.textures.get(key).setFilter(0 /* Phaser.Textures.FilterMode.LINEAR */);
}

function createCharacterTextures(scene: Phaser.Scene): void {
  for (const sp of SPECIES) {
    for (const cls of FISH_SIZE_CLASSES) addRaster(scene, fishKey(sp.id, cls), () => Raster.fromSprite(fishSprite(sp.id, cls)));
    addRaster(scene, fishIconKey(sp.id), () => Raster.fromSprite(fishIconSprite(sp.id)));
    if (isHugged(sp.id)) addRaster(scene, fishHugKey(sp.id), () => Raster.fromSprite(fishHugSprite(sp.id)));
  }
  for (const f of allDogFrames()) addRaster(scene, dogKey(f), () => Raster.fromSprite(dogSprite(f)));
  addRaster(scene, TEX.heart, () => Raster.fromSprite(HEART));
  addRaster(scene, TEX.lureGlint, () => Raster.fromSprite(LURE_GLINT));
  for (let i = 0; i < 4; i++) addRaster(scene, TEX.stickSpin[i], () => Raster.fromSprite(stickSpinSprite(i)));
  for (const f of [0, 1] as const) addRaster(scene, TEX.stickPuff[f], () => Raster.fromSprite(stickPuffSprite(f)));
  addRaster(scene, TEX.emptyChair, () => Raster.fromSprite(emptyChairSprite()));
  addRaster(scene, TEX.emptyChairDeck, () => Raster.fromSprite(emptyChairSprite(true)));
  for (let f = 0; f < CAMPFIRE_FRAMES; f++) addRaster(scene, campfireKey(f), () => Raster.fromSprite(campfireSprite(f)));
  addRaster(scene, TEX.campTent, () => Raster.fromSprite(tentSprite()));
  addRaster(scene, TEX.campPole, () => Raster.fromSprite(lightPoleSprite()));
  addRaster(scene, TEX.campBed, () => Raster.fromSprite(dogBedSprite()));
  addRaster(scene, TEX.bowl, () => Raster.fromSprite(bowlSprite(false)));
  addRaster(scene, TEX.bowlFull, () => Raster.fromSprite(bowlSprite(true)));
  for (let f = 0; f < GRILL_FRAMES; f++) addRaster(scene, grillKey(f), () => Raster.fromSprite(grillSprite(f)));
  for (let f = 0; f < SMOKER_FRAMES; f++) addRaster(scene, smokerKey(f), () => Raster.fromSprite(smokerSprite(f)));
  for (let l = 0; l < WINDSOCK_LEVELS; l++) for (const f of [0, 1] as const) addRaster(scene, windsockKey(l, f), () => Raster.fromSprite(windsockSprite(l, f)));
  addRaster(scene, TEX.steam, () => Raster.fromSprite(sprite('.w\nww\nw.', { w: PAL.white })));
  addRaster(scene, TEX.stickCarry, () => Raster.fromSprite(stickCarrySprite()));
  for (let v = 0; v < STICK_VARIANTS; v++) addRaster(scene, stickGroundKey(v as StickVariant), () => Raster.fromSprite(stickGroundSprite(v as StickVariant)));
}

const RECIPES = winterRecipes();
/** Winter pictures are built once and kept; the summer pixels of a swapped texture are kept to put back. */
const winterCache = new Map<string, Raster>();
const summerPixels = new WeakMap<Phaser.Textures.Texture, ImageData>();

function winterRaster(key: string): Raster {
  let r = winterCache.get(key);
  if (!r) winterCache.set(key, (r = RECIPES[key]()));
  return r;
}

/**
 * The winter look (slice 59): repaints the scenery textures that exist in place (so every image using them follows), or puts the summer pixels back.
 * Call after the place's textures are made, and when the date turns; cheap when nothing changes.
 */
export function applyWinterTextures(scene: Phaser.Scene, on: boolean): void {
  for (const key of Object.keys(RECIPES)) {
    if (!scene.textures.exists(key)) continue;
    const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
    const summer = summerPixels.get(tex);
    if (on === (summer !== undefined)) continue;
    const ctx = tex.getContext();
    if (on) {
      const r = winterRaster(key);
      summerPixels.set(tex, ctx.getImageData(0, 0, tex.width, tex.height));
      ctx.clearRect(0, 0, tex.width, tex.height);
      ctx.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.width, r.height), 0, 0);
    } else {
      ctx.clearRect(0, 0, tex.width, tex.height);
      ctx.putImageData(summer!, 0, 0);
      summerPixels.delete(tex);
    }
    tex.refresh();
  }
}

/** The colour of the snowy ground along the bottom edge of a place (for the letterbox band under the game). */
export const winterBottomColor = (nearShoreKey: string): number => bottomColor(winterRaster(nearShoreKey));
