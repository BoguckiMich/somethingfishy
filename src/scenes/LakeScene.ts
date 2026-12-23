import Phaser from 'phaser';
import { CAVE_ID, FIRSTBORN, GLOW_PICK } from '../core/data/cave';
import { CAVE_SEEN, caveKnown, caveOpen, firstbornSpent, glowPickState, pickGlow, spendFirstborn } from '../core/cave';
import { GLOW_CLUSTER, ROPE, WALL_H } from '../art/caveArt';
import { createCaveTextures } from '../art/textures';
import { showCaveCard } from '../ui/caveCard';
import { CampMushroom, CaveView } from './CaveView';
import { RING_PLACE } from './QuarryView';
import { DerbyController } from './DerbyController';
import { pageParams } from '../urlParams';
import { Z } from './layers';
import { devPlayerSteps, devQuestSteps, parseDevFlags, type DevFlags } from './devFlags';
import { multiply, pixelEllipse } from './fxMath';
import { CampView, POST_BASES, type CampFrame, type Firefly } from './CampView';
import { GLINT_N, WeatherView, type Sparkle, type UnderWaterHook, type WeatherFrame } from './WeatherView';
import { hourLocal, todayLocal } from '../localDate';
import { boxAvailable, dailyOf, openBox, tierFor } from '../core/daily/daily';
import { showBaitBoxCard } from '../ui/baitBoxCard';
import { showAdventCard } from '../ui/adventCard';
import { showWardrobeCard } from '../ui/wardrobeCard';
import { OutfitView } from './OutfitView';
import { PartyView } from './PartyView';
import { XmasWorld } from './XmasWorld';
import { crossedNewYear, inSeason, inWinter, isChristmasEve, isNewYearsEve } from '../core/christmas/season';
import { calendarUp, openDoor } from '../core/christmas/advent';
import { birthdayDue, fireworksDue, markBirthday, markFireworks, type FireworksKind } from '../core/christmas/moments';
import { giveItem, setWorn } from '../core/christmas/state';
import { PENDANT_ID } from '../core/christmas/items';
import { openRigPicker } from '../ui/baitPicker';
import { showQuestPanel, type NoticeTab } from '../ui/questPanel';
import { capLineDue, markCapSaid, storyCompass, type CompassRow } from '../core/story/compass';
import { showChecklistPanel, showRoadFixedCard } from '../ui/checklistPanel';
import { allDone as checklistAllDone, bundleTotal, checklistRewardText, doneCount as checklistDone, fittingSlots, totalOf } from '../core/checklist/checklist';
import { showBottleCard, showChapterCard, showStoryCard } from '../ui/bottleCard';
import { showFossilCard } from '../ui/fossilCard';
import { FOSSIL_TOTAL, STORY_FOSSIL_ID, catchFindsFossil, findFossil, fossilTabVisible, fossilsOf } from '../core/fossils';
import { FOSSIL_LINES, ROCK_FIND_LINES } from '../core/data/pajkelLines';
import { StoryView } from './StoryView';
import { CHAPTERS, E1_BEAT, FINALE_CARD, FINALE_GIFT, FERRYMAN_BEAT, IRONJAW_BEAT, OTHER_ANGLER_BEAT, PALE_BEAT, STORY_TUNING, type ChapterDef } from '../core/data/story';
import { absMinute, armFinale, epilogueDue, finaleMode, finaleSeen, inFinaleDawn, markEpilogueSeen, markMorningSaid, morningLineDue, storyFactReplacement, blinkIsNight, blinkLines, eyeLines, recordQuarryCatch, recordQuarryVisit, rollQuarryGlint, storyFactsFor, chapterById, chaptersOf, chapterWaits, q7Lines, lineText, ferrymanBeatDue, ironjawBeatDue, otherAnglerBeatDue, markFerrymanSeen, markIronjawSeen, markOtherAnglerSeen, markPaleSeen, markSecondBlink, markSeen, secondBlinkDue, nextLine, paleBeatDue, queueLines, recordMilestones, recordRiverCatch, recordRiverVisit, recordSeaCatch, recordSeaVisit, seaChecklistDone, storyMilestones, storyOf, todaysChapter, isNightVisit, withFlag } from '../core/story/story';
import { FINALE, pendantGlinting } from '../core/finale';
import { FinaleView } from './FinaleView';
import { scaleSprite } from '../art/finaleArt';
import { spriteCanvas } from '../ui/spriteCanvas';
import { boatNote, claimBoat, claimStar, inHourWindow, momentClockRunning, newScheduler, nudgeForLowTide, openBottle, pickMoment, tickScheduler, type Scheduler } from '../core/moments/moments';
import { type MomentKind, type RockFind } from '../core/data/moments';
import { findRockPool } from '../core/rockPools';
import { MomentsView } from './MomentsView';
import { applyCatchToPlayer, claimableCount, doneCount, questsOf, retargetQuests, rodReach, rewardText, syncQuests } from '../core/quests/quests';
import { applyWeeklyCatch, syncWeekly, weeklyClaimable } from '../core/quests/weekly';
import type { ZoneId } from '../core/location';
import { sound } from '../audio/sound';
import { biteFx, nibbleFx, nightTip, tipFlash } from '../art/biteFx';
import { cssColor, dayLook, lerpColor, letterboxBands, moonArc, sunArc, type DayLook } from '../art/dayCycle';
import {
  BOBBER_X,
  distanceToY,
  DOCK,
  FAR_SHORE_TOP,
  FAR_SHORE_Y,
  NEAR_SHORE_TOP,
  ROD_TIP,
  SHORE_Y,
  W,
} from '../art/layout';
import { PAL } from '../art/palette';
import { FONT, FS, textPad } from '../font';
import { applyCameraZoom, renderScale, sharpenTexts } from '../renderScale';
import { drawFrame } from './frameDraw';
import { mulberry32 } from '../art/raster';
import { ALEX_FEET_Y, ALEX_HANDS_KEY, DOG_SIZE, ALEX_HAND, SHOW_OFF_FISH_ANCHOR, alexCrankKey, alexKey, alexShowOffKey } from '../art/characters';
import { crankFrame, lureScreenPos } from '../art/spinFx';
import { lookEvent, newLook, tickLook, type LookDir, type LookState } from './anglerLook';
import { fishHugKey, fishKey, fishSizeClass, isHugged } from '../art/fishArt';
import { applyWinterTextures, boulderKey, createFeatureTextures, createQuarryTextures, createRiverTextures, createPondTextures, createSeaTextures, pondBottomColor, createTextures, ensureSignTexture, repaintSky, TEX, weatherKey, winterBottomColor } from '../art/textures';
import { SIGN_GLINT, SIGN_SIZE, signNoteCenter, signSlots, type SignLook } from '../art/signArt';
import { activeGlints, allSeen, GLINTS, glintPhase, isSeen, markCast, markSeen as markHintSeen, markSpinCast, spinCastCount, pickTip, signAction, TIP_TUNING, type Glint, type Tip } from '../core/tips';
import { CAR_PARTS, CAR_SIZE, carKey } from '../art/carArt';
import { napCooldownLeftMs, crossedCompanionBedtime, crossedWarning, inCarWindow, inSleepWindow, inWarnHour, loadClock, morningClock, napWakeClock, wakeGreeting, warningLines, type NapOption } from '../core/bedtime';
import { fadeView, newSleepFade, tickSleepFade, type SleepFade } from '../core/sleepFade';
import { showMapPanel } from '../ui/mapPanel';
import { canOpenMap, napAvailable, openPlaceIds } from '../core/carMap';
import { showNapCard } from '../ui/napCard';
import { showDanceOffer, showDancePick } from '../ui/danceCard';
import { beginDance, danceAllowed, hasDanceKit } from '../core/dance';
import { DANCE_TIMING } from '../core/data/dance';
import { weatherInEffect } from '../core/weatherSpell';
import { DanceView } from './DanceView';
import { aimCastX, castDistance, chargePower } from '../core/casting';
import { featurePlacements } from '../art/featureArt';
import { QUARRY_GEAR, glassesOn } from '../core/quarryGear';
import { SEA_GEAR, canDig, lowTideCycle } from '../core/seaGear';
import { forceShadows, lureShadow, newShadows, releaseShadow, shadowField, sightAt, lureRadius, spookShadow, takeShadow, tickShadows, weatherClarity, castable, type Shadow, type ShadowEnv, type ShadowField } from '../core/shadows';
import { ShadowView } from './ShadowView';
import { advanceClock, formatClock, NEW_GAME_CLOCK, timeOfDay, type GameClock } from '../core/clock';
import { CATCH_BAR_TUNING, type FishProfile } from '../core/catchBar';
import { beginFight, holdFight, type CatchStyle } from '../core/fight';
import { LINE_FIGHT_TUNING } from '../core/data/lineFight';
import { inGold, leanOfThumb, lineGearOf, surgeLevel, warnLevel } from '../core/lineFight';
import { isLegendary, isTrophy, isUnique, speciesById, SPECIES, COUNTED_SPECIES } from '../core/data/fish';
import { BOAT_NOTE, HINT_GAP_MS, PAJKEL_HINT_FISH, PAJKEL_HINT_LINES, RARE_TUNING, TROPHY_BAIT_LINE, TROPHY_NOW_LINES, TROPHY_SHORT, TROPHY_TEXT } from '../core/data/rare';
import { addTrophy, boardIds, boardShows, trophyBaitMiss, trophyWindowNow } from '../core/rare';
import { showTrophyCard } from '../ui/trophyCard';
import { ensureTrophyBoardTexture } from '../art/textures';
import { collectDone, dishName, gameMinute, isCooking, jobsOf, methodsOwned, recipesFound, type CookEvent } from '../core/cooking';
import { BOWL_SIZE } from '../art/bowlArt';
import { checkFeed, feedDog, fedToday } from '../core/feeding';
import { shoreHitBoxes } from '../art/hitBoxes';
import { catchJingle } from '../core/catchSound';
import { hasCamp } from '../core/camp';
import { gardenCalls } from '../core/garden';
import { GH_TEX, createGlasshouseHudTexture } from '../art/glasshouseTextures';
import { HUD_BUTTON } from '../art/glasshouseLayout';
import { GLASSHOUSE_SCENE, type GlasshouseLink } from './GlasshouseScene';
import { FERRYMAN, IRONJAW, LANTERN_WINDOW, NOON_WINDOW, OTHER_ANGLER, PALE_ONE } from '../core/data/legendary';
import { eerieLevel, eerieLook, ferryCreak, ferryWindowOpen, lanternWindowOpen, noonWindowOpen, type FerryCreak } from '../core/eerie';
import { slipsAway } from '../core/legendary';
import { isSidePlace, ALL_LOCATIONS, OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER, locationById } from '../core/data/locations';
import { zoneAt, type Location, type Spots } from '../core/location';
import { TRAVEL_MINUTES, canTravel, locationOf, withPlace } from '../core/place';
import { showRoadCard, type RoadCardHandle } from '../ui/roadCard';
import { QuarryView } from './QuarryView';
import { SeaView, type SeaFrame } from './SeaView';
import { DIG_SPOT, onSeaWater } from '../art/seaArt';
import { heldTide, tideAt, type Tide, type TideState } from '../core/tide';
import { onQuarryWater, WALL_TOP } from '../art/quarryArt';
import { bandBendY, EDDY_X, onOpenWater, FERRY, FERRY_SIGN_FEET, HUT_FEET, JETTY, jettyBox, HUT_SIZE, RIGHT_BANK, RIVER_ROCKS, ROPE_POST_POS } from '../art/riverArt';
import { STREAK_RAIN_BOOST } from '../art/riverFx';
import { setHandoff, takeHandoff } from './travelHandoff';
import { RODS } from '../core/data/rods';
import type { GameEvent } from '../core/events';
import { fightProfile, formatCatchSize, rollHookedFish, weightG, type HookedFish } from '../core/fish';
import {
  addCatch,
  applyEvent,
  activeRig,
  addBait,
  canCast,
  chosenBait,
  chosenLure,
  effectiveBarGear,
  equippedRod,
  freeWormsIfStuck,
  hasNightKit,
  hasSpinRod,
  lureReturnsOf,
  nightKitForSale,
  totalBait,
  newPlayer,
  releasePending,
  riverGearOf,
  quarryGearOf,
  seaGearOf,
  digLugworms,
  takeLureReturn,
  toBagFish,
  type BagFish,
  type PlayerState,
} from '../core/inventory';
import { FIGHT_TUNING, INITIAL_STATE, gearOfFight, step, type FishingInput, type FishingState, type SessionContext } from '../core/fishingSession';
import type { SoundSettings } from '../core/soundSettings';
import { clearProfile, DEFAULT_PROFILE, loadProfile, normalizeProfile, saveProfile, type Profile } from '../core/profile';
import { fillText, language, setTextContext, tr, trList } from '../i18n';
import { buildTextContext } from '../i18n/places';
import { cheapestSwappable, swapForCheapestOrdinary } from '../core/keepers';
import { showBagFullCard } from '../ui/bagFullCard';
import { showBagWarnCard } from '../ui/bagWarnCard';
import { ackBagWarning, bagSlotsOf, newBagWarning, nextBag, shouldWarnAtCast, syncBagWarning, type BagWarning } from '../core/bags';
import { showOffGuardMs } from '../core/showOffGuard';
import { openBagPanel, openShopPanel } from '../ui/bagShop';
import { openLogPanel, type LogTab } from '../ui/logPanel';
import { PhotoButton } from './PhotoButton';
import { addPhoto, isAutoPhoto, removePhoto, takePhoto } from '../core/album';
import { openSoundBoard } from '../ui/soundBoard';
import { masteryGain, recordCatch, speciesCaught, type CatchOutcome, type LogNow } from '../core/fishLog';
import { backupSave, clearSave, loadSave, startOver, writeSave, type SaveData } from '../core/save';
import { encodeSaveCode } from '../core/saveCode';
import { showNameOverlay } from '../ui/nameOverlay';
import { openSettingsPanel } from '../ui/settingsPanel';
import type { PanelHandle } from '../ui/panel';
import { BAR_TOP, BottomBar, LUCKY_PIP, baitChipRect } from './BottomBar';
import { BRING_GAP_MS, baitCueText, baitRunOutToast, lureLostToasts, nextBringAt, rigChipView } from './RigChip';
import { SpinView } from './SpinView';
import { SPIN_ROD, lureById } from '../core/data/spinning';
import { baitById } from '../core/data/baits';
import { CatchBarView } from './CatchBarView';
import { PondView } from './PondView';
import type { JigState } from '../core/iceFishing';
import { FROSTJAW, POND_ID, depthBandOf } from '../core/data/ice';
import { POND_SEEN, buyIceDrill, pondSeason, pondStatus, wakeFromPond, type PondStatus } from '../core/pond';
import { holePos } from '../art/pondArt';
import { coverKindOf, depthLeft, fishScreenPos, LineFightView, type FightAnchor } from './LineFightView';
import { driftPos, fightEveryMul } from '../core/current';
import { inDockBed, bowlHasFood, bringRequest, treatInBowl, feedRequest, carVariant, chairEmpty, companionEvent, companionPress, fetchStickNow, pebbleLanded, pebblesAllowed, pebbleRequest, stickAt, takePebbleRelease, trophyCheer, dogVisible, isInCar, pajVisible, pickLine, startBedtime, startInCar, startNap, startNapNow, startPlayNow, steamShows, tickCompanions, wakeUp } from './companions/behaviour';
import { BEDTIME_LINES, GOLD_LINES, MEDAL_LINES, RECORD_LINES, SKIP_RECORD_LINES, SNOW_LINES, weatherLinesFor } from '../core/data/pajkelLines';
import { noteSkips, skipText, throwFor, type FlickSample } from '../core/skipping';
import { pebbleRoute } from './pebbleRoute';
import { PajkelChat, type ChatSceneInputs } from './PajkelChat';
import type { DogMood, WelcomeKind } from '../core/pajkelChat';
import { ensureCraving, openCraving } from '../core/craving';
import { LUCKY_TOAST } from './luckyStoneDev';
import { luckyBarGear, luckyChargesOf, spendLucky } from '../core/luckyStone';
import { chestsOf, openChest, planTreasure, type Loot } from '../core/treasure';
import { TREASURE_SEEN_ID } from '../core/data/treasure';
import { showTreasureCard } from '../ui/treasureCard';
import { finishFetchRound } from '../core/sticks';
import { MorningFindView } from './MorningFindView';
import { STONES_SIZE } from '../art/stonesArt';
import { WEATHER_IDS, WEATHER_LOOK, type WeatherId } from '../core/data/weather';
import { weatherEffects, weatherFlipAllowed, weatherHourKey, weatherLineDue, type WeatherEffects } from '../core/daily/weather';
import { weatherLook } from '../art/weatherArt';
import { fishOfTheDay } from '../core/daily/fotd';
import { isGoldOrBetter, lengthForStar, tierFor as catchTierFor, type Tier } from '../core/data/stars';
import { starKey } from '../art/starArt';
import { CompanionView } from './companions/CompanionView';
import { HAPTICS, setHapticsEnabled, vibrate } from './haptics';
import { gearOpenedBy } from '../core/gearGates';
import { objectPressOutcome, type ShoreObject } from '../core/tapHold';
import { enqueueToast, nextToast } from '../core/toastQueue';

const NIBBLE_ANIM_MS = 260;
/** The lugworm dig (slice 51e): how long the spade goes in and out. */
const DIG_MS = 1600;
const TOAST_MS = 1800;
/** How long the 01:00 bedtime warning stays up. */
const WARN_MS = 5000;
/** The show-off of a first-of-its-kind catch stays up longer (tap works after the usual guard). */
const NEW_SPECIES_SHOW_OFF_MS = 8000;
const RIPPLE_MS = 1200;
/** Where the hugged fish's head end sits on Alex's sprite (her chest), and how far the hug leans to her side (sprite px). */
const HUG_HEAD_Y = 23;
const HUG_DX = 0;
/** How long the "it slips away" line stays where the hint speaks. */
const SLIP_NOTE_MS = 4500;
const SLIP_NOTE = 'It slips back into the dark water…';
/** Time constant (ms) of the eerie look easing in and out. */
const EERIE_EASE_MS = 700;
/** The clock is saved this often (real ms of play) besides every player change. */
const CLOCK_SAVE_MS = 10_000;

const TEXT = '#fff6e4';
const ALERT = '#ffd35a';

/** Pajkel's first-shadow line waits this long after the scene opens, so the arrival lines are not replaced (slice 35c). */
const SHADOW_LINE_AFTER_MS = 9000;

/** She stands near the dock's far end, feet on the planks. */
/** Catch screen text stack (game px): title, size line, badge, note; the note's bottom must stay above Alex's head. */
const CATCH_TITLE_Y = 206;
const CATCH_SUB_Y = 234;
const CATCH_BADGE_Y = 258;
const CATCH_NOTE_Y = 274;
const CATCH_FOTD_Y = 182;
/** The perfect-catch line goes this far above the fish-of-the-day line when both show. */
const CATCH_PERFECT_GAP = 24;
const FOTD_TEXT = '#8fe3b0';
const CATCH_TEXT_LIMIT = 324;
/** Pajkel's speech bubble over his head starts at about y 300 during the show-off (31 px per line, 2 lines for a long one): the stack must end above it. */
const CATCH_BUBBLE_TOP = 298;
/** Room the "Fits the checklist!" tag takes under the size line (slice 22b). */
const CATCH_FITS_GAP = 26;
/** The first few line fights of a session show the "Hold to reel" hint. */
const LINE_HINT_FIGHTS = 3;
/** A white line vanishes on snow (slice 60): a blue-grey one over the pond. */
const ICE_LINE_TONE = 0x4a5a78;
/** Underground (slice 61): one dim, cool look at every hour, no sky, and the clock labels stay as they are. */
const CAVE_LOOK: DayLook = { skyTop: 0x05070d, skyBottom: 0x0c1220, waterTint: 0xffffff, worldTint: 0xa8acd0, cloudTint: 0x000000, starAlpha: 0, sunAlpha: 0, moonAlpha: 0, fireflyAlpha: 0 };
const CAVE_GROUND = 0x141b2c;
/** Minutes on the game clock for the way down or back up. */
const CAVE_TRAVEL_MINUTES = 10;
const ALEX_POS = { x: 192, y: DOCK.y + 28 - ALEX_FEET_Y };
const ROD_HAND = { x: ALEX_POS.x + ALEX_HAND.x, y: ALEX_POS.y + ALEX_HAND.y };
/**
 * The notice-board sign (slice 22c, 1.5x bigger in 22d): right of the dock on the grass, feet on the shore line. Its
 * sprite (36 x 38) ends at y 498 and the fetch lawn (PLAY_AREA, y 500-554) starts below it, so the two never overlap;
 * the 56 x 56 tap area is just above the lawn too (y 444-500), right of the dock (x 116-244) and the crate's tap area.
 */
/** A 9 x 9 sun, half sun or moon in front of the clock (slice 22c), and how big it is drawn. */
const CLOCK_ICON_SCALE = 2;
const QUEST_CUE_MS = 1800;
/** The crate from the bait shop: feet position on the dock, and a finger-sized (44 x 44) tap area around it. */
/** How often the device date is re-read (a game left open past midnight gets the new crate). */
const DATE_CHECK_MS = 5000;
/** The weather crossfade when the real hour flips (rain, fog, grey, wind). */
const WEATHER_FADE_MS = 10000;
/**
 * The car (slice 16): its front quarter peeks in from the LEFT screen edge, on the grass between the
 * bushes and the bottom bar. Why there: the dock, the crate, the fetch area (x 112-320) and the right
 * edge (bushes, the throw targets) are all busy, the HUD is at the top and the bar starts at y 602,
 * while the lower left is only grass and a bush. Its wheels touch down at y 546, clear of the hint line
 * (y 567-600) and the bar (y 602+).
 */
/**
 * The trophy board (slice 23d): on the grass above the car at the left, left of the dock (x 116+), clear of the car (y 500+) and of the
 * fetch lawn (PLAY_AREA x 100+, y 500+). Its feet are at the bottom middle; the tap area is a little bigger than the 40 x 34 sprite.
 */
/** Where the camp items stand (slice 23e): the spots and the reasons are in art/campLayout.ts. */
/** The glasshouse button (slice 47): top right, a 44 x 44 finger target (art/glasshouseLayout.ts); it is drawn like the bottom bar's buttons. */
const GLASS_BTN = HUD_BUTTON;
/** A "Zzz..." from the car lasts this long. */
const ZZZ_MS = 1500;

/** Real ms of calm play before today's chapter shows up (60-90 s). */
function rollStoryDelay(): number {
  return STORY_TUNING.delayMs.min + Math.random() * (STORY_TUNING.delayMs.max - STORY_TUNING.delayMs.min);
}

/** The tap areas of a place's shore things (the boxes are pure, in art/hitBoxes.ts). */
function hitRects(sp: Spots): { car: Phaser.Geom.Rectangle; sign: Phaser.Geom.Rectangle; crate: Phaser.Geom.Rectangle; trophy: Phaser.Geom.Rectangle; stones: Phaser.Geom.Rectangle | null; bed: Phaser.Geom.Rectangle; bowl: Phaser.Geom.Rectangle } {
  const rect = (b: { x: number; y: number; w: number; h: number }) => new Phaser.Geom.Rectangle(b.x, b.y, b.w, b.h);
  const b = shoreHitBoxes(sp);
  return { car: rect(b.car), sign: rect(b.sign), crate: rect(b.crate), trophy: rect(b.trophy), stones: b.stones ? rect(b.stones) : null, bed: rect(b.bed), bowl: rect(b.bowl) };
}

/** A pebble in the air (slice 26, route 26b): its skips, the touch-down points on the water (from `pebbleRoute`), where it starts, how long it has flown and how many touch-downs are done. */
interface PebbleFlight {
  skips: number;
  route: { x: number; y: number }[];
  from: { x: number; y: number };
  age: number;
  hit: number;
}

/** Where a pebble leaves Pajkel's hand when no throw made it (the ?debug=pebbles picture): at the stones, hand out, facing the water. */
const DEBUG_PEBBLE_FROM = { x: 67, y: 457 };

/** Driving off takes this long (the car leaves the left edge), the screen then goes dark; the arrival is the same in reverse. */
const DRIVE_OFF_MS = 1000;
const DRIVE_COVER_FROM_MS = 600;
const ARRIVE_MS = 1100;
const ARRIVE_CLEAR_MS = 800;

/** Lake screen: the angler on the dock, casting a float into the lake. */
const ALL_MILESTONES: Record<string, boolean> = Object.fromEntries(Object.values(CHAPTERS).flat().map((c) => [c.id, true]));

export class LakeScene extends Phaser.Scene {
  private state: FishingState = INITIAL_STATE;
  /** The place she is at (slice 25a): zones, fish, spots, background; set by applyPlace before the scenery is built. */
  private loc: Location = QUIET_LAKE;
  private hits = hitRects(QUIET_LAKE.spots);
  /** Horizontal offset of the car while it drives off or arrives (0 = parked). */
  private carDx = 0;
  /** A drive in progress (slice 25a): the car leaving, then the road card; the scene is rebuilt for the new place after it. */
  private travel: { to: string; ageMs: number; card: RoadCardHandle | null } | null = null;
  /** After a drive: ms since arriving (the car rolls in from the left, the screen clears); null = not arriving. */
  private arriveMs: number | null = null;
  /** The road card that covers the screen until this scene has drawn its first frame. */
  private coverCard: RoadCardHandle | undefined;
  /** Dev flag ?travel=1: the River bend is open on the map whatever the checklist says. */
  private travelAny = false;
  /** The scene's pictures for the place's background (lake or river placeholder). */
  private bg: { farShore: string; reflection: readonly string[]; water: string; nearShore: string } = { farShore: TEX.farShore, reflection: TEX.reflection, water: TEX.water, nearShore: TEX.nearShore };
  /** Coins, worms, bag, rod and log: one plain object, saved on every change via setPlayer. */
  private player: PlayerState = newPlayer();
  private ctx: SessionContext = {
    location: QUIET_LAKE,
    rod: RODS[0],
    barGear: RODS[0].barGear,
    rng: Math.random,
    timeOfDay: () => timeOfDay(this.clock.minute),
    minute: () => this.clock.minute,
    canCast: () => canCast(this.player),
    baitId: () => chosenBait(this.player),
    rig: () => (this.loc.cave ? 'float' : activeRig(this.player)),
    firstbornSpent: () => firstbornSpent(this.player, this.clock),
    lureId: () => chosenLure(this.player),
    fotdId: () => this.fotdId(),
    weatherFx: () => this.weatherNow(),
    flow: () => this.riverFlowRate() * this.devFlow,
    riverGear: () => riverGearOf(this.player),
    quarryGear: () => quarryGearOf(this.player),
    seaGear: () => seaGearOf(this.player),
    tide: () => (this.loc.id === SEA_PIER.id ? this.tideNow().state : undefined),
    catchStyle: () => this.catchStyleNow(),
    plainLine: () => this.flags.plainLine,
    lucky: () => luckyChargesOf(this.player) > 0,
    sight: (x, distanceM) => sightAt(this.shadows, x, distanceToY(distanceM), lureRadius(this.glassesOn())),
  };
  /** A DOM panel (bag, shop) or the bag-full card is open: the lake waits. */
  private panel: PanelHandle | null = null;
  private bottomBar!: BottomBar;
  private coinLabel!: Phaser.GameObjects.Text;
  private coinIcon!: Phaser.GameObjects.Image;
  /** The glasshouse button's icon (slice 47). */
  private glassIcon!: Phaser.GameObjects.Image;
  /** The sun, half sun or moon in front of the clock (slice 22c). */
  private clockIcon!: Phaser.GameObjects.Image;
  /** Today's weather (slice 23b): its icon next to the clock, the rain/wind overlay and the fog. */
  private weatherIcon!: Phaser.GameObjects.Image;
  /** Dev flag ?weather=: that weather for the whole session (null = by the real hour). */
  private weatherOverride: WeatherId | null = null;
  /** The weather in force (hourly, decided 2026-11-24) and the real hour it belongs to (`YYYY-MM-DD-HH`). */
  private weatherCur: WeatherId | undefined;
  /** The Underground lake's life (slice 61); only there. */
  private caveView?: CaveView;
  /** The Firstborn's keepsake at the Quiet Lake camp (slice 61). */
  private campMushroom?: CampMushroom;
  /** On the way down or back up: the card covers the screen and nothing is pressed. */
  private descending = false;
  private firstbornCardPending = false;
  private echoInMs = 20_000;
  private weatherKey: string | undefined;
  /** During a crossfade: the weather leaving, and how far the new one has come in (1 = done). */
  private weatherFrom: WeatherId | undefined;
  private weatherBlend = 1;
  /** A new real hour (or the dev flip) waiting for Alex to be idle or waiting. */
  private weatherWant: { key: string | undefined; id: WeatherId | undefined } | null = null;
  /** Dev flag ?weatherflip=<sec>: force a flip to a different weather after that many seconds (once). */
  private weatherFlipMs = -1;
  /** The weather dance (slice 46) while it runs: the weather it ends with and whether that was handed to the crossfade yet. */
  private dance: { weather: WeatherId; flipped: boolean } | null = null;
  /** The glasshouse button was tapped with the line out (fix 2026-12-08): she reels in and it opens as soon as she is idle. */
  private glassPending = false;
  private danceView!: DanceView;
  /** Dev flag ?debug=dance=<weather>: start that dance this many ms from now. */
  private debugDanceIn: { ms: number; weather: WeatherId } | null = null;
  /** The first-launch name card is up: Pajkel keeps his weather line for after it. */
  private nameCardOpen = false;
  private wormCue!: Phaser.GameObjects.Text;
  private wormCueAge = Infinity;
  private clock: GameClock = NEW_GAME_CLOCK;
  /** Dev flags in the URL: nothing is loaded or saved (see isSandbox). */
  private sandbox = false;
  /** The URL dev flags, parsed once when the scene opens (devFlags.ts). */
  private flags!: DevFlags;
  /** Dev flag ?milestones=all: every story milestone counts as met (sandboxed). */
  private milestonesAll = false;
  /** The last write to storage failed (the settings panel says so). */
  private saveFailed = false;
  private sinceClockSave = 0;
  private devTag!: Phaser.GameObjects.Text;

  // Scenery images (tinted by the day cycle).
  private sunImg!: Phaser.GameObjects.Image;
  private moonImg!: Phaser.GameObjects.Image;
  private cloudImgs: { img: Phaser.GameObjects.Image; y: number; speed: number; x: number }[] = [];
  private waterImg!: Phaser.GameObjects.Image;
  private reflectionImg!: Phaser.GameObjects.Image;
  private worldImgs: Phaser.GameObjects.Image[] = [];
  private alexImg!: Phaser.GameObjects.Image;
  private look: LookState = newLook(Math.random);
  /** Dev-only ?debug=look=left|right: freeze her gaze for screenshots. */
  private lookOverride: LookDir | null = null;
  private companions!: CompanionView;
  /** Slice 48: the Christmas clothes, the season's world (snow, tree, lights) and the party (cake, fireworks). */
  private outfit!: OutfitView;
  private xmasWorld!: XmasWorld;
  private party!: PartyView;
  /** The date the scene saw last (to spot the real midnight of New Year's Eve while it stays open). */
  private xmasPrevDate: string | null = null;
  private xmasCalmMs = 0;
  private xmasGreeted = false;
  private fireworksWant: FireworksKind | null = null;
  /** Dev: ?debug=birthday=alex|pajkel / fireworks start once the scene is calm. */
  private xmasForce: DevFlags['xmasDebug'] = null;
  private profile: Profile = DEFAULT_PROFILE;
  private hintColor = '';
  private tags: { text: Phaser.GameObjects.Text; age: number }[] = [];
  private swallowUp = false;
  /** Today's date on the device (YYYY-MM-DD), re-read every few seconds. */
  private today = todayLocal();
  /** The real hour on the device (0-23), re-read with the date. */
  private hourNow = hourLocal();
  private derby!: DerbyController;
  private sinceDateCheck = 0;
  /** Number of finished quests last time we looked: a rise means "Quest done!" once back at idle. */
  private seenDone = 0;
  private questCue!: Phaser.GameObjects.Text;
  private questCueAge = Infinity;
  /** The notice-board sign on the shore and the twinkles of the things not tapped yet (slice 22c). */
  private signImg!: Phaser.GameObjects.Image;
  /** The trophy board (slice 23d) and the key of the texture it shows now ('' = not shown). */
  private trophyImg!: Phaser.GameObjects.Image;
  private trophyKey = '';
  /** Real ms until Pajkel next says a rare-fish hint while idle (-1 = not set yet). */
  private hintLineMs = -1;
  /** Dev flag ?rare=<id>: the next landed cast bites that trophy (once). */
  private rareDev: string | null = null;
  /** What the last catch did on the trophy board: not a trophy, first, bigger than the mounted one, or no bigger. */
  private catchTrophy: 'none' | 'first' | 'better' | 'same' = 'none';
  private glintFx!: Phaser.GameObjects.Graphics;
  /** The idle hint (slice 22c): which line is up, how long it has been, and whether a one-off line has had its turn. */
  private tip: Tip | null = null;
  private tipAge = 0;
  /** The open quest panel, so a day change can refresh it. */
  private questPanel: PanelHandle | null = null;
  /** Lake moments (slice 14): the next-one timer, the one on screen, and the dev spawn flag. */
  private moments!: MomentsView;
  private momentGap: Scheduler = newScheduler(Math.random);
  private lastMoment: MomentKind | null = null;
  /** The tide was low last frame (the sea's moment gap is cut when it turns low). */
  private wasLowTide = false;
  private debugMoment: { kind: MomentKind; inMs: number } | null = null;
  /** Story chapters (slice 21): the pictures, the chapter being told, the delivery timer and the line queue clock. */
  private story!: StoryView;
  private storyOn = true;
  /** Dev flag ?journal=all: the road counts as fixed for the Story tab. */
  private journalAll = false;
  private storyRun: { chapter: ChapterDef; night: boolean; preMs: number; bonus?: 'blink' } | null = null;
  /** Ms until the second-chance night blink starts (-1: its conditions do not hold now). */
  private secondBlinkMs = -1;
  private storyTimerMs = rollStoryDelay();
  /** The trophy window Pajkel last nudged about (day, time of day, weather hour, species), so he says it once per window. */
  private trophyNudgeKey = '';
  /** ... and the window + wrong bait he last named the right bait for. */
  private trophyBaitKey = '';
  /** The due chapter is holding its timer (the night blink before Pajkel is in the car). */
  private storyWaiting = false;
  private storyLineMs = 0;
  /** The chapter whose card was already shown this visit (R1 shows its card once even if the picture after it is cut short). */
  private cardShownFor: string | null = null;
  /** Dev flag ?story=Qn: that chapter is today's, whatever the date rule says (null once seen). */
  private storyDev: ChapterDef | null = null;
  /** The Pale One slipped back and its card waits for a calm moment. */
  private paleCardPending = false;
  /** The finale (slice 51f, S5): the sea, the eye, the wave and the shine; the epilogue card (E1) after the next Pale One catch waits for a calm moment; the arming check's timer. */
  private finale!: FinaleView;
  private epiloguePending = false;
  private finaleArmMs = 0;
  /** A chest grabbed in the fight was opened (the loot is already in the pocket); its card waits for the catch screen to be over (slice 53). */
  private chestLoot: Loot | null = null;
  private get spots(): Spots {
    return this.loc.spots;
  }
  private get carPos(): { x: number; y: number } {
    return { x: this.loc.spots.car.x + this.carDx, y: this.loc.spots.car.y };
  }
  /** ?debug=bubble: ms until Pajkel says a line (dev only), or null. */
  private debugBubbleInMs: number | null = null;
  private debugToastInMs: number | null = null;
  private crateImg!: Phaser.GameObjects.Image;
  // Slice 16: the car, the lantern, bedtime and naps.
  private carImg!: Phaser.GameObjects.Image;
  private carFx!: Phaser.GameObjects.Graphics;
  /** The lantern, the camp, the dock posts' ripples and the fireflies (CampView). */
  private camp!: CampView;
  /** Pajkel's kitchen lines waiting for a free bubble (slice 40). */
  private kitchenCheckMs = 0;
  private cravingCheckMs = 0;
  /** He ate the craved dish and has not said so yet. */
  private cravingEaten = false;
  private kitchenLines: string[] = [];
  private carZs: { img: Phaser.GameObjects.Image; age: number }[] = [];
  private sinceAutoZ = 0;
  private fadeGfx!: Phaser.GameObjects.Graphics;
  private fadeText!: Phaser.GameObjects.Text;
  /** The sleep fade while it runs (bedtime without the kit, or a nap), else null. */
  private sleepFade: SleepFade | null = null;
  private fadeWoke = false;
  /** The nap's wake-up time, set when the nap starts. */
  private napTarget: NapOption | null = null;
  /** `Date.now()` when the last nap woke them (balance A2: a 2-minute rest before the next nap); not saved. */
  private lastNapAt: number | undefined;
  /** Game ms left of the rest after the last nap (counts down in update, so the nap card can tick; started from the saved stamp). */
  private napRestMs = 0;
  private napCardHandle: PanelHandle | null = null;
  private napCardSecond = -1;
  /** 00:00 passed and the sequence is waiting for a fight, the show-off or a panel to end. */
  private bedPending = false;
  /** 01:00 passed without the kit and the warning is waiting for a fight, a panel or a card to end. */
  private warnPending = false;
  private warnAge = Infinity;
  private warnText!: Phaser.GameObjects.Text;
  private lastBedPhase: string | null = null;
  private crateFx!: Phaser.GameObjects.Graphics;
  private bobberImg!: Phaser.GameObjects.Image;
  private catchBar!: CatchBarView;
  /** The Frozen pond's holes, gauge and "Pull up" (slice 60); only there. */
  private pondView?: PondView;
  /** How deep the bait hung when the fish took it (0..1): where its way up starts on the gauge. */
  private hookDepth = 0.6;
  /** The hole her line was last in. */
  private hole = 0;
  private lineView!: LineFightView;
  /** The spinning retrieve's look and cues (slice 32). */
  private spin!: SpinView;
  /** Dev flag ?catch=line|classic: the style of every fight this session, over the Settings choice (sandboxed). */
  private catchStyleOverride: CatchStyle | null = null;
  /** Line fights seen this session: the first few show the hint line. */
  private lineFights = 0;
  /** The thumb that leans the rod (slice 56): its pointer and the x the lean is measured from. */
  private leanThumb: { id: number; origin: number } | null = null;
  /** The rod's drawn lean, eased toward the thumb's. */
  private rodLean = 0;
  /** Last frame's line-fight phase, to pulse the phone when a surge starts. */
  private lineHaptic = { phase: '', buzzAge: 0, tickAge: 0, gold: false };
  /** The fish she holds up in the show-off (a separate sprite so slice 6 can swap species). */
  private showOffFish!: Phaser.GameObjects.Image;
  private showOffHands!: Phaser.GameObjects.Image;
  private caughtText!: Phaser.GameObjects.Text;
  /** The big picture and gold glints of a trophy or legendary catch card (slice 25f fix). */
  private trophyArt!: Phaser.GameObjects.Image;
  private trophyGlint!: Phaser.GameObjects.Graphics;
  private caughtSub!: Phaser.GameObjects.Text;
  /** Eased rod bend while fighting: more while the thumb is down, less when released. */
  private fightBend = 8;
  /** Dev-only ?debug=caught: the show-off never times out or gets dismissed. */
  private freezeCaught = false;
  /** What the current show-off means for the log (set on fishCaught, shown on the catch screen). */
  private catchOutcome: CatchOutcome = { kind: 'normal' };
  private caughtBadge!: Phaser.GameObjects.Text;
  /** The star of the current catch (slice 19) and whether it was today's fish. */
  /** The tier of the catch on show (stars or a medal), already raised by a perfect catch (slice 23f). */
  private catchStar: Tier = 'none';
  /** The fish never left the green zone (slice 23f); a perfect catch is also stored on the bag fish. */
  private catchPerfect = false;
  /** Bestia was playing fetch when the fish was landed (the river checklist's stick slot, slice 25e). */
  private catchFetch = false;
  private catchFotd = false;
  /** The caught fish fits an open checklist slot and has room in the bag (slice 20). */
  private catchFits = false;
  /** The game minute the catch was noted at (the bag entry and the checklist check use this one, not the clock seconds later). */
  private catchMinute = 0;
  private caughtFits!: Phaser.GameObjects.Text;
  private caughtFitsBack!: Phaser.GameObjects.Graphics;
  private caughtStarsBack!: Phaser.GameObjects.Graphics;
  private caughtStars!: Phaser.GameObjects.Image;
  private caughtFotd!: Phaser.GameObjects.Text;
  /** The show-off's "Take a photo" button (slice 58), and whether this catch already has its photo. */
  private photoBtn!: PhotoButton;
  private catchPhoto: 'none' | 'taken' | 'auto' | 'full' = 'none';
  private caughtPerfect!: Phaser.GameObjects.Text;
  /** Dev flag ?fotd=<id>: forces today's fish. */
  private fotdOverride: string | undefined;
  private caughtNote!: Phaser.GameObjects.Text;
  /** A line that takes over the hint for a moment once back at idle (the legendary slipping away). */
  private slipNoteAge = Infinity;
  /** Eased eerie look: green overlay alpha on the water and how still the water is (0..1). */
  private eerieTint = 0;
  private eerieCalm = 0;
  /** The Ferryman's window (slice 25f): real ms since the dusk window opened at the river (0 outside it), the creak of now, and the creak whose sound has played. Dev flag ?ferry=1 holds the window open. */
  private ferryMs = 0;
  private ferryNow: FerryCreak = ferryCreak(-1);
  private ferryHeard = -1;
  private ferryToasted = false;
  private ferryDev = false;
  private ferrymanCardPending = false;
  /** The Ironjaw's noon window (slice 35e): how open it is now, 0..1 (eased), whether the toast was shown, the dev flag ?noon=1 that holds it open, and the bonus card waiting. */
  private noonK = 0;
  private noonToasted = false;
  private noonDev = false;
  private ironjawCardPending = false;
  /** The Other Angler's lantern window (slice 51d): how open it is now, 0..1 (eased), whether the toast was shown, the dev flag ?lantern=1, and the bonus card waiting. */
  private lanternK = 0;
  private lanternToasted = false;
  private lanternDev = false;
  private anglerCardPending = false;
  /** Drift clock of the water dashes: runs slower while the lake is still. */
  private driftT = 0;

  // Per-frame graphics layers.
  private stars!: Phaser.GameObjects.Graphics;
  private waterGlow!: Phaser.GameObjects.Graphics;
  /** The water's sparkles, the river's foam and rope, the rain and the fog (WeatherView). */
  private weatherView!: WeatherView;
  private rightReflectImg?: Phaser.GameObjects.Image;
  private jettyReflectImg?: Phaser.GameObjects.Image;
  private ferryImg?: Phaser.GameObjects.Image;
  private ferryReflectImg?: Phaser.GameObjects.Image;
  /** The Old quarry's gate, boulders and shimmer (slice 35a); only there. */
  private quarryView?: QuarryView;
  /** The Sea pier's swell, tide, gulls and beam (slice 51a); only there. */
  private seaView?: SeaView;
  /** The small tide line under the coins (only at the sea). */
  private tideLabel!: Phaser.GameObjects.Text;
  /** The quarry's fish shadows (slice 35c): the pure state, the field they swim in, and the drawing. */
  private shadows = newShadows();
  private shadowView?: ShadowView;
  private shadowArea?: ShadowField;
  /** The last catch was a sight catch (a cast that showed the bait to a shadow, slice 35c): 35d's checklist and 35e's Glass pike read it. */
  private catchSight = false;
  /** Dev flag ?shadows=N: put N shadows in the water at the next update (slice 35c). */
  private devShadows: { n: number; fish?: string } | null = null;
  /** Dev flag ?flow=N: the river's drift runs N times faster (slice 25c). */
  private devFlow = 1;
  /** Where the fight is centred while it eases from the drifted bobber back to the middle (slice 25c); null at a lake. */
  private fightFrom: FightAnchor | null = null;
  private action!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;

  private zoneLabel!: Phaser.GameObjects.Text;
  private clockLabel!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private alertMark!: Phaser.GameObjects.Text;

  private starPoints: { x: number; y: number; phase: number; big: boolean }[] = [];
  private sparkles: Sparkle[] = [];
  private flies: Firefly[] = [];
  private glintSpeed: number[] = [];
  private glintPhase: number[] = [];
  private stateAge = 0;
  private lastSkyKey = -1;
  private lastGlowKey = -1;

  /** Animation progress 0..1 for the current casting/retrieving state. */
  private anim = 0;
  /** Ripple rings on the water. */
  private ripples: { x: number; y: number; age: number; big: boolean }[] = [];
  /** Time since the last nibble, for the bobber dip animation. */
  private nibbleAge = Infinity;
  /** Time since the float went under for the real bite (0 outside the hook window), for the bite splash (slice 37). */
  private biteAge = 0;
  private toastAge = Infinity;
  /** Toasts said during the fight, shown once it is over (they would cover the bar). */
  private pendingToasts: string[] = [];
  /** The Line fight's telegraph was showing last frame (the splash sound plays on the rise). */
  private wasWarn = false;
  private travelSent = false;
  /** True once the state being entered is the fight: set before a step's events are handled. */
  private fightToasts = false;
  /**
   * A press that started on a shore object while she could cast (A3): the rod has not moved and 'press' has not been sent.
   * A release on the object is its action; held past OBJECT_HOLD_MS, or slid off, the charge starts then. Null otherwise.
   */
  /** A line for Pajkel held back while the catch card is up (said once the show-off is over). */
  private lateLine: string | null = null;
  /** Pajkel's tap chat and welcome back (slice 33; the rules are in core/pajkelChat.ts). */
  private chat = new PajkelChat();
  private welcomeForce: WelcomeKind | null = null;
  private welcomeSettledMs = 0;
  /** New gear waits in the shop (a bundle just unlocked it); cleared when she opens the shop. */
  private shopDot = false;
  private gearToastTimer: Phaser.Time.TimerEvent | undefined;
  private objDown: { obj: ShoreObject; heldMs: number } | null = null;
  private morning!: MorningFindView;
  /** The lugworm dig's animation clock in ms (slice 51e); null when nobody is digging. */
  private digMs: number | null = null;
  /** A press that started on the skipping stones (slice 26): where, and the drag so far; null otherwise. */
  private stoneDown: { x: number; y: number; samples: FlickSample[] } | null = null;
  /** The pebble in the air (slice 26): how long it has flown, how many skips it makes, and where it starts and which way it drifts. */
  private pebble: PebbleFlight | null = null;
  /** The rings the pebble left on the water. */
  private pebbleRings: { x: number; y: number; age: number; big: boolean; n: number }[] = [];
  /** Dev flag ?debug=pebbles&pebbleAt=ms: the pebble's animation stops at that age (a screenshot of it mid-skip). */
  private pebbleFrozen = false;
  private lastWoofMs = 0;
  /** The big skip numbers over the rings (slice 26b). */
  private pebbleDigits: Phaser.GameObjects.Text[] = [];
  /** The stones' picture (Quiet Lake only). */
  private stonesImg: Phaser.GameObjects.Image | null = null;
  /** Fetch rounds already counted for the Stick Museum. */
  private roundsSeen = 0;
  /** Meals finished that the scene has counted (slice 30). */
  private fedSeen = 0;
  /** The bowl was tapped with the line out: she eats as soon as it is back (slice 30). */
  private feedLater = false;
  /** Pajkel's line for the new spinning rod waits for a calm moment (slice 32). */
  private spinLineDue = false;
  /** The full-bag warning at the cast (slice 36): whether she already chose "Fish anyway" in this full episode. Never saved. */
  private bagWarn: BagWarning = newBagWarning('quiet-lake');
  /** Scene ms when Bestia may next fetch a washed-up lure; null = none waits (slice 32). */
  private bringAtMs: number | null = null;
  private broughtSeen = 0;
  /** The fetch phase last frame, to bark when it changes. */
  private lastPlayPhase: string | null = null;
  private elapsed = 0;

  constructor() {
    super('Lake');
  }

  create(): void {
    applyCameraZoom(this);
    // The URL dev flags, parsed once (devFlags.ts): the scene reads this object, never the URL.
    const flags = parseDevFlags(pageParams());
    this.flags = flags;
    this.sandbox = flags.sandbox;
    const saveStatus = this.setupSave(flags);
    // Arriving from a drive (or a place change by loading): the state comes in the handoff, since a sandbox cannot re-read it.
    const handoff = takeHandoff();
    sound.setTravel(false); // slice 52: a new scene is a new place: the drive's ambience duck ends here
    if (handoff) {
      this.player = handoff.player;
      // A loaded or restarted game goes through the same wake-up rule as a fresh page load; a drive keeps its clock.
      this.clock = handoff.arrive || handoff.keepClock ? handoff.clock : loadClock(handoff.clock, hasNightKit(handoff.player));
      this.coverCard = handoff.card;
      if (handoff.arrive) {
        this.arriveMs = 0;
        sound.play('thunk'); // the car door at the new place
      }
      this.persist();
    }
    // The dev sandbox pretends every hint was seen (a clean lake for the other flags); ?debug=fresh pretends none was.
    if (this.sandbox) this.setPlayer({ ...this.player, seen: flags.hints === 'fresh3' ? ['cast1', 'cast2', 'cast3', 'crate', 'sign', 'dog'] : flags.hints === 'fresh' ? [] : allSeen().filter((id) => !(flags.tide && id === 'seaTide')) });
    // Same for Pajkel's weather line (slice 23b): only ?weather= (or ?debug=weatherline) lets him say it in the sandbox.
    if (this.sandbox && !flags.weatherLine) this.setPlayer({ ...this.player, weatherSeen: weatherHourKey(this.today, this.hourNow) });
    // Dev helper: ?time=22 starts the clock at 22:00, to check night/dawn without waiting.
    if (flags.startHour !== null && !handoff) {
      this.clock = { ...NEW_GAME_CLOCK, minute: flags.startHour * 60 };
    }

    // Slice 16 dev flags: ?debug=bedtime starts the clock at 23:59:30 (the companions' midnight), ?debug=warn at 00:59:50 (the 01:00 warning),
    // ?debug=sleep at 01:59:30 (Alex's 02:00), ?debug=incar starts with Pajkel and Bestia asleep in the car (at 03:00, with the kit).
    const dbg = flags.debug;
    if (dbg === 'bedtime') this.clock = { ...this.clock, minute: 23 * 60 + 59.5 };
    if (dbg === 'warn') this.clock = { ...this.clock, minute: 59 + 50 / 60 };
    if (dbg === 'sleep') this.clock = { ...this.clock, minute: 119.5 };
    if (dbg === 'incar' && !flags.timeGiven) this.clock = { ...this.clock, minute: 3 * 60 };
    // The flags that put things on her (kit, gear, rod, purse, camp, kitchen, checklist, story, log ...), each through setPlayer as before.
    for (const step of devPlayerSteps(flags, { today: this.today, clock: this.clock, locId: this.loc.id, handoff: !!handoff })) {
      const next = step(this.player);
      if (next) this.setPlayer(next);
    }

    createTextures(this);
    createGlasshouseHudTexture(this);
    this.buildDerby(); // before any catch is noted (the dev one too)
    // Dev-only: ?debug=waiting forces the waiting state at 10 m (screenshots).
    if (dbg === 'waiting') {
      this.state = { kind: 'waiting', distanceM: 10, zone: 'shallow', hooked: { speciesId: 'perch', lengthCm: 20, weightG: 150 }, untilMs: 1e9, nibblesLeft: 0, hadNibble: false };
    }
    if (flags.momentKind) this.debugMoment = { kind: flags.momentKind, inMs: 1000 };
    if (dbg === 'bubble') this.debugBubbleInMs = 1000;
    // Dev-only: ?toast=<ms> says a long toast that many ms after load (default 1000) (during ?debug=fight it must wait for the fight to end).
    if (flags.toastMs !== null) this.debugToastInMs = flags.toastMs;
    if (flags.lookOverride) this.lookOverride = flags.lookOverride;
    // Dev-only: ?catch=line|classic picks the fight style for the whole session, over the Settings choice (sandboxed, never saved).
    this.catchStyleOverride = flags.catchStyle;
    // Treasure chests (slice 53): the roll uses its own rng, never the fight's. `?treasure=1` forces a chest in every fight of an ordinary fish (sandboxed).
    this.ctx = { ...this.ctx, treasure: { rng: Math.random, ...(flags.treasure ? { force: true } : {}) } };
    // Dev-only: ?fish=<pattern>&diff=<0..1> forces the fish; ?debug=fight / ?debug=caught jump into those states.
    if (flags.fishOverride) {
      const fishOverride: FishProfile = { pattern: flags.fishOverride.pattern, difficulty: flags.fishOverride.difficulty };
      this.ctx = { ...this.ctx, fishOverride };
    }
    // Dev-only: ?species=<id> forces the species that bites; ?rod=<id> picks a rod (carbon reaches deep water).
    if (flags.fotd) this.fotdOverride = flags.fotd;
    this.weatherOverride = flags.weather;
    this.weatherKey = weatherHourKey(this.today, this.hourNow);
    this.weatherCur = this.weatherOverride ?? this.forecastNow();
    if (flags.danceWeather) this.debugDanceIn = { ms: 1000, weather: flags.danceWeather };
    if (flags.weatherFlipSec !== null) this.weatherFlipMs = flags.weatherFlipSec * 1000;
    if (flags.species) this.ctx = { ...this.ctx, speciesOverride: flags.species };
    // Dev-only (slice 33): ?welcome=1|back|away makes Pajkel say the welcome line (yesterday's or the 3+ days away kind) about 3 s after the lake settles, whatever the date.
    this.welcomeForce = flags.welcome;
    this.xmasForce = flags.xmasDebug === 'fireworks' || flags.xmasDebug === 'birthday-alex' || flags.xmasDebug === 'birthday-pajkel' ? flags.xmasDebug : null;
    // Dev-only (slice 23d, 25f): ?rare=goldenTench|mossback|silverGhost|lantern|barbelKing|ferryPike makes that fish bite on the next cast; ?trophies=all fills the board.
    if (flags.rare) this.rareDev = flags.rare;
    // Dev-only (slice 25f): ?ferry=1 holds the Ferryman's window open (the rope creaks by itself every few seconds, the current slows) whatever the clock says.
    this.ferryDev = flags.ferry;
    // Dev-only (slice 35e): ?noon=1 holds the Ironjaw's noon window open at the quarry (brighter water, the ring of stones, the hum) whatever the clock says.
    this.noonDev = flags.noon;
    this.lanternDev = flags.lantern;
    // Dev-only (slice 25c): ?flow=N runs the river's drift N times faster (?debug=waiting&place=river-bend&flow=5; &dist=N casts the dev line N metres out).
    if (flags.flow !== undefined) this.devFlow = flags.flow;
    // Dev-only: ?story=Q1..Q7 makes that chapter today's and starts it in ~3 s; ?story=pale shows the Pale One card.
    const storyParam = flags.story;
    if (storyParam === 'firstborn') this.firstbornCardPending = true;
    else if (storyParam === 'pale') this.paleCardPending = true;
    else if (storyParam === 'ferryman') this.ferrymanCardPending = true;
    else if (storyParam === 'ironjaw') this.ironjawCardPending = true;
    else if (storyParam === 'otherAngler') this.anglerCardPending = true;
    else if (storyParam?.toLowerCase() === 'e1') this.epiloguePending = true;
    else if (storyParam) {
      const ch = chapterById(storyParam.toUpperCase());
      if (ch) {
        this.storyDev = ch;
        // The finale plays about 2 s after load (STORY.md S5; the flags put her at the sea at dawn).
        this.storyTimerMs = ch.kind === 'finale' ? 2000 : 3000;
      }
    }
    this.milestonesAll = flags.milestonesAll;
    this.storyOn = !this.sandbox || storyParam !== null || this.milestonesAll || flags.q4day || flags.seen !== null;
    // ?journal=all fills the Story tab (see devPlayerSteps); with `&looked=1` the dot is already read. Nothing is queued, so Pajkel stays quiet.
    if (flags.journalAll) this.journalAll = true;
    // Slice 25a: where she is. ?place=<id> starts there (dev, sandboxed); ?travel=1 opens the River bend on the map.
    // The Frozen pond (slice 60): winter ended while she was there (or the game was closed), so she wakes at Quiet Lake with everything she had. The dev `?place=` wins over it.
    if (flags.pondEnd && !handoff) this.player = withPlace(this.player, POND_ID);
    if (!flags.place) {
      const woke = wakeFromPond(this.player, flags.pondEnd ? '2027-06-01' : this.today);
      if (woke) {
        this.setPlayer(woke);
        this.lateLine = tr('pond.thawed');
      }
    }
    if (handoff?.say) this.lateLine = handoff.say;
    if (flags.place && !handoff) this.player = withPlace(this.player, flags.place);
    if (handoff?.arrive && this.player.place === POND_ID) this.lateLine = tr('pond.arrive');
    this.travelAny = flags.travel;
    this.descending = false;
    // The cave (slice 61) is shut before the finale, whatever a save says; once she stands there she knows it.
    if (this.player.place === CAVE_ID) {
      if (!caveOpen(this.player)) this.player = withPlace(this.player, OLD_QUARRY.id);
      else if (!isSeen(this.player.seen, CAVE_SEEN)) this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, CAVE_SEEN) });
    }
    this.applyPlace(locationOf(this.player));
    // ?debug=waiting at moving water: the dev line drifts like a real cast (and ?dist=N moves it out).
    if (this.state.kind === 'waiting' && (this.loc.current || flags.dist !== null)) {
      const distanceM = flags.dist !== null ? flags.dist : this.state.distanceM;
      this.state = { ...this.state, distanceM, zone: zoneAt(this.loc, distanceM).fishZone, ...(this.loc.current ? { drift: 0 } : {}) };
    }
    // Dev-only (slice 35c): ?debug=waiting&aim=<x> puts the dev line at that screen x (clamped like a real aimed cast); ?shadows=N puts N shadows in the water now (&shadowFish=<species id> makes them that fish).
    if (this.state.kind === 'waiting' && this.loc.aim && flags.aim !== null) this.state = { ...this.state, aimX: aimCastX(flags.aim, this.loc.aim) };
    if (flags.shadows) this.devShadows = { n: flags.shadows.n, fish: flags.shadows.fish };
    this.syncRod();
    this.syncQuestsNow();
    // Dev-only: ?qdone=1 finishes the first quest (see the Claim button); ?qdone=all finishes AND claims every quest (the board opens folded);
    // ?debug=weekly (&wkind= &wprog= &wdone=1|claimed, slice 33) puts a weekly quest part way through.
    for (const step of devQuestSteps(flags, this.today)) {
      const next = step(this.player);
      if (next) this.setPlayer(next);
    }
    this.seenDone = doneCount(questsOf(this.player));
    let devCatch: { hooked: HookedFish; zone: ZoneId; perfect: boolean } | undefined;
    if (dbg === 'fight' || dbg === 'caught') {
      // The forced species (default perch) at a rolled size, in its own zone.
      let hooked = rollHookedFish('shallow', timeOfDay(this.clock.minute), this.ctx.rng, this.ctx.speciesOverride ?? 'perch');
      const species = speciesById(hooked.speciesId)!;
      // ?star=gold|silver|bronze|none makes the show-off fish that star.
      const starParam = flags.star;
      if (starParam) {
        const lengthCm = lengthForStar(species, starParam);
        hooked = { ...hooked, lengthCm, weightG: weightG(species, lengthCm) };
      }
      const fish: FishProfile = this.ctx.fishOverride ?? fightProfile(species, hooked.lengthCm);
      const distanceM = species.zone === 'deep' ? 25 : 10;
      if (dbg === 'fight') {
        this.state = { kind: 'fighting', distanceM, zone: species.zone, hooked, fish, ...holdFight(beginFight(this.catchStyleNow(), fish, this.ctx.barGear, this.ctx.rng, distanceM, hooked.speciesId, fightEveryMul(this.loc.current, this.ctx.weatherFx?.()?.id === 'rain', fish.slipAfterMs !== undefined), luckyChargesOf(this.player) > 0, planTreasure(this.ctx.treasure, hooked.speciesId, this.catchStyleNow()), this.flags.plainLine), false) };
      } else {
        this.state = { kind: 'caught', distanceM, zone: species.zone, hooked, fish, shownMs: 0 };
        this.freezeCaught = true;
        devCatch = { hooked, zone: species.zone, perfect: flags.perfect }; // noted after buildUi: Pajkel (companions) must exist to speak
      }
    }
    this.buildScenery();
    applyWinterTextures(this, inWinter(this.today) && !this.loc.cave);
    this.buildUi();
    this.buildMorningFind();
    if (devCatch) this.noteCatch(devCatch.hooked, devCatch.zone, false, devCatch.perfect); // the dev catch goes through the log like a real one
    sharpenTexts(this); // every Phaser text rasterises at device resolution
    if (saveStatus === 'broken') this.showToast("Your save couldn't be read, starting fresh");
    if (handoff?.toast) this.showToast(handoff.toast);

    this.setupProfile(flags, handoff?.profile);
    this.syncText();
    this.setupDebugPanels(dbg);
    // Let the companions settle in (at night the dog is already dozing when the game opens).
    for (let t = 0; t < 2000; t += 50) {
      tickCompanions(this.companions.state, 50, { fishing: 'idle', night: timeOfDay(this.clock.minute) === 'night' });
    }
    // Opening the game between 00:00 and 05:00 finds them already asleep in the car.
    if (inCarWindow(this.clock.minute) && !this.loc.cave) startInCar(this.companions.state);
    if (dbg === 'afk') {
      // Dev-only: jump into the grass play and fast-forward to a fetch in progress. &giveback=1 makes every round end with the stick given back.
      if (flags.giveback) this.companions.state.giveBackChance = 1;
      startPlayNow(this.companions.state);
      for (let t = 0; t < 1500; t += 50) tickCompanions(this.companions.state, 50, { fishing: 'idle', night: false });
    }
    // Dev-only (slice 27): ?debug=bedrest owns the camp and has Bestia asleep curled up in her bed.
    if (dbg === 'bedrest') startNapNow(this.companions.state);
    this.roundsSeen = this.companions.state.roundsDone;
    // Dev-only (slice 26): ?debug=fetchround finishes one fetch round at once (the museum toast for the first stick).
    if (dbg === 'fetchround') this.companions.state.roundsDone += 1;
    this.pebble = null;
    this.pebbleRings = [];
    this.stoneDown = null;
    this.pebbleFrozen = false;
    // Dev-only (slice 26): ?debug=pebbles throws a 4-skip pebble at the start; &pebbleAt=ms stops it at that age (screenshots).
    if (dbg === 'pebbles') {
      this.throwPebble(4, 0.2, DEBUG_PEBBLE_FROM);
      const at = flags.pebbleAt;
      if (at !== null) {
        for (let t = 0; t < at; t += 16) this.advancePebble(16);
        this.pebbleFrozen = true;
      }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') this.refreshDate();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', onVisible));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(GLASSHOUSE_SCENE));

    setHapticsEnabled(sound.current.haptics);
    // A long press on a phone can fire the context menu: keep it off the game.
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.stoneDown && pointer.isDown) this.stoneDown.samples.push({ x: pointer.worldX, y: pointer.worldY, t: performance.now() });
      this.slideThumb(pointer);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.objDown = null;
      this.stoneDown = null;
      if (this.panel || this.sleepFade || this.travel || this.dance || this.descending) return;
      if (this.party?.tap()) {
        this.swallowUp = true; // the tap blew the candles out
        return;
      }
      // "Take a photo" in the show-off (slice 58): its tap never reaches the fishing state machine, so the fish stays up.
      if (this.photoButtonOn() && this.state.kind === 'caught' && this.photoBtn.tap(pointer.worldX, pointer.worldY, this.catchPhoto === 'none')) {
        if (this.catchPhoto === 'none') {
          this.keepPhoto(this.state.hooked, false);
          if ((this.catchPhoto as string) !== 'full') sound.play('tap');
        }
        this.swallowUp = true;
        return;
      }
      // A line down an ice hole (slice 60): every touch is a hold or a jig. Only "Pull up" brings the line in.
      if (this.state.kind === 'jigging') {
        if (this.pondView?.pullHit(pointer.worldX, pointer.worldY)) {
          this.swallowUp = true;
          this.send({ type: 'reel' });
          return;
        }
        this.swallowUp = false;
        this.send({ type: 'press' });
        return;
      }
      if (this.handleTap(pointer.worldX, pointer.worldY)) {
        this.swallowUp = true; // a pet or a button press never reaches the fishing state machine
        return;
      }
      if (this.state.kind === 'idle' && !canCast(this.player)) {
        this.swallowUp = true;
        this.blockedCast();
        return;
      }
      // Dev only: the ?debug=caught card is frozen (no ticks, so the guard never passes); a tap thaws it and dismisses it.
      if (this.freezeCaught && this.state.kind === 'caught') {
        this.freezeCaught = false;
        this.state = { ...this.state, shownMs: this.ctx.showOffGuardMs ?? FIGHT_TUNING.showOffGuardMs };
      }
      if (this.warnFullBag()) {
        this.swallowUp = true;
        return;
      }
      // On the ice a press must be on a hole; anywhere else does nothing.
      let hole: number | undefined;
      if (this.pondView && this.state.kind === 'idle') {
        hole = this.pondView.holeAt(pointer.worldX, pointer.worldY);
        if (hole === undefined) {
          this.swallowUp = true;
          return;
        }
        this.hole = hole;
      }
      companionPress(this.companions.state, this.state.kind);
      this.leanThumb = { id: pointer.id, origin: pointer.worldX };
      this.send({ type: 'press', x: pointer.worldX, ...(hole !== undefined ? { hole } : {}) });
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.leanThumb?.id === pointer.id) this.leanThumb = null;
      // The glasshouse is open on top (slice 47): its taps are its own.
      if (this.panel) {
        this.swallowUp = false;
        return;
      }
      // A press that started on a shore object and never became a charge: released on it, it is the object's action.
      const od = this.objDown;
      this.objDown = null;
      // A press that started on the stones throws a pebble on release; it never reaches the fishing state machine.
      const stones = this.stoneDown;
      this.stoneDown = null;
      if (stones) {
        this.swallowUp = false;
        if (!pointer.wasCanceled) this.releaseStones(stones, pointer.worldX, pointer.worldY);
        return;
      }
      if (od) {
        this.swallowUp = false;
        if (pointer.wasCanceled) return;
        if (this.holdHit(od.obj, pointer.worldX, pointer.worldY)) this.actOn(od.obj);
        return;
      }
      if (this.swallowUp) {
        this.swallowUp = false;
        return;
      }
      // The browser took the touch away (pointercancel / touchcancel): that is not a release, so it casts nothing.
      if (pointer.wasCanceled) {
        this.send({ type: 'cancel' });
        return;
      }
      this.send({ type: 'release' });
    });
    // Leaving the canvas: a mouse release as before; a finger that slid off (or was taken away) cancels instead of casting.
    this.input.on('gameout', () => {
      if (this.objDown) this.swallowUp = false;
      this.objDown = null;
      this.stoneDown = null;
      this.leanThumb = null;
      this.send({ type: this.input.activePointer.wasTouch ? 'cancel' : 'release' });
    });

    // Dev-only: ?drive=<place id> starts the drive at once (screenshots of the road card).
    if (flags.drive) this.startTravel(flags.drive);

    this.updateEerie(0, true); // opening inside the window (or a dev fight) starts with the look already there
    this.render();
  }

  /** A held thumb that slides sideways leans the rod (slice 56; only a Line fight listens). */
  private slideThumb(pointer: Phaser.Input.Pointer): void {
    const thumb = this.leanThumb;
    if (!thumb || thumb.id !== pointer.id || !pointer.isDown || this.state.kind !== 'fighting' || !this.state.line || this.flags.plainLine) return;
    const { origin, lean } = leanOfThumb(thumb.origin, pointer.worldX, W);
    thumb.origin = origin;
    this.send({ type: 'lean', lean });
  }

  /** Makes a place the current one: its data drives the zones, fish, spots and pictures. */
  /** Waiting at an ice hole is waiting, to everyone but the fishing state machine (slice 60). */
  private restKind(): FishingState['kind'] {
    return this.state.kind === 'jigging' ? 'waiting' : this.state.kind;
  }

  private applyPlace(loc: Location): void {
    this.loc = loc;
    this.syncText();
    this.hits = hitRects(loc.spots);
    this.ctx = { ...this.ctx, location: loc };
    this.bg = loc.background === 'cave'
      ? { farShore: TEX.caveWall, reflection: TEX.caveReflection, water: TEX.caveWater, nearShore: TEX.caveFloor }
      : loc.background === 'pond'
      ? { farShore: TEX.pondFar, reflection: TEX.pondReflection, water: TEX.pondIce, nearShore: TEX.pondNear }
      : loc.background === 'river'
      ? { farShore: TEX.riverFarBank, reflection: TEX.riverReflection, water: TEX.riverWater, nearShore: TEX.riverNearBank }
      : loc.background === 'quarry'
        ? { farShore: TEX.quarryWall, reflection: TEX.quarryReflection, water: TEX.quarryWater, nearShore: TEX.quarryNearShore }
        : loc.background === 'sea'
          ? { farShore: TEX.seaFar, reflection: TEX.seaReflection, water: TEX.seaWater, nearShore: TEX.seaNearShore }
          : { farShore: TEX.farShore, reflection: TEX.reflection, water: TEX.water, nearShore: TEX.nearShore };
  }

  /** The sea's tide now (slice 51a): the game clock's, or the one `?tide=` holds. */
  private tideNow(): Tide {
    return this.flags.tide ? heldTide(this.flags.tide) : tideAt(this.clock.day, this.clock.minute);
  }

  /**
   * Loads the saved game (unless sandboxed), asks the browser to keep the storage, and hooks the
   * "leaving the page" events that save the clock. Returns the load status for a toast.
   */
  private setupSave(flags: DevFlags): 'fresh' | 'loaded' | 'broken' | 'sandbox' {
    const store = this.safeStorage();
    if (flags.reset === 'save') clearSave(store);
    try {
      void navigator.storage?.persist?.()?.catch(() => undefined);
    } catch {
      // ignore: persistence is a nicety
    }
    if (this.sandbox) return 'sandbox';
    const loaded = loadSave(store);
    this.player = loaded.save.player;
    this.clock = loaded.save.clock;
    // A save loaded between 02:00 and 05:00 without the night kit wakes at 05:00 (no sequence).
    this.clock = loadClock(this.clock, hasNightKit(this.player));
    // The rest after the last nap survives a reload; a clock set back never makes it longer than two minutes.
    this.lastNapAt = this.player.napAt;
    this.napRestMs = napCooldownLeftMs(this.lastNapAt, Date.now());
    this.persist();
    const onHide = () => {
      if (document.visibilityState === 'hidden') this.persist();
    };
    const onPageHide = () => this.persist();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    });
    return loaded.status;
  }

  private currentSave(): SaveData {
    return { version: 1, player: this.player, clock: this.clock };
  }

  /** Writes the game to storage (a no-op in the dev sandbox) and remembers whether it worked. */
  private persist(): void {
    if (this.sandbox) return;
    this.sinceClockSave = 0;
    this.saveFailed = !writeSave(this.safeStorage(), this.currentSave());
  }

  /** The one way the player state changes: it is saved right after. */
  private setPlayer(p: PlayerState): void {
    this.player = recordMilestones(p);
    this.outfit?.setPlayer(this.player);
    this.bagWarn = syncBagWarning(this.bagWarn, this.player, this.loc.id);
    this.persist();
  }

  /** A press on a shore object turns into a charge once it is held long enough or slides off the object (A3). */
  private updateObjectPress(deltaMs: number): void {
    const od = this.objDown;
    if (!od) return;
    const p = this.input.activePointer;
    if (!p.isDown || this.panel || this.state.kind !== 'idle') {
      this.objDown = null;
      this.swallowUp = false;
      return;
    }
    od.heldMs += deltaMs;
    if (objectPressOutcome(od.heldMs, this.holdHit(od.obj, p.worldX, p.worldY)) === 'charge') {
      this.objDown = null;
      this.swallowUp = false;
      if (this.warnFullBag()) return;
      companionPress(this.companions.state, this.state.kind);
      this.send({ type: 'press', x: p.worldX }); // the meter starts from zero here
    }
  }

  update(_time: number, deltaMs: number): void {
    this.elapsed += deltaMs;
    this.stateAge += deltaMs;
    this.updateDig(deltaMs);
    this.updateGlassPending();
    const minuteBefore = this.clock.minute;
    this.clock = advanceClock(this.clock, deltaMs);
    this.sinceClockSave += deltaMs;
    this.sinceDateCheck += deltaMs;
    if (this.sinceDateCheck >= DATE_CHECK_MS) this.refreshDate();
    this.updateWeather(deltaMs);
    this.updateObjectPress(deltaMs);
    if (this.lateLine !== null && this.state.kind !== 'caught') {
      const line = this.lateLine;
      this.lateLine = null;
      if (this.companions.state.mode !== 'bed') this.companions.say(line);
    }
    this.updateNapRest(deltaMs);
    if (this.sinceClockSave >= CLOCK_SAVE_MS) this.persist();
    // A map opened over a waiting line holds the line: no nibble or bite is missed behind the panel.
    const lineHeld = this.panel !== null && this.restKind() === 'waiting';
    if (!lineHeld && !(this.freezeCaught && this.state.kind === 'caught')) this.send({ type: 'tick', dtMs: deltaMs });

    if (this.state.kind === 'casting' || this.state.kind === 'retrieving') {
      const durationMs = this.state.kind === 'casting' ? 350 + this.state.distanceM * 25 : 300 + this.state.distanceM * 15;
      this.anim = Math.min(1, this.anim + (this.spin.snagging ? 0 : deltaMs / durationMs)); // a snag holds the line tight first
      if (this.anim >= 1) {
        if (this.state.kind === 'casting') {
          this.addRipple(this.state.distanceM, false);
          sound.play('plop');
          this.send({ type: 'landed' });
        } else {
          this.send({ type: 'retrieved' });
        }
      }
    }

    tickLook(this.look, deltaMs, this.restKind(), Math.random);
    for (const r of this.ripples) r.age += deltaMs;
    this.ripples = this.ripples.filter((r) => r.age < RIPPLE_MS);
    this.nibbleAge += deltaMs;
    this.biteAge = this.state.kind === 'bite' ? this.biteAge + deltaMs : 0;
    this.spin.tick(deltaMs, this.state);
    this.toastAge += deltaMs;
    this.fightToasts = this.state.kind === 'fighting';
    {
      const n = nextToast(this.pendingToasts, { fighting: this.fightToasts, caught: this.state.kind === 'caught', busy: this.toastAge < TOAST_MS });
      this.pendingToasts = n.pending;
      if (n.show) this.showToast(n.show);
    }
    this.slipNoteAge += deltaMs;
    this.updateEerie(deltaMs);

    this.updateBedtime(deltaMs, minuteBefore);
    this.updateSound(deltaMs);
    this.updateStory(deltaMs);
    this.updateMoments(deltaMs);
    this.updateTravel(deltaMs);
    const rel = takePebbleRelease(this.companions.state);
    if (rel) this.throwPebble(rel.skips, rel.side, rel.from);
    if (!this.pebbleFrozen) this.advancePebble(deltaMs);
    this.updateFetchRounds();
    this.morning.update(deltaMs, this.look2().worldTint);
    this.updateFeeding();
    this.updateSpinGear();
    this.updateShadows(deltaMs);
    if (this.debugToastInMs !== null && (this.debugToastInMs -= deltaMs) <= 0) {
      this.debugToastInMs = null;
      this.showToast('Quest done! +40 coins, +5 worms');
    }
    if (this.debugBubbleInMs !== null && (this.debugBubbleInMs -= deltaMs) <= 0) {
      this.companions.say(pickLine(RECORD_LINES));
      this.debugBubbleInMs = null;
    }
    this.updateDance(deltaMs);
    this.companions.update(
      deltaMs,
      { fishing: this.finale.active ? 'casting' : this.restKind(), night: timeOfDay(this.clock.minute) === 'night', bed: hasCamp(this.player, 'dogbed'), fire: hasCamp(this.player, 'campfire'), grill: hasCamp(this.player, 'grill') && isCooking(this.player, 'grill') },
      this.elapsed,
      this.look2().worldTint,
      steamShows(timeOfDay(this.clock.minute)),
    );
    this.updateKitchen(deltaMs);
    this.updateXmasMoments(deltaMs);
    this.derby.update(deltaMs);
    this.render(deltaMs);
  }

  // ---- Pajkel's kitchen (slice 40) --------------------------------------------------------------

  /** A few times a second: finished dishes go to the dish list; Pajkel calls dinner (grill), the hints and recipes follow as toasts and lines. */
  private updateKitchen(deltaMs: number): void {
    this.updateCraving(deltaMs);
    this.kitchenCheckMs += deltaMs;
    if (this.kitchenCheckMs >= 400 && jobsOf(this.player).length > 0) {
      this.kitchenCheckMs = 0;
      const r = collectDone(this.player, gameMinute(this.clock));
      // The player can change without an event (a job from the future is clamped back), so apply it whenever it differs.
      if (r.player !== this.player) this.setPlayer(r.player);
      for (const e of r.events) this.onDishDone(e);
    }
    // One line at a time, once the bubble is free and Pajkel is up and about.
    const c = this.companions.state;
    if (this.kitchenLines.length > 0 && c.bubble === null && c.mode !== 'bed' && (this.state.kind === 'idle' || this.restKind() === 'waiting')) this.companions.say(this.kitchenLines.shift()!);
  }

  /** The weekend derby (slice 62b): the scene's side of it; the rest is DerbyController. */
  private buildDerby(): void {
    this.derby = new DerbyController({
      get: () => this.player,
      set: (p) => this.setPlayer(p),
      today: () => this.today,
      hour: () => hourLocal(),
      places: () => openPlaceIds(this.travelAny || this.roadFixed(), this.loc.id, this.travelAny || checklistAllDone(this.player, 'river-bend'), isSeen(this.player.seen, 'seaTide') || this.player.place === SEA_PIER.id),
      reachM: () => rodReach(this.player),
      placeId: () => this.loc.id,
      calm: () =>
        this.state.kind === 'idle' && this.storyCalm() && !this.storyHolds() && this.pajCanSpeak() && !this.nameCardOpen && !this.travel && !this.finale.active && this.companions.state.bubble === null &&
        this.lateLine === null && this.pendingToasts.length === 0 && this.chestLoot === null,
      say: (text) => this.companions.say(text),
      toast: (text) => (this.pendingToasts = enqueueToast(this.pendingToasts, text)),
      companionName: () => this.profile.companion,
      open: (make) => {
        this.swallowUp = false;
        this.panel = make(() => (this.panel = null));
      },
      dev: { derby: this.flags.derby, sandbox: this.sandbox },
    });
  }

  /** Pajkel's craving (slice 57): rolled once a day, said once a day, and his word after he ate. Waits for a calm moment to speak. */
  private updateCraving(deltaMs: number): void {
    // The sandbox only has one with ?craving=, so other dev runs are not talked over.
    if (this.sandbox && this.flags.craving === null) return;
    this.cravingCheckMs += deltaMs;
    if (this.cravingCheckMs < 400) return;
    this.cravingCheckMs = 0;
    if (methodsOwned(this.player).length === 0) return;
    const places = openPlaceIds(this.travelAny || this.roadFixed(), this.loc.id, this.travelAny || checklistAllDone(this.player, 'river-bend'), isSeen(this.player.seen, 'seaTide') || this.player.place === SEA_PIER.id);
    const rolled = ensureCraving(this.player, this.today, places);
    if (rolled !== this.player) this.setPlayer(rolled);
    const c = this.companions.state;
    if (c.bubble !== null || this.panel || this.nameCardOpen || this.sleepFade || !this.pajCanSpeak() || this.storyLineMs > 0 || (this.state.kind !== 'idle' && this.state.kind !== 'waiting')) return;
    if (this.cravingEaten) {
      this.cravingEaten = false;
      this.companions.say(pickLine(trList('craving.eat')));
      return;
    }
    const wish = openCraving(this.player, this.today);
    if (!wish || wish.said || this.elapsed < 7000) return;
    this.setPlayer({ ...this.player, craving: { ...wish, said: true } });
    this.companions.say(pickLine(trList('craving.ask', { dish: dishName({ speciesId: wish.speciesId, method: wish.method }) })));
  }

  private onDishDone(e: CookEvent): void {
    const awake = this.companions.state.mode !== 'bed';
    const name = dishName(e.dish);
    if (e.method === 'grill' && awake) {
      this.kitchenLines.unshift("Dinner's ready!");
      sound.play('dinner');
    } else {
      this.pendingToasts = enqueueToast(this.pendingToasts, `${name} is ready`);
      sound.play('dinner');
    }
    if (e.line && awake) this.kitchenLines.push(e.line);
    if (e.recipe) this.pendingToasts = enqueueToast(this.pendingToasts, `${fillText("{companion}'s recipe")}: ${name}`);
  }

  // ---- Bedtime, naps and the sleep fade (slice 16) ----------------------------------------------

  /** Calm enough for bedtime to start: nothing but an idle or waiting line, no panel or card, no fade. */
  private calmForBed(): boolean {
    return (this.state.kind === 'idle' || this.restKind() === 'waiting') && !this.panel && !this.sleepFade && !this.dance && this.companions.state.feed === null;
  }

  /**
   * 00:00 starts the companions' sequence to the car (waiting out a fight, the show-off or a panel
   * first); they stay there until 05:00. At 01:00 without the kit a warning toast; at 02:00 without
   * the kit the screen fades once they are in the car (just fades if for some reason they are not).
   */
  private updateBedtime(deltaMs: number, minuteBefore: number): void {
    const c = this.companions.state;
    const kit = hasNightKit(this.player);
    const m = this.clock.minute;
    // Underground (slice 61) the hour passes, but there is no car, warning or sleep.
    if (this.loc.cave) return;
    if (crossedCompanionBedtime(minuteBefore, m)) this.bedPending = true;
    if (!kit && crossedWarning(minuteBefore, m)) this.warnPending = true;
    if (!inCarWindow(m)) this.bedPending = false;
    if (!inWarnHour(m) || kit) this.warnPending = false;
    if (c.mode === 'bed') this.bedPending = false;
    const alexSleepy = !kit && inSleepWindow(m);
    if (this.bedPending && c.mode !== 'bed' && !alexSleepy && this.calmForBed()) {
      this.bedPending = false;
      startBedtime(c, pickLine(BEDTIME_LINES));
    }
    // Loaded, bought the kit or woke from a nap inside the night: they simply start in the car.
    if (inCarWindow(m) && c.mode === 'dock' && !this.bedPending) startInCar(c);
    // Everybody is up at 05:00 (with a fade running they climb out as the screen clears instead).
    if (c.mode === 'bed' && c.bed?.kind === 'night' && isInCar(c) && !inCarWindow(m) && !this.sleepFade) wakeUp(c);
    // The warning at 01:00 (once a night; it waits for a calm moment).
    if (this.warnPending && this.calmForBed()) {
      this.warnPending = false;
      this.showWarning();
    }
    // Asleep in the car for a nap, or Alex's own 02:00 without the kit: the screen fades once she has nothing in hand.
    if (!this.sleepFade && this.calmForBed()) {
      if (isInCar(c) && c.bed?.kind === 'nap') this.startSleepFade('nap');
      else if (alexSleepy && (c.mode !== 'bed' || (isInCar(c) && c.bed?.kind === 'night'))) this.startSleepFade('night');
    }
    if (this.sleepFade) this.tickFade(deltaMs);
  }

  private showWarning(): void {
    this.warnText.setText(warningLines(nightKitForSale(this.player)).join('\n'));
    this.warnAge = 0;
  }

  private startSleepFade(kind: 'night' | 'nap'): void {
    // Nothing may be on the line while she sleeps: a waiting line is reeled in quietly.
    if (this.restKind() === 'waiting') {
      this.state = INITIAL_STATE;
      this.stateAge = 0;
    }
    const kit = hasNightKit(this.player);
    const wakeAt = kind === 'nap' && this.napTarget ? napWakeClock(this.clock, this.napTarget.minute, kit) : morningClock(this.clock);
    this.sleepFade = newSleepFade(kind === 'nap' ? 'Nap time...' : 'Time for bed...', kind === 'nap' ? wakeGreeting(wakeAt.minute) : 'Good morning!');
    this.fadeWoke = false;
  }

  private tickFade(deltaMs: number): void {
    const f = this.sleepFade;
    if (!f) return;
    const r = tickSleepFade(f, deltaMs);
    this.sleepFade = r.fade;
    const c = this.companions.state;
    if (r.jump) {
      const kit = hasNightKit(this.player);
      const nap = c.bed?.kind === 'nap' && this.napTarget;
      this.clock = nap ? napWakeClock(this.clock, this.napTarget!.minute, kit) : morningClock(this.clock);
      if (nap) this.startNapRest();
      this.napTarget = null;
      // Alex's 02:00 where they were not in the car yet (the screen is black): they are in it now.
      if (c.mode !== 'bed') startInCar(c);
      // A nap that ends in the night: they stay in the car until 05:00.
      if (c.bed && inCarWindow(this.clock.minute)) {
        c.bed.kind = 'night';
        this.fadeWoke = true;
      }
      this.persist();
    }
    // They climb out while the screen clears.
    if (!this.fadeWoke && r.fade.phase === 'in') {
      this.fadeWoke = true;
      wakeUp(c);
    }
    if (r.done) this.sleepFade = null;
  }

  /** A nap woke them: the 2-minute rest starts now and the stamp is saved (so a reload keeps it). */
  private startNapRest(): void {
    this.lastNapAt = Date.now();
    this.napRestMs = napCooldownLeftMs(this.lastNapAt, this.lastNapAt);
    this.setPlayer({ ...this.player, napAt: this.lastNapAt });
  }

  /** Counts the rest down; an open nap card redraws each second (and the buttons come on at 0). */
  private updateNapRest(deltaMs: number): void {
    if (this.napRestMs <= 0) return;
    this.napRestMs = Math.max(0, this.napRestMs - deltaMs);
    const sec = Math.ceil(this.napRestMs / 1000);
    if (sec !== this.napCardSecond) {
      this.napCardSecond = sec;
      if (this.napCardHandle && this.panel === this.napCardHandle) this.napCardHandle.refresh();
    }
  }

  /** The nap card: from the dock, or with them already asleep in the car (2026-11-29), with Alex idle. */
  private openNapCard(): void {
    const c = this.companions.state;
    if (this.state.kind !== 'idle' || this.panel || (c.mode !== 'dock' && !isInCar(c))) return;
    this.swallowUp = false;
    this.panel = showNapCard(
      hasNightKit(this.player),
      (o) => {
        this.napTarget = o;
        const cs = this.companions.state;
        // Already asleep in the car: no walk, the night's sleep becomes the nap and the fade starts at once (2026-11-29).
        if (isInCar(cs) && cs.bed) cs.bed.kind = 'nap';
        else {
          startNap(cs);
          // The walk to the car takes a while before the screen fades: say so (balance A2).
          this.showToast('Off to nap...');
        }
      },
      () => {
        this.panel = null;
        this.napCardHandle = null;
      },
      this.clock.minute,
      () => this.napRestMs,
    );
    this.napCardHandle = this.panel;
    this.napCardSecond = -1;
  }

  /** The trophy board's card (slice 23d): only while idle. */
  private openTrophies(): void {
    if (this.state.kind !== 'idle' || this.panel) return;
    this.swallowUp = false;
    sound.play('boof');
    this.panel = showTrophyCard(this.player.trophies, this.player.log, () => (this.panel = null), this.loc.id);
  }

  /** Can the road map open right now (fix/board-and-car)? Any companion mode; Alex idle or the bobber waiting. */
  private mapAllowed(): boolean {
    return canOpenMap({ fishing: this.state.kind, panelOpen: !!this.panel, fading: !!this.sleepFade }) && !this.travel;
  }

  /** The road map (slice 18): from the car at any time `canOpenMap` allows; "Nap in the car..." there opens the nap card when possible. */
  private openMap(): void {
    if (!this.mapAllowed()) return;
    this.swallowUp = false;
    const status = this.pondStatusNow();
    // Once she has seen it on the map she knows it: it stays there (as "Frozen in winter") after the season.
    if (status !== 'hidden' && !isSeen(this.player.seen, POND_SEEN)) this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, POND_SEEN) });
    this.panel = showMapPanel(
      {
        nap: () => napAvailable({ fishing: this.state.kind, mode: this.companions.state.mode, asleepInCar: isInCar(this.companions.state), cooldownLeftMs: this.napRestMs }),
        onNap: () => this.openNapCard(),
        onChecklist: () => this.openChecklist(),
        checklist: { done: checklistDone(this.player), total: bundleTotal },
        river: { done: checklistDone(this.player, 'river-bend'), total: totalOf('river-bend') },
        quarry: { done: checklistDone(this.player, 'old-quarry'), total: totalOf('old-quarry') },
        current: this.loc.id,
        travelAny: this.travelAny,
        travel: () => this.travelStatus(),
        onTravel: (id) => this.startTravel(id),
        select: this.flags.select,
        pond: {
          status: () => this.pondStatusNow(),
          coins: () => this.player.coins,
          onBuy: () => {
            const r = buyIceDrill(this.player);
            if (!r.ok) return;
            this.setPlayer(r.state);
            sound.play('coin');
            this.showToast(tr('pond.drillBought'));
          },
        },
      },
      () => (this.panel = null),
    );
  }

  /** The Frozen pond on the map now (slice 60). `?travel=1` counts as the road being fixed. */
  private pondStatusNow(): PondStatus {
    return pondStatus(this.player, this.today, this.travelAny);
  }

  /** The Quiet Lake checklist (slice 20), from the map or the notice board. Only while idle. */
  private openChecklist(): void {
    if (!this.mapAllowed()) return;
    this.swallowUp = false;
    this.panel = showChecklistPanel(
      {
        place: this.loc.checklistId ?? 'quiet-lake',
        get: () => this.player,
        fotdId: () => this.fotdId(),
        set: (p) => this.setPlayer(p),
        onHandIn: (r, bundle, allFixed) => {
          if (!r.finished) return;
          // The river's last bundle: the gate tag chapter (R6) comes soon, no road card of its own.
          if (allFixed && this.loc.id !== QUIET_LAKE.id) {
            sound.play('coin');
            const text = r.reward ? checklistRewardText(r.reward) : '';
            this.showToast(text ? `${bundle.name} done! ${text}` : `${bundle.name} done!`);
            this.storyTimerMs = Math.min(this.storyTimerMs, 6000);
            return;
          }
          sound.play('coin');
          const text = r.reward ? checklistRewardText(r.reward) : '';
          this.showToast(text ? `${bundle.name} done! ${text}` : `${bundle.name} done!`);
          // This bundle opened some gear in the shop (A3): a dot on the Shop button until she opens it, and a second toast.
          if (gearOpenedBy(bundle.id, this.player).length > 0) {
            this.shopDot = true;
            this.gearToastTimer?.remove();
            this.gearToastTimer = this.time.delayedCall(2600, () => this.showToast(tr('common.newGearInShop')));
          }
          if (allFixed) {
            this.panel?.close();
            sound.play('fanfare');
            this.panel = showRoadFixedCard(() => (this.panel = null));
          }
        },
      },
      () => (this.panel = null),
    );
  }

  // ---- Travel (slice 25a) ------------------------------------------------------------------------

  /** Can she drive now? Only with the line out of the water and nothing else going on (companions just fade with the screen). */
  private travelStatus(): { available: boolean; reason: string } {
    if (this.state.kind !== 'idle') return { available: false, reason: this.restKind() === 'waiting' ? 'Reel in first' : 'Not now' };
    const ok = canTravel({ fishing: this.state.kind, panelOpen: false, fading: !!this.sleepFade, busy: this.travel !== null || this.storyRun !== null });
    return ok ? { available: true, reason: '' } : { available: false, reason: 'Not now' };
  }

  /** "Drive there": the car rolls off the left edge, the screen goes dark, the road card shows, then the new place is built. */
  private startTravel(to: string): void {
    if (!this.travelStatus().available || to === this.loc.id || !ALL_LOCATIONS.some((l) => l.id === to)) return;
    if (to === POND_ID && this.pondStatusNow() !== 'open') return;
    this.travel = { to, ageMs: 0, card: null };
    sound.play('thunk'); // the car door
    window.setTimeout(() => sound.play('drive'), 350);
  }

  private updateTravel(deltaMs: number): void {
    if (this.coverCard) {
      // The new place has drawn a frame under the road card: let the card go.
      this.coverCard.close();
      this.coverCard = undefined;
    }
    const t = this.travel;
    if (!t) {
      if (this.arriveMs !== null) {
        this.arriveMs += deltaMs;
        const k = Math.min(1, this.arriveMs / ARRIVE_MS);
        this.carDx = -(CAR_SIZE.w + 8) * (1 - k) * (1 - k);
        if (this.arriveMs >= Math.max(ARRIVE_MS, ARRIVE_CLEAR_MS)) {
          this.arriveMs = null;
          this.carDx = 0;
        }
      }
      return;
    }
    t.ageMs += deltaMs;
    const k = Math.min(1, t.ageMs / DRIVE_OFF_MS);
    this.carDx = -(CAR_SIZE.w + 8) * k * k;
    if (t.ageMs >= DRIVE_OFF_MS && !t.card) {
      t.card = showRoadCard(this.loc.id, t.to, () => this.finishTravel());
    }
  }

  /** The black cover over the scene while driving off (0..1) and while arriving. */
  private travelCover(): number {
    if (this.travel) return Math.min(1, Math.max(0, (this.travel.ageMs - DRIVE_COVER_FROM_MS) / (DRIVE_OFF_MS - DRIVE_COVER_FROM_MS)));
    if (this.arriveMs !== null) return Math.max(0, 1 - this.arriveMs / ARRIVE_CLEAR_MS);
    return 0;
  }

  /** The road card is done: save the new place and the half hour on the clock, then rebuild the scene for the place. */
  private finishTravel(): void {
    const t = this.travel;
    if (!t) return;
    const total = this.clock.minute + TRAVEL_MINUTES;
    const clock = total >= 1440 ? { day: this.clock.day + 1, minute: total - 1440 } : { ...this.clock, minute: total };
    this.player = withPlace(this.player, t.to);
    this.clock = clock;
    this.persist();
    this.remount(true, t.card ?? undefined);
  }

  /** Replaces this scene with a fresh one for the place in the player's state (Phaser keeps a scene's fields across a restart). */
  private remount(arrive: boolean, card?: RoadCardHandle, extra?: { toast?: string; profile?: Profile; say?: string; keepClock?: boolean }): void {
    setHandoff({ player: this.player, clock: this.clock, arrive, card, ...extra });
    const game = this.game;
    window.setTimeout(() => {
      game.scene.stop('Lake');
      game.scene.remove('Lake');
      game.scene.add('Lake', LakeScene, true);
    }, 0);
  }

  // ---- The Underground lake (slice 61) ------------------------------------------------------

  /** Down through the ring of stones, or back up the rope: a short card, ten minutes on the clock, the place rebuilt. */
  private goUnder(down: boolean): void {
    if (this.descending || this.travel || this.panel || this.sleepFade || (down && !caveOpen(this.player))) return;
    const k = this.restKind();
    if (k !== 'idle' && k !== 'waiting') return;
    this.state = INITIAL_STATE;
    this.descending = true;
    sound.play('plop');
    const card = showCaveCard(down, () => {
      const total = this.clock.minute + CAVE_TRAVEL_MINUTES;
      this.clock = total >= 1440 ? { day: this.clock.day + 1, minute: total - 1440 } : { ...this.clock, minute: total };
      this.player = withPlace(this.player, down ? CAVE_ID : OLD_QUARRY.id);
      this.persist();
      this.remount(false, card, { keepClock: true, ...(down ? { say: tr('cave.arrive') } : {}) });
    });
  }

  /** The glowing caps: once a night they give up a little glow bait. */
  private tapCaps(): void {
    if (this.panel || this.sleepFade) return;
    const state = glowPickState(this.player, this.clock);
    if (state !== 'give') return this.showToast(tr(state === 'tonight' ? 'cave.tonight' : 'cave.enough'));
    this.setPlayer(pickGlow(this.player, this.clock));
    sound.play('tap');
    this.showToast(tr('cave.picked', { n: GLOW_PICK.give }));
    if (this.pajCanSpeak() && this.companions.state.bubble === null) this.companions.say(tr('cave.pickedLine'));
  }

  /** The cave's own frame, the doorstep's glow at the quarry, the camp keepsake; and now and then Bestia boofs at her own echo. */
  private drawCave(look: DayLook, deltaMs: number): void {
    const night = timeOfDay(this.clock.minute) === 'night';
    this.campMushroom?.update(this.elapsed, night ? 1 : timeOfDay(this.clock.minute) === 'dusk' ? 0.5 : 0);
    if (this.quarryView) {
      const open = caveOpen(this.player);
      this.quarryView.drawDoor(open, night ? 1 : 0, this.elapsed / 1000, look.worldTint);
      const calm = this.state.kind === 'idle' && !this.panel && !this.sleepFade && this.companions.state.bubble === null;
      if (open && night && calm && this.elapsed > 8000 && !isSeen(this.player.seen, 'caveRing') && this.pajCanSpeak()) {
        this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'caveRing') });
        this.companions.say(tr('cave.ringLine'));
      }
    }
    if (!this.caveView) return;
    this.caveView.update({
      elapsed: this.elapsed,
      deltaMs,
      ripe: glowPickState(this.player, this.clock) === 'give',
      stir: night && !this.player.log[FIRSTBORN.speciesId] && !firstbornSpent(this.player, this.clock),
    });
    this.echoInMs -= deltaMs;
    if (this.echoInMs > 0) return;
    this.echoInMs = 50_000 + Math.random() * 50_000;
    const c = this.companions.state;
    if (this.state.kind !== 'idle' || this.panel || this.sleepFade || !dogVisible(c) || c.mode === 'bed') return;
    sound.play('boof');
    this.time.delayedCall(650, () => sound.play('sleepyBoof'));
    if (!isSeen(this.player.seen, 'caveEcho') && this.pajCanSpeak() && c.bubble === null) {
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'caveEcho') });
      this.companions.say(tr('cave.boofEcho'));
    }
  }

  /** A tap on the car (never casts): asleep inside makes a "Zzz...", otherwise the road map. */
  private tapCar(): void {
    if (!this.mapAllowed()) return;
    this.markHint('car');
    // Asleep inside: a "Zzz..." puffs and the map opens anyway (it is only a panel, the sleep goes on).
    if (isInCar(this.companions.state)) {
      this.spawnZzz(true);
      if (Math.random() < 1 / 3) sound.play('sleepyBoof');
    }
    this.openMap();
  }

  private spawnZzz(big: boolean): void {
    const img = this.add
      .image(this.carPos.x + CAR_PARTS.window.x + 12, this.carPos.y + CAR_PARTS.window.y, big ? TEX.zBig : TEX.zSmall)
      .setDepth(Z.angler + 1);
    this.carZs.push({ img, age: 0 });
  }

  /**
   * Lake moments: the gap counts down only while she is idle or the bobber waits (no panel); a
   * fight or the show-off fades a moment on screen out quickly. Which one comes is core/moments.
   */
  private updateMoments(deltaMs: number): void {
    const kind = this.state.kind;
    const calm = (kind === 'idle' || kind === 'waiting') && !this.panel && !this.storyBusy();
    this.moments.setPaused(!momentClockRunning(kind));
    if (kind === 'fighting' || kind === 'caught') this.story.fadeOut();
    if (this.moments.kind === null) {
      if (this.debugMoment) {
        if (momentClockRunning(kind)) this.debugMoment.inMs -= deltaMs;
        if (this.debugMoment.inMs <= 0) {
          this.startMoment(this.debugMoment.kind);
          this.debugMoment = null;
        }
      } else if (this.loc.momentsId !== null) {
        // The sea's low tide is short: when it begins the next moment comes soon, so the wet sand gets its finds (slice 51c).
        if (this.loc.id === SEA_PIER.id) {
          const low = this.tideNow().state === 'low';
          this.momentGap = nudgeForLowTide(this.momentGap, this.wasLowTide, low);
          this.wasLowTide = low;
        }
        const r = tickScheduler(this.momentGap, deltaMs, calm, Math.random);
        this.momentGap = r.scheduler;
        if (r.due) this.dueMoment();
      }
    }
    sound.setUncanny(this.moments.uncanny || this.story.uncanny);
  }

  /** A moment is due: at the quarry, while O3 is next a daytime one may instead be the glint that opens it, and the random glint waits until O3 was told (slice 35d). */
  private dueMoment(): void {
    if (this.loc.id === OLD_QUARRY.id) {
      const day = inHourWindow(this.clock.minute, 7, 19);
      const roll = rollQuarryGlint(this.player, day, Math.random);
      if (roll) {
        this.setPlayer(roll);
        this.storyTimerMs = Math.min(this.storyTimerMs, 4000);
        return;
      }
    }
    // At the sea (slice 51c) the tide gates the rock-pool finds, and the random gull waits until S2 (the three-gull heist) was told so the chapter is not spoiled.
    const sea = this.loc.id === SEA_PIER.id;
    const exclude: MomentKind[] = sea && storyOf(this.player).done.S2 === undefined && this.storyOn ? ['gullHeist'] : [];
    this.startMoment(pickMoment(this.clock.minute, Math.random, this.lastMoment, this.loc.momentsId ?? undefined, exclude, sea ? this.tideNow().state : undefined, finaleSeen(storyOf(this.player))));
  }

  /**
   * A rock-pool find was tapped at the sea (slice 51c): it is counted for the sea checklist's Rock Pools and pays a few coins. Pajkel (or Bestia) says what it was, when he is up to say it.
   * Returns the coins.
   */
  private claimRockFind(find: RockFind): number {
    const r = findRockPool(this.player, Math.random);
    this.setPlayer(r.player);
    if (this.pajCanSpeak() && this.companions.state.bubble === null) {
      this.companions.say(pickLine(ROCK_FIND_LINES[find]));
      this.storyLineMs = Math.max(this.storyLineMs, 4000);
    }
    return r.coins;
  }

  /**
   * A fossil is found (the O3 glint or the random one): the next missing fossil is added (a few coins when all six are found) and its card opens, then Pajkel
   * makes his dino joke. Only while she is idle (the card needs her calm); false when it cannot open now, and nothing is given.
   */
  private openFossilCard(story: boolean): boolean {
    const calm = this.state.kind === 'idle' && !this.panel;
    // A random glint tapped while fishing (fix 2026-11-29): the fossil is kept at once with a toast; the card is skipped so the line stays in the water.
    if (!calm && !story) {
      const f = findFossil(this.player, Math.random);
      this.setPlayer(this.withGlintFlag(f.player));
      sound.play('dig');
      this.time.delayedCall(420, () => sound.play(f.fossil ? 'trophy' : 'coin'));
      this.showToast(f.fossil ? `Fossil found: ${f.fossil.name}!` : `+${f.coins} coins`);
      if (f.fossil && this.pajCanSpeak()) this.companions.say(pickLine(FOSSIL_LINES));
      return true;
    }
    if (!calm) return false;
    this.swallowUp = false;
    const f = findFossil(this.player, Math.random, story ? STORY_FOSSIL_ID : undefined);
    this.setPlayer(story ? f.player : this.withGlintFlag(f.player));
    sound.play('dig');
    this.time.delayedCall(420, () => sound.play(f.fossil ? 'trophy' : 'coin'));
    this.panel = showFossilCard({ fossil: f.fossil, coins: f.coins, have: fossilsOf(f.player).length, total: FOSSIL_TOTAL }, () => {
      this.panel = null;
      this.storyLineMs = Math.max(this.storyLineMs, 1000);
      if (story) this.story.clear();
      // The story glint's own line comes with the chapter (o3); a random find gets a dino joke, when Pajkel is up to say it.
      if (!story && f.fossil && this.pajCanSpeak()) this.companions.say(pickLine(FOSSIL_LINES));
    });
    return true;
  }

  /** A random glint found before O3 also counts as O3's glint, so the chapter follows when today's cap allows. */
  private withGlintFlag(p: PlayerState): PlayerState {
    return this.loc.id === OLD_QUARRY.id && p.milestones?.glint !== true ? withFlag(p, 'glint') : p;
  }

  /** O3: the fossil showed in the wall. The chapter counts as seen, and the first fossil (the fish with one eye too many) gets its card. */
  private openStoryFossil(): void {
    if (!this.storyRun || this.storyRun.chapter.kind !== 'fossil') return;
    if (!this.openFossilCard(true)) {
      // She is not idle (a fight came up): the picture goes and the chapter comes back a bit later.
      this.story.clear();
      this.storyFinished(false);
      return;
    }
    this.completeChapter();
  }

  private startMoment(kind: MomentKind): void {
    this.lastMoment = kind;
    this.moments.spawn(kind);
    if (kind === 'duck') sound.play('boof'); // Bestia sees the duck
  }

  /** The bottle's note card (the worms inside are granted at once). Only while idle. */
  private openBottleCard(): void {
    if (this.state.kind !== 'idle' || this.panel) return;
    this.swallowUp = false;
    const r = openBottle(this.player, this.clock.minute, Math.random, finaleSeen(storyOf(this.player)));
    this.setPlayer(r.player);
    // In the season some notes are Christmas notes (slice 48).
    const xmasNote = inSeason(this.today) && Math.random() < 0.4 ? pickLine(trList('xmas.notes')) : null;
    // The post-story notes (slice 51f) may name the dog or the companion.
    this.panel = showBottleCard({ ...r.contents, text: fillText(xmasNote ?? r.contents.text) }, () => (this.panel = null));
  }

  // ---- Story chapters (slice 21) ----------------------------------------------------------------

  /**
   * Today's chapter at this place, ready to be told: null while it waits (the night blink before Pajkel is in the car),
   * so the sign shows no seal and a tap on it cannot start it early as the day bottle.
   */
  private dueChapter(): ChapterDef | null {
    const chapter = this.nextChapter();
    return chapter && chapterWaits(chapter, this.clock.minute, isInCar(this.companions.state)) ? null : chapter;
  }

  /** Today's chapter at this place: the dev flag, else the pure date rule (only when the story is on). */
  private nextChapter(): ChapterDef | null {
    if (!this.storyOn || this.loc.storyPlaceId === null) return null;
    return this.storyDev ?? todaysChapter(storyOf(this.player), this.today, this.loc.storyPlaceId, this.currentMilestones(), this.checklistCatchUp());
  }

  /** Which chapter milestones are met (all of them with the dev flag ?milestones=all). */
  private currentMilestones(): Record<string, boolean> {
    const base = this.milestonesAll ? ALL_MILESTONES : storyMilestones(this.player);
    // The finale (S5, slice 51f) is due by the clock, not by a flag of the save: the sea checklist done, then the next dawn (or, if it was missed, her next visit).
    return this.loc.id === SEA_PIER.id ? { ...base, S5: base.S5 === true || this.finaleModeNow() !== null } : base;
  }

  /** Is the finale due now, and how (`dawn` or `late`)? Null away from the sea. */
  private finaleModeNow(): 'dawn' | 'late' | null {
    return this.loc.id === SEA_PIER.id ? finaleMode(storyOf(this.player), absMinute(this.clock.day, this.clock.minute), this.clock.minute) : null;
  }

  /** The story compass for the notice board's Story tab (slice 42): the places she can reach, where she stands first. */
  private compassRows(): CompassRow[] {
    const riverDone = this.travelAny || this.journalAll || checklistAllDone(this.player, 'river-bend');
    const open = openPlaceIds(this.travelAny || this.roadFixed(), this.loc.id, riverDone);
    return storyCompass(storyOf(this.player), this.currentMilestones(), this.today, this.loc.storyPlaceId ?? QUIET_LAKE.id, this.checklistCatchUp(), open, { 'sea-pier': seaChecklistDone(this.player) });
  }

  /** A chapter is due or being told: random moments wait. */
  private storyBusy(): boolean {
    return this.storyRun !== null || this.dueChapter() !== null;
  }

  /** The small extras (slice 62: Bestia's find, the derby's results) let a chapter go first, but one left waiting holds them back only this long. */
  private storyHolds(): boolean {
    return this.storyRun !== null || (this.dueChapter() !== null && this.elapsed < 60_000);
  }

  /** The wax seal on the notice board: today's chapter is waiting or out on the water. */
  private storyBadge(): boolean {
    return this.storyBusy();
  }

  /** Pajkel can say something: not in bed (asleep, going to bed, waking), and not while the birthday or the fireworks play (their lines are the party's). */
  private pajCanSpeak(): boolean {
    return this.companions.state.mode !== 'bed' && !this.dance && !this.party?.birthdayOn && !this.party?.fireworksOn;
  }

  /** Real ms until Pajkel's next rare-fish hint: sooner on a foggy day (the weather Old Mossback needs). */
  private hintGap(): number {
    // The weather of the hinted fish: fog for Old Mossback at the lake, overcast (the Barbel King) or windy (the Ferry pike) at the river.
    const w = this.weatherId();
    const matching = this.loc.id === RIVER_BEND.id ? w === 'overcast' || w === 'windy' : this.loc.id === OLD_QUARRY.id ? w === 'overcast' || w === 'sunny' : w === 'fog';
    const g = matching ? HINT_GAP_MS.matching : HINT_GAP_MS.normal;
    return g.min + Math.random() * (g.max - g.min);
  }

  private storyCalm(): boolean {
    const c = this.companions.state;
    const calmKind = this.state.kind === 'idle' || this.restKind() === 'waiting';
    return calmKind && !this.panel && !this.sleepFade && !this.bedPending && (c.mode !== 'bed' || isInCar(c)) && this.moments.kind === null && this.story.kind === null;
  }

  private updateStory(deltaMs: number): void {
    // First night visit: the game clock at or after 21:00 while playing (Q4's milestone).
    if (this.player.milestones?.night !== true && isNightVisit(this.clock.minute)) this.setPlayer(withFlag(this.player, 'night'));
    // At the river, the dusk (or the night coming without a dusk visit) opens R4 (slice 25e); the pure helper returns the same player when nothing changes.
    if (this.loc.id === RIVER_BEND.id) {
      const seen = recordRiverVisit(this.player, this.clock.minute);
      if (seen !== this.player) this.setPlayer(seen);
    }
    // At the quarry, the visit (O1) and the noon hours (O4) are recorded the same way (slice 35d).
    if (this.loc.id === OLD_QUARRY.id) {
      const seenHere = recordQuarryVisit(this.player, this.clock.minute);
      if (seenHere !== this.player) this.setPlayer(seenHere);
    }
    // At the sea, the visit (S1) and the real date of her latest visit (S2 and S3 want a later day than the chapter before) are recorded (slice 51c).
    if (this.loc.id === SEA_PIER.id) {
      const seenHere = recordSeaVisit(this.player, this.today);
      if (seenHere !== this.player) this.setPlayer(seenHere);
      // The sea checklist is done: remember when, so the finale waits for the next dawn after it (slice 51f). Looked at once a second.
      this.finaleArmMs -= deltaMs;
      if (this.finaleArmMs <= 0) {
        this.finaleArmMs = 1000;
        const st = storyOf(this.player);
        if (st.finaleArmed === undefined && !finaleSeen(st)) {
          const armed = armFinale(st, this.player, absMinute(this.clock.day, this.clock.minute));
          if (armed.finaleArmed !== undefined) this.setPlayer({ ...this.player, story: armed });
        }
      }
    }
    // The epilogue's line: the first 06:00 after the Pale One came back, Pajkel asks about the old friend (queued; he says it when he can speak).
    {
      const st = storyOf(this.player);
      if (st.epilogue && !st.morningSaid && morningLineDue(st, absMinute(this.clock.day, this.clock.minute))) this.setPlayer({ ...this.player, story: markMorningSaid(st) });
    }
    // The Ferryman's card (slice 25f), like the Pale One's.
    if (this.ferrymanCardPending && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.ferrymanCardPending = false;
      this.swallowUp = false;
      this.setPlayer({ ...this.player, story: markFerrymanSeen(storyOf(this.player), this.today) });
      this.panel = showStoryCard(FERRYMAN_BEAT.title, FERRYMAN_BEAT.lines, () => {
        this.panel = null;
        this.storyLineMs = Math.max(this.storyLineMs, 1000);
      });
    }
    // The Ironjaw's card (slice 35e), like the Ferryman's.
    if (this.ironjawCardPending && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.ironjawCardPending = false;
      this.swallowUp = false;
      this.setPlayer({ ...this.player, story: markIronjawSeen(storyOf(this.player), this.today) });
      this.panel = showStoryCard(IRONJAW_BEAT.title, IRONJAW_BEAT.lines, () => {
        this.panel = null;
        this.storyLineMs = Math.max(this.storyLineMs, 1000);
      });
    }
    // The Other Angler's card (slice 51d), like the Ironjaw's.
    if (this.anglerCardPending && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.anglerCardPending = false;
      this.swallowUp = false;
      this.setPlayer({ ...this.player, story: markOtherAnglerSeen(storyOf(this.player), this.today) });
      this.panel = showStoryCard(OTHER_ANGLER_BEAT.title, OTHER_ANGLER_BEAT.lines, () => {
        this.panel = null;
        this.storyLineMs = Math.max(this.storyLineMs, 1000);
      });
    }
    // The chest's card (slice 53), after the catch screen and any bag-full card.
    if (this.chestLoot && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      const loot = this.chestLoot;
      this.chestLoot = null;
      this.swallowUp = false;
      this.openTreasureCard(loot);
    }
    // The Firstborn's card (slice 61), after its first catch.
    if (this.firstbornCardPending && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.firstbornCardPending = false;
      this.swallowUp = false;
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'firstbornCard') });
      this.panel = showStoryCard(tr('cave.story.title'), [...trList('cave.story.lines')], () => {
        this.panel = null;
        this.companions.say(tr('cave.after'));
        this.storyLineMs = Math.max(this.storyLineMs, 4000);
      });
    }
    // The Pale One card and Pajkel's queued lines.
    if (this.paleCardPending && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.paleCardPending = false;
      this.swallowUp = false;
      this.setPlayer({ ...this.player, story: markPaleSeen(storyOf(this.player), this.today) });
      this.panel = showStoryCard(PALE_BEAT.title, PALE_BEAT.lines, () => {
        this.panel = null;
        this.storyLineMs = Math.max(this.storyLineMs, 1000);
      });
    }
    // The epilogue (E1, slice 51f): the Pale One came back, and so did she.
    if (this.epiloguePending && !this.paleCardPending && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.epiloguePending = false;
      this.swallowUp = false;
      this.setPlayer({ ...this.player, story: markEpilogueSeen(storyOf(this.player), this.today, absMinute(this.clock.day, this.clock.minute)) });
      this.panel = showStoryCard(E1_BEAT.title, E1_BEAT.lines, () => {
        this.panel = null;
        this.storyLineMs = Math.max(this.storyLineMs, 1000);
      });
    }
    this.storyLineMs = Math.max(0, this.storyLineMs - deltaMs);
    const calmKind = this.state.kind === 'idle' || this.restKind() === 'waiting';
    // Pajkel's welcome back, then his weather line, once per weather change (real hour), a few seconds after the first calm moment (slice 23b).
    this.updateWelcome(deltaMs, calmKind && !this.panel && !this.nameCardOpen && !this.sleepFade && this.companions.state.bubble === null && this.pajCanSpeak());
    const wid = this.weatherId();
    if (wid && this.elapsed > 3500 && calmKind && !this.panel && !this.nameCardOpen && !this.sleepFade && this.companions.state.bubble === null && this.pajCanSpeak() && weatherLineDue(this.player.weatherSeen, this.weatherKey)) {
      this.setPlayer({ ...this.player, weatherSeen: this.weatherKey });
      this.companions.say(pickLine(wid === 'rain' && inWinter(this.today) ? SNOW_LINES : weatherLinesFor(wid, this.clock.minute)));
      this.storyLineMs = Math.max(this.storyLineMs, 4000);
    }
    // A trophy's weather and time are right now (2026-11-29, nobody found the Barbel King): Pajkel says plainly what to do, once per window.
    if (wid && this.elapsed > 6000 && calmKind && !this.panel && !this.nameCardOpen && !this.sleepFade && this.companions.state.bubble === null && this.pajCanSpeak() && this.storyLineMs <= 0) {
      // Old Flat needs lugworms, which only the bait spade digs: no nudge before it (its notice-board hint says so softly).
      const id = trophyWindowNow(this.loc.id, wid, this.clock.minute, (sp) => !!this.player.log[sp] || (sp === 'oldFlat' && !seaGearOf(this.player).spade), this.loc.id === SEA_PIER.id ? this.tideNow().state : undefined);
      const key = id ? `${this.clock.day}:${timeOfDay(this.clock.minute)}:${this.weatherKey}:${id}` : '';
      const bait = chosenBait(this.player);
      const miss = id ? trophyBaitMiss(id, bait) : undefined;
      if (id && key !== this.trophyNudgeKey && TROPHY_NOW_LINES[id]) {
        this.trophyNudgeKey = key;
        this.companions.say(TROPHY_NOW_LINES[id]);
        this.storyLineMs = Math.max(this.storyLineMs, 5000);
      } else if (id && miss && `${key}:${bait ?? 'worm'}` !== this.trophyBaitKey && this.state.kind === 'waiting') {
        // Fishing in the window with the wrong bait: he names the right one, once per window and bait.
        this.trophyBaitKey = `${key}:${bait ?? 'worm'}`;
        this.companions.say(TROPHY_BAIT_LINE.replace('{bait}', baitById(miss)?.name ?? miss).replace('{fish}', TROPHY_SHORT[id] ?? 'It'));
        this.storyLineMs = Math.max(this.storyLineMs, 5000);
      }
    }
    // Pajkel hints at Old Mossback now and then while idle (slice 23d), more often on a foggy day; not once it is caught.
    if (this.hintLineMs < 0) this.hintLineMs = this.hintGap();
    this.hintLineMs -= deltaMs;
    if (this.hintLineMs <= 0 && calmKind && !this.panel && !this.nameCardOpen && !this.sleepFade && this.companions.state.bubble === null && this.pajCanSpeak() && this.storyLineMs <= 0) {
      this.hintLineMs = this.hintGap();
      // He hints at a trophy of this place he has a line for and she has not caught (slice 25f: the lake's Old Mossback, the river's Barbel King and Ferry pike).
      const hintable = (PAJKEL_HINT_FISH[this.loc.id] ?? []).filter((id) => !this.player.log[id]);
      if (this.loc.cave) {
        if (!this.player.log[FIRSTBORN.speciesId]) {
          this.companions.say(pickLine(trList('cave.hint')));
          this.storyLineMs = Math.max(this.storyLineMs, 4000);
        }
      } else if (this.loc.ice && !this.player.log[FROSTJAW.speciesId]) {
        this.companions.say(pickLine(trList('pond.hint')));
        this.storyLineMs = Math.max(this.storyLineMs, 4000);
      } else if (hintable.length > 0) {
        this.companions.say(pickLine(PAJKEL_HINT_LINES[hintable[Math.floor(Math.random() * hintable.length)]]));
        this.storyLineMs = Math.max(this.storyLineMs, 4000);
      }
    }
    if (this.storyLineMs <= 0 && calmKind && !this.panel && !this.sleepFade && this.companions.state.bubble === null) {
      const next = nextLine(storyOf(this.player), this.pajCanSpeak());
      if (next) {
        this.setPlayer({ ...this.player, story: next.story });
        this.companions.say(next.text);
        this.storyLineMs = STORY_TUNING.lineGapMs.min + Math.random() * (STORY_TUNING.lineGapMs.max - STORY_TUNING.lineGapMs.min);
      } else if (this.storyOn && !this.storyRun && !this.storyDev && this.story.kind === null && this.pajCanSpeak() && this.loc.storyPlaceId !== null && capLineDue(storyOf(this.player), this.currentMilestones(), this.today, this.loc.storyPlaceId, this.checklistCatchUp())) {
        // The next chapter is ready but today's cap is reached: Pajkel says why not now, once per real date (slice 42).
        this.setPlayer({ ...this.player, story: markCapSaid(storyOf(this.player), this.today) });
        this.companions.say(tr('pajkel.story.capToday'));
        this.storyLineMs = STORY_TUNING.lineGapMs.min + Math.random() * (STORY_TUNING.lineGapMs.max - STORY_TUNING.lineGapMs.min);
      }
    }
    // The chapter: first Q3's line before the bottle, then the delivery timer.
    const run = this.storyRun;
    if (run && run.preMs > 0) {
      run.preMs -= deltaMs;
      if (run.preMs <= 0) this.story.start('bottle');
      return;
    }
    if (run || !this.storyOn) return;
    // The night blink waits (the timer is held) until Pajkel is asleep in the car, then fires soon after.
    const chapter = this.dueChapter();
    const waits = chapter === null && this.nextChapter() !== null;
    if (waits) this.storyWaiting = true;
    else if (this.storyWaiting) {
      this.storyWaiting = false;
      this.storyTimerMs = Math.min(this.storyTimerMs, 5000);
    }
    if (!chapter && this.nextChapter() === null) this.updateSecondBlink(deltaMs);
    if (!chapter || !this.storyCalm()) return;
    // The finale does not wait the usual minute: the dawn is short.
    if (chapter.kind === 'finale') this.storyTimerMs = Math.min(this.storyTimerMs, STORY_TUNING.finaleDelayMs);
    this.storyTimerMs -= deltaMs;
    if (this.storyTimerMs <= 0) this.beginChapter(chapter);
  }

  /** Q4 was told by day: the first calm night at the quiet lake with Pajkel asleep in the car, the blink plays once more. */
  private updateSecondBlink(deltaMs: number): void {
    const q4 = chapterById('Q4');
    const here = q4 !== undefined && this.loc.storyPlaceId !== null && chaptersOf(this.loc.storyPlaceId).some((c) => c.id === q4.id);
    const night = timeOfDay(this.clock.minute) === 'night';
    if (!q4 || !here || !secondBlinkDue(storyOf(this.player), night, isInCar(this.companions.state))) {
      this.secondBlinkMs = -1;
      return;
    }
    if (!this.storyCalm()) return; // a fight or panel: the timer waits where it is
    if (this.secondBlinkMs < 0) this.secondBlinkMs = 5000;
    this.secondBlinkMs -= deltaMs;
    if (this.secondBlinkMs > 0) return;
    this.secondBlinkMs = -1;
    this.storyRun = { chapter: q4, night: true, preMs: 0, bonus: 'blink' };
    this.story.start('blink');
  }

  private beginChapter(chapter: ChapterDef): void {
    const c = this.companions.state;
    this.storyRun = { chapter, night: false, preMs: 0 };
    switch (chapter.kind) {
      case 'card':
      case 'posts':
      case 'stick': {
        // A card (River bend R1, R2, R6) opens only while she is idle; with the line out it waits a few seconds and tries again.
        if (this.state.kind !== 'idle' && this.cardShownFor !== chapter.id) {
          this.storyRun = null;
          this.storyTimerMs = STORY_TUNING.retryMs / 4;
          return;
        }
        const play = () => {
          // R1 counts as seen when the stick starts to float (it plays out, or ends with a tap, on its own).
          if (chapter.kind === 'stick' || chapter.kind === 'posts') {
            this.story.start(chapter.kind);
            this.completeChapter();
          }
          else this.completeChapter();
        };
        if (this.cardShownFor === chapter.id) play();
        else this.openChapterCard(chapter, play);
        break;
      }
      case 'bottle': {
        const before = chapter.before ?? [];
        if (before.length > 0 && this.pajCanSpeak()) {
          // He says his line first; the bottle floats in a few seconds later.
          this.companions.say(lineText(before[0]) ?? '');
          this.storyRun.preMs = 3600;
        } else {
          if (before.length > 0) this.setPlayer({ ...this.player, story: queueLines(storyOf(this.player), before) });
          this.story.start('bottle', chapter.drift === true);
        }
        break;
      }
      case 'blink': {
        const night = blinkIsNight(isInCar(c), timeOfDay(this.clock.minute) === 'night');
        this.storyRun.night = night;
        this.story.start(night ? 'blink' : 'bottle');
        break;
      }
      case 'finale': {
        // S5 (slice 51f): only with the line in, Pajkel awake and nothing else on screen; else it tries again in a moment. Both are called back to the pier first.
        companionPress(this.companions.state, 'idle');
        if (this.state.kind !== 'idle' || !this.pajCanSpeak() || this.moments.kind !== null || this.panel) {
          this.storyRun = null;
          this.storyTimerMs = STORY_TUNING.finaleDelayMs / 2;
          return;
        }
        this.finale.start(inFinaleDawn(this.clock.minute) ? 'dawn' : 'late');
        break;
      }
      case 'eye': {
        // O5 (slice 35d): the eye under the shelf by night (21:00-05:00), the sealed bottle by day.
        const night = isNightVisit(this.clock.minute);
        this.storyRun.night = night;
        this.story.start(night ? 'eye' : 'bottle');
        break;
      }
      default:
        this.story.start(chapter.kind);
    }
  }

  /** The card of a chapter (slice 25e); closing it goes on with `then` (the picture, or the chapter counts as seen). */
  private openChapterCard(chapter: ChapterDef, then: () => void): void {
    if (!chapter.card) {
      then();
      return;
    }
    this.swallowUp = false;
    this.cardShownFor = chapter.id;
    this.panel = showChapterCard(chapter.card, () => {
      this.panel = null;
      this.storyLineMs = Math.max(this.storyLineMs, 1000);
      then();
    });
  }

  /** The shine was tapped (slice 51f): what it did, then the gift; the Pale Scale goes round her neck and the sea comes back to life. */
  private openFinaleCards(): void {
    this.swallowUp = false;
    this.panel = showStoryCard(FINALE_CARD.title, FINALE_CARD.lines, () => {
      this.panel = null;
      this.panel = showStoryCard(
        FINALE_GIFT.title,
        FINALE_GIFT.lines,
        () => {
          this.panel = null;
          this.storyLineMs = Math.max(this.storyLineMs, 1500);
          this.completeChapter();
          this.setPlayer(giveItem(this.player, PENDANT_ID));
          this.finale.cardsDone();
          this.showToast(tr('finale.worn'));
        },
        spriteCanvas(scaleSprite(), 36),
      );
    });
  }

  /** A self-playing picture ended; cut short (a fight) means it is not seen and comes back a bit later. */
  private storyFinished(seen: boolean): void {
    if (!this.storyRun) return;
    const bonus = this.storyRun.bonus === 'blink';
    if (seen && bonus) {
      this.setPlayer({ ...this.player, story: markSecondBlink(storyOf(this.player)) });
      this.storyRun = null;
      this.storyLineMs = Math.max(this.storyLineMs, 700);
    } else if (seen) this.completeChapter();
    else {
      this.storyRun = null;
      this.storyTimerMs = STORY_TUNING.retryMs;
      if (bonus) this.secondBlinkMs = STORY_TUNING.retryMs;
    }
  }

  /** The sealed bottle was tapped: its note card opens and the chapter counts as seen. Only while idle. */
  private openStoryBottle(): void {
    const run = this.storyRun;
    if (!run || this.state.kind !== 'idle' || this.panel) return;
    this.swallowUp = false;
    const text = run.chapter.text ?? '';
    this.story.clear();
    this.completeChapter();
    this.panel = showBottleCard({ noteId: run.chapter.id, text, worms: 0 }, () => {
      this.panel = null;
      this.storyLineMs = Math.max(this.storyLineMs, 1000);
    });
  }

  /** She has seen the chapter: it is saved with today's date and Pajkel's lines are queued. */
  private completeChapter(): void {
    const run = this.storyRun;
    if (!run) return;
    const lines = run.chapter.kind === 'blink' ? blinkLines(run.night) : run.chapter.kind === 'eye' ? eyeLines(run.night) : undefined;
    // Q7 after the road was fixed: the alternative line, remembered for the journal.
    const late = run.chapter.id === 'Q7' && this.roadFixed();
    this.setPlayer({ ...this.player, story: markSeen(storyOf(this.player), run.chapter.id, this.today, late ? q7Lines(true) : lines, run.night, late) });
    if (this.storyDev?.id === run.chapter.id) this.storyDev = null;
    this.storyRun = null;
    this.storyTimerMs = rollStoryDelay();
    this.storyLineMs = Math.max(this.storyLineMs, 700);
  }

  /** How eerie the lake is right now (pure rule in core/eerie): eases the picture and tells the sound. */
  private updateEerie(deltaMs: number, snap = false): void {
    const s = this.state;
    const fightingLegend = s.kind === 'fighting' && isLegendary(speciesById(s.hooked.speciesId));
    const level = eerieLevel(this.clock.minute, fightingLegend);
    const ironjawFight = fightingLegend && s.kind === 'fighting' && s.hooked.speciesId === IRONJAW.speciesId;
    // The Ironjaw is a noon fight: the drone and the quiet, but not the Pale One's green wash.
    const look = ironjawFight ? { ...eerieLook(level), tint: 0 } : eerieLook(level);
    const k = snap ? 1 : 1 - Math.exp(-deltaMs / EERIE_EASE_MS);
    // The finale (slice 51f): the sea goes flat and takes the Pale One's green stillness.
    const fin = this.finale?.flat ?? 0;
    this.eerieTint += (Math.max(look.tint, FINALE.tint * fin) - this.eerieTint) * k;
    this.eerieCalm += (Math.max(look.calm, this.story.calm, fin) - this.eerieCalm) * k;
    sound.setFinale(fin, this.finale?.glow ?? 0);
    this.driftT += (deltaMs / 1000) * (1 - 0.9 * this.eerieCalm);
    sound.setEerie(level);
    // The Ironjaw's noon window (slice 35e): the water brightens a step, the ring of stones shows, the crickets hush and a low hum rings.
    const noonOpen = noonWindowOpen(this.loc.id, this.clock.minute, this.weatherId(), this.noonDev);
    this.noonK += ((noonOpen ? 1 : 0) - this.noonK) * (snap ? 1 : 1 - Math.exp(-deltaMs / (NOON_WINDOW.ease / 2.2)));
    if (!noonOpen && this.noonK < 0.003) this.noonK = 0;
    sound.setNoon(this.noonK);
    if (noonOpen && this.noonK > 0.5 && !this.noonToasted) {
      this.noonToasted = true;
      this.showToast(tr('common.noonToast'));
    }
    // The Other Angler's lantern window (slice 51d): a faint light bobs far out, the gulls fall silent, the swell flattens a step and a hollow tone plays.
    const lanternOpen = lanternWindowOpen(this.loc.id, this.clock.minute, this.loc.id === SEA_PIER.id ? this.tideNow().state : undefined, this.lanternDev);
    this.lanternK += ((lanternOpen ? 1 : 0) - this.lanternK) * (snap ? 1 : 1 - Math.exp(-deltaMs / (LANTERN_WINDOW.ease / 2.2)));
    if (!lanternOpen && this.lanternK < 0.003) this.lanternK = 0;
    sound.setLantern(this.lanternK);
    if (lanternOpen && this.lanternK > 0.5 && !this.lanternToasted) {
      this.lanternToasted = true;
      this.showToast(tr('common.lanternToast'));
    }
    // The Ferryman's window (slice 25f): at dusk at the river the rope creaks by itself now and then and the current slows for a moment.
    const ferryOpen = this.ferryDev || ferryWindowOpen(this.loc.id, this.clock.minute);
    this.ferryMs = ferryOpen ? this.ferryMs + deltaMs : 0;
    this.ferryNow = ferryOpen ? ferryCreak(this.ferryMs) : ferryCreak(-1);
    if (!ferryOpen) this.ferryHeard = -1;
    else if (this.ferryNow.soundDue && this.ferryNow.index !== this.ferryHeard) {
      this.ferryHeard = this.ferryNow.index;
      sound.play('creak');
      // The first time the window opens: a quiet hint that something is going on (once per session).
      if (!this.ferryToasted) {
        this.ferryToasted = true;
        this.showToast('The ferry rope creaks... with no wind.');
      }
    }
  }

  /** Ambient follows the game clock; the reel clicks while the catch bar is held; the dog barks at fetch. */
  private updateSound(deltaMs: number): void {
    sound.setMinute(this.clock.minute);
    sound.setCamp(this.weatherId(), hasCamp(this.player, 'campfire')); // slice 27: the rain, wind and campfire beds
    sound.setRiver(this.loc.background === 'river'); // M2 groundwork B: the river current layer
    sound.setSea(this.loc.background === 'sea'); // slice 51a: surf, gulls, a buoy bell, the foghorn in fog
    sound.setQuarry(this.loc.background === 'quarry' || this.loc.background === 'pond' || this.loc.cave === true);
    sound.setCave(this.loc.cave === true); // slice 35a: still water, a drip echo, no frogs
    if ((this.travel !== null) !== this.travelSent) sound.setTravel((this.travelSent = this.travel !== null)); // slice 52: the ambience ducks while the car drives off and comes back at the new place (only on a change, so the sound board's own switch stays)
    const warnNow = this.state.kind === 'fighting' && this.state.line?.phase === 'warn';
    if (warnNow && !this.wasWarn) sound.play('splash'); // slice 52: the surge's telegraph can be heard too
    this.wasWarn = warnNow;
    sound.reel(deltaMs, (this.state.kind === 'fighting' && this.state.bar.holding) || (this.state.kind === 'spinning' && this.state.spin.holding));
    const play = this.companions.state;
    const phase = play.mode === 'play' ? play.play.phase : null;
    if (phase !== this.lastPlayPhase && (phase === 'bring' || phase === 'dodge' || phase === 'spin')) sound.play('boof');
    this.lastPlayPhase = phase;
    // Bestia's woof after a five-skip pebble (slice 26b).
    if (play.woofMs > this.lastWoofMs) sound.play('boof');
    this.lastWoofMs = play.woofMs;
    // Bedtime: Bestia boofs when called, and the car door thunks shut (going in and coming out).
    const bp = play.mode === 'bed' ? (play.bed?.phase ?? null) : null;
    if (bp !== this.lastBedPhase) {
      if (bp === 'call') sound.play('boof');
      if (bp === 'doorShut' || bp === 'exitShut') sound.play('thunk');
    }
    this.lastBedPhase = bp;
  }

  private send(input: FishingInput): void {
    const prev = this.state;
    // Dev flag ?rare=<id>: the cast that lands now bites that trophy, once.
    const forceRare = this.rareDev !== null && input.type === 'landed' && prev.kind === 'casting';
    // At an ice hole the forced fish is whichever bite comes next.
    const forceIce = this.rareDev !== null && prev.kind === 'jigging';
    const { state: next, events } = step(prev, input, forceRare || forceIce ? { ...this.ctx, speciesOverride: this.rareDev! } : this.ctx);
    if (forceRare || (forceIce && next.kind === 'bite')) this.rareDev = null;
    if (prev.kind === 'jigging' && next.kind === 'jigging') this.jigFeedback(prev.jig, next.jig);
    this.fightToasts = next.kind === 'fighting';
    // A release that was too short for a cast: say how it works.
    if (prev.kind === 'charging' && next.kind === 'idle' && input.type === 'release') this.showToast('Hold to charge, release to cast');
    for (const e of events) this.onEvent(e);
    if (next === prev) return;
    // The Firstborn's one visit of the night is used the moment it bites (slice 61): a missed hook or a reload gives no other.
    if (next.kind === 'bite' && prev.kind !== 'bite' && next.hooked.speciesId === FIRSTBORN.speciesId) this.setPlayer(spendFirstborn(this.player, this.clock));
    if (next.kind !== prev.kind) {
      this.anim = 0;
      this.stateAge = 0;
    }
    // A fish hooked at the river fights from where the drifted bobber was (slice 25c).
    if (next.kind === 'fighting' && (prev.kind === 'bite' || prev.kind === 'spinning')) {
      const spot = this.driftSpot(prev.kind === 'bite' ? prev.drift : prev.spin.drift, prev.kind === 'bite' ? prev.aimX : undefined);
      this.fightFrom = spot.x === BOBBER_X && spot.dy === 0 ? null : { x: spot.x, dy: spot.dy };
    } else if (next.kind !== 'fighting') {
      this.fightFrom = null;
    }
    this.state = next;
    if (next.kind === 'idle') this.spin.end();
    if (next.kind === 'caught' && prev.kind !== 'caught' && next.hooked.speciesId === FROSTJAW.speciesId) this.sayAfterShowOff(tr('pond.caught'));
    // The show-off is over: the fish goes into the bag (or the bag-full card asks).
    if (prev.kind === 'caught' && next.kind === 'idle') this.stowCatch(prev.hooked);
  }

  /** What a jig tap sounds like, and Pajkel's two words about it (slice 60). */
  private jigFeedback(before: JigState, after: JigState): void {
    if (after.sinceTapMs !== 0 || before.sinceTapMs === 0) return;
    sound.play('tap');
    const spooked = after.spookMs > before.spookMs;
    const calm = this.companions.state.bubble === null && this.pajCanSpeak();
    if (spooked && calm) this.companions.say(tr('pond.spooked'));
    else if (calm && !isSeen(this.player.seen, 'pondJig')) {
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'pondJig') });
      this.companions.say(tr('pond.jigLine'));
    }
  }

  /** Where and how the fish in hand was caught, for the river checklist's story slots (slice 25e). */
  private catchCtx(): { place: string; fetch: boolean; sight: boolean; tide?: TideState } {
    return { place: this.loc.id, fetch: this.catchFetch, sight: this.catchSight, ...(this.loc.id === SEA_PIER.id ? { tide: this.tideNow().state } : {}) };
  }

  /**
   * A won fight goes in the log before the bag decision. A new species gets the longer show-off;
   * a new species or record makes the companions react bigger.
   */
  private noteCatch(hooked: HookedFish, zone: ZoneId, celebrate: boolean, perfect = false, distanceM?: number, lure = false): void {
    const logBefore = this.player.log;
    const r = recordCatch(logBefore, hooked, perfect);
    const species = speciesById(hooked.speciesId);
    this.catchPerfect = perfect;
    this.catchMinute = this.clock.minute;
    this.catchFetch = this.companions.state.mode === 'play';
    this.catchStar = species ? catchTierFor(species, hooked.lengthCm, perfect) : 'none';
    this.catchFotd = hooked.speciesId === this.fotdId();
    this.catchFits = !slipsAway(hooked.speciesId) && !isTrophy(species) && this.player.bag.length < bagSlotsOf(this.player) && this.loc.checklistId !== null && fittingSlots(this.player, toBagFish(hooked, undefined, perfect, this.catchMinute, this.catchCtx()), this.loc.checklistId).length > 0;
    // The catch also moves today's quests (the game clock gives the time of day, the log the record). Not underground (slice 61).
    const q = this.loc.cave ? { player: { ...this.player, log: r.log } } : applyCatchToPlayer({ ...this.player, log: r.log }, {
      speciesId: hooked.speciesId,
      zone,
      timeOfDay: timeOfDay(this.clock.minute),
      isRecord: r.outcome.kind === 'newRecord',
      lure,
    });
    // ...and the weekly quest (slice 33).
    const wk = this.loc.cave ? { player: q.player, completed: false } : applyWeeklyCatch(q.player, { speciesId: hooked.speciesId, timeOfDay: timeOfDay(this.clock.minute), isRecord: r.outcome.kind === 'newRecord', gold: isGoldOrBetter(this.catchStar), placeId: this.loc.id, lure });
    if (wk.completed) this.pendingToasts = enqueueToast(this.pendingToasts, 'Weekly quest done! Claim it on the board');
    q.player = wk.player;
    this.setPlayer(zone === 'deep' && this.loc.id === QUIET_LAKE.id ? withFlag(q.player, 'deep') : this.loc.id === RIVER_BEND.id ? recordRiverCatch(q.player, distanceM === undefined ? 'riffle' : zoneAt(this.loc, distanceM).id) : this.loc.id === OLD_QUARRY.id ? recordQuarryCatch(q.player) : this.loc.id === SEA_PIER.id ? recordSeaCatch(q.player) : q.player);
    this.derby.caught(hooked); // the weekend derby (slice 62b)
    this.catchOutcome = r.outcome;
    this.catchPhoto = 'none';
    this.photoBtn.reset();
    // A rare trophy (slice 23d) goes on the board, not in the bag; its first catch gets the longest show-off and a special cheer.
    let trophyFirst = false;
    this.catchTrophy = 'none';
    if (isTrophy(species)) {
      const t = addTrophy(this.player.trophies, hooked, this.today, perfect);
      if (t.changed) this.setPlayer({ ...this.player, trophies: t.trophies });
      this.catchTrophy = t.first ? 'first' : t.improved ? 'better' : 'same';
      trophyFirst = t.first;
    }
    // A trophy, a legendary or a gold star goes in the album by itself (slice 58).
    if (isAutoPhoto(hooked.speciesId, this.catchStar)) this.keepPhoto(hooked, true);
    const showOffMs = slipsAway(hooked.speciesId) ? PALE_ONE.showOffMs : trophyFirst ? RARE_TUNING.showOffMs : r.outcome.kind === 'newSpecies' ? NEW_SPECIES_SHOW_OFF_MS : undefined;
    this.ctx = { ...this.ctx, showOffMs, showOffGuardMs: showOffGuardMs({ outcome: r.outcome.kind, tier: this.catchStar, unique: isUnique(species) }) };
    if (celebrate && r.outcome.kind !== 'normal') companionEvent(this.companions.state, 'fishCaught', true);
    // The Ironjaw is too heavy for Alex alone: Pajkel cheers and Bestia spins on the first one (slice 35e).
    if ((hooked.speciesId === IRONJAW.speciesId || hooked.speciesId === OTHER_ANGLER.speciesId) && r.outcome.kind === 'newSpecies') trophyCheer(this.companions.state);
    if (trophyFirst) {
      trophyCheer(this.companions.state);
      const line = TROPHY_TEXT.pajkelFirst[hooked.speciesId];
      if (line && this.companions.state.mode !== 'bed') this.sayAfterShowOff(line);
    }
    // Pajkel praises a record out loud (slice 15a). The dev catch (celebrate = false) speaks too, so ?debug=caught&log=all shows it.
    // Not while he is off to bed or asleep in the car: then the car only puffs a sleepy Zzz.
    const medal = this.catchStar === 'medal';
    const gold = isGoldOrBetter(this.catchStar) && r.outcome.kind === 'normal';
    if (medal || isGoldOrBetter(this.catchStar)) this.chat.notePraise(this.clock); // his chat may praise it for the next 2 game minutes
    if ((r.outcome.kind === 'newRecord' || gold || medal) && !trophyFirst) {
      const c = this.companions.state;
      if (c.mode !== 'bed') this.sayAfterShowOff(pickLine(medal ? MEDAL_LINES : gold ? GOLD_LINES : RECORD_LINES));
      else if (isInCar(c)) this.spawnZzz(true);
    }
    // The catch that masters a species (gold + 25 catches), or a whole page, gets a warm line; it wins over the record and gold lines.
    const gain = masteryGain(logBefore, r.log, hooked.speciesId);
    if (gain.species && species && this.pajCanSpeak()) {
      const page = gain.pages[0];
      this.sayAfterShowOff(page ? pickLine(trList('pajkel.masteredPage', { place: locationById(page).name })) : pickLine(trList('pajkel.masteredFish', { fish: species.name })));
    }
    // Christmas Eve's fish of the day is the carp: Pajkel's Wigilia line (slice 48).
    if (isChristmasEve(this.today) && hooked.speciesId === 'carp' && this.catchFotd && this.companions.state.mode !== 'bed') this.sayAfterShowOff(tr('xmas.eveCatch'));
  }

  /** A Polaroid of the fish in hand goes in the album (slice 58). One per catch; a full album of protected photos keeps them all. */
  private keepPhoto(hooked: HookedFish, auto: boolean): void {
    if (this.catchPhoto !== 'none') return;
    const photo = takePhoto({ species: hooked.speciesId, cm: hooked.lengthCm, tier: this.catchStar, date: this.today, place: this.loc.id, minute: this.catchMinute, weather: this.weatherId() ?? 'sunny', snow: inWinter(this.today) && !this.loc.cave, auto }, Math.random);
    const r = addPhoto(this.player.album ?? [], photo);
    if (!r.added) {
      this.catchPhoto = 'full';
      this.pendingToasts = enqueueToast(this.pendingToasts, tr('album.fullToast'));
      return;
    }
    this.catchPhoto = auto ? 'auto' : 'taken';
    this.setPlayer({ ...this.player, album: r.album });
  }

  /** The button is live once the show-off ignores no more taps, so the thumb that ended the fight never presses it. */
  private photoButtonOn(): boolean {
    return this.state.kind === 'caught' && (this.freezeCaught || this.state.shownMs >= (this.ctx.showOffGuardMs ?? FIGHT_TUNING.showOffGuardMs));
  }

  /** Pajkel's line after a catch waits until the show-off card is gone: his bubble would cover Alex holding the fish up. */
  private sayAfterShowOff(text: string): void {
    this.lateLine = text;
  }

  /** The player's side of a game event: bait use and lure losses (the words are in RigChip). */
  private applyToPlayer(e: GameEvent): void {
    const prev = this.player;
    const r = applyEvent(this.player, e, this.ctx.rng);
    this.setPlayer(r.state);
    if (r.baitUsed) {
      // The "-1" cue floats up from the rig chip (the one bait counter, slice 22c).
      this.wormCueAge = 0;
      this.wormCue.setText(baitCueText(r.baitUsed));
      const out = baitRunOutToast(prev, r.state);
      if (out) this.showToast(out);
    }
    if (e.type === 'lureLost') for (const t of lureLostToasts(prev, r.state, e.lure, e.cause)) this.pendingToasts = enqueueToast(this.pendingToasts, t);
  }

  /** Keeps the session's rod and catch-bar gear in step with the equipped rod, line and reel. */
  private syncRod(): void {
    this.ctx = { ...this.ctx, rod: equippedRod(this.player), barGear: effectiveBarGear(this.player) };
  }

  private stowCatch(hooked: HookedFish): void {
    // A legendary is a trophy: no bag slot (so the bag-full card never shows), no coins. It was logged already.
    if (slipsAway(hooked.speciesId)) {
      this.slipNoteAge = 0;
      if (hooked.speciesId === FIRSTBORN.speciesId) {
        if (!isSeen(this.player.seen, 'firstbornCard')) this.firstbornCardPending = true;
      } else if (hooked.speciesId === FROSTJAW.speciesId) {
        // The pond's has no story card of its own.
      } else if (hooked.speciesId === FERRYMAN.speciesId) {
        if (ferrymanBeatDue(storyOf(this.player))) this.ferrymanCardPending = true;
      } else if (hooked.speciesId === IRONJAW.speciesId) {
        if (ironjawBeatDue(storyOf(this.player))) this.ironjawCardPending = true;
      } else if (hooked.speciesId === OTHER_ANGLER.speciesId) {
        if (otherAnglerBeatDue(storyOf(this.player))) this.anglerCardPending = true;
      } else {
        if (paleBeatDue(storyOf(this.player))) this.paleCardPending = true;
        // After the finale the next Pale One catch also shows E1's card (slice 51f).
        if (epilogueDue(storyOf(this.player))) this.epiloguePending = true;
      }
      return;
    }
    // A trophy goes straight to the board (it was put there when it was caught): no bag slot, no coins.
    if (isTrophy(speciesById(hooked.speciesId))) {
      if (this.catchTrophy === 'better') this.showToast('A bigger one for the board!');
      else if (this.catchTrophy === 'same') this.showToast(TROPHY_TEXT.backInLake);
      return;
    }
    const r = addCatch(this.player, hooked, this.fotdId(), this.catchPerfect, this.catchMinute, this.catchCtx());
    if (r.result === 'added') {
      this.setPlayer(r.state);
      this.showToast(`${speciesById(hooked.speciesId)?.name ?? 'Fish'} goes in the bag`);
      return;
    }
    this.askBagFull(r.fish);
  }

  /**
   * A press to cast with a full bag (slice 36): idle and the warning not yet acknowledged in this full episode shows a small card instead of
   * charging. Returns true when it did (the press goes no further). "Fish anyway" makes the next press cast; "Sell at the shop" opens the shop on its sell list.
   */
  private warnFullBag(): boolean {
    if (this.state.kind !== 'idle' || this.panel) return false;
    this.bagWarn = syncBagWarning(this.bagWarn, this.player, this.loc.id);
    if (!shouldWarnAtCast(this.bagWarn, this.player, this.loc.id)) return false;
    this.swallowUp = false;
    const placeId = this.loc.id;
    this.panel = showBagWarnCard(
      () => this.openPlayerPanel('shop', undefined, undefined, 'sell'),
      () => {
        this.bagWarn = ackBagWarning(placeId);
      },
      () => (this.panel = null),
    );
    // Pajkel mentions the bigger bag once, the first time the card shows and the next one is affordable.
    const next = nextBag(this.player);
    if (next && this.player.coins >= next.price && !isSeen(this.player.seen, 'bagLine') && this.pajCanSpeak() && this.companions.state.bubble === null) {
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'bagLine') });
      this.companions.say(tr('pajkel.bagLine'));
    }
    return true;
  }

  private askBagFull(fish: BagFish): void {
    const swap = cheapestSwappable(this.player, this.loc.checklistId);
    const cheapest = this.player.bag[swap.index];
    this.swallowUp = false;
    this.panel = showBagFullCard(
      fish,
      cheapest,
      () => {
        this.setPlayer(releasePending(this.player));
        this.panel = null;
        this.showToast(tr('common.releasedBack'));
      },
      () => {
        this.setPlayer(swapForCheapestOrdinary(this.player, fish, this.loc.checklistId).state);
        this.panel = null;
        this.showToast('Swapped');
      },
      swap.keeper,
    );
  }

  private openPlayerPanel(kind: 'bag' | 'shop' | 'log' | 'bait' | 'settings', startWith?: string, tab?: LogTab, shopTab?: 'sell' | 'buy'): void {
    if (this.state.kind !== 'idle' || this.panel) return;
    this.swallowUp = false;
    if (kind === 'shop') {
      // Opening the shop answers the cue: the dot goes, and so does the toast if it is showing, queued or about to come.
      this.shopDot = false;
      this.gearToastTimer?.remove();
      this.gearToastTimer = undefined;
      const gearText = tr('common.newGearInShop');
      this.pendingToasts = this.pendingToasts.filter((t) => fillText(t) !== gearText);
      if (this.toast.text === gearText) this.toastAge = Infinity;
    }
    const store = {
      get: () => this.player,
      now: () => gameMinute(this.clock),
      today: () => this.today,
      cravingFed: () => (this.cravingEaten = true),
      set: (p: PlayerState) => {
        const hadRod = hasSpinRod(this.player);
        this.setPlayer(p);
        this.syncRod();
        if (!hadRod && hasSpinRod(p)) this.spinLineDue = true; // Pajkel tells her how it works once the shop is shut (slice 32)
      },
    };
    const onClose = () => (this.panel = null);
    this.panel =
      kind === 'bag' ? openBagPanel(store, onClose, () => { this.panel?.close(); this.openPlayerPanel('shop'); }, this.loc)
      : kind === 'shop' ? openShopPanel(store, onClose, shopTab, this.loc)
      : kind === 'bait' ? openRigPicker(store, onClose)
      : kind === 'settings' ? openSettingsPanel(this.settingsStore(), onClose)
      : openLogPanel(() => this.player.log, onClose, startWith, { sticks: () => this.player.sticks ?? [], placeId: this.loc.id, startTab: tab, album: () => this.player.album ?? [], deletePhoto: (i) => this.setPlayer({ ...this.player, album: removePhoto(this.player.album ?? [], i) }), fossils: () => fossilsOf(this.player), fossilTab: () => fossilTabVisible(this.player, this.visitedQuarry()), recipes: () => recipesFound(this.player), recipeHints: () => this.player.recipeHints ?? [], recipeTab: () => hasCamp(this.player, 'grill') || hasCamp(this.player, 'smoker') || recipesFound(this.player).length > 0, facts: (id) => storyFactsFor(storyOf(this.player), id), factReplace: (id) => storyFactReplacement(storyOf(this.player), id) }, () => hasSpinRod(this.player), { open: () => [...openPlaceIds(this.travelAny || this.roadFixed(), this.loc.id, this.travelAny || checklistAllDone(this.player, 'river-bend'), isSeen(this.player.seen, 'seaTide') || this.player.place === SEA_PIER.id), ...(this.player.iceDrill || this.loc.ice || this.player.log[FROSTJAW.speciesId] ? [POND_ID] : []), ...(caveKnown(this.player) ? [CAVE_ID] : [])], current: this.loc.id, startPage: this.flags.logpage, now: () => this.logNow() });
  }

  /** What the settings panel may ask of the scene. */
  private settingsStore() {
    return {
      exportCode: () => encodeSaveCode(this.currentSave(), this.profile),
      applyImport: (save: SaveData, profile: Profile) => this.loadGame(save, profile),
      startOver: () => this.startNewGame(),
      profile: () => this.profile,
      saveNames: (p: Profile) => this.applyProfile(p),
      canSave: () => !this.saveFailed && this.safeStorage() !== undefined,
      soundSettings: () => sound.current,
      catchStyleFlag: () => this.catchStyleOverride,
      setSoundSettings: (s: SoundSettings) => {
        sound.set(s);
        setHapticsEnabled(s.haptics);
      },
      openWardrobe: () => this.openWardrobe(),
      sandbox: this.sandbox,
    };
  }

  /** Replaces the running game with an imported one (the old save is kept as a backup). */
  private loadGame(save: SaveData, profile: Profile): void {
    if (!this.sandbox) backupSave(this.safeStorage());
    this.applyProfile(profile);
    this.clock = save.clock;
    this.setPlayer(save.player);
    // Always a fresh scene: no transient state (story run, pending cards, naps, moments) survives from the old game.
    this.remount(false, undefined, { toast: 'Game loaded', profile });
  }

  /** Start over: everything but the names resets (the old save is kept as a backup). */
  private startNewGame(): void {
    if (!this.sandbox) backupSave(this.safeStorage());
    const fresh = startOver(this.currentSave());
    this.clock = fresh.clock;
    this.setPlayer(fresh.player);
    this.remount(false, undefined, { toast: 'A fresh start', profile: this.profile });
  }

  /** A press while out of worms: the soft-lock guard may help, otherwise point to the shop. */
  private blockedCast(): void {
    const guard = freeWormsIfStuck(this.player);
    if (guard.granted) {
      this.setPlayer(guard.state);
      this.showToast('The bait shop owner slips you a few worms');
    } else {
      this.showToast(totalBait(this.player) > 0 ? 'Out of worms, choose another bait' : 'Out of worms, visit the shop');
    }
  }

  /** The "Treasure!" card (slice 53); Pajkel's line the first time she ever finds a chest. */
  private openTreasureCard(loot: Loot): void {
    this.panel = showTreasureCard(loot, chestsOf(this.player), () => {
      this.panel = null;
      this.storyLineMs = Math.max(this.storyLineMs, 1000);
      if (!isSeen(this.player.seen, TREASURE_SEEN_ID)) {
        this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, TREASURE_SEEN_ID) });
        if (this.pajCanSpeak()) this.companions.say(tr('treasure.pajkelFirst'));
      }
    });
  }

  /** Dev-only: ?debug=log|shop|bag|bagfull open the panels with a filled bag (screenshots). */
  private setupDebugPanels(dbg: string): void {
    // ?debug=treasure&loot=coins|big|bait|treats|lucky|fossil opens the chest card at once (slice 53).
    if (dbg === 'treasure') {
      const kind = this.flags.raw.get('loot') ?? 'coins';
      const loot: Loot = kind === 'bait' ? { kind: 'bait', baitId: 'corn', n: 4 } : kind === 'treats' ? { kind: 'treats', n: 4 } : kind === 'lucky' ? { kind: 'lucky', charges: 5 } : kind === 'fossil' ? { kind: 'fossil', fossilId: 'ammonite' } : kind === 'big' ? { kind: 'coins', coins: 205, big: true } : { kind: 'coins', coins: 45 };
      this.openTreasureCard(loot);
      return;
    }
    if (dbg === 'advent') {
      this.openBaitBox();
      return;
    }
    if (dbg === 'wardrobe') {
      this.openWardrobe();
      return;
    }
    if (dbg === 'sounds') {
      this.panel = openSoundBoard(this.clock.minute, () => (this.panel = null));
      return;
    }
    if (dbg === 'box') {
      this.openBaitBox();
      return;
    }
    if (dbg === 'nap') {
      this.openNapCard();
      return;
    }
    if (dbg === 'box') {
      this.openBaitBox();
      return;
    }
    if (dbg === 'glasshouse') {
      this.openGlasshouse();
      return;
    }
    if (dbg === 'gupgrades') {
      this.openGlasshouse(true);
      return;
    }
    if (dbg === 'map') {
      this.openMap();
      return;
    }
    if (dbg === 'checklist') {
      const mk = (id: string, share: number): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) });
      };
      // At the river the bag holds river fish, two caught at dusk, one while Bestia fetched and one perfectly.
      const river = this.loc.id === RIVER_BEND.id;
      const mkRiver = (id: string, share: number, perfect: boolean, minute: number, fetch: boolean): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) }, undefined, perfect, minute, { place: RIVER_BEND.id, fetch });
      };
      // At the quarry the bag holds quarry fish: three by day, one of them cast at a shadow, two in the warm hours, the burbot and the lamprey.
      const quarry = this.loc.id === OLD_QUARRY.id;
      const mkQuarry = (id: string, share: number, minute: number, sight: boolean): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) }, undefined, false, minute, { place: OLD_QUARRY.id, sight });
      };
      // At the sea the bag holds sea fish caught at four tide states, two herring, a cod and a conger, and a gold (perfect, big) fish from each of the four places.
      const sea = this.loc.id === SEA_PIER.id;
      const mkSea = (id: string, share: number, tide: TideState, perfect = false, place: string = SEA_PIER.id): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) }, undefined, perfect, 12 * 60, { place, tide });
      };
      const bag = sea
        ? [mkSea('herring', 0.4, 'rising'), mkSea('herring', 0.4, 'high'), mkSea('mackerel', 0.4, 'falling'), mkSea('cod', 0.5, 'low'), mkSea('conger', 0.5, 'low'), mkSea('seabass', 0.99, 'high', true), mkSea('carp', 0.99, 'high', true, QUIET_LAKE.id), mkSea('trout', 0.99, 'high', true, RIVER_BEND.id), mkSea('whitefish', 0.99, 'high', true, OLD_QUARRY.id)]
        : quarry
        ? [mkQuarry('orfe', 0.4, 12 * 60, true), mkQuarry('whitefish', 0.3, 13 * 60, false), mkQuarry('perch', 0.3, 9 * 60, false), mkQuarry('ruffe', 0.5, 2 * 60, false), mkQuarry('vendace', 0.4, 3 * 60, true), mkQuarry('burbot', 0.4, 23 * 60, false), mkQuarry('lamprey', 0.4, 22 * 60, false)]
        : river
        ? [mkRiver('trout', 0.4, false, 12 * 60, false), mkRiver('chub', 0.3, false, 18 * 60 + 30, false), mkRiver('nase', 0.3, false, 18 * 60 + 40, false), mkRiver('barbel', 0.5, true, 12 * 60, true), mkRiver('pike', 0.5, false, 12 * 60, false), mkRiver('grayling', 0.4, false, 12 * 60, false)]
        : [mk('roach', 0.3), mk('bleak', 0.2), mk('crucian', 0.4), mk('carp', 0.95), mk('perch', 0.95), mk('eel', 0.4)];
      const base = this.player.coins < 600 ? { ...this.player, coins: 600 } : this.player;
      const next = { ...base, bag };
      this.setPlayer(next);
      this.openChecklist();
      return;
    }
    if (dbg === 'quests' || dbg === 'weekly') {
      this.openQuests(new URLSearchParams(window.location.search).get('tab') === 'story' ? 'story' : 'quests');
      return;
    }
    if (dbg === 'baits') {
      this.openPlayerPanel('bait');
      return;
    }
    if (dbg === 'settings') {
      this.openPlayerPanel('settings');
      return;
    }
    if (dbg === 'log') {
      this.openPlayerPanel('log', this.flags.speciesRaw ?? undefined);
      return;
    }
    if (dbg === 'sticks') {
      this.openPlayerPanel('log', undefined, 'sticks');
      return;
    }
    if (dbg === 'fossils') {
      this.openPlayerPanel('log', undefined, 'fossils');
      return;
    }
    if (dbg === 'album') this.openPlayerPanel('log', undefined, 'album');
    if (dbg === 'recipes') {
      this.openPlayerPanel('log', undefined, 'recipes');
      return;
    }
    if (dbg !== 'shop' && dbg !== 'bag' && dbg !== 'bagfull') return;
    const mid = (id: string, share: number): BagFish => {
      const sp = SPECIES.find((x) => x.id === id)!;
      const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
      return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) });
    };
    const ids = ['roach', 'perch', 'bleak', 'crucian', 'eel', 'bream', 'tench', 'carp', 'pike', 'rudd'];
    const count = Number(this.flags.bagn ?? (dbg === 'bag' ? 7 : dbg === 'shop' ? 5 : bagSlotsOf(this.player)));
    // ?perfect=1: every second fish in the dev bag was caught perfectly (silver / gold / medal pictures in the rows).
    const perfectBag = this.flags.perfect;
    this.setPlayer({ ...this.player, bag: ids.slice(0, count).map((id, i) => ({ ...mid(id, 0.2 + ((i * 37) % 70) / 100), ...(perfectBag && i % 2 === 1 ? { perfect: true as const } : {}) })) });
    if (dbg === 'bagfull') this.askBagFull(mid('catfish', 0.5));
    else this.openPlayerPanel(dbg);
  }

  /** Feedback for things the core reports: ripples, haptics, messages. */
  private onEvent(e: GameEvent): void {
    if (e.type === 'driftSettled') {
      this.onDriftSettled();
      return;
    }
    this.applyToPlayer(e);
    companionEvent(this.companions.state, e.type, false);
    lookEvent(this.look, e.type, Math.random);
    const s = this.state;
    const distanceM = 'distanceM' in s ? s.distanceM : 0;
    switch (e.type) {
      case 'nibble':
        this.nibbleAge = 0;
        this.addRipple(distanceM, false);
        vibrate(HAPTICS.nibble);
        sound.play('nibble');
        break;
      case 'shadowLured':
      case 'shadowSpooked': {
        // The state is still the casting one: the splash is where the bobber landed.
        const x = 'aimX' in s && s.aimX !== undefined ? s.aimX : BOBBER_X;
        const y = distanceToY(distanceM);
        if (e.type === 'shadowLured') lureShadow(this.shadows, e.id, x, y);
        else spookShadow(this.shadows, e.id, x, y);
        break;
      }
      case 'shadowTook':
        takeShadow(this.shadows, e.id);
        break;
      case 'shadowReleased':
        releaseShadow(this.shadows, e.id, Math.random);
        break;
      case 'bite':
        this.addRipple(distanceM, true);
        vibrate(HAPTICS.bite);
        sound.play('bite');
        break;
      case 'chest':
        // The chest in the fight (slice 53): a glint when it shows up, a clink when it is grabbed.
        if (e.phase === 'appeared') {
          sound.play('sparkle');
          vibrate(12);
        } else if (e.phase === 'grabbed') {
          sound.play('clink');
          vibrate([20, 30, 40]);
        }
        break;
      case 'chestWon': {
        // The fight is over and the chest was grabbed: it is hers whether or not the fish was landed. Opened now, shown after the catch screen.
        const o = openChest(this.player, Math.random, this.loc);
        this.setPlayer(o.player);
        this.chestLoot = o.loot;
        break;
      }
      case 'hooked':
        if (e.snag) this.showToast(tr('feature.snag')); // the sunken log (slice 54): the fish will slip sooner
        if (e.lucky) this.setPlayer(spendLucky(this.player)); // the lucky stone (slice 33): one fight used, win or lose
        vibrate(HAPTICS.hooked);
        sound.play('hook');
        break;
      case 'fishEscaped':
        this.showToast(e.reason === 'tooEarly' ? 'Too early, you scared it off' : 'Too slow, it got away…');
        vibrate(HAPTICS.escaped);
        sound.play('slack');
        break;
      case 'fishCaught':
        this.catchSight = e.sight === true;
        vibrate(HAPTICS.caught);
        this.noteCatch({ speciesId: e.speciesId, lengthCm: e.lengthCm, weightG: e.weightG }, e.zone, true, e.perfect === true, (this.state as { distanceM?: number }).distanceM, e.lure !== undefined);
        sound.play(catchJingle({ outcome: this.catchOutcome.kind, star: this.catchStar, perfect: this.catchPerfect, trophy: this.catchTrophy !== 'none', slips: slipsAway(e.speciesId) }));
        // A fossil comes up on the hook now and then at the quarry (2026-12-08: the glint alone was too rare); kept at once with a toast, like a glint tapped while fishing.
        if (this.loc.id === OLD_QUARRY.id && catchFindsFossil(this.player, Math.random)) this.time.delayedCall(1600, () => this.openFossilCard(false));
        break;
      case 'follow':
      case 'followLost':
      case 'strike':
      case 'nip':
      case 'snag':
      case 'lureLost':
      case 'lureSpat':
        this.spin.onEvent(e, this.bobberPosition());
        break;
      case 'fishLost':
        this.chat.noteLost(this.clock);
        this.showToast(e.snapped ? 'The line snapped!' : e.slipped ? 'It slipped the hook!' : 'It got away…');
        vibrate(e.snapped ? HAPTICS.snapped : HAPTICS.escaped);
        sound.play(e.snapped ? 'snap' : 'slack');
        break;
      case 'cast':
        this.setPlayer({ ...this.player, seen: markCast(this.player.seen) });
        if (e.lure) {
          const castsBefore = spinCastCount(this.player.seen);
          this.setPlayer({ ...this.player, seen: markSpinCast(this.player.seen) });
          this.spin.begin(e.lure, castsBefore);
        } else {
          this.onRiverGearCast();
          this.onQuarryGearCast(e.distanceM);
          this.onSeaGearCast(e.distanceM);
          this.onAimedPlaceCast();
        }
        // The state is still the charging one: a fuller charge makes a higher, louder whoosh.
        sound.play('cast', { charge: s.kind === 'charging' ? chargePower(s.heldMs) : 0.5 });
        break;
    }
  }

  /** The first time a bobber settles in the river's slack water, Pajkel says so (saved like the hints; once). */
  private onDriftSettled(): void {
    if (isSeen(this.player.seen, 'eddy')) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'eddy') });
    if (this.pajCanSpeak() && this.companions.state.bubble === null) this.companions.say(tr('pajkel.eddyLine'));
  }

  /** The first cast at the river with the trotting float / the heavy lead, Pajkel says how it rides (saved like the hints; once each). */
  private onRiverGearCast(): void {
    if (!this.loc.current || !this.pajCanSpeak() || this.companions.state.bubble !== null) return;
    const gear = riverGearOf(this.player);
    const next = gear.float && !isSeen(this.player.seen, 'riverFloat') ? 'riverFloat' : gear.lead && !isSeen(this.player.seen, 'riverLead') ? 'riverLead' : undefined;
    if (!next) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, next) });
    this.companions.say(next === 'riverFloat' ? tr('pajkel.floatLine') : tr('pajkel.leadLine'));
  }

  /** The first cast at the lake / the river after the water features arrived (slice 54), Pajkel says the fish have favourite spots and the thumb aims (saved like the hints; once per place). */
  private onAimedPlaceCast(): void {
    const id = this.loc.id === QUIET_LAKE.id ? 'aimLake' : this.loc.id === RIVER_BEND.id ? 'aimRiver' : undefined;
    if (!id || isSeen(this.player.seen, id) || !this.pajCanSpeak() || this.companions.state.bubble !== null) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, id) });
    this.companions.say(tr(id === 'aimLake' ? 'feature.pajkelLake' : 'feature.pajkelRiver'));
  }

  /** The first cast at the quarry with the polarised glasses, and the first into the pit with the deep sinker, Pajkel says so (saved like the hints; once each). */
  private onQuarryGearCast(distanceM: number): void {
    if (this.loc.id !== QUARRY_GEAR.placeId || !this.pajCanSpeak() || this.companions.state.bubble !== null) return;
    const gear = quarryGearOf(this.player);
    const inPit = zoneAt(this.loc, distanceM).id === QUARRY_GEAR.sinkerBandId;
    const next = gear.glasses && !isSeen(this.player.seen, 'glassesLine') ? 'glassesLine' : gear.sinker && inPit && !isSeen(this.player.seen, 'sinkerLine') ? 'sinkerLine' : undefined;
    if (!next) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, next) });
    this.companions.say(next === 'glassesLine' ? tr('pajkel.glassesLine') : tr('pajkel.sinkerLine'));
  }

  /** The first cast into the open sea with the grip lead, Pajkel says so (saved like the hints; once). */
  private onSeaGearCast(distanceM: number): void {
    if (this.loc.id !== SEA_GEAR.placeId || !this.player.gripLead || isSeen(this.player.seen, 'gripLine')) return;
    if (zoneAt(this.loc, distanceM).id !== SEA_GEAR.leadBandId || !this.pajCanSpeak() || this.companions.state.bubble !== null) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'gripLine') });
    this.companions.say(tr('sea.gripLine'));
  }

  /** Is the lugworm dig spot open now (slice 51e)? The spade, low tide at the sea, this low tide not yet dug; `?dig=1` keeps it open. */
  private digOpen(): boolean {
    if (this.loc.id !== SEA_GEAR.placeId || this.digMs !== null) return false;
    if (this.flags.dig) return true;
    return canDig(seaGearOf(this.player), this.tideNow().state, this.player.lastDig, this.clock.day, this.clock.minute);
  }

  /** A tap on the dig spot: Alex digs (the spade goes in three times), 3-5 lugworms go into the bag and this low tide is marked dug. */
  private tapDig(): void {
    if (!this.digOpen() || this.panel || this.sleepFade) return;
    const r = digLugworms(this.player, lowTideCycle(this.clock.day, this.clock.minute), this.ctx.rng);
    this.setPlayer(this.flags.dig ? { ...r.state, lastDig: this.player.lastDig } : r.state);
    this.digMs = 0;
    sound.play('dig');
    this.showToast(tr('sea.dug', { n: r.n }));
    if (!isSeen(this.player.seen, 'digLine') && this.pajCanSpeak()) {
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'digLine') });
      this.companions.say(tr('sea.digDoneLine'));
    }
  }

  /** Runs the dig animation and Pajkel's line the first time the spot opens (slice 51e). */
  private updateDig(deltaMs: number): void {
    if (this.digMs !== null) {
      this.digMs += deltaMs;
      if (this.digMs >= DIG_MS) this.digMs = null;
      return;
    }
    if (!this.digOpen() || isSeen(this.player.seen, 'digSpot') || this.panel || this.travel || this.arriveMs !== null || this.companions.state.bubble !== null || !this.pajCanSpeak() || this.elapsed < 4000) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'digSpot') });
    this.companions.say(tr('sea.digSpotLine'));
  }

  private addRipple(distanceM: number, big: boolean): void {
    if (this.loc.ice) return; // nothing ripples on ice
    const spot = this.driftSpot('drift' in this.state ? this.state.drift : undefined, 'aimX' in this.state ? this.state.aimX : undefined);
    this.ripples.push({ x: spot.x, y: distanceToY(distanceM) + spot.dy, age: 0, big });
  }

  /** Shows who someone is for a moment. */
  private showTag(index: number, name: string, x: number, y: number): void {
    const t = this.tags[index];
    t.text.setText(name).setPosition(Math.round(Phaser.Math.Clamp(x, 40, W - 40)), Math.round(y));
    t.age = 0;
  }

  private refreshDate(): void {
    this.sinceDateCheck = 0;
    const before = this.today;
    this.today = todayLocal();
    if (inWinter(before) !== inWinter(this.today)) {
      applyWinterTextures(this, inWinter(this.today) && !this.loc.cave);
      this.lastSkyKey = -1; // repaints the bands too
    }
    // The season ended while she stood on the ice (slice 60): as soon as it is calm, home to Quiet Lake.
    if (this.loc.ice && !this.flags.place && !pondSeason(this.today) && this.state.kind === 'idle' && !this.panel && !this.travel) {
      const woke = wakeFromPond(this.player, this.today);
      if (woke) {
        this.setPlayer(woke);
        this.remount(false, undefined, { say: tr('pond.thawed') });
      }
    }
    // The real midnight of New Year's Eve with the game open: the fireworks wait for a calm moment.
    if (crossedNewYear(before, this.today)) this.fireworksWant = 'midnight';
    this.hourNow = hourLocal();
    // A new real hour has a new weather; it waits for a calm moment (see updateWeather).
    const key = weatherHourKey(this.today, this.hourNow);
    // (Mid-dance the new weather waits: the dance hands it over itself, `applyDanceWeather`.)
    if (!this.dance || this.dance.flipped) this.weatherWant = key !== this.weatherKey ? { key, id: this.weatherOverride ?? this.forecastNow() } : null;
    this.syncQuestsNow();
  }

  /**
   * The weather changes only while Alex is idle or waiting, with no panel up (never in a fight, bite, cast or show-off),
   * crossfading over WEATHER_FADE_MS. The session's effects (`weatherNow`) switch at once; Pajkel's line follows by the key.
   */
  private updateWeather(deltaMs: number): void {
    if (this.weatherFlipMs >= 0 && this.elapsed >= this.weatherFlipMs) {
      // Dev: a forced flip to the next weather in the list.
      this.weatherFlipMs = -1;
      const i = this.weatherCur ? WEATHER_IDS.indexOf(this.weatherCur) : -1;
      this.weatherWant = { key: this.weatherKey, id: WEATHER_IDS[(i + 1) % WEATHER_IDS.length] };
    }
    if (this.weatherBlend < 1) this.weatherBlend = Math.min(1, this.weatherBlend + deltaMs / WEATHER_FADE_MS);
    if (!this.weatherWant || !weatherFlipAllowed(this.state.kind, !!this.panel || this.nameCardOpen || !!this.sleepFade)) return;
    const { key, id } = this.weatherWant;
    this.weatherWant = null;
    this.weatherKey = key;
    if (id !== this.weatherCur) {
      this.weatherFrom = this.weatherCur;
      this.weatherCur = id;
      this.weatherBlend = 0;
    }
  }

  /** How much of `id` shows right now (1 when it is the settled weather, fading in and out during a crossfade). */
  private weatherVis(id: WeatherId): number {
    if (this.loc.cave) return 0;
    if (this.weatherBlend >= 1) return this.weatherCur === id ? 1 : 0;
    return (this.weatherCur === id ? this.weatherBlend : 0) + (this.weatherFrom === id ? 1 - this.weatherBlend : 0);
  }

  /** How much of the sun, moon and stars shows through the weather (1 clear; rain, fog and overcast hide most of it). Tester pass 2026-11-29: they shone at full strength in rain. */
  private skyClear(): number {
    return (1 - 0.85 * this.weatherVis('rain')) * (1 - 0.75 * this.weatherVis('fog')) * (1 - 0.55 * this.weatherVis('overcast'));
  }

  /** How grey the sky and water are now (the old and new weather mixed during a crossfade). */
  private weatherGrey(): number {
    if (this.loc.cave) return 0;
    const g = (id: WeatherId | undefined) => (id ? WEATHER_LOOK.grey[id] : 0);
    return this.weatherBlend >= 1 ? g(this.weatherCur) : g(this.weatherFrom) + (g(this.weatherCur) - g(this.weatherFrom)) * this.weatherBlend;
  }

  /** Makes the stored quests today's: a new day pays what was finished and rolls three new ones. */
  private syncQuestsNow(): void {
    this.syncWeeklyNow();
    const r = syncQuests(this.player, this.today);
    // A species quest for a fish that cannot bite at this place is swapped for one that can (she may have driven here).
    const fixed = retargetQuests(r.player);
    if (!r.rolled) {
      if (fixed !== this.player) {
        this.setPlayer(fixed);
        this.questPanel?.refresh();
      }
      return;
    }
    this.setPlayer(fixed);
    this.seenDone = doneCount(questsOf(this.player));
    if (r.paid) {
      const bait = Object.values(r.paid.baits).reduce((a, b) => a + b, 0);
      this.showToast(`Yesterday's quests paid: +${r.paid.coins} coins, +${r.paid.worms} worms${bait > 0 ? `, +${bait} bait` : ''}`);
    }
    this.questPanel?.refresh();
  }

  /** Makes the weekly quest this week's (slice 33): a new Monday pays a finished, unclaimed one and rolls the next. */
  private syncWeeklyNow(): void {
    const w = syncWeekly(this.player, this.today);
    if (!w.rolled) return;
    this.setPlayer(w.player);
    if (w.paid) this.pendingToasts = enqueueToast(this.pendingToasts, `Last week's quest paid: ${rewardText(w.paid)}`);
    this.questPanel?.refresh();
  }

  /** The weather the clock asks for now: a weather spell (slice 46) while it is on, else the hourly forecast. The one place both are read. */
  private forecastNow(): WeatherId | undefined {
    return weatherInEffect(this.player.weatherSpell, Date.now(), this.today, this.hourNow);
  }

  /** The dance is over its middle: the weather it cast goes to the crossfade (the usual 10 s one), and Pajkel does not repeat the hour's weather line. */
  private applyDanceWeather(): void {
    sound.play('gust'); // slice 52: the weather turns
    const key = weatherHourKey(this.today, this.hourNow);
    this.weatherWant = { key, id: this.weatherOverride ?? this.forecastNow() };
    if (key) this.setPlayer({ ...this.player, weatherSeen: key });
  }

  /** The weather in force (slice 23b): the dev flag, else the pure pick from the real date and hour, switched in by `updateWeather`. */
  private weatherId(): WeatherId | undefined {
    return this.loc.cave ? undefined : this.weatherCur;
  }

  /** What today's weather does to the bites right now (the fog rule knows the clock). */
  /** The fight style a hooked fish gets: the dev flag, else the Settings choice. Read when the fight starts (core/fishingSession). */
  private catchStyleNow(): CatchStyle {
    return this.catchStyleOverride ?? sound.current.catchStyle;
  }

  /** Where, when and with what she fishes, for the fish log's bites-now dot and rod line (slice 45). */
  private logNow(): LogNow {
    return { placeId: this.loc.id, minute: this.clock.minute, weather: this.weatherId(), fx: this.weatherNow(), reachM: rodReach(this.player) };
  }

  private weatherNow(): WeatherEffects | undefined {
    const id = this.weatherId();
    return id ? weatherEffects(id, this.clock.minute) : undefined;
  }

  /** The day look with today's weather on it (overcast and rain go grey). */
  private look2(): DayLook {
    if (this.loc.cave) return CAVE_LOOK;
    return weatherLook(dayLook(this.clock.minute), this.weatherGrey());
  }

  /** Today's fish (slice 19): the dev flag, else the pure pick from the date and her gear. */
  private fotdId(): string | undefined {
    return this.fotdOverride ?? fishOfTheDay(this.today, this.player)?.id;
  }

  /** The notice board (quests and story) from the sign. While idle or waiting (the line stays in the water). */
  private openQuests(startTab?: NoticeTab): void {
    if ((this.state.kind !== 'idle' && this.state.kind !== 'waiting') || this.panel) return;
    this.swallowUp = false;
    const handle = showQuestPanel(
      {
        get: () => this.player,
        set: (p) => this.setPlayer(p),
        today: () => this.today,
        fotdId: () => this.fotdId(),
        openChecklist: () => this.openChecklist(),
        checklist: () => ({ done: checklistDone(this.player, this.loc.checklistId ?? undefined), total: totalOf(this.loc.checklistId ?? undefined) }),
        roadFixed: () => this.roadFixed(),
        compass: () => this.compassRows(),
        names: () => ({ alex: this.profile.player, paj: this.profile.companion }),
      },
      () => {
        this.panel = null;
        this.questPanel = null;
      },
      startTab,
    );
    this.panel = handle;
    this.questPanel = handle;
  }

  /** She has been to the Old quarry (the Fossils tab of the Log shows then, slice 35d). */
  private visitedQuarry(): boolean {
    return this.loc.id === OLD_QUARRY.id || this.player.milestones?.quarry === true || this.player.place === OLD_QUARRY.id;
  }

  /** The Quiet Lake checklist is done: the road is fixed (the last journal page). */
  private roadFixed(): boolean {
    return this.journalAll || checklistDone(this.player) >= bundleTotal;
  }

  /** This place's checklist is done: the rest of its story may catch up (a looser daily cap, order and milestones still apply). */
  private checklistCatchUp(): boolean {
    if (this.journalAll) return true;
    return checklistAllDone(this.player, this.loc.storyPlaceId ?? undefined);
  }

  private crateVisible(): boolean {
    if (this.loc.cave) return false;
    return boxAvailable(dailyOf(this.player), this.today) || calendarUp(this.player, this.today);
  }

  /** The crate card: offers the box; taking it grants the contents and saves. Only while idle. */
  private openBaitBox(): void {
    if (this.state.kind === 'waiting' && !this.panel && this.crateVisible()) this.showToast(tr('common.reelInForBait')); // a tap here never reels in
    if (this.state.kind !== 'idle' || this.panel || !this.crateVisible()) return;
    this.swallowUp = false;
    this.markHint('crate');
    // December 1-24, and until January 6 while missed doors wait (slice 48): the crate holds the advent calendar, with the bait box one tap away inside it.
    if (calendarUp(this.player, this.today)) {
      this.panel = showAdventCard(
        {
          player: () => this.player,
          today: () => this.today,
          open: (n) => {
            const r = openDoor(this.player, this.today, n);
            if (r) this.setPlayer(r.player);
            return r;
          },
          boxReady: () => boxAvailable(dailyOf(this.player), this.today),
          openBox: () => {
            this.panel?.close();
            this.openBoxCard();
          },
        },
        () => (this.panel = null),
      );
      return;
    }
    this.openBoxCard();
  }

  /** The wardrobe card (Settings > Wardrobe): owned Christmas things on and off. */
  private openWardrobe(): void {
    if (this.panel) return;
    this.panel = showWardrobeCard(
      {
        player: () => this.player,
        setWorn: (id, on) => this.setPlayer(setWorn(this.player, id, on)),
      },
      () => (this.panel = null),
    );
  }

  private openBoxCard(): void {
    if (this.panel || !boxAvailable(dailyOf(this.player), this.today)) return;
    const tier = tierFor(dailyOf(this.player), this.today);
    this.panel = showBaitBoxCard(
      tier,
      () => {
        const r = openBox(this.player, this.today, Math.random);
        if (r.contents && this.flags.boxbait === 'glow') {
          // Dev-only: ?boxbait=glow forces 2 glow bait into the box (to see the card).
          const forced = { ...r.contents, baits: { ...r.contents.baits, glow: 2 } };
          this.setPlayer(addBait(r.player, 'glow', 2));
          return forced;
        }
        if (r.contents) this.setPlayer(r.player);
        return r.contents;
      },
      () => (this.panel = null),
    );
  }

  // ---- Shore fiddles (slice 26) ------------------------------------------------------------

  /**
   * The finger came up after a press on the stones (slice 26b): a tap asks Pajkel for an ordinary throw (2-3 skips), a swipe by its speed for a bigger one.
   * He gets up and walks over (or throws again if he is already there, or finishes what he is doing first); the pebble flies when it leaves his hand.
   */
  private releaseStones(down: { x: number; y: number; samples: FlickSample[] }, x: number, y: number): void {
    if (this.panel || this.sleepFade || this.travel) return;
    const samples = [...down.samples, { x, y, t: performance.now() }];
    const t = throwFor({ x: down.x, y: down.y }, { x, y }, samples);
    pebbleRequest(this.companions.state, t, this.state.kind);
  }

  /** A pebble leaves Pajkel's hand `from`; it skips `skips` times out over the left water and sinks. A new throw replaces one still in the air (its rings stay). */
  private throwPebble(skips: number, side: number, from: { x: number; y: number }): void {
    this.pebble = { skips, route: pebbleRoute(skips, side, from), from, age: 0, hit: 0 };
  }

  /** Where the pebble is `ms` into its flight: segment times grow shorter with every skip. */
  private pebbleSegments(p: PebbleFlight): { from: { x: number; y: number }; to: { x: number; y: number }; ms: number; arc: number }[] {
    const pts = p.route;
    const segs = [{ from: p.from, to: pts[0], ms: 330, arc: 28 }];
    for (let i = 1; i < pts.length; i++) segs.push({ from: pts[i - 1], to: pts[i], ms: 150 + 190 * 0.8 ** i, arc: 3 + 15 * 0.66 ** i });
    return segs;
  }

  /** Moves the pebble and the rings on by `dtMs`: a ring and a plop at every touch-down, then the line. */
  private advancePebble(dtMs: number): void {
    for (const r of this.pebbleRings) r.age += dtMs;
    this.pebbleRings = this.pebbleRings.filter((r) => r.age < 900);
    const p = this.pebble;
    if (!p) return;
    p.age += dtMs;
    const segs = this.pebbleSegments(p);
    let end = 0;
    for (let i = 0; i < segs.length; i++) {
      end += segs[i].ms;
      if (p.age >= end && p.hit <= i) {
        p.hit = i + 1;
        const sink = i === segs.length - 1;
        this.pebbleRings.push({ x: segs[i].to.x, y: segs[i].to.y, age: p.age - end, big: sink, n: sink ? 0 : i + 1 });
        sound.play('plop');
        if (sink) this.finishPebble(p.skips);
      }
    }
    if (p.age >= end + 120) this.pebble = null;
  }

  /**
   * The pebble sank: say how many skips, keep the record, and let Pajkel react. A five makes him cheer, Bestia bark and Alex glance over; the first record
   * of a real day gets his record line (a five keeps its own line, the toast still says "New best!").
   */
  private finishPebble(skips: number): void {
    const r = noteSkips(this.player, skips, this.today);
    if (r.player !== this.player) this.setPlayer(r.player);
    const five = pebbleLanded(this.companions.state, skips).five;
    this.showToast(r.record && (!r.speak || five) ? `${skipText(skips)} New best!` : skipText(skips));
    if (r.lucky) this.pendingToasts = enqueueToast(this.pendingToasts, LUCKY_TOAST); // the lucky stone (slice 33), after the count
    if (r.speak && !five && this.pajCanSpeak()) this.companions.say(pickLine(SKIP_RECORD_LINES));
    if (five && (this.state.kind === 'idle' || this.state.kind === 'waiting')) {
      this.look.dir = 'left';
      this.look.timerMs = 1800;
    }
  }

  private drawPebble(g: Phaser.GameObjects.Graphics, tintFx: (c: number) => number): void {
    // The count of each skip: a big number over its ring that rises a few px and fades (slice 26b follow-up).
    const counted = this.pebbleRings.filter((r) => r.n > 0);
    // At a river (slice 33) the rings drift a little downstream (left) as they fade.
    const flow = (age: number) => (this.loc.current ? -Math.min(1, age / 900) * 5 : 0);
    while (this.pebbleDigits.length < 5) {
      this.pebbleDigits.push(
        this.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#fff6e0', stroke: '#241a2e', strokeThickness: 2, padding: textPad(2, 1) }).setOrigin(0.5, 1).setDepth(Z.angler + 0.7).setVisible(false).setResolution(renderScale()),
      );
    }
    this.pebbleDigits.forEach((t, i) => {
      const r = counted[i];
      t.setVisible(r !== undefined);
      if (r) t.setText(String(r.n)).setPosition(Math.round(r.x + flow(r.age)), Math.round(r.y - 6 - Math.min(1, r.age / 600) * 8)).setAlpha(Math.min(1, (900 - r.age) / 300));
    });
    for (const r of this.pebbleRings) {
      const t = r.age / 900;
      const k = r.big ? 1.5 : 1;
      const rx = r.x + flow(r.age);
      pixelEllipse(g, rx, r.y, (2 + t * 9) * k, (0.8 + t * 3.2) * k, tintFx(PAL.foam), (1 - t) * 0.9);
      if (t > 0.25) pixelEllipse(g, rx, r.y, (2 + (t - 0.25) * 9) * k, (0.8 + (t - 0.25) * 3.2) * k, tintFx(PAL.foam), (1 - t) * 0.5);
      // The count of this skip pops up above its ring and drifts up.
    }
    const p = this.pebble;
    if (!p) return;
    const segs = this.pebbleSegments(p);
    let start = 0;
    for (const sg of segs) {
      if (p.age < start + sg.ms) {
        const t = Math.max(0, (p.age - start) / sg.ms);
        const x = Math.round(sg.from.x + (sg.to.x - sg.from.x) * t);
        const base = sg.from.y + (sg.to.y - sg.from.y) * t;
        const y = Math.round(base - Math.sin(Math.PI * t) * sg.arc);
        if (start > 0 || t > 0.15) pixelEllipse(g, x, Math.round(base) + 1, 1.5, 0.6, 0x000000, 0.25); // its shadow on the water
        // The pebble itself (slice 39): a 3 x 3 stone with a 1 px dark outline all round (corners left out, so it is a round-ish 5 x 5) and a light top pixel.
        g.fillStyle(tintFx(PAL.outline), 1).fillRect(x - 1, y - 2, 3, 5).fillRect(x - 2, y - 1, 5, 3);
        g.fillStyle(tintFx(PAL.stoneLight), 1).fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle(tintFx(PAL.white), 1).fillRect(x, y - 1, 1, 1);
        return;
      }
      start += sg.ms;
    }
  }

  /** A finished fetch round (slice 26): it counts; now and then it brings a named stick for the museum. */
  private updateFetchRounds(): void {
    const done = this.companions.state.roundsDone;
    while (this.roundsSeen < done) {
      this.roundsSeen++;
      const r = finishFetchRound(this.player, this.loc.id, this.today);
      this.setPlayer(r.player);
      if (r.found) this.showToast(`${this.profile.dog} found: ${r.found.name}`);
    }
  }

  // ---- The glasshouse (slice 47) -----------------------------------------------------------------

  private glassRect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(GLASS_BTN.x, GLASS_BTN.y, GLASS_BTN.w, GLASS_BTN.h);
  }

  /** The glasshouse opens only while idle, with no panel, drive, fade or weather dance (like the bottom bar's buttons). */
  private glasshouseAllowed(): boolean {
    return this.state.kind === 'idle' && !this.panel && !this.travel && !this.sleepFade && !this.dance;
  }

  /** The line is out but nothing is on it (casting, waiting, reeling in, a lost fish's slack line): a tap reels in and opens the glasshouse once she is idle. */
  private glasshouseQueueable(): boolean {
    const k = this.state.kind;
    return (k === 'casting' || k === 'waiting' || k === 'retrieving' || k === 'lost') && !this.panel && !this.travel && !this.sleepFade && !this.dance;
  }

  /** A pending open (fix 2026-12-08): reels in from waiting, opens once idle, and is dropped if a fish or anything else takes over. */
  private updateGlassPending(): void {
    if (!this.glassPending) return;
    if (this.glasshouseAllowed()) {
      this.glassPending = false;
      this.openGlasshouse();
    } else if (!this.glasshouseQueueable()) {
      this.glassPending = false;
    } else if (this.state.kind === 'waiting') {
      this.send({ type: 'press' });
    }
  }

  /** The button in the top right corner: shown once she owns the glasshouse, shaded while it cannot open, with a gold dot when a bed is ripe or thirsty. */
  private drawGlassButton(g: Phaser.GameObjects.Graphics): void {
    // Hidden in a fight, on the catch card and while spinning: the catch bar and the card use the top right corner then.
    const own = !this.loc.cave && hasCamp(this.player, 'glasshouse') && this.state.kind !== 'fighting' && this.state.kind !== 'caught' && this.state.kind !== 'spinning';
    this.glassIcon.setVisible(own);
    if (!own) return;
    const on = this.glasshouseAllowed() || this.glasshouseQueueable();
    drawFrame(g, GLASS_BTN.x, GLASS_BTN.y, GLASS_BTN.w, GLASS_BTN.h, 'buttonWood');
    if (!on) g.fillStyle(PAL.outline, 0.4).fillRect(GLASS_BTN.x + 1, GLASS_BTN.y + 1, GLASS_BTN.w - 2, GLASS_BTN.h - 2);
    this.glassIcon.setAlpha(on ? 1 : 0.7);
    if (gardenCalls(this.player, gameMinute(this.clock))) {
      // A gold dot on the corner, like the Shop button's.
      const bx = GLASS_BTN.x + GLASS_BTN.w - 9;
      const by = GLASS_BTN.y - 3;
      g.fillStyle(PAL.outline).fillRect(bx, by, 12, 12).fillStyle(PAL.gold).fillRect(bx + 1, by + 1, 10, 10).fillStyle(PAL.white, 0.8).fillRect(bx + 2, by + 2, 3, 3);
    }
  }

  /** Opens the glasshouse over the lake. The lake keeps running underneath (the game clock too: the crops grow); its input waits behind `this.panel`. */
  private openGlasshouse(upgrades = false): void {
    if (!this.glasshouseAllowed()) return;
    this.swallowUp = false;
    const link: GlasshouseLink = {
      get: () => this.player,
      set: (p) => this.setPlayer(p),
      now: () => gameMinute(this.clock),
      minute: () => this.clock.minute,
      onClose: () => {
        this.panel = null;
      },
      openUpgrades: upgrades,
    };
    this.panel = { close: () => this.scene.stop(GLASSHOUSE_SCENE), refresh: () => undefined };
    this.scene.launch(GLASSHOUSE_SCENE, link);
    // A change of place adds the lake scene anew, above every other: without this the glasshouse opened unseen beneath it.
    this.scene.bringToTop(GLASSHOUSE_SCENE);
  }

  /** Taps on the dog, Pajkel or the pencil button are handled here. Returns true when consumed. */
  private handleTap(x: number, y: number): boolean {
    // During the fight and the show-off every press belongs to the fishing state machine.
    if (this.state.kind === 'fighting' || this.state.kind === 'caught' || this.state.kind === 'spinning') return false;
    // The glasshouse button (slice 47), top right: opens the glasshouse while idle; a tap on it never casts.
    if (!this.loc.cave && hasCamp(this.player, 'glasshouse') && this.glassRect().contains(x, y)) {
      // A bite: the tap is hers to hook the fish with, as anywhere else on the screen.
      if (this.state.kind === 'bite') return false;
      if (this.glasshouseAllowed()) this.openGlasshouse();
      // The line is out (fix 2026-12-08: the button used to do nothing then): reel in, then open.
      else if (this.glasshouseQueueable()) {
        this.glassPending = true;
        this.updateGlassPending();
      }
      return true;
    }
    // The bottom bar: its buttons work only while idle, and a tap there never casts.
    if (this.state.kind === 'idle' && this.bottomBar.covers(x, y)) {
      const hit = this.bottomBar.hit(x, y);
      if (hit) this.openPlayerPanel(hit);
      return true;
    }
    // The car, the crate, the sign and Pajkel's empty chair: tap = open, hold = cast (see objectTouched).
    if (this.holdHit('ring', x, y)) return this.objectTouched('ring');
    if (this.holdHit('rope', x, y)) return this.objectTouched('rope');
    if (this.holdHit('caps', x, y)) return this.objectTouched('caps');
    if (this.holdHit('car', x, y)) return this.objectTouched('car');
    if (this.holdHit('crate', x, y)) return this.objectTouched('crate');
    if (this.holdHit('board', x, y)) return this.objectTouched('board');
    // The skipping stones: a press on them asks Pajkel to throw on release, never starts a cast and never scares a fish (idle or waiting only).
    if (pebblesAllowed(this.state.kind) && this.state.kind !== 'bite' && !this.sleepFade && this.hits.stones?.contains(x, y)) {
      this.stoneDown = { x, y, samples: [{ x, y, t: performance.now() }] };
      this.markHint('stones');
      return true;
    }
    // A moment on the lake: a tap on it never starts a cast. The bottle opens a card, so only while idle.
    const momentOk = (this.state.kind === 'idle' || this.state.kind === 'waiting') && !this.panel;
    // The finale (slice 51f) holds the whole screen while it plays: a tap on the shine is hers, every other tap is swallowed (no cast).
    if (this.finale.active && !this.panel) {
      this.finale.tap(x, y);
      return true;
    }
    if (momentOk && this.story.tap(x, y, this.state.kind === 'idle')) return true;
    if (momentOk && this.moments.tap(x, y, this.state.kind === 'idle')) return true;
    // The notice-board sign: a tap never casts while idle or waiting; it acts only while idle. It wins over petting
    // Bestia (or tagging Pajkel) inside its box, so it is checked before them.
    if (this.holdHit('sign', x, y)) return this.objectTouched('sign');
    // A stick lying on the grass (slice 26) wins over petting Bestia where she sits on it: a tap starts (or queues) a fetch, and a tap
    // that cannot is swallowed (no cast, no hint, the family stays on the grass). Over Bestia herself it may still pet.
    if ((this.state.kind === 'idle' || this.state.kind === 'waiting') && this.companions.state.mode === 'play') {
      const near = stickAt(this.companions.state, x, y, true);
      if (near) {
        if (fetchStickNow(this.companions.state, near)) return true;
        if (!this.companions.dogRect().contains(x, y)) return true;
      }
    }
    // Her morning find on the planks (slice 62a) wins over petting her where they overlap.
    if (this.morning.tap(x, y)) return true;
    const dog = this.companions.dogRect();
    if (dogVisible(this.companions.state) && this.companions.state.mode !== 'bed' && dog.contains(x, y)) {
      this.markHint('dog');
      this.companions.pet();
      sound.play('boof');
      this.showTag(2, this.profile.dog, dog.centerX, dog.bottom + 26); // below her: above her it covers Alex and Pajkel on the dock
      this.showToast(`${this.profile.dog} wags happily`);
      return true;
    }
    const paj = this.companions.pajRect();
    if (pajVisible(this.companions.state) && this.companions.state.mode !== 'bed' && paj.contains(x, y)) {
      this.tapPajkel(paj);
      return true;
    }
    // His empty chair (with the thermos) while he is away or asleep in the car: a tap never casts.
    if (this.holdHit('chair', x, y)) return this.objectTouched('chair');
    // Bestia's bed (if it is owned): a tap opens the Stick Museum, a hold still casts.
    if (this.holdHit('bed', x, y)) return this.objectTouched('bed');
    // Her food bowl by the car (slice 30): a tap puts a treat in, a hold still casts. Petting her wins where she stands at it.
    if (this.holdHit('bowl', x, y)) return this.objectTouched('bowl');
    if (this.holdHit('dig', x, y)) return this.objectTouched('dig');
    return false;
  }

  /** Bestia's morning find (slice 62a): the scene's side of it; the rest is MorningFindView. */
  private buildMorningFind(): void {
    this.morning = new MorningFindView(this, {
      get: () => this.player,
      set: (p) => this.setPlayer(p),
      today: () => this.today,
      winter: () => inWinter(this.today),
      places: () => openPlaceIds(this.travelAny || this.roadFixed(), this.loc.id, this.travelAny || checklistAllDone(this.player, 'river-bend'), isSeen(this.player.seen, 'seaTide') || this.player.place === SEA_PIER.id),
      calm: () =>
        (this.state.kind === 'idle' || this.state.kind === 'waiting') && this.storyCalm() && !this.storyHolds() && !this.nameCardOpen && !this.travel && !this.dance && !this.finale.active && !this.party.birthdayOn && !this.party.fireworksOn &&
        !this.fireworksWant && birthdayDue(this.player, this.today) === null && this.companions.state.bubble === null && this.lateLine === null && this.pendingToasts.length === 0 &&
        !this.paleCardPending && !this.ferrymanCardPending && !this.ironjawCardPending && !this.anglerCardPending && !this.epiloguePending && this.chestLoot === null,
      canTap: () => (this.state.kind === 'idle' || this.state.kind === 'waiting') && !this.panel && !this.sleepFade,
      here: () => !isSidePlace(this.loc.id),
      companions: () => this.companions.state,
      companionName: () => this.profile.companion,
      open: (make) => {
        this.swallowUp = false;
        this.panel = make(() => (this.panel = null));
      },
      dev: { find: this.flags.find, sandbox: this.sandbox, shelf: this.flags.debug === 'treasures' },
    });
  }

  /** A tap on Pajkel (slice 33): the very first one ever shows his name tag as a hint; after that he says one line by context (the rules: core/pajkelChat.ts). */
  private tapPajkel(paj: Phaser.Geom.Rectangle): void {
    if (this.panel || this.sleepFade || this.dance) return;
    if (!isSeen(this.player.seen, 'pajChat')) {
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'pajChat') });
      this.showTag(1, this.profile.companion, paj.centerX, paj.y - 2);
      return;
    }
    // With one of each ingredient he offers the weather dance (slice 46); "Just chat" says his usual line.
    if (!this.loc.cave && hasDanceKit(this.player) && danceAllowed(this.state.kind, this.nameCardOpen)) {
      this.swallowUp = false;
      this.panel = showDanceOffer(
        () => this.openDancePick(),
        () => this.pajChatLine(),
        () => {
          if (this.panel === offer) this.panel = null;
        },
      );
      const offer = this.panel;
      return;
    }
    this.pajChatLine();
  }

  private pajChatLine(): void {
    const line = this.chat.tap(this.chatInputs(), this.elapsed);
    if (line !== null) this.companions.say(line);
  }

  // ---- The weather dance (slice 46) ----------------------------------------------------------

  /** The pick card: five weathers, the one on now greyed. The ingredients are used when she confirms. */
  private openDancePick(): void {
    if (this.panel || this.dance || !danceAllowed(this.state.kind, this.nameCardOpen)) return;
    this.panel = showDancePick(
      this.weatherId(),
      (w) => this.startDance(w),
      () => (this.panel = null),
    );
  }

  /** Uses one of each ingredient, casts the spell and starts the show (`force`: the dev flag, which dances for the weather already on too). */
  private startDance(weather: WeatherId, force = false): void {
    if (this.dance) return;
    const next = beginDance(this.player, weather, this.weatherId(), new Date());
    if (next) this.setPlayer(next);
    else if (!force) return;
    this.dance = { weather, flipped: false };
    this.companions.setDancing(true);
    this.danceView.start();
  }

  /** Runs the dance: the view draws it, halfway through its last second the weather goes to the crossfade, at the end Pajkel is back with a smug line. */
  private updateDance(deltaMs: number): void {
    if (this.debugDanceIn && !this.dance && this.state.kind === 'idle' && (this.debugDanceIn.ms -= deltaMs) <= 0) {
      const w = this.debugDanceIn.weather;
      this.debugDanceIn = null;
      this.startDance(w, true);
    }
    const d = this.dance;
    if (!d) return;
    const ended = this.danceView.update(deltaMs, this.look2().worldTint, !hasCamp(this.player, 'campfire'));
    if (!d.flipped && (ended || this.danceView.elapsedMs >= DANCE_TIMING.flipAtMs)) {
      d.flipped = true;
      this.applyDanceWeather();
    }
    if (ended) {
      this.dance = null;
      this.companions.setDancing(false);
      if (this.companions.state.mode !== 'bed') this.companions.say(pickLine(trList('dance.doneLines')));
    }
  }

  /** What Pajkel's chat needs to know right now. */
  private chatInputs(): ChatSceneInputs {
    const c = this.companions.state;
    const dog: DogMood[] = [];
    if (c.dog.shape === 'sleep' || c.dog.shape === 'curl') dog.push('asleep');
    if (c.mode === 'play' || c.mode === 'leaving' || c.mode === 'returning') dog.push('fetching');
    if (fedToday(this.player, this.today) > 0) dog.push('fed');
    return { clock: this.clock, lucky: luckyChargesOf(this.player) > 0, bagCount: this.player.bag.length, bagSlots: bagSlotsOf(this.player), weather: this.weatherId(), dog, place: this.loc.id === RIVER_BEND.id ? 'river' : this.loc.id === OLD_QUARRY.id || this.loc.cave ? 'quarry' : this.loc.id === SEA_PIER.id ? 'sea' : 'lake', seasonal: this.loc.cave ? trList('cave.chat') : this.loc.ice ? trList('pond.chat') : inSeason(this.today) ? trList('xmas.chat') : inWinter(this.today) ? trList('winter.chat') : undefined, snowing: !this.loc.cave && inWinter(this.today) };
  }

  /** The welcome back (slice 33): once per launch, a few calm seconds in; saved as the real date so it is said on the first launch of each day. */
  private updateWelcome(deltaMs: number, calm: boolean): void {
    if (this.sandbox && !this.welcomeForce) return;
    if (calm) this.welcomeSettledMs += deltaMs;
    const w = this.chat.welcome(this.player, this.today, this.clock, calm ? this.welcomeSettledMs : 0, this.elapsed, this.welcomeForce);
    if (!w) return;
    if (w.saveDay) this.setPlayer({ ...this.player, welcomeDay: w.saveDay });
    if (w.line !== null) {
      this.companions.say(w.line);
      this.storyLineMs = Math.max(this.storyLineMs, 4000);
    }
  }

  /** Does this point hit the shore object, and can it be touched in the current state? */
  private holdHit(obj: ShoreObject, x: number, y: number): boolean {
    const k = this.state.kind;
    // Charging counts too, so a release can tell the finger is still on the object it pressed.
    const on = k === 'idle' || k === 'waiting' || k === 'charging';
    switch (obj) {
      case 'car':
        return !this.loc.cave && this.hits.car.contains(x, y);
      case 'ring':
        // The doorstep in the water (slice 61): tap to go down; holding still casts.
        return on && this.loc.id === OLD_QUARRY.id && caveOpen(this.player) && ((x - RING_PLACE.x) / (RING_PLACE.rx + 8)) ** 2 + ((y - RING_PLACE.y) / (RING_PLACE.ry + 8)) ** 2 <= 1;
      case 'rope':
        return on && this.loc.cave === true && x >= ROPE.x - 26 && x <= ROPE.x + 26 && y >= ROPE.top - 18 && y <= ROPE.foot + 12;
      case 'caps':
        return on && this.loc.cave === true && Math.abs(x - GLOW_CLUSTER.x) <= 34 && y >= GLOW_CLUSTER.y - 30 && y <= GLOW_CLUSTER.y + 18;
      case 'crate':
        return (k === 'idle' || k === 'waiting' || k === 'charging') && this.crateVisible() && this.hits.crate.contains(x, y);
      case 'sign':
        return on && !this.loc.cave && this.hits.sign.contains(x, y);
      case 'chair':
        return on && chairEmpty(this.companions.state) && this.companions.chairRect().contains(x, y);
      case 'board':
        return on && this.trophyKey !== '' && this.hits.trophy.contains(x, y);
      case 'bed':
        return (k === 'idle' || k === 'charging') && hasCamp(this.player, 'dogbed') && this.hits.bed.contains(x, y);
      case 'bowl':
        return (on || k === 'casting') && !this.loc.cave && this.hits.bowl.contains(x, y);
      case 'dig':
        return on && this.digOpen() && Math.hypot(x - DIG_SPOT.x, y - DIG_SPOT.y) <= DIG_SPOT.r;
    }
  }

  /**
   * A press landed on a shore object. While she can cast from idle, nothing starts yet: the rod stays put until the
   * press is held past OBJECT_HOLD_MS or slides off (updateObjectPress); a quick release is the object's action.
   * Otherwise it acts at once.
   */
  private objectTouched(obj: ShoreObject): boolean {
    if (this.state.kind === 'idle' && !this.panel && canCast(this.player)) {
      this.objDown = { obj, heldMs: 0 };
      return true;
    }
    this.actOn(obj);
    return true;
  }

  private actOn(obj: ShoreObject): void {
    switch (obj) {
      case 'car':
        this.tapCar();
        break;
      case 'ring':
        this.goUnder(true);
        break;
      case 'rope':
        this.goUnder(false);
        break;
      case 'caps':
        this.tapCaps();
        break;
      case 'crate':
        this.openBaitBox();
        break;
      case 'sign':
        this.tapSign();
        break;
      case 'board':
        this.openTrophies();
        break;
      case 'bed':
        this.openPlayerPanel('log', undefined, 'sticks');
        break;
      case 'bowl':
        this.tapBowl();
        break;
      case 'dig':
        this.tapDig();
        break;
      case 'chair': {
        const r = this.companions.chairRect();
        this.showTag(1, `${this.profile.companion}'s chair`, r.centerX, r.y - 2);
        break;
      }
    }
  }

  /**
   * Her food bowl (slice 30): with treats a tap puts one in and Bestia comes to eat (the treat leaves the bag when she has eaten it, see
   * updateFeeding); without any, or when she is full for today, a kind line; while she is asleep or it is bedtime, not now.
   */
  private tapBowl(): void {
    const k = this.state.kind;
    if ((k !== 'idle' && k !== 'waiting' && k !== 'casting') || this.panel || this.sleepFade) return;
    this.markHint('bowl');
    const c = this.companions.state;
    if (treatInBowl(c) || this.feedLater) return; // a treat is already in the bowl
    const check = checkFeed(this.player, this.today);
    if (check === 'noTreats') return this.showToast(tr('common.feedNoTreats'));
    if (check === 'full') return this.showToast(tr('common.feedFull'));
    // The line is out: the rod stays as it is, she eats once it is reeled in.
    if (k !== 'idle') {
      this.feedLater = true;
      return this.showToast(tr('common.feedAfter'));
    }
    const r = feedRequest(c, { night: timeOfDay(this.clock.minute) === 'night' });
    if (r === 'no') this.showToast(c.mode === 'bed' && !isInCar(c) ? tr('common.feedBedtime') : tr('common.feedAsleep'));
  }

  /** A meal finished (slice 30): the treat leaves the bag, today's count goes up, a heart pops; the first of the day switches the cozy bonus on and Pajkel says so. */
  private updateFeeding(): void {
    if (this.feedLater && this.state.kind === 'idle' && !this.panel && !this.sleepFade) {
      this.feedLater = false;
      this.tapBowl();
    }
    const done = this.companions.state.fedCount;
    while (this.fedSeen < done) {
      this.fedSeen++;
      const r = feedDog(this.player, this.today);
      this.companions.heart();
      sound.play('boof');
      if (!r) continue;
      this.setPlayer(r.player);
      if (r.bonus && this.pajCanSpeak()) this.companions.say(tr('pajkel.feedBonus'));
    }
  }

  /**
   * The spinning rod's side of the shore (slice 32): Pajkel's line once the rod is bought, and Bestia fetching a washed-up lure (about a minute
   * after it was lost, then every few minutes while more wait): she is sent from the dock when the line is idle or waiting and nothing is open.
   */
  private updateSpinGear(): void {
    const k = this.state.kind;
    const c = this.companions.state;
    const calm = (k === 'idle' || k === 'waiting') && !this.panel && !this.sleepFade;
    if (this.spinLineDue && k === 'idle' && calm && this.pajCanSpeak() && c.bubble === null) {
      this.spinLineDue = false;
      if (!isSeen(this.player.seen, 'spinLine')) {
        this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'spinLine') });
        this.companions.say(tr('pajkel.spinLine'));
      }
    }
    this.bringAtMs = nextBringAt(lureReturnsOf(this.player).length > 0, this.bringAtMs, this.elapsed);
    if (this.bringAtMs !== null && this.elapsed >= this.bringAtMs && calm && bringRequest(c) === 'started') this.bringAtMs = this.elapsed + BRING_GAP_MS;
    while (this.broughtSeen < c.lureBrought) {
      this.broughtSeen++;
      const r = takeLureReturn(this.player);
      if (!r.lure) continue;
      this.setPlayer(r.state);
      this.showToast(`{dog} brought back your ${lureById(r.lure)?.name.toLowerCase() ?? 'lure'}.`);
      if (this.pajCanSpeak()) this.companions.say(tr('pajkel.spinBringBack'));
    }
  }

  /** A first tap on a shore thing stops its glint (saved). */
  private markHint(id: Glint): void {
    if (isSeen(this.player.seen, id)) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, id) });
  }

  /** The sign: the sealed bottle when it floats, else today's waiting chapter (the same start as the delivery), else the quests. */
  private tapSign(): void {
    const waiting = this.state.kind === 'waiting';
    if ((this.state.kind !== 'idle' && !waiting) || this.panel) return;
    this.markHint('sign');
    const chapter = this.dueChapter();
    const action = signAction({
      bottleOnWater: this.storyRun !== null && this.story.kind === 'bottle',
      chapterWaiting: chapter !== null && this.storyRun === null,
      calm: this.storyCalm(),
    });
    if (action !== 'quests' && waiting) this.showToast(tr('common.reelInFirstStory'));
    else if (action === 'bottle') this.openStoryBottle();
    else if (action === 'chapter' && chapter) this.beginChapter(chapter);
    else this.openQuests();
  }

  /** First launch: ask for names; otherwise use the stored ones. ?reset=profile clears them. */
  private setupProfile(flags: DevFlags, given?: Profile): void {
    if (given) {
      this.profile = given; // from a handoff: no name card
      return;
    }
    const store = this.safeStorage();
    if (flags.reset === 'profile') clearProfile(store);
    const stored = loadProfile(store);
    if (stored) this.profile = stored;
    // Dev-only: ?names=Mia,Tom,Rex sets the three names for this (sandboxed) session and skips the name card.
    const devNames = flags.names;
    if (devNames) {
      const [player, companion, dog] = devNames.split(',');
      this.profile = normalizeProfile({ player, companion, dog });
    }
    // Dev-only: ?skipnames (or any ?debug=) skips the first-launch card.
    if (!stored && !flags.skipNameCard) {
      this.nameCardOpen = true;
      showNameOverlay(DEFAULT_PROFILE, true, (p) => {
        this.nameCardOpen = false;
        this.applyProfile(p, true);
      });
    }
  }

  private applyProfile(p: Profile, welcome = false): void {
    this.profile = p;
    this.syncText();
    if (!this.sandbox) saveProfile(this.safeStorage(), p);
    if (welcome) {
      this.showTag(0, p.player, ALEX_POS.x + 16, ALEX_POS.y - 4);
      this.showTag(1, p.companion, 150, 358);
      this.showTag(2, p.dog, 178, 402);
    }
  }

  /** Tells the text helper who the three characters are and where she is, so `tr` and `fillText` fill {player}, {place} and so on. */
  private syncText(): void {
    setTextContext(buildTextContext(this.profile, { id: this.loc.id, name: this.loc.name, background: this.loc.background }, language()));
  }

  private safeStorage(): Storage | undefined {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  }

  private showToast(text: string): void {
    // During the fight the toast would cover the catch bar: it waits (and is shown after the fight and the show-off).
    if (this.fightToasts) {
      this.pendingToasts = enqueueToast(this.pendingToasts, text);
      return;
    }
    this.toast.setText(fillText(text)); // placeholders ({player} {dog} {water}...) are filled when shown
    this.toastAge = 0;
  }

  // ---- Building ----------------------------------------------------------------------------

  /** Static scenery: placed once; only tints and a few small effects change afterwards. */
  private buildScenery(): void {
    const img = (key: string, x: number, y: number, depth: number, tinted = true) => {
      const i = this.add.image(x, y, key).setOrigin(0, 0).setDepth(depth);
      if (tinted) this.worldImgs.push(i);
      return i;
    };

    img(TEX.sky, 0, 0, Z.sky, false);
    this.stars = this.add.graphics().setDepth(Z.stars);
    this.sunImg = this.add.image(0, 0, TEX.sun).setDepth(Z.celestial);
    this.moonImg = this.add.image(0, 0, TEX.moon).setDepth(Z.celestial);

    const cloudSpecs = [
      { key: TEX.clouds[0], x: 40, y: 34, speed: 3 },
      { key: TEX.clouds[1], x: 210, y: 62, speed: 2 },
      { key: TEX.clouds[2], x: 300, y: 18, speed: 4 },
    ];
    for (const c of cloudSpecs) {
      const i = this.add.image(c.x, c.y, c.key).setOrigin(0, 0).setDepth(Z.clouds);
      this.cloudImgs.push({ img: i, x: c.x, y: c.y, speed: c.speed });
    }

    if (this.loc.background === 'river') createRiverTextures(this);
    const quarry = this.loc.background === 'quarry';
    const sea = this.loc.background === 'sea';
    if (quarry) createQuarryTextures(this);
    if (sea) createSeaTextures(this);
    const pond = this.loc.background === 'pond';
    if (pond) createPondTextures(this);
    const cave = this.loc.background === 'cave';
    if (cave) createCaveTextures(this);
    // At the river the far bank (with the farmstead) is drawn above the water glow and the water layers: its picture holds no pixel below `farShoreY`, so nothing washes over it.
    img(this.bg.farShore, 0, cave ? FAR_SHORE_Y + 4 - WALL_H : quarry ? WALL_TOP : FAR_SHORE_TOP, this.loc.background === 'river' || sea ? Z.reflection + 0.5 : Z.farShore);
    this.waterImg = img(this.bg.water, 0, FAR_SHORE_Y, Z.water, false);
    this.waterGlow = this.add.graphics().setDepth(Z.waterGlow);
    this.reflectionImg = this.add.image(0, this.loc.background === 'river' || sea ? FAR_SHORE_Y : FAR_SHORE_Y + 4, this.bg.reflection[0]).setOrigin(0, 0).setDepth(Z.reflection).setAlpha(this.loc.background === 'river' ? 0.42 : quarry ? 0.6 : sea ? 0.5 : pond ? 0.18 : cave ? 0.5 : 0.7);
    // The water's sparkles, eerie wash, the river's foam and rope, and the weather's fog and rain layers (the layout arrays are filled further down).
    this.weatherView = new WeatherView(this, this.loc.background === 'river', { sparkles: this.sparkles, glintSpeed: this.glintSpeed, glintPhase: this.glintPhase }, this.weatherFrame(this.look2(), {} as WeatherFrame));

    // Decor on the water, away from the bobber column.
    const decor: [string, number, number][] = [
      [TEX.lilyA, 30, 330],
      [TEX.lilyB, 62, 352],
      [TEX.lilyB, 16, 296],
      [TEX.lilyA, 292, 300],
      [TEX.lilyB, 322, 330],
      [TEX.lilyA, 296, 376],
      [TEX.lilyB, 30, 400],
      [TEX.lilyA, 326, 262],
      [TEX.lilyB, 52, 250],
      [TEX.lilyA, 70, 428],
      [TEX.lilyB, 290, 424],
      [TEX.reed, 4, 456],
      [TEX.reed, 22, 460],
      [TEX.reed, 322, 458],
      [TEX.reed, 340, 454],
      [TEX.reed, 340, 252],
      [TEX.reed, 8, 262],
    ];   for (const [key, x, y] of this.loc.background === 'lake' ? decor : []) {
      const i = this.add.image(x, y, key).setOrigin(0, key === TEX.reed ? 1 : 0).setDepth(Z.waterDecor);
      this.worldImgs.push(i);
    }

    this.buildFeatures();

    img(this.bg.nearShore, 0, NEAR_SHORE_TOP, Z.nearShore);
    const river = this.loc.background === 'river';
    img(river ? TEX.riverLanding : quarry || cave ? TEX.quarryShelf : sea ? TEX.seaPier : pond ? TEX.pondDock : TEX.dock, this.spots.dock.x, this.spots.dock.y, Z.dock);
    // The quarry's rusted gate, boulders and water shimmer (no dock posts there: the shelf is rock).
    if (sea) this.seaView = new SeaView(this, (i) => this.worldImgs.push(i));
    if (quarry) this.quarryView = new QuarryView(this, Z.nearShore, Z.waterFx, (i) => this.worldImgs.push(i));
    // The fish shadows (slice 35c) swim under the shimmer (waterFx + 0.2) and above the water and its reflection.
    if (this.loc.shadowBands) {
      this.shadowArea = shadowField(this.loc, distanceToY, 30, 330, (x, y) => onQuarryWater(Math.round(x), Math.round(y), 4));
      this.shadowView = new ShadowView(this, Z.waterFx + 0.1);
    }
    if (river) {
      // W.'s hut on the near bank at the right, behind the sign and the windsock; the boulders along the bank and in the riffle; the rope post on the landing's left edge.
      img(TEX.hut, HUT_FEET.x - HUT_SIZE.w / 2, HUT_FEET.y - HUT_SIZE.h, Z.nearShore + 0.5);
      for (const rock of RIVER_ROCKS) {
        const i = this.add.image(rock.x, rock.y, boulderKey(rock.size)).setOrigin(0.5, 1).setFlipX(rock.flip).setDepth(Z.nearShore + 0.3 + rock.y / 10000);
        this.worldImgs.push(i);
      }
      const rp = this.add.image(ROPE_POST_POS.x, ROPE_POST_POS.baseY, TEX.ropePost).setOrigin(0, 1).setDepth(Z.nearShore + 0.35 + ROPE_POST_POS.baseY / 10000);
      const rb = this.add.image(RIGHT_BANK.x, RIGHT_BANK.y, TEX.riverRightBank).setOrigin(0, 0).setDepth(Z.waterFx + 0.6);
      this.worldImgs.push(rb);
      // The ferry moored at the far post (it bobs a pixel with the current) and the stake sign by the rope post.
      this.ferryImg = this.add.image(FERRY.x, FERRY.y, TEX.ferry).setOrigin(0, 0).setDepth(Z.waterFx + 0.55);
      this.worldImgs.push(this.ferryImg);
      this.ferryReflectImg = this.add.image(FERRY.x, FERRY.y + FERRY.h, TEX.ferryReflection).setOrigin(0, 0).setDepth(Z.reflection + 0.2).setAlpha(0.45);
      const fsg = this.add.image(FERRY_SIGN_FEET.x, FERRY_SIGN_FEET.y, TEX.ferrySign).setOrigin(0.5, 1).setDepth(Z.nearShore + 0.35 + FERRY_SIGN_FEET.y / 10000);
      this.worldImgs.push(fsg);
      // The far landing: a short jetty the ferry is moored against, with a faint reflection.
      const jb = jettyBox();
      const jetty = this.add.image(JETTY.x, jb.y, TEX.jetty).setOrigin(0, 0).setDepth(Z.waterFx + 0.5);
      this.worldImgs.push(jetty);
      this.jettyReflectImg = this.add.image(JETTY.x, jb.y + JETTY.h, TEX.jettyReflection).setOrigin(0, 0).setDepth(Z.reflection + 0.2).setAlpha(0.4);
      this.rightReflectImg = this.add.image(RIGHT_BANK.x, RIGHT_BANK.y, TEX.riverRightReflection[0]).setOrigin(0, 0).setDepth(Z.reflection + 0.1).setAlpha(0.42);
      this.worldImgs.push(rp);
    }

    // Dock posts standing in the water.
    for (const [x, base] of quarry || sea || cave ? [] : POST_BASES) {
      const p = this.add.image(x, base, river ? TEX.riverPost : pond ? TEX.pondPost : TEX.post).setOrigin(0.5, 1).setDepth(Z.posts);
      this.worldImgs.push(p);
    }
    this.pondView = pond ? new PondView(this, (i) => this.worldImgs.push(i)) : undefined;
    this.caveView = cave ? new CaveView(this, this.spots.lantern) : undefined;
    if (cave) img(TEX.caveRope, ROPE.x - 9, ROPE.top, Z.nearShore + 0.4);
    this.campMushroom = this.loc.id === QUIET_LAKE.id && this.player.log[FIRSTBORN.speciesId] ? new CampMushroom(this, (i) => this.worldImgs.push(i)) : undefined;
    if (cave) {
      this.sunImg.setVisible(false);
      this.moonImg.setVisible(false);
      this.stars.setVisible(false);
      for (const c of this.cloudImgs) c.img.setVisible(false);
    }
    this.camp = new CampView(this.spots, this.flies, (...imgs) => this.worldImgs.push(...imgs), this.campFrame(this.look2(), 0, {} as CampFrame));
    this.camp.addPostLayer(this);

    this.alexImg = this.add.image(ALEX_POS.x, ALEX_POS.y, alexKey('forward', 0)).setOrigin(0, 0).setDepth(Z.angler);
    this.worldImgs.push(this.alexImg);
    this.showOffFish = this.add
      .image(ALEX_POS.x + SHOW_OFF_FISH_ANCHOR.x, ALEX_POS.y + SHOW_OFF_FISH_ANCHOR.y, fishKey('perch', 0))
      .setOrigin(0, 0)
      .setDepth(Z.angler + 0.5)
      .setVisible(false);
    this.worldImgs.push(this.showOffFish);
    // Her hands go over the fish so they grip it.
    this.showOffHands = this.add.image(ALEX_POS.x, ALEX_POS.y, ALEX_HANDS_KEY).setOrigin(0, 0).setDepth(Z.angler + 0.6).setVisible(false);
    this.worldImgs.push(this.showOffHands);
    this.companions = new CompanionView(this, this.spots);
    this.danceView = new DanceView(this, this.spots.camp.fire);
    // The car's shadow and picture, the lantern and its glow, the fade.
    this.carFx = this.add.graphics().setDepth(Z.postFx - 0.2);
    this.carImg = this.add.image(this.carPos.x, this.carPos.y, carKey('closed')).setOrigin(0, 0).setDepth(Z.postFx).setVisible(!cave);
    this.worldImgs.push(this.carImg);
    this.outfit = new OutfitView(this, () => undefined);
    this.outfit.setPlayer(this.player);
    this.xmasWorld = new XmasWorld(this, { background: this.loc.background, postBases: POST_BASES, addWorld: (i) => this.worldImgs.push(i) });
    this.party = new PartyView(this, {
      sayPajkel: (text) => this.companions.say(text),
      sayAlex: () => undefined,
      partyHats: () => this.outfit.partyOn(),
      dogCheer: () => trophyCheer(this.companions.state),
      dogHeart: () => this.companions.heart(),
      dogAt: () => {
        const d = this.companions.state.dog;
        return { x: d.x, y: d.y, face: d.face };
      },
      alexHead: () => ({ x: ALEX_POS.x + 16, y: ALEX_POS.y + 2 }),
    });
    this.camp.addLantern(this);
    this.crateImg = this.add.image(this.spots.crate.x, this.spots.crate.y, TEX.crate).setOrigin(0.5, 1).setDepth(Z.angler - 0.2);
    this.worldImgs.push(this.crateImg);
    this.crateFx = this.add.graphics().setDepth(Z.angler - 0.1);
    // The skipping stones (slice 26): where the place has them (Quiet Lake), flat grey pebbles on the shore.
    this.stonesImg = this.spots.stones ? this.add.image(this.spots.stones.x, this.spots.stones.y, TEX.stones).setOrigin(0, 0).setDepth(Z.angler - 0.25) : null;
    if (this.stonesImg) this.worldImgs.push(this.stonesImg);
    this.signImg = this.add.image(this.spots.sign.x, this.spots.sign.y, ensureSignTexture(this, this.signLook())).setOrigin(0.5, 1).setDepth(Z.angler - 0.2);
    this.worldImgs.push(this.signImg);
    this.trophyImg = this.add.image(this.spots.trophy.x, this.spots.trophy.y, ensureTrophyBoardTexture(this, [])).setOrigin(0.5, 1).setDepth(Z.angler - 0.2).setVisible(false);
    this.worldImgs.push(this.trophyImg);
    this.glintFx = this.add.graphics().setDepth(Z.angler + 0.45);
    this.camp.addCamp(this);
    this.action = this.add.graphics().setDepth(Z.action);
    this.bobberImg = this.add.image(0, 0, TEX.bobber).setDepth(Z.bobber).setVisible(false);
    this.camp.addFireflyLayer(this);
    this.catchBar = new CatchBarView(this);
    this.lineView = new LineFightView(this);
    this.spin = new SpinView(this, { toast: (t) => this.showToast(t), queueToast: (t) => (this.pendingToasts = enqueueToast(this.pendingToasts, t)) });
    this.moments = new MomentsView(
      this,
      {
        sfx: (name) => sound.play(name),
        claimStar: () => {
          const r = claimStar(this.player, Math.random);
          this.setPlayer(r.player);
          return r.coins;
        },
        openBottle: () => this.openBottleCard(),
        claimBoat: () => {
          const r = claimBoat(this.player, Math.random);
          this.setPlayer(r.player);
          // An empty boat may hold a folded hint about a river trophy (slice 25f); the card needs her idle, else it was only a boat.
          const text = r.worms === 0 && this.state.kind === 'idle' && !this.panel ? boatNote(this.player.log, this.loc.id, Math.random) : undefined;
          if (text) {
            this.swallowUp = false;
            this.panel = showBottleCard({ noteId: 'boat', text, worms: 0 }, () => (this.panel = null), BOAT_NOTE.title);
          }
          return { worms: r.worms, note: !!text };
        },
        claimFossil: () => this.openFossilCard(false),
        claimRockFind: (find) => this.claimRockFind(find),
        holdBeam: (ms) => this.seaView?.holdBeam(ms),
      },
      Math.random,
    );

    this.story = new StoryView(this, {
      sfx: (name) => sound.play(name),
      tapBottle: () => this.openStoryBottle(),
      finished: (seen) => this.storyFinished(seen),
      tapFossil: () => this.openStoryFossil(),
    });

    this.finale = new FinaleView(this, {
      sfx: (name) => sound.play(name),
      say: () => this.companions.say(lineText('s5') ?? ''),
      tapped: () => this.openFinaleCards(),
      finished: () => undefined,
    });

    // Fixed random layouts for stars, sparkles and fireflies.
    const rnd = mulberry32(77);
    for (let i = 0; i < 46; i++) {
      this.starPoints.push({ x: Math.floor(rnd() * W), y: 3 + Math.floor(rnd() * 112), phase: rnd() * 6.28, big: i % 9 === 0 });
    }
    for (let i = 0; i < GLINT_N; i++) {
      this.glintSpeed.push(1.5 + rnd() * 3);
      this.glintPhase.push(rnd() * 6.28);
    }
    for (let i = 0; i < 46; i++) {
      const sp = {
        x: Math.floor(rnd() * W),
        y: FAR_SHORE_Y + 10 + Math.floor(Math.pow(rnd(), 0.8) * (SHORE_Y - FAR_SHORE_Y - 24)),
        phase: rnd() * 6.28,
        speed: 0.8 + rnd() * 1.6,
      };
      // At the river the gravel bars rise out of the water: no sparkles on dry stones.
      if (this.loc.background === 'river' && !onOpenWater(sp.x, sp.y, 3)) continue;
      if (quarry && !onQuarryWater(sp.x, sp.y, 3)) continue;
      if (sea && !onSeaWater(sp.x, sp.y, 3)) continue;
      this.sparkles.push(sp);
    }
    for (let i = 0; i < 16; i++) {
      this.flies.push({
        x: rnd() * W,
        y: 468 + rnd() * 150,
        ax: 8 + rnd() * 16,
        ay: 5 + rnd() * 10,
        sx: 0.3 + rnd() * 0.5,
        sy: 0.4 + rnd() * 0.6,
        phase: rnd() * 6.28,
        blink: 0.8 + rnd() * 1.2,
      });
    }
  }

  private buildUi(): void {
    const textStyle = { fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT };
    const pad = { padding: textPad(9, 5) };
    this.ui = this.add.graphics().setDepth(Z.uiPanel);
    // The clock: a 9 x 9 sun, half sun or moon sits in the left padding. Coins stay under it in their own frame.
    this.clockLabel = this.add.text(8, 8, '', { ...textStyle, padding: { ...textPad(9, 5), left: 9 + 9 * CLOCK_ICON_SCALE + 5, right: 14 + 9 * CLOCK_ICON_SCALE + 5 } }).setDepth(Z.uiText);
    this.clockIcon = this.add.image(0, 0, TEX.clockSun).setOrigin(0, 0).setScale(CLOCK_ICON_SCALE).setDepth(Z.uiText);
    this.weatherIcon = this.add.image(0, 0, weatherKey('sunny')).setOrigin(0, 0).setScale(CLOCK_ICON_SCALE).setDepth(Z.uiText);
    const statStyle = { ...textStyle, padding: { ...textPad(8, 4), left: 27 } };
    this.coinLabel = this.add.text(8, 40, '', statStyle).setDepth(Z.uiText);
    this.tideLabel = this.add.text(8, 40, '', { ...textStyle, padding: textPad(8, 4) }).setDepth(Z.uiText).setVisible(false);
    this.coinIcon = this.add.image(0, 0, TEX.coin).setOrigin(0, 0).setDepth(Z.uiText);
    this.wormCue = this.add
      .text(0, 0, '-1 worm', { fontFamily: FONT, fontSize: `${FS.body}px`, color: '#ffb0a0', stroke: '#241a2e', strokeThickness: 3 })
      .setOrigin(0.5, 0)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.bottomBar = new BottomBar(this, Z.uiText);
    this.glassIcon = this.add.image(GLASS_BTN.x + GLASS_BTN.w / 2, GLASS_BTN.y + GLASS_BTN.h / 2, GH_TEX.hud).setScale(2).setDepth(Z.uiText).setVisible(false);
    this.questCue = this.add
      .text(W / 2, 150, 'Quest done!', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: '#ffd35a', stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.fadeGfx = this.add.graphics().setDepth(Z.uiText + 20);
    this.fadeText = this.add
      .text(W / 2, 640 / 2, '', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: TEXT, align: 'center', padding: textPad(9, 5) })
      .setOrigin(0.5)
      .setDepth(Z.uiText + 21)
      .setVisible(false);
    this.devTag = this.add
      .text(W - 8, 8, 'DEV · not saving', { fontFamily: FONT, fontSize: `${FS.tiny}px`, color: ALERT, padding: textPad(5, 3, FS.tiny) })
      .setOrigin(1, 0)
      .setDepth(Z.uiText)
      .setVisible(this.sandbox);
    this.zoneLabel = this.add
      .text(W / 2, 92, '', { ...textStyle, ...pad })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.toast = this.add
      .text(W / 2, 120, '', { ...textStyle, ...pad, color: ALERT })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.alertMark = this.add
      .text(0, 0, '!', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(Z.alert)
      .setVisible(false);
    this.trophyArt = this.add.image(W / 2, 140, fishKey('perch', 2)).setDepth(Z.uiText).setVisible(false);
    this.trophyGlint = this.add.graphics().setDepth(Z.uiText + 0.1);
    this.caughtText = this.add
      .text(W / 2, CATCH_TITLE_Y, 'Caught!', { fontFamily: FONT, fontSize: `${FS.heading}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtSub = this.add
      .text(W / 2, CATCH_SUB_Y, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtBadge = this.add
      .text(W / 2, CATCH_BADGE_Y, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtNote = this.add
      .text(W / 2, CATCH_NOTE_Y, '', {
        fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT, align: 'center', stroke: '#241a2e', strokeThickness: 4,
        wordWrap: { width: W - 16 }, lineSpacing: -2,
      })
      .setOrigin(0.5, 0)
      .setDepth(Z.uiText)
      .setVisible(false);
    // Size stars sit right of the length line on a dark backing; the fish-of-the-day line tops the text stack (slice 19);
    // "Fits the checklist!" is a small wood tag at the bottom of the stack (slice 22b).
    this.caughtFitsBack = this.add.graphics().setDepth(Z.uiText).setVisible(false);
    this.caughtFits = this.add
      .text(W / 2, 0, 'Fits the checklist!', { fontFamily: FONT, fontSize: `${FS.small}px`, color: '#f3e3bf', padding: textPad(0, 0, FS.small) })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.caughtStarsBack = this.add.graphics().setDepth(Z.uiText).setVisible(false);
    this.caughtStars = this.add.image(0, CATCH_SUB_Y, starKey('bronze')).setOrigin(0, 0.5).setScale(2).setDepth(Z.uiText).setVisible(false);
    this.caughtPerfect = this.add
      .text(W / 2, CATCH_FOTD_Y, 'Perfect catch! +1 star', { fontFamily: FONT, fontSize: `${FS.body}px`, color: ALERT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.photoBtn = new PhotoButton(this);
    this.caughtFotd = this.add
      .text(W / 2, CATCH_FOTD_Y, 'Fish of the day! x2', { fontFamily: FONT, fontSize: `${FS.body}px`, color: FOTD_TEXT, stroke: '#241a2e', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(Z.uiText)
      .setVisible(false);
    this.hint = this.add.text(W / 2, BAR_TOP - 18, '', { ...textStyle, ...pad }).setOrigin(0.5).setDepth(Z.uiText);
    // The 01:00 bedtime warning: a gentle toast just above the hint line.
    this.warnText = this.add
      .text(W / 2, BAR_TOP - 44, '', { ...textStyle, ...pad, align: 'center', wordWrap: { width: W - 40 } })
      .setOrigin(0.5, 1)
      .setDepth(Z.uiText)
      .setVisible(false);
    for (let i = 0; i < 3; i++) {
      const text = this.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: `${FS.body}px`, color: TEXT, padding: textPad(6, 3) })
        .setOrigin(0.5, 1)
        .setDepth(Z.uiText)
        .setVisible(false);
      this.tags.push({ text, age: Infinity });
    }
  }

  // ---- Rendering ---------------------------------------------------------------------------

  private render(_deltaMs = 0): void {
    const look = this.look2();
    this.applyLook(look);
    const wv = this.weatherView;
    this.weatherFrame(look, wv.frame);
    wv.drawWaterFx(this.underWaterFx);
    if (wv.hasRiver) wv.drawRiverFx();
    wv.drawEerie();
    this.seaView?.draw(this.seaFrame(look));
    wv.drawWeather();
    this.campFrame(look, _deltaMs, this.camp.frame);
    this.camp.drawPosts();
    if (!this.loc.ice && !this.loc.cave) this.camp.drawFireflies(); // none over the ice (slice 60) or underground (61)
    this.drawCave(look, _deltaMs);
    this.moments.update(_deltaMs, look.worldTint);
    this.story.update(_deltaMs, look.worldTint);
    this.finale.update(_deltaMs, this.elapsed);

    // Angler: 2-frame breathing, and the head turns when she glances around.
    const breath = (Math.floor(this.elapsed / 900) % 2) as 0 | 1;
    const showingOff = this.state.kind === 'caught';
    const cranking = this.state.kind === 'spinning' && this.state.spin.holding;
    const head = this.lookOverride ?? this.look.dir;
    const gl = this.glassesOn();
    this.alexImg.setTexture(showingOff ? alexShowOffKey(breath, gl) : cranking ? alexCrankKey(head, crankFrame(this.elapsed), gl) : alexKey(head, breath, gl));
    this.showOffFish.setVisible(showingOff);
    this.showOffHands.setVisible(showingOff);
    if (this.state.kind === 'caught') {
      const { speciesId, lengthCm } = this.state.hooked;
      if (isHugged(speciesId)) {
        // Too big for the chest: she hugs its head end (the sprite turned head-up) and the tail drags down onto the dock.
        this.showOffFish.setTexture(fishHugKey(speciesId));
        const fw = this.showOffFish.width;
        // The Ironjaw is far too heavy: she strains under it, the whole fish trembling and sagging a pixel or two (slice 35e).
        const strain = speciesId === IRONJAW.speciesId ? Math.round(Math.sin(this.elapsed / 70) * 1.2) : 0;
        this.showOffFish.setPosition(ALEX_POS.x + SHOW_OFF_FISH_ANCHOR.x - Math.floor(fw / 2) + HUG_DX + strain, ALEX_POS.y + HUG_HEAD_Y + (speciesId === IRONJAW.speciesId ? 1 : 0));
      } else {
        this.showOffFish.setTexture(fishKey(speciesId, fishSizeClass(speciesId, lengthCm)));
        // Held level at chest height at its real size: whole pixels, centred on the anchor.
        const fw = this.showOffFish.width;
        const fh = this.showOffFish.height;
        this.showOffFish.setPosition(
          ALEX_POS.x + SHOW_OFF_FISH_ANCHOR.x - Math.floor(fw / 2),
          ALEX_POS.y + SHOW_OFF_FISH_ANCHOR.y - Math.floor(fh / 2),
        );
      }
    }

    const g = this.action;
    g.clear();
    const tintFx = (c: number) => multiply(c, look.worldTint);
    // The Lantern's spots glow in the dark (slice 25f): a soft pale-green halo round the trout she holds up once the fireflies are out.
    if (this.state.kind === 'caught' && this.state.hooked.speciesId === 'lantern' && look.fireflyAlpha > 0.05) {
      const glow = Math.min(1, look.fireflyAlpha * 1.5) * (0.8 + 0.2 * Math.sin(this.elapsed / 420));
      const cx = Math.round(this.showOffFish.x + this.showOffFish.width / 2);
      const cy = Math.round(this.showOffFish.y + this.showOffFish.height / 2);
      g.fillStyle(0xd8ff8a, 0.1 * glow).fillEllipse(cx, cy, 52, 28);
      g.fillStyle(0xd8ff8a, 0.14 * glow).fillEllipse(cx, cy, 34, 18);
      g.fillStyle(0xf4ffb0, 0.16 * glow).fillEllipse(cx, cy, 20, 10);
    }

    for (const r of this.ripples) {
      const t = r.age / RIPPLE_MS;
      const scale = r.big ? 2 : 1;
      pixelEllipse(g, r.x, r.y, (4 + t * 15) * scale, (1.5 + t * 5) * scale, tintFx(PAL.foam), (1 - t) * 0.9);
    }
    this.drawPebble(g, tintFx);

    const s = this.state;
    const bobber = this.bobberPosition();
    const tight = s.kind === 'bite' || s.kind === 'fighting';
    if (s.kind === 'fighting') {
      // The rod bends with the line: a classic fight by the thumb, a line fight by the tension (and the pull of a surge).
      const bendTo = s.line ? 5 + 19 * s.line.tension + 5 * surgeLevel(s.line) : s.bar.holding ? 18 : 8;
      this.fightBend += (bendTo - this.fightBend) * Math.min(1, _deltaMs / 110);
      this.lineFightFeedback(s, _deltaMs);
    } else {
      this.lineHaptic.phase = '';
    }
    const leanTo = s.kind === 'fighting' && s.line ? s.line.lean : 0;
    this.rodLean += (leanTo - this.rodLean) * Math.min(1, _deltaMs / 80);
    const tip = this.rodTip();
    // The rod, line and bobber are put away while she shows off the catch.
    if (s.kind !== 'caught') {
      if (this.spinRodOut()) this.spin.drawRod(g, tintFx, ROD_HAND, tip, cranking, this.elapsed);
      else this.drawRod(g, look, tip);
    }
    if (bobber) {
      const slack = s.kind === 'lost' ? 22 * Math.min(1, this.stateAge / 220) : 0;
      if (s.kind === 'fighting' && s.line) {
        // A line fight: the line sags when slack, is straight when steady, and trembles and reddens near the snap.
        const lim = lineGearOf(this.ctx.barGear).snapLimit;
        const sag = Math.max(0, 1 - s.line.tension / s.line.goldLo);
        const strain = Phaser.Math.Clamp((s.line.tension - (lim - 0.12)) / 0.12, 0, 1);
        this.drawLine(g, look, tip, bobber.x, bobber.y, strain > 0 ? Math.sin(this.elapsed / 28) * 1.6 * strain : 0, 26 * sag * sag, lerpColor(this.loc.ice ? ICE_LINE_TONE : 0xffffff, PAL.redLight, strain));
      } else {
        const ll = this.spin.lineLook(s); // a lure's line (slice 32) bows as it is reeled and goes tight when snagged
        this.drawLine(g, look, tip, bobber.x, bobber.y, ll ? ll.sag : s.kind === 'waiting' ? 6 : tight ? 0 : s.kind === 'lost' ? 4 : 2, ll ? ll.droop : slack, this.loc.ice ? ICE_LINE_TONE : undefined);
      }
      if (s.kind === 'waiting' && !this.loc.ice) pixelEllipse(g, Math.round(bobber.x), Math.round(bobber.y) + 1, 4, 1, tintFx(PAL.foam), 0.45);
      if (this.spin.active) this.bobberImg.setVisible(false);
      else {
        this.placeBobber(bobber.x, bobber.y, tight, look);
        this.drawBiteFx(g, tintFx, look, bobber.x, bobber.y, this.restKind());
      }
    } else {
      this.bobberImg.setVisible(false);
    }
    this.drawPond(look, tintFx);

    if (this.spin.active) this.spin.draw({ state: s, pos: bobber, tintFx, elapsedMs: this.elapsed });
    else this.spin.hide();
    this.alertMark.setVisible(s.kind === 'bite' && bobber !== null);
    if (s.kind === 'bite' && bobber) {
      const pop = Math.round(Math.sin(this.elapsed / 60) * 2);
      this.alertMark.setPosition(Math.round(bobber.x), Math.round(bobber.y) - 12 + pop);
    }

    if (s.kind === 'charging') this.drawPowerMeter(g, chargePower(s.heldMs));
    const barTint = lerpColor(0xffffff, look.worldTint, 0.35);
    if (s.kind === 'fighting' && s.line) {
      this.catchBar.hide();
      this.lineView.update(s.line, gearOfFight(s, this.ctx.barGear, undefined), barTint, this.elapsed, s.fish.slipAfterMs, this.fightAnchor(), s.treasure, coverKindOf(this.loc.background));
    } else if (s.kind === 'fighting') {
      this.lineView.hide();
      this.catchBar.update(s.bar, s.lucky ? luckyBarGear(gearOfFight(s, this.ctx.barGear, undefined)) : gearOfFight(s, this.ctx.barGear, undefined), barTint, s.hooked.speciesId, s.fish.slipAfterMs, s.treasure);
    } else {
      this.catchBar.hide();
      this.lineView.hide();
    }
    const pop = Math.min(1, 0.45 + this.stateAge / 160);
    const popScale = pop + 0.18 * Math.exp(-this.stateAge / 140) * Math.sin(this.stateAge / 40);
    this.caughtText.setVisible(s.kind === 'caught').setScale(popScale);
    this.caughtSub.setVisible(s.kind === 'caught').setScale(popScale);
    if (s.kind === 'caught') {
      this.caughtText.setText(speciesById(s.hooked.speciesId)?.name ?? 'Caught!');
      this.caughtSub.setText(formatCatchSize(s.hooked.lengthCm, s.hooked.weightG));
      const o = this.catchOutcome;
      const badge = o.kind === 'newSpecies' ? 'New species!' : o.kind === 'newRecord' ? tr('common.newRecord') : '';
      this.caughtBadge.setText(isGoldOrBetter(this.catchStar) ? (badge ? `${badge} Gold!` : 'Gold!') : badge);
      this.caughtNote.setText(
        this.catchTrophy === 'first' ? TROPHY_TEXT.firstLine : o.kind === 'newSpecies' ? (speciesById(s.hooked.speciesId)?.fact ?? '') : o.kind === 'newRecord' ? `was ${o.previousCm} cm` : '',
      );
    }
    if (s.kind === 'caught') {
      // A long fact (up to 3 lines at VT323 25 px) would run into Alex's head: lift the whole text stack so the
      // fact ends CATCH_TEXT_LIMIT, the stack's bottom limit (her head top).
      const noteBottom = CATCH_NOTE_Y + this.caughtNote.height;
      // The checklist tag hangs right under the size and star line; the record and the fact move down to make room.
      const tag = this.catchFits ? CATCH_FITS_GAP : 0;
      const fitsY = CATCH_SUB_Y + 28;
      const bottom = noteBottom + tag;
      const bubbleText = fillText(this.companions.state.bubble?.text ?? '');
      const limit = Math.min(CATCH_TEXT_LIMIT, CATCH_BUBBLE_TOP - (bubbleText.length > 24 ? 31 : 0));
      const lift = this.caughtNote.text || this.catchFits ? Math.min(0, limit - bottom) : 0;
      this.caughtText.setY(CATCH_TITLE_Y + lift);
      this.caughtSub.setPosition(W / 2, CATCH_SUB_Y + lift);
      this.caughtBadge.setY(CATCH_BADGE_Y + tag + lift);
      this.caughtNote.setY(CATCH_NOTE_Y + tag + lift);
      this.caughtFotd.setY(CATCH_FOTD_Y + lift);
      this.caughtPerfect.setY(CATCH_FOTD_Y - (this.catchFotd ? CATCH_PERFECT_GAP : 0) + lift);
      this.caughtFits.setY(fitsY + lift);
      this.caughtFitsBack.clear();
      if (this.catchFits) {
        const w = Math.round(this.caughtFits.width) + 14;
        this.caughtFitsBack.fillStyle(0x241a2e, 1).fillRect(W / 2 - w / 2 - 2, fitsY + lift - 12, w + 4, 24);
        this.caughtFitsBack.fillStyle(0x5c3a22, 1).fillRect(W / 2 - w / 2, fitsY + lift - 10, w, 20);
        this.caughtFitsBack.fillStyle(0xcb9c5a, 1).fillRect(W / 2 - w / 2, fitsY + lift - 10, w, 2);
      }
      // The stars sit just right of the length line, popping with it.
      if (this.catchStar !== 'none') {
        this.caughtStars.setTexture(starKey(this.catchStar)).setScale(2 * popScale);
        // The size text and the stars are centred as one group (the text's origin is its centre).
        const subW = this.caughtSub.displayWidth;
        const groupW = subW + 6 + this.caughtStars.displayWidth;
        const left = W / 2 - groupW / 2;
        this.caughtSub.setX(left + subW / 2);
        this.caughtStars.setPosition(left + subW + 6, CATCH_SUB_Y + lift);
        // A dark backing so the stars stay readable on bright midday water.
        const sb = this.caughtStars;
        this.caughtStarsBack.clear().fillStyle(0x241a2e, 0.75).fillRect(sb.x - 3, sb.y - sb.displayHeight / 2 - 2, sb.displayWidth + 6, sb.displayHeight + 4);
      }
    }
    this.caughtStars.setVisible(s.kind === 'caught' && this.catchStar !== 'none');
    this.drawTrophyCardArt(s.kind === 'caught' ? s.hooked.speciesId : null, popScale);
    this.caughtFotd.setVisible(s.kind === 'caught' && this.catchFotd).setScale(popScale);
    // "Perfect catch! +1 star" sits above the fish-of-the-day line when both show (slice 23f).
    this.caughtPerfect
      .setText(this.catchStar === 'medal' ? 'Perfect catch! Medal!' : this.catchStar === 'none' ? 'Perfect catch!' : 'Perfect catch! +1 star')
      .setVisible(s.kind === 'caught' && this.catchPerfect)
      .setScale(popScale);
    this.caughtFits.setVisible(s.kind === 'caught' && this.catchFits).setScale(popScale);
    this.caughtFitsBack.setVisible(s.kind === 'caught' && this.catchFits);
    this.caughtStarsBack.setVisible(s.kind === 'caught' && this.catchStar !== 'none');
    this.caughtBadge.setVisible(s.kind === 'caught' && this.caughtBadge.text !== '').setScale(popScale);
    this.caughtNote.setVisible(s.kind === 'caught' && this.catchOutcome.kind !== 'normal');

    this.photoBtn.update(this.photoButtonOn() ? this.catchPhoto : null, _deltaMs);

    this.drawCrate();
    this.drawSign();
    this.drawTrophyBoard();
    this.drawCar(look, _deltaMs);
    this.campFrame(look, _deltaMs, this.camp.frame);
    this.camp.drawLantern();
    this.companions.setDeckChair(!this.loc.cave && hasCamp(this.player, 'deckchair'));
    this.camp.drawCamp();
    this.drawXmas(look, _deltaMs);
    this.drawFade();

    // Labels.
    this.clockLabel.setText(`Day ${this.clock.day} · ${formatClock(this.clock.minute)}`);
    const tod = timeOfDay(this.clock.minute);
    const wid = this.weatherId();
    this.weatherIcon.setVisible(!!wid);
    if (wid) this.weatherIcon.setTexture(weatherKey(wid));
    this.clockIcon.setTexture(tod === 'day' ? TEX.clockSun : tod === 'night' ? TEX.clockMoon : TEX.clockHalf);
    if (s.kind === 'jigging') {
      this.zoneLabel.setText(tr(`pond.band.${depthBandOf(s.jig.depth)}`)).setVisible(true);
    } else if (s.kind === 'waiting') {
      const zone = zoneAt(this.loc, s.distanceM);
      this.zoneLabel.setText(`${zone.name} · ${s.distanceM.toFixed(1)} m`).setVisible(true);
    } else if (s.kind === 'idle' || s.kind === 'caught' || s.kind === 'fighting') {
      this.zoneLabel.setVisible(false);
    }
    this.coinLabel.setText(String(this.player.coins));
    this.updateTideLabel();
    // "Quest done!": shown once back at idle with no panel open, after the fight and show-off.
    const doneNow = doneCount(questsOf(this.player));
    if (s.kind === 'idle' && !this.panel) {
      if (doneNow > this.seenDone) {
        this.questCueAge = 0;
        sound.play('quest'); // slice 52
      }
      this.seenDone = doneNow;
    }
    this.questCueAge += _deltaMs;
    this.questCue
      .setVisible(this.questCueAge < QUEST_CUE_MS)
      .setAlpha(Math.min(1, (QUEST_CUE_MS - this.questCueAge) / 500))
      .setY(150 - this.questCueAge / 80);
    this.wormCueAge += _deltaMs;
    this.wormCue
      .setVisible(this.wormCueAge < 1200)
      .setAlpha(Math.min(1, (1200 - this.wormCueAge) / 400))
      // On the catch card it floats up by the HUD's right side, clear of the strip at the bottom and the bait chip.
      .setPosition(this.state.kind === 'caught' ? W - 44 : baitChipRect().centerX, (this.state.kind === 'caught' ? 84 : baitChipRect().y - 16) - this.wormCueAge / 100);
    this.toast.setVisible(this.toastAge < TOAST_MS).setAlpha(Math.min(1, (TOAST_MS - this.toastAge) / 300));
    this.warnAge += _deltaMs;
    this.warnText.setVisible(this.warnAge < WARN_MS).setAlpha(Math.min(1, (WARN_MS - this.warnAge) / 400));
    this.updateTip(_deltaMs);
    const hintText =
      s.kind === 'idle' && this.slipNoteAge < SLIP_NOTE_MS ? SLIP_NOTE
      : s.kind === 'idle' && this.loc.ice ? (this.tip && !this.tip.id.startsWith('cast') ? this.tipText() || tr('pond.idle') : tr('pond.idle'))
      : s.kind === 'jigging' ? tr('pond.lower')
      : s.kind === 'idle' ? this.tipText()
      : s.kind === 'charging' ? 'Release to cast!'
      : s.kind === 'waiting' ? 'Wait for the bobber to go under…'
      : s.kind === 'bite' ? 'TAP NOW!'
      : s.kind === 'spinning' ? this.spin.hint(s)
      : s.kind === 'fighting' ? (s.line ? (this.lineFights <= LINE_HINT_FIGHTS ? this.lineHintText() : '') : 'Hold to raise the bar')
      : s.kind === 'caught' ? (slipsAway(s.hooked.speciesId) ? 'Tap to let it go' : 'Tap to continue')
      : '';
    if (this.hint.text !== hintText) this.hint.setText(hintText);
    // setColor re-rasterises the text every call: only when the colour changed.
    const hintColor = s.kind === 'bite' ? ALERT : TEXT;
    if (hintColor !== this.hintColor) {
      this.hintColor = hintColor;
      this.hint.setColor(hintColor);
    }
    this.drawPanels();
  }

  /** The first fights' hint (slice 56): holding and letting go, then sliding against the pull, a few seconds each. */
  private lineHintText(): string {
    if (this.flags.plainLine) return tr('common.lineHintHold');
    return Math.floor(this.stateAge / 2600) % 2 === 0 ? tr('common.lineHintHold') : tr('common.lineHintLean');
  }

  /**
   * The line fight's phone and ear cues (slice 28): a short pulse when a surge is telegraphed, a heavier one when it hits, and a buzz while
   * the line is near the red or in it. The screen shows everything without them (haptics are Android only).
   */
  private lineFightFeedback(s: Extract<FishingState, { kind: 'fighting' }>, deltaMs: number): void {
    const line = s.line;
    if (!line) return;
    if (this.lineHaptic.phase === '') {
      this.lineFights++; // a new line fight
      this.lineHaptic.gold = inGold(line);
      this.lineHaptic.tickAge = 0;
    }
    const prev = this.lineHaptic.phase === '' ? 'calm' : this.lineHaptic.phase;
    this.lineHaptic.phase = line.phase;
    if (line.phase === 'warn' && prev !== 'warn') {
      vibrate(HAPTICS.lineWarn);
      sound.play('nibble');
    } else if (line.phase === 'run' && prev !== 'run') {
      vibrate(HAPTICS.lineSurge);
    }
    // A tiny tick when the needle enters or leaves the gold: it helps feathering without looking (rate-limited).
    this.lineHaptic.tickAge += deltaMs;
    const gold = inGold(line);
    if (gold !== this.lineHaptic.gold) {
      this.lineHaptic.gold = gold;
      if (this.lineHaptic.tickAge >= LINE_FIGHT_TUNING.tickGapMs) {
        this.lineHaptic.tickAge = 0;
        vibrate(LINE_FIGHT_TUNING.tickMs);
      }
    }
    this.lineHaptic.buzzAge += deltaMs;
    const lim = lineGearOf(this.ctx.barGear).snapLimit;
    if (line.tension >= lim - 0.08 && this.lineHaptic.buzzAge > (line.tension >= lim ? 110 : 220)) {
      this.lineHaptic.buzzAge = 0;
      vibrate(line.tension >= lim ? HAPTICS.lineRed : HAPTICS.lineStrain);
    }
  }

  /**
   * The idle hint (slice 22c): one line by priority (core/tips), none when nothing applies. Lines 3 and later
   * show for about 6 s once per occasion (an occasion ends when the line stops applying or another one wins).
   * Out of idle the state is left alone, so a fight does not use up a line.
   */
  private updateTip(deltaMs: number): void {
    if (this.state.kind !== 'idle') return;
    const next = pickTip({
      canCast: canCast(this.player),
      baitTotal: totalBait(this.player),
      seen: this.player.seen,
      bagFull: this.player.bag.length >= bagSlotsOf(this.player),
      boxWaiting: this.crateVisible(),
      questReady: claimableCount(questsOf(this.player)) > 0 || weeklyClaimable(this.player),
      storyWaiting: this.storyBusy(),
    });
    if (next?.id !== this.tip?.id) this.tipAge = 0;
    else if (!this.panel) this.tipAge += deltaMs;
    this.tip = next;
  }

  /** The hint's text: empty (no line, no frame) when nothing applies or a one-off line has had its turn. */
  private tipText(): string {
    const t = this.tip;
    return t && (!t.once || this.tipAge < TIP_TUNING.onceMs) ? t.text : '';
  }

  /** The notice-board sign's look now: a note per open quest (pinned when done), the seal while a chapter waits. */
  private signLook(): SignLook {
    return { slots: signSlots(questsOf(this.player)), seal: this.storyBadge(), flutter: (Math.floor(this.elapsed / 700) % 2) as 0 | 1 };
  }

  /**
   * A trophy or a legendary catch card gets a big crisp pixel picture of the fish (2-3x) centred above the title, with a few gold glints
   * twinkling round it (slice 25f fix). Other catches show nothing here.
   */
  private drawTrophyCardArt(speciesId: string | null, popScale: number): void {
    const sp = speciesId ? speciesById(speciesId) : undefined;
    const on = !!sp && (sp.rarity === 'trophy' || sp.rarity === 'legendary');
    this.trophyArt.setVisible(on);
    const g = this.trophyGlint;
    g.clear();
    if (!on || !speciesId) return;
    const key = fishKey(speciesId, 2);
    if (this.trophyArt.texture.key !== key) this.trophyArt.setTexture(key);
    const w = this.trophyArt.width;
    const h = this.trophyArt.height;
    const k = Math.max(2, Math.min(3, Math.floor(150 / w)));
    const cy = Math.round(this.caughtText.y - 26 - (h * k) / 2);
    this.trophyArt.setPosition(W / 2, cy).setScale(k * Math.min(1, popScale));
    // The Miner's lamp (slice 35e): a soft pale glow breathes round the spot on its head.
    if (speciesId === 'miner') {
      const lx = Math.round(W / 2 + (37 - w / 2) * k * Math.min(1, popScale));
      const ly = Math.round(cy + (5 - h / 2) * k * Math.min(1, popScale));
      const pulse = 0.8 + 0.2 * Math.sin(this.elapsed / 500);
      g.fillStyle(0xfff2b0, 0.1 * pulse).fillEllipse(lx, ly, 15 * k, 9 * k);
      g.fillStyle(0xfff2b0, 0.16 * pulse).fillEllipse(lx, ly, 9 * k, 5 * k);
    }
    // The Other Angler's lantern (slice 51d): a warm glow breathes round the bulb on its stalk.
    if (speciesId === OTHER_ANGLER.speciesId) {
      const lx = Math.round(W / 2 + (38.5 - w / 2) * k * Math.min(1, popScale));
      const ly = Math.round(cy + (8 - h / 2) * k * Math.min(1, popScale));
      const pulse = 0.75 + 0.25 * Math.sin(this.elapsed / 420);
      g.fillStyle(0xffd860, 0.1 * pulse).fillEllipse(lx, ly, 26 * k, 18 * k);
      g.fillStyle(0xffe890, 0.16 * pulse).fillEllipse(lx, ly, 14 * k, 10 * k);
      g.fillStyle(0xfff6c8, 0.3 * pulse).fillEllipse(lx, ly, 6 * k, 5 * k);
    }
    // Gold glints: small four-point stars that blink in turn round the picture.
    const spots = [[-0.55, -0.5], [0.5, -0.6], [0.62, 0.35], [-0.62, 0.45], [0.05, -0.75], [-0.2, 0.7]];
    spots.forEach(([fx, fy], i) => {
      const t = ((this.elapsed / 900 + i * 0.37) % 1 + 1) % 1;
      const a = Math.sin(Math.PI * Math.min(1, t * 1.6));
      if (t > 0.625 || a <= 0.05) return;
      const x = Math.round(W / 2 + fx * w * k);
      const y = Math.round(cy + fy * h * k);
      const r = 1 + Math.round(a * 2);
      g.fillStyle(0xffe27a, a).fillRect(x - r, y, 2 * r + 1, 1).fillRect(x, y - r, 1, 2 * r + 1);
      g.fillStyle(0xffffff, a).fillRect(x, y, 1, 1);
    });
  }

  /** The trophy board shows once a rare fish is mounted (slice 23d); its texture changes with the set of mounted fish. */
  private drawTrophyBoard(): void {
    // The Pale One alone does not bring the board: it appears with the first rare fish.
    // Each place has its own board with its own trophies (slice 25f); the legendary alone does not bring it.
    const shown = boardShows(this.player.trophies, this.loc.id, this.player.log) ? boardIds(this.player.trophies, this.player.log, this.loc.id) : [];
    const key = shown.length > 0 ? ensureTrophyBoardTexture(this, shown) : '';
    if (key !== this.trophyKey) {
      this.trophyKey = key;
      if (key) this.trophyImg.setTexture(key);
    }
    this.trophyImg.setVisible(key !== '');
  }

  /** Follows the quests and the story, and twinkles the shore things she has not tapped yet (only while idle). */
  private drawSign(): void {
    const look = this.signLook();
    this.signImg.setTexture(ensureSignTexture(this, look)).setVisible(!this.loc.cave);
    const g = this.glintFx;
    g.clear();
    // A soft gold glow behind each claimable note that breathes, and a small twinkle on its pin (always, so the sign
    // says "something to claim" even while fishing).
    (this.loc.cave ? [] : look.slots).forEach((s, i) => {
      if (s !== 'claim') return;
      const at = signNoteCenter(i);
      const cx = this.spots.sign.x - SIGN_SIZE.w / 2 + at.x;
      const cy = this.spots.sign.y - SIGN_SIZE.h + at.y;
      const k = 0.5 + 0.5 * Math.sin((this.elapsed / 1400) * Math.PI * 2);
      g.fillStyle(PAL.gold, 0.14 + 0.14 * k).fillRect(cx - 9, cy - 10, 18, 20);
      g.fillStyle(PAL.gold, 0.18 + 0.18 * k).fillRect(cx - 6, cy - 7, 12, 14);
      const t = (this.elapsed / 1000) % 2.4;
      if (t < 0.5) this.twinkle(g, cx + 4, cy - 6, Math.sin((t / 0.5) * Math.PI));
    });
    if (this.state.kind !== 'idle' || this.panel || this.sleepFade || this.loc.cave) return;
    const c = this.companions.state;
    const dog = c.dog;
    const spots: Record<Glint, { x: number; y: number } | null> = {
      car: { x: this.carPos.x + CAR_PARTS.window.x + 14, y: this.carPos.y + CAR_PARTS.window.y - 1 },
      sign: { x: this.spots.sign.x - SIGN_SIZE.w / 2 + SIGN_GLINT.x, y: this.spots.sign.y - SIGN_SIZE.h + SIGN_GLINT.y },
      dog: { x: dog.x + 6, y: dog.y - DOG_SIZE.h - 2 },
      crate: null, // the crate has its own, constant twinkle (drawCrate)
      stones: this.spots.stones ? { x: this.spots.stones.x + STONES_SIZE.w - 6, y: this.spots.stones.y + 2 } : null,
      bowl: { x: this.spots.bowl.x + BOWL_SIZE.w - 4, y: this.spots.bowl.y - 2 },
    };
    const live = activeGlints(this.player.seen, { car: true, sign: true, dog: dogVisible(c) && c.mode !== 'bed', stones: this.spots.stones !== undefined, bowl: true });
    if (live.includes('car')) this.drawCarCue(g);
    for (const id of live) {
      const k = glintPhase(this.elapsed, GLINTS.indexOf(id));
      const at = spots[id];
      if (k < 0 || !at) continue;
      this.twinkle(g, Math.round(at.x), Math.round(at.y), Math.sin(k * Math.PI));
    }
  }

  /** Until the car is tapped once: a small gold map pin bobs above its roof (its purpose is easy to miss). */
  private drawCarCue(g: Phaser.GameObjects.Graphics): void {
    const x = this.carPos.x + 34;
    const y = this.carPos.y - 28 + Math.round(3 * Math.sin(this.elapsed / 320));
    const O = PAL.outline;
    // A 9 x 11 teardrop pin with a hole, outlined, and its small shadow.
    g.fillStyle(O, 0.25).fillRect(x - 6, y + 24, 12, 3);
    const rows = ['..ooooo..', '.oGGGGGo.', 'oGGGGGGGo', 'oGGoooGGo', 'oGGoooGGo', 'oGGGGGGGo', '.oGGGGGo.', '.oGGGGGo.', '..oGGGo..', '...oGo...', '....o....'];
    rows.forEach((row, ry) =>
      [...row].forEach((c, rx) => {
        if (c === '.') return;
        g.fillStyle(c === 'o' ? O : PAL.gold).fillRect(x - 9 + rx * 2, y + ry * 2, 2, 2);
      }),
    );
  }

  /** The little "+" twinkle (the crate's), k 0..1..0. */
  private twinkle(g: Phaser.GameObjects.Graphics, cx: number, cy: number, k: number): void {
    const arm = k > 0.6 ? 3 : 2;
    g.fillStyle(PAL.white, 0.5 + 0.5 * k);
    g.fillRect(cx, cy - arm, 1, arm * 2 + 1);
    g.fillRect(cx - arm, cy, arm * 2 + 1, 1);
    g.fillStyle(PAL.gold, 0.8 * k).fillRect(cx - 1, cy - 1, 3, 3);
  }

  /** The car (the variant follows the door and the interior light), its shadow, a dim LED at night, the "Zzz..." floats. */
  private drawCar(look: DayLook, deltaMs: number): void {
    const c = this.companions.state;
    const variant = carVariant(c);
    this.carImg.setTexture(carKey(variant)).setPosition(this.carPos.x, this.carPos.y);
    const g = this.carFx;
    g.clear();
    if (this.loc.cave) return;
    // Soft shadow under the car.
    g.fillStyle(PAL.outline, 0.22).fillRect(this.carPos.x, this.carPos.y + CAR_SIZE.h - 2, 70, 4);
    g.fillStyle(PAL.outline, 0.12).fillRect(this.carPos.x, this.carPos.y + CAR_SIZE.h + 2, 62, 2);
    const night = 1 - look.sunAlpha;
    const led = CAR_PARTS.led;
    // The headlight strip is dim at night: a faint pale glow over the LED, never a beam.
    g.fillStyle(PAL.foam, 0.18 + 0.3 * Math.max(0, night)).fillRect(this.carPos.x + led.x, this.carPos.y + led.y - 1, led.w, 3);
    if (variant === 'light') {
      // Warm light spilling from the windows.
      const w = CAR_PARTS.window;
      g.fillStyle(PAL.gold, 0.1).fillRect(this.carPos.x + w.x - 6, this.carPos.y + w.y - 6, w.w + 12, w.h + 12);
      g.fillStyle(PAL.gold, 0.16).fillRect(this.carPos.x + w.x - 3, this.carPos.y + w.y - 3, w.w + 6, w.h + 6);
      g.fillStyle(PAL.strawLight, 0.3).fillRect(this.carPos.x + w.x, this.carPos.y + w.y, w.w - 4, w.h - 2);
    }
    // Zzz floats (from a tap, and now and then on their own while they sleep).
    this.sinceAutoZ += deltaMs;
    if (isInCar(c) && this.sinceAutoZ > 3200) {
      this.sinceAutoZ = 0;
      this.spawnZzz(false);
    }
    for (const z of this.carZs) {
      z.age += deltaMs;
      const t = z.age / ZZZ_MS;
      z.img.setPosition(Math.round(this.carPos.x + CAR_PARTS.window.x + 12 + t * 8), Math.round(this.carPos.y + CAR_PARTS.window.y - t * 22)).setAlpha(Math.max(0, 1 - t));
    }
    this.carZs = this.carZs.filter((z) => {
      if (z.age >= ZZZ_MS) z.img.destroy();
      return z.age < ZZZ_MS;
    });
  }

  /** The black cover and the line of text while Alex sleeps. */
  private drawFade(): void {
    const g = this.fadeGfx;
    g.clear();
    const f = this.sleepFade;
    this.fadeText.setVisible(f !== null);
    const cover = this.travelCover();
    if (cover > 0) g.fillStyle(0x0a0e1e, cover).fillRect(0, 0, W, 640);
    if (!f) return;
    const v = fadeView(f);
    g.fillStyle(0x0a0e1e, v.alpha).fillRect(0, 0, W, 640);
    this.fadeText.setText(v.text).setAlpha(v.textAlpha);
  }

  /** The crate shows while today's box is unopened, with a small twinkle to catch the eye. */
  /** The Christmas layers of this frame (slice 48): the clothes copy their actors, then the world's snow and lights, then the party. */
  private drawXmas(look: DayLook, deltaMs: number): void {
    if (this.loc.cave) return; // no snowfall, lights or party underground (slice 61)
    this.outfit.setGlint(pendantGlinting(this.elapsed));
    this.outfit.sync('alex', this.alexImg);
    this.outfit.sync('car', this.carImg);
    this.outfit.sync('paj', this.companions.pajImage);
    this.outfit.sync('dog', this.companions.dogImage);
    this.xmasWorld.update({
      look,
      minute: this.clock.minute,
      elapsed: this.elapsed,
      player: this.player,
      winter: inWinter(this.today),
      heavy: this.weatherVis('rain') > 0.2,
      calm: this.eerieCalm,
      carPos: this.carPos,
    });
    this.party.update(deltaMs);
  }

  /**
   * The season's moments (slice 48), each one only at a calm moment (idle or waiting, nothing open, nobody asleep): the New Year fireworks
   * (the real midnight with the game open, or a small burst the first time on Jan 1), the birthday surprise, and Pajkel's Christmas greeting.
   */
  private updateXmasMoments(deltaMs: number): void {
    const auto = !this.sandbox || this.flags.raw.has('date') || this.xmasForce !== null;
    if (!auto || this.loc.cave) return;
    const busy = this.party.birthdayOn || this.party.fireworksOn;
    const calm = this.storyCalm() && this.state.kind === 'idle' && this.companions.state.mode === 'dock' && !this.nameCardOpen && !busy;
    this.xmasCalmMs = calm ? this.xmasCalmMs + deltaMs : 0;
    if (this.xmasPrevDate === null) {
      const due = fireworksDue(this.player, null, this.today);
      if (due) this.fireworksWant = due;
    }
    this.xmasPrevDate = this.today;
    if (!calm || this.xmasCalmMs < 3000) return;
    if (this.xmasForce) {
      const f = this.xmasForce;
      this.xmasForce = null;
      if (f === 'fireworks') this.party.startFireworks('midnight');
      else this.party.startBirthday(f === 'birthday-alex' ? 'alex' : 'pajkel');
      return;
    }
    if (this.fireworksWant) {
      const kind = this.fireworksWant;
      this.fireworksWant = null;
      this.setPlayer(markFireworks(this.player, this.today));
      this.party.startFireworks(kind);
      this.companions.say(pickLine(trList('xmas.fireworks')));
      this.storyLineMs = Math.max(this.storyLineMs, 4000);
      return;
    }
    const who = birthdayDue(this.player, this.today);
    if (who) {
      this.setPlayer(markBirthday(this.player, who, this.today));
      this.party.startBirthday(who);
      return;
    }
    if (!this.xmasGreeted && inSeason(this.today) && this.companions.state.bubble === null && this.pajCanSpeak()) {
      this.xmasGreeted = true;
      const line = isChristmasEve(this.today) ? pickLine(trList('xmas.eve')) : isNewYearsEve(this.today) ? tr('xmas.newYearsEve') : pickLine(trList('xmas.greet'));
      this.companions.say(line);
      this.storyLineMs = Math.max(this.storyLineMs, 4000);
    }
  }

  private drawCrate(): void {
    const on = this.crateVisible();
    this.crateImg.setVisible(on);
    this.crateFx.clear();
    if (!on) return;
    const t = (this.elapsed % 2400) / 2400;
    if (t > 0.45) return;
    this.twinkle(this.crateFx, this.spots.crate.x + 5, this.spots.crate.y - 15, Math.sin((t / 0.45) * Math.PI)); // 0..1..0
  }

  /**
   * Tall phones (slice 22c): the page around the 360 x 640 game is painted like the world, the sky's top colour
   * above and the grass below, so the letterbox bands read as more lake instead of a navy strip.
   */
  private paintBands(look: DayLook): void {
    try {
      const b = letterboxBands(look, this.loc.cave ? CAVE_GROUND : this.loc.ice ? pondBottomColor() : inWinter(this.today) ? winterBottomColor(this.bg.nearShore) : undefined);
      const css = `linear-gradient(to bottom, ${cssColor(b.top)} 50%, ${cssColor(b.bottom)} 50%)`;
      document.documentElement.style.background = css;
      document.body.style.background = css;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cssColor(b.top));
    } catch {
      // no DOM or a locked-down page: the bands just stay navy
    }
  }

  /** Sky, sun, moon, clouds, stars and every tint for the current time of day. */
  private applyLook(look: DayLook): void {
    // Repaint the sky gradient when its colours moved (about every 2 in-game minutes).
    const skyKey = Math.floor(this.clock.minute / 2) * 64 + Math.round(this.weatherBlend * 40);
    if (skyKey !== this.lastSkyKey) {
      this.lastSkyKey = skyKey;
      repaintSky(this, look.skyTop, look.skyBottom);
      this.paintBands(look);
    }
    const glowKey = Math.floor(this.clock.minute / 4);
    if (glowKey !== this.lastGlowKey) {
      this.lastGlowKey = glowKey;
      this.waterGlow.clear();
      const bands = this.loc.cave ? 0 : 22;
      for (let i = 0; i < bands; i++) {
        const a = 0.46 * Math.pow(1 - i / bands, 2.2);
        this.waterGlow.fillStyle(look.skyBottom, a).fillRect(0, FAR_SHORE_Y + i * 11, W, 11);
      }
    }

    for (const i of this.worldImgs) i.setTint(look.worldTint);
    this.waterImg.setTint(look.waterTint);
    this.reflectionImg.setTint(look.waterTint);
    this.reflectionImg.setTexture(this.bg.reflection[Math.floor(this.elapsed / 650) % 3]);
    this.rightReflectImg?.setTint(look.waterTint).setTexture(TEX.riverRightReflection[Math.floor(this.elapsed / 650) % 3]);
    if (this.ferryImg && this.ferryReflectImg) {
      const bob = Math.sin(this.elapsed / 900) > 0.35 ? 1 : 0;
      this.ferryImg.setY(FERRY.y + bob);
      this.ferryReflectImg.setTint(look.waterTint).setY(FERRY.y + FERRY.h + bob);
    }
    this.jettyReflectImg?.setTint(look.waterTint);

    // Sun and moon on their arcs, rising behind the hills.
    // At the sea the sun and moon set into the water (the horizon is the sea's first row), not behind hills.
    const horizonY = this.loc.background === 'sea' ? FAR_SHORE_Y + 5 : FAR_SHORE_Y - 20;
    const topY = 26;
    const sun = sunArc(this.clock.minute);
    this.sunImg
      .setPosition(Math.round(sun.x * W), Math.round(horizonY - sun.height * (horizonY - topY)))
      .setAlpha(look.sunAlpha * this.skyClear())
      .setTint(lerpColor(0xffffff, 0xff9c5a, Math.max(0, 1 - sun.height * 2.4)));
    const moon = moonArc(this.clock.minute);
    this.moonImg
      .setPosition(Math.round(moon.x * W), Math.round(horizonY - moon.height * (horizonY - topY)))
      .setAlpha(look.moonAlpha * this.skyClear());

    for (const c of this.cloudImgs) {
      const x = ((c.x + (this.elapsed / 1000) * c.speed * (1 + 1.2 * this.weatherVis('windy'))) % (W + 80)) - 60;
      c.img.setPosition(Math.round(x), c.y).setTint(look.cloudTint).setAlpha(0.94 - look.starAlpha * 0.3);
    }

    // Twinkling stars.
    const sg = this.stars;
    sg.clear();
    if (look.starAlpha > 0.02) {
      for (const st of this.starPoints) {
        const tw = 0.55 + 0.45 * Math.sin(this.elapsed / 600 + st.phase);
        const a = look.starAlpha * tw * this.skyClear();
        sg.fillStyle(PAL.white, a).fillRect(st.x, st.y, 1, 1);
        if (st.big) {
          sg.fillStyle(PAL.white, a * 0.5);
          sg.fillRect(st.x - 1, st.y, 1, 1).fillRect(st.x + 1, st.y, 1, 1).fillRect(st.x, st.y - 1, 1, 1).fillRect(st.x, st.y + 1, 1, 1);
        }
      }
    }
  }

  /** Writes this frame's numbers into the water and weather view's frame (the view never reads the scene). */
  private weatherFrame(look: DayLook, f: WeatherFrame): WeatherFrame {
    f.look = look;
    f.elapsed = this.elapsed;
    f.minute = this.clock.minute;
    f.background = this.loc.background;
    f.weatherId = this.weatherId();
    f.weatherBlend = this.weatherBlend;
    f.rainVis = this.weatherVis('rain');
    f.snowy = !this.loc.cave && (this.loc.ice === true || inWinter(this.today));
    f.fogVis = this.weatherVis('fog');
    f.windyVis = this.weatherVis('windy');
    f.skyClear = this.skyClear();
    f.eerieCalm = this.eerieCalm;
    f.eerieTint = this.eerieTint;
    f.noonK = this.noonK;
    f.driftT = this.driftT;
    f.riverFlowRate = this.riverFlowRate();
    f.ferryProgress = this.ferryNow.progress;
    f.ferrySway = this.ferryNow.sway;
    return f;
  }

  /** Writes this frame's numbers into the camp view's frame (the view never reads the scene). */
  private campFrame(look: DayLook, deltaMs: number, f: CampFrame): CampFrame {
    f.look = look;
    f.deltaMs = deltaMs;
    f.elapsed = this.elapsed;
    f.minute = this.clock.minute;
    // Underground there is no camp and no dock lantern of the camp's own (the cave view draws hers).
    f.player = this.loc.cave ? { ...this.player, camp: [], nightKit: false } : this.player;
    f.underground = this.loc.cave === true;
    f.weatherId = this.weatherId();
    f.rainVis = this.weatherVis('rain');
    f.eerieCalm = this.eerieCalm;
    const comp = this.companions?.state;
    f.bowlHasFood = comp ? bowlHasFood(comp) : false;
    f.bedOccupied = comp ? inDockBed(comp) : false;
    // During the weather dance the real Pajkel is hidden: sort the camp's fire by its own feet, so the dancer (DanceView, behind or in front by his angle) goes round it.
    f.pajY = this.dance ? this.spots.camp.fire.y + 1 : comp ? comp.paj.y : 0;
    f.quarry = this.loc.background === 'quarry';
    return f;
  }

  /** The quarry's own layers, drawn inside the water pass between the rain rings and the glitter (see WeatherView.drawWaterFx). */
  private readonly underWaterFx: UnderWaterHook = (t, lightLevel, still, rainVis, sparkleColor) => {
    const worldTint = this.weatherView.frame.look.worldTint;
    this.shadowView?.draw(this.shadows, (sh: Shadow) => this.shadowClarity(sh.life, sh.phase), (c: number) => multiply(c, worldTint));
    this.quarryView?.drawNoon(this.noonK, t, worldTint);
    this.quarryView?.draw(t, lightLevel * still * (1 - 0.7 * rainVis) * (1 - 0.5 * this.weatherVis('fog')), sparkleColor);
  };

  /** The numbers the sea's view draws from this frame (slice 51a). */
  private seaFrame(look: DayLook): SeaFrame {
    const tide = this.tideNow();
    return { elapsed: this.elapsed, minute: this.clock.minute, look, level: tide.level, tide: tide.state, lantern: this.lanternK, finale: this.finale?.flat ?? 0, digOpen: this.digOpen() || this.digMs !== null, ...(this.digMs !== null ? { dig: this.digMs / DIG_MS } : {}), windyVis: this.weatherVis('windy'), rainVis: this.weatherVis('rain'), fogVis: this.weatherVis('fog') };
  }

  /** "Tide: rising" beside the coins (and the lucky stone), at the sea only: under them it sat on the zone label and the toasts; Pajkel explains the tide once on her first arrival (slice 51a). */
  private updateTideLabel(): void {
    const sea = this.loc.id === SEA_PIER.id;
    this.tideLabel.setVisible(sea);
    if (!sea) return;
    const state = this.tideNow().state;
    this.tideLabel.setText(tr('tide.line', { state: tr(`tide.${state}`) }));
    const lucky = luckyChargesOf(this.player) > 0 ? LUCKY_PIP.w + 4 : 0;
    this.tideLabel.setX(Math.round(this.coinLabel.x + this.coinLabel.width) + 4 + lucky);
    if (isSeen(this.player.seen, 'seaTide') || this.panel || this.travel || this.arriveMs !== null || this.companions.state.bubble !== null || !this.pajCanSpeak() || this.elapsed < 2500) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'seaTide') });
    this.companions.say(tr(`tide.first.${state}`));
    this.storyLineMs = Math.max(this.storyLineMs, 4000);
  }

  /** How fast the river runs now, 1 in normal weather: faster in rain, slower in the eerie calm and while the ferry rope creaks. The foam streaks and the bobber's drift (slice 25c) both follow it. */
  private riverFlowRate(): number {
    return (1 + STREAK_RAIN_BOOST * this.weatherVis('rain')) * (1 - 0.9 * this.eerieCalm) * this.ferryNow.current;
  }

  /** The last catch was a sight catch (slice 35c); the checklist of 35d and the Glass pike of 35e read it. */
  lastCatchSight(): boolean {
    return this.catchSight;
  }

  /** What the shadows need to know about the world right now (slice 35c). */
  private shadowEnv(): ShadowEnv {
    return { field: this.shadowArea!, location: this.loc, timeOfDay: timeOfDay(this.clock.minute), minute: this.clock.minute, weather: this.weatherId(), glasses: this.glassesOn() };
  }

  /** The polarised glasses are on (slice 35f): owned, and at the quarry. */
  private glassesOn(): boolean {
    return glassesOn(quarryGearOf(this.player), this.loc.id);
  }

  /** How strongly a shadow with this fade (`life`) shows: the weathers' clarity mixed by how much of each is on screen, so a change of weather crossfades. */
  private shadowClarity(life: number, phase: number): number {
    let shown = 0;
    let c = 0;
    for (const id of WEATHER_IDS) {
      const v = this.weatherVis(id);
      shown += v;
      c += v * weatherClarity(id, this.shadows.clockMs, phase, this.glassesOn());
    }
    return life * (c + Math.max(0, 1 - shown));
  }

  /** The quarry's shadows swim on, a lured one that is no longer waited for is let go, and Pajkel says his line at the first one (slice 35c). */
  private updateShadows(deltaMs: number): void {
    if (!this.shadowView || !this.shadowArea) return;
    if (this.devShadows) {
      forceShadows(this.shadows, this.shadowEnv(), Math.random, this.devShadows.n, this.devShadows.fish);
      this.devShadows = null;
    }
    tickShadows(this.shadows, deltaMs, this.shadowEnv(), Math.random);
    const lureId = this.state.kind === 'waiting' ? this.state.sight : undefined;
    for (const sh of this.shadows.shadows) if (sh.mode === 'lured' && sh.id !== lureId) releaseShadow(this.shadows, sh.id, Math.random);
    // The arrival lines (the weather's, the welcome) come first; a line said over theirs would replace them.
    if (this.elapsed < SHADOW_LINE_AFTER_MS) return;
    if (isSeen(this.player.seen, 'shadows') || this.panel || this.travel || this.companions.state.bubble !== null || !this.pajCanSpeak()) return;
    if (this.state.kind !== 'idle' && this.state.kind !== 'waiting') return;
    if (!this.shadows.shadows.some((sh) => castable(sh) && this.shadowClarity(sh.life, sh.phase) > 0.35)) return;
    this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'shadows') });
    this.companions.say(tr('pajkel.shadowLine'));
  }

  /** The pictures of the place's water features (slice 54): scenery on the water, tinted with the rest of the world, a few of them pulsing slowly. */
  private buildFeatures(): void {
    const features = this.loc.features;
    if (!features || this.loc.background === 'quarry') return;
    const bend = this.loc.current ? bandBendY : () => 0;
    const placements = features.flatMap((f) => featurePlacements(f, bend));
    createFeatureTextures(this, placements);
    for (const p of placements) {
      const i = this.add.image(p.x, p.y, p.key).setOrigin(p.origin === 'bottomMiddle' ? 0.5 : 0, p.origin === 'topLeft' ? 0 : 1).setDepth(Z.waterDecor + (p.z ?? 0)).setAlpha(p.alpha ?? 1).setFlipX(p.flipX === true);
      this.worldImgs.push(i);
      if (p.pulse) this.tweens.add({ targets: i, alpha: p.pulse.to, duration: p.pulse.periodMs, delay: p.pulse.delayMs, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /** Where a drifting bobber sits (slice 25c): `x` along its run from the landing to the eddy, `dy` the band's bend offset there so it stays in its band. Still water: the landing column. */
  private driftSpot(drift: number | undefined, aimX?: number): { x: number; dy: number } {
    // Clear water (slice 35c): the aimed cast lands in its own column (no current there, so no drift).
    if (drift === undefined || !this.loc.current) return { x: aimX ?? BOBBER_X, dy: 0 };
    // Slice 54: an aimed cast drifts from where it landed; one that landed left of the eddy (the willow's bank) is already in the slack and stays.
    const from = aimX ?? BOBBER_X;
    const x = Phaser.Math.Linear(from, Math.min(from, EDDY_X), driftPos(drift));
    return { x, dy: bandBendY(x) };
  }

  /** The line fight's centre: where the drifted bobber was at the hook, easing back to the middle over ~1.2 s. */
  private fightAnchor(): FightAnchor | undefined {
    // On the ice (slice 60) the fish pulls about under the hole she hooked it through.
    if (this.loc.ice) return { x: holePos(this.hole).x, dy: 0, holeY: holePos(this.hole).y };
    const from = this.fightFrom;
    if (!from) return undefined;
    const t = Math.min(1, this.stateAge / 1200);
    const k = t * t * (3 - 2 * t);
    return { x: Phaser.Math.Linear(from.x, BOBBER_X, k), dy: from.dy * (1 - k) };
  }

  /** The spinning rod is in her hands (slice 32): chosen while she waits to cast, or the cast in the water is a lure cast. */
  private spinRodOut(): boolean {
    const k = this.state.kind;
    return k === 'idle' || k === 'charging' ? activeRig(this.player) === 'spin' : this.spin.active;
  }

  private bobberPosition(): { x: number; y: number } | null {
    const s = this.state;
    if (this.loc.ice) return this.iceLineEnd();
    if (s.kind === 'casting') {
      // Arc from rod tip to the landing point; "height" shown as upward offset.
      const t = this.anim;
      // At the river the water's bands bend (slice 25c): the bobber lands where its drifting self will sit at the start of the run.
      const targetY = distanceToY(s.distanceM) + (this.loc.current ? bandBendY(s.aimX ?? BOBBER_X) : 0);
      const tip = this.rodTip();
      const y = Phaser.Math.Linear(tip.y, targetY, t) - Math.sin(Math.PI * t) * (30 + s.distanceM * 2);
      return { x: Phaser.Math.Linear(tip.x, s.aimX ?? BOBBER_X, t), y };
    }
    if (s.kind === 'waiting') {
      // Settled in the eddy (slice 25c): calmer, with a slow circular sway.
      const settled = s.drift !== undefined && s.drift >= 1;
      const spot = this.driftSpot(s.drift, s.aimX);
      const bob = Math.round(Math.sin(this.elapsed / 400) * (settled ? 0.6 : 1.2) + (settled ? Math.sin(this.elapsed / 1300) * 0.9 : 0));
      const sway = settled ? Math.round(Math.cos(this.elapsed / 1300) * 1.5) : 0;
      // A nibble tugs the bobber down briefly.
      const dip = this.nibbleAge < NIBBLE_ANIM_MS ? Math.round(Math.sin((this.nibbleAge / NIBBLE_ANIM_MS) * Math.PI) * 3) : 0;
      // A windy day pushes the bobber a few px sideways (purely visual; the line follows it).
      const drift = Math.round(this.weatherVis('windy') * (Math.sin(this.elapsed / 1700) * 2.2 + Math.sin(this.elapsed / 610) * 0.8));
      return { x: spot.x + sway + drift, y: distanceToY(s.distanceM) + spot.dy + bob + dip };
    }
    if (s.kind === 'spinning') return lureScreenPos(s.spin.distanceM, s.spin.depth, this.driftSpot(s.spin.drift));
    if (s.kind === 'bite') {
      const shake = Math.round(Math.sin(this.elapsed / 30));
      const spot = this.driftSpot(s.drift, s.aimX);
      return { x: spot.x + shake, y: distanceToY(s.distanceM) + spot.dy + 3 };
    }
    if (s.kind === 'fighting') {
      // A line fight: the bobber rides under the splash at the end of the line.
      if (s.line) return fishScreenPos(s.line, this.elapsed, this.fightAnchor());
      // The bobber jerks with the fish: it follows the fish height on the bar and its speed.
      const { fish, fishVel } = s.bar;
      const kick = Phaser.Math.Clamp(fishVel * 9, -10, 10);
      const jitter = Math.sin(this.elapsed / 45) * Math.min(2.5, 0.6 + Math.abs(fishVel) * 4);
      return {
        x: (this.fightAnchor()?.x ?? BOBBER_X) + Math.round((fish - 0.5) * 24 + kick * 0.6 + jitter),
        y: distanceToY(s.distanceM) + 2 + Math.round((0.5 - fish) * 8 - kick * 0.5),
      };
    }
    if (s.kind === 'lost') {
      // Nothing pulls on it any more: it just floats and bobs.
      const spot = this.driftSpot(s.drift, s.aimX);
      return { x: spot.x, y: distanceToY(s.distanceM) + spot.dy + Math.round(Math.sin(this.elapsed / 400) * 1.2) };
    }
    if (s.kind === 'retrieving') {
      const t = this.anim * this.anim; // ease-in: starts slow, speeds up
      const spot = this.driftSpot(s.drift, s.aimX);
      return { x: Phaser.Math.Linear(spot.x, BOBBER_X, t), y: Phaser.Math.Linear(distanceToY(s.distanceM) + spot.dy, this.rodTip().y, t) };
    }
    return null;
  }

  /** Where her line meets the ice (slice 60): the float sits in the hole she chose, and comes up to the rod as she pulls it in. */
  private iceLineEnd(): { x: number; y: number } | null {
    const s = this.state;
    if (s.kind === 'idle' || s.kind === 'charging' || s.kind === 'caught') return null;
    const p = holePos(s.kind === 'jigging' ? s.jig.hole : this.hole);
    if (s.kind === 'retrieving') {
      const t = this.anim * this.anim;
      return { x: Phaser.Math.Linear(p.x, BOBBER_X, t), y: Phaser.Math.Linear(p.y, this.rodTip().y, t) };
    }
    const bob = s.kind === 'jigging' ? (this.nibbleAge < NIBBLE_ANIM_MS ? 2 : s.jig.sinceTapMs < 200 ? -2 : 0) : s.kind === 'bite' ? 2 : 0;
    const shake = s.kind === 'bite' || s.kind === 'fighting' ? Math.round(Math.sin(this.elapsed / 40)) : 0;
    return { x: p.x + shake, y: p.y + bob };
  }

  private drawPond(look: DayLook, tintFx: (c: number) => number): void {
    if (!this.pondView) return;
    const s = this.state;
    if (s.kind === 'jigging') this.hookDepth = Math.max(0.15, s.jig.depth);
    const c = this.companions.state;
    const still = c.mode !== 'bed' && c.mode !== 'play' && dogVisible(c) && c.dog.shape !== 'sleep' && c.dog.shape !== 'curl';
    this.pondView.draw({
      elapsed: this.elapsed,
      tint: tintFx,
      worldTint: look.worldTint,
      idle: s.kind === 'idle' && !this.panel,
      jig: s.kind === 'jigging' ? s.jig : null,
      fishDepth: s.kind === 'fighting' ? this.hookDepth * (s.line ? depthLeft(s.line) : Math.min(1, (1 - s.bar.progress) / (1 - CATCH_BAR_TUNING.startProgress))) : null,
      hole: s.kind === 'jigging' ? s.jig.hole : null,
      dog: still ? { x: c.dog.x, y: c.dog.y, face: c.dog.face } : null,
    });
  }

  /** Current animated rod tip (and how much the rod bends), from the game state. */
  private rodTip(): { x: number; y: number; bend: number } {
    const s = this.state;
    const t = this.elapsed / 1000;
    let dx = 0;
    let dy = 0;
    let bend = 3;
    const bobberY = 'distanceM' in s ? distanceToY(s.distanceM) : ROD_TIP.y;
    const tow = Math.sign(bobberY - ROD_TIP.y) || 1;
    switch (s.kind) {
      case 'idle':
      case 'waiting':
      case 'jigging':
        if (s.kind === 'jigging' && s.jig.sinceTapMs < 220) dy -= Math.sin((s.jig.sinceTapMs / 220) * Math.PI) * 9;
        dx = Math.sin(t * 1.1);
        dy += Math.sin(t * 0.8 + 1) * 0.9;
        if (this.nibbleAge < NIBBLE_ANIM_MS) dy += Math.sin(this.nibbleAge / 32) * 2.5 * (1 - this.nibbleAge / NIBBLE_ANIM_MS);
        break;
      case 'charging': {
        const p = chargePower(s.heldMs);
        dx = -16 * p;
        dy = 52 * p;
        bend = 3 + 8 * p;
        break;
      }
      case 'casting': {
        const ms = this.stateAge;
        dy = ms < 110 ? Phaser.Math.Linear(40, -16, ms / 110) : -16 * Math.exp(-(ms - 110) / 110) * Math.cos((ms - 110) / 45);
        bend = ms < 110 ? 2 : 3 + Math.max(0, 8 * Math.exp(-(ms - 110) / 90));
        break;
      }
      case 'bite':
        dx = 4 + Math.sin(t * 40);
        dy = tow * 5;
        bend = 9;
        break;
      case 'fighting': {
        if (s.line) {
          // The tip dips and trembles with the tension, and jerks when a surge is telegraphed and when it hits.
          const ten = s.line.tension;
          const warn = warnLevel(s.line);
          const pull = surgeLevel(s.line);
          const redNow = ten >= lineGearOf(this.ctx.barGear).snapLimit ? 1 : 0;
          dx = 3 + Math.sin(t * 18) * (0.8 + 1.6 * ten) + Math.sin(t * 70) * 2.5 * redNow;
          dy = tow * (4 + 9 * ten + 5 * pull) + Math.sin(t * 29) * (0.8 + 1.4 * ten) + (warn > 0 ? Math.sin(t * 60) * 2.4 * warn : 0);
          bend = this.fightBend + Math.sin(t * 24) * (0.6 + 1.2 * ten);
          // The rod leans with the thumb (slice 56).
          dx += 28 * this.rodLean;
          dy += 6 * Math.abs(this.rodLean);
          break;
        }
        const hold = s.bar.holding;
        dx = 3 + Math.sin(t * 18) * (hold ? 1.5 : 1);
        dy = tow * (hold ? 11 : 6) + Math.sin(t * 29) * (hold ? 2 : 1.2);
        bend = this.fightBend + Math.sin(t * 24) * (hold ? 1.6 : 0.8);
        break;
      }
      case 'lost': {
        // The tip springs back when the fish comes off.
        const ms = this.stateAge;
        dy = -10 * Math.exp(-ms / 160) * Math.cos(ms / 55);
        bend = 3 + 8 * Math.exp(-ms / 200);
        break;
      }
      case 'retrieving':
        if (this.spin.snagging) {
          ({ dx, dy, bend } = this.spin.rodMotion(s, this.elapsed));
          break;
        }
        dy = 12 * Math.sin(this.anim * Math.PI);
        bend = 6;
        break;
      case 'spinning':
        ({ dx, dy, bend } = this.spin.rodMotion(s, this.elapsed));
        break;
    }
    return { x: Math.round(ROD_TIP.x + dx), y: Math.round(ROD_TIP.y + dy), bend };
  }

  /**
   * The rod, held out to the upper right: cork grip, small reel, a 2 px blank tapering to 1 px,
   * line guides and a red tip. Drawn as pixels with a dark rim so it reads on water and planks.
   */
  private drawRod(g: Phaser.GameObjects.Graphics, look: DayLook, tip: { x: number; y: number; bend: number }): void {
    const hand = ROD_HAND;
    const dxv = tip.x - hand.x;
    const dyv = tip.y - hand.y;
    const len = Math.hypot(dxv, dyv) || 1;
    const ux = dxv / len;
    const uy = dyv / len;
    // The butt pokes out behind the hand.
    const p0 = { x: hand.x - ux * 6, y: hand.y - uy * 6 };
    const total = len + 6;
    // Bend toward the right of the rod direction (the tip droops under load).
    const ctrl = { x: (p0.x + tip.x) / 2 - uy * tip.bend, y: (p0.y + tip.y) / 2 + ux * tip.bend };
    const tint = (c: number) => multiply(c, look.worldTint);
    const rim = PAL.outline;
    const n = Math.ceil(total * 1.5);
    const pts: { x: number; y: number; t: number; th: number }[] = [];
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const x = Math.round(u * u * p0.x + 2 * u * t * ctrl.x + t * t * tip.x);
      const y = Math.round(u * u * p0.y + 2 * u * t * ctrl.y + t * t * tip.y);
      if (x === lx && y === ly) continue;
      lx = x;
      ly = y;
      pts.push({ x, y, t, th: t * total < 9 ? 2 : 1 });
    }
    // Subtle rim: a translucent shadow pixel under and beside the rod.
    for (const p of pts) g.fillStyle(rim, p.th > 1 ? 0.7 : 0.4).fillRect(p.x + 1, p.y + 1, p.th, p.th).fillRect(p.x - 1, p.y, 1, 1);
    for (const p of pts) {
      const grip = p.t * total < 9;
      const c = grip ? ((p.x + p.y) % 3 === 0 ? PAL.sandDark : PAL.sand) : p.t < 0.7 ? PAL.woodHi : PAL.strawLight;
      g.fillStyle(tint(c)).fillRect(p.x, p.y, p.th, p.th);
    }
    // Line guides.
    for (const gt of [0.45, 0.68, 0.88]) {
      const p = pts[Math.min(pts.length - 1, Math.floor(gt * pts.length))];
      g.fillStyle(tint(PAL.white)).fillRect(p.x + 1, p.y - 1, 1, 1);
    }
    // Reel under the grip.
    const rx = Math.round(hand.x - ux * 1) - 1;
    const ry = Math.round(hand.y - uy * 1) + 2;
    g.fillStyle(rim).fillRect(rx - 1, ry - 1, 6, 6);
    g.fillStyle(tint(PAL.stone)).fillRect(rx, ry, 4, 4);
    g.fillStyle(tint(PAL.stoneLight)).fillRect(rx, ry, 2, 2);
    g.fillStyle(tint(PAL.gold)).fillRect(rx + 3, ry + 3, 1, 1);
    // Red tip.
    g.fillStyle(PAL.redLight).fillRect(tip.x, tip.y, 2, 1);
  }

  /** `sag` bows the line sideways, `droop` lets it hang down (a slack line). */
  private drawLine(g: Phaser.GameObjects.Graphics, look: DayLook, tip: { x: number; y: number }, bx: number, by: number, sag: number, droop = 0, tone = 0xffffff): void {
    const color = multiply(multiply(PAL.white, tone), lerpColor(0xffffff, look.worldTint, 0.6));
    const cx = (tip.x + bx) / 2 + sag;
    const cy = (tip.y + by) / 2 + droop;
    const len = Math.hypot(bx - tip.x, by - tip.y);
    const n = Math.max(6, Math.ceil(len / 1.5));
    g.fillStyle(color, 0.85);
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const x = Math.round(u * u * tip.x + 2 * u * t * cx + t * t * bx);
      const y = Math.round(u * u * tip.y + 2 * u * t * cy + t * t * by);
      if (x === lx && y === ly) continue;
      g.fillRect(x, y, 1, 1);
      lx = x;
      ly = y;
    }
  }

  /**
   * Bites readable with the sound off (slice 37): droplets and a dot ring on a nibble, a bright gold and white splash and a
   * flashing tip on the real bite, and a brighter tip with a faint halo at night. Whole pixels, relative to the bobber.
   */
  private drawBiteFx(g: Phaser.GameObjects.Graphics, tintFx: (c: number) => number, look: DayLook, x: number, y: number, kind: string): void {
    const px = Math.round(x);
    const py = Math.round(y);
    const under = kind === 'bite' || kind === 'fighting';
    const stick = this.loc.current !== undefined && this.player.riverFloat === true;
    const tipY = py + (stick ? (under ? -5 : -7) : under ? -4 : -5);
    const tone = { foam: PAL.foam, gold: PAL.gold, white: PAL.white } as const;
    const dots = kind === 'bite' ? biteFx(this.biteAge) : kind === 'waiting' ? nibbleFx(this.nibbleAge) : [];
    for (const d of dots) {
      g.fillStyle(d.tone === 'foam' ? tintFx(tone.foam) : tone[d.tone], d.alpha);
      g.fillRect(px + d.dx, py + d.dy, d.size, d.size);
    }
    if (kind !== 'waiting' && kind !== 'bite') return;
    const night = nightTip(look.starAlpha);
    if (night.halo > 0) {
      pixelEllipse(g, px, tipY, 3, 2, night.colour, night.halo);
    }
    const flash = kind === 'bite' ? tipFlash(this.biteAge) : 0;
    const tipColour = flash > 0.5 ? PAL.white : night.halo > 0 ? night.colour : 0;
    if (tipColour) {
      g.fillStyle(tipColour, 1);
      g.fillRect(px, tipY, 1, 2);
    }
  }

  /** `under`: pulled below the surface, only the antenna tip shows. */
  private placeBobber(x: number, y: number, under: boolean, look: DayLook): void {
    const px = Math.round(x);
    const py = Math.round(y);
    this.bobberImg.setVisible(true).setTint(lerpColor(0xffffff, look.worldTint, 0.55));
    // The trotting float (slice 25g) is a slim stick float at the river; the lake keeps the round bobber.
    const stick = this.loc.current !== undefined && this.player.riverFloat === true;
    if (under) {
      this.bobberImg.setTexture(stick ? TEX.stickFloatUnder : TEX.bobberUnder).setOrigin(0.5, 1).setPosition(px, py - 1);
    } else {
      this.bobberImg.setTexture(stick ? TEX.stickFloat : TEX.bobber).setOrigin(0.5, stick ? 0.7 : 5 / 9).setPosition(px, py);
    }
  }

  /**
   * Power feedback, kept in the top half of the screen so a thumb holding anywhere near the
   * bottom never covers it: a horizontal bar up top, plus a marker on the water showing where
   * the bobber would land right now.
   */
  private drawPowerMeter(g: Phaser.GameObjects.Graphics, power: number): void {
    const full = power >= 1;
    const color = full ? PAL.redLight : PAL.gold;
    const edge = full ? PAL.red : PAL.sandDark;

    // Bar: dark frame, cream rim, amber fill with a highlight row and tick marks.
    const w = 240;
    const x = (W - w) / 2;
    const y = 78;
    g.fillStyle(PAL.outline).fillRect(x - 4, y - 3, w + 8, 18).fillRect(x - 3, y - 4, w + 6, 20);
    g.fillStyle(PAL.woodHi).fillRect(x - 3, y - 3, w + 6, 18);
    g.fillStyle(PAL.woodDeep).fillRect(x - 2, y - 2, w + 4, 16);
    const fillW = Math.round(w * power);
    g.fillStyle(edge).fillRect(x, y, fillW, 12);
    g.fillStyle(color).fillRect(x, y, fillW, 9);
    g.fillStyle(PAL.white, 0.55).fillRect(x, y, fillW, 2);
    if (full) g.fillStyle(PAL.gold).fillRect(x + w - 6, y - 1, 6, 14).fillStyle(PAL.white, 0.8).fillRect(x + w - 6, y - 1, 6, 2);
    g.fillStyle(PAL.woodDeep);
    for (let i = 1; i < 10; i++) g.fillRect(x + Math.round((w * i) / 10), y + 9, 1, 3);

    // Landing marker on the water.
    const distanceM = castDistance(power, this.spinRodOut() ? SPIN_ROD : this.ctx.rod);
    const pulse = 1 + Math.sin(this.elapsed / 120) * 0.2;
    // Clear water (slice 35c): the marker sits where the cast will land, under the thumb.
    const lx = this.loc.aim && !this.spinRodOut() && this.state.kind === 'charging' && this.state.pressX !== undefined ? aimCastX(this.state.pressX, this.loc.aim) : BOBBER_X;
    const ly = Math.round(distanceToY(distanceM) + (this.loc.current && !this.spinRodOut() ? bandBendY(lx) : 0));
    pixelEllipse(g, lx, ly, 8 * pulse, 2.5 * pulse, color, 0.95);
    g.fillStyle(color).fillRect(lx, ly, 1, 1);
  }

  /** Warm panels behind the text labels. */
  private drawPanels(): void {
    const g = this.ui;
    g.clear();
    const panel = (t: Phaser.GameObjects.Text) => {
      if (!t.visible || t.text === '') return;
      const w = Math.round(t.width);
      const h = Math.round(t.height);
      const l = Math.round(t.x - t.originX * w);
      const top = Math.round(t.y - t.originY * h);
      const a = Math.min(1, t.alpha);
      drawFrame(g, l, top, w, h, 'hud', a);
    };
    panel(this.clockLabel);
    panel(this.coinLabel);
    panel(this.tideLabel);
    panel(this.zoneLabel);
    panel(this.toast);
    panel(this.warnText);
    panel(this.hint);
    panel(this.devTag);
    for (const t of this.tags) {
      t.age += Math.min(100, this.game.loop.delta || 16); // the real frame time (a 30 fps phone ages them at the same speed)
      t.text.setVisible(t.age < 2400);
      panel(t.text);
    }
    // The coin icon sits in the left padding of its label; the clock icon too (9 x 9, drawn bigger).
    this.coinIcon.setPosition(Math.round(this.coinLabel.x) + 5, Math.round(this.coinLabel.y + this.coinLabel.height / 2) - 8);
    this.clockIcon.setPosition(Math.round(this.clockLabel.x) + 9, Math.round(this.clockLabel.y + this.clockLabel.height / 2) - Math.floor((9 * CLOCK_ICON_SCALE) / 2));
    this.weatherIcon.setPosition(Math.round(this.clockLabel.x + this.clockLabel.width) - 9 * CLOCK_ICON_SCALE - 14, Math.round(this.clockLabel.y + this.clockLabel.height / 2) - Math.floor((9 * CLOCK_ICON_SCALE) / 2));
    this.drawGlassButton(g);
    this.bottomBar.draw(g, {
      enabled: this.state.kind === 'idle' && !this.panel,
      bagCount: this.player.bag.length,
      bagSlots: bagSlotsOf(this.player),
      chip: rigChipView(this.player),
      lucky: luckyChargesOf(this.player),
      // Beside the coin panel: on the rig chip's edge it sat on the hint line ("Hold to reel...").
      luckyAt: { x: Math.round(this.coinLabel.x + this.coinLabel.width) + 4, y: Math.round(this.coinLabel.y + this.coinLabel.height / 2 - 8) },
      logFound: speciesCaught(this.player.log),
      logTotal: COUNTED_SPECIES.length,
      shopDot: this.shopDot,
    });
  }
}


