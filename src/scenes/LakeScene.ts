import Phaser from 'phaser';
import { CAVE_ID, FIRSTBORN } from '../core/data/cave';
import { CAVE_SEEN, caveOpen, firstbornSpent, spendFirstborn } from '../core/cave';
import { CampMushroom, CaveView } from './CaveView';
import { DerbyController } from './DerbyController';
import { pageParams } from '../urlParams';
import { devPlayerSteps, devQuestSteps, parseDevFlags, type DevFlags } from './devFlags';
import { multiply, pixelEllipse } from './fxMath';
import { CampView } from './CampView';
import { hourLocal, todayLocal } from '../localDate';
import { OutfitView } from './OutfitView';
import { crossedNewYear, inWinter } from '../core/christmas/season';
import { allDone as checklistAllDone } from '../core/checklist/checklist';
import { catchFindsFossil } from '../core/fossils';
import { StoryView } from './StoryView';
import { recordMilestones } from '../core/story/story';
import { FinaleView } from './FinaleView';
import { MomentsView } from './MomentsView';
import { doneCount, questsOf, rodReach } from '../core/quests/quests';
import { sound } from '../audio/sound';
import { lerpColor } from '../art/dayCycle';
import { BOBBER_X, distanceToY } from '../art/layout';
import { PAL } from '../art/palette';
import { applyCameraZoom, sharpenTexts } from '../renderScale';
import { lookEvent, newLook, tickLook, type LookDir, type LookState } from './anglerLook';
import { applyWinterTextures, createTextures, TEX } from '../art/textures';
import { allSeen, isSeen, markCast, markSeen as markHintSeen, markSpinCast, spinCastCount } from '../core/tips';
import { loadClock } from '../core/bedtime';
import { openPlaceIds } from '../core/carMap';
import { chargePower } from '../core/casting';
import { lureShadow, releaseShadow, sightAt, lureRadius, spookShadow, takeShadow } from '../core/shadows';
import { advanceClock, NEW_GAME_CLOCK, timeOfDay, type GameClock } from '../core/clock';
import type { CatchStyle } from '../core/fight';
import { lineGearOf, surgeLevel } from '../core/lineFight';
import { isCooking } from '../core/cooking';
import { shoreHitBoxes } from '../art/hitBoxes';
import { catchJingle } from '../core/catchSound';
import { hasCamp } from '../core/camp';
import { createGlasshouseHudTexture } from '../art/glasshouseTextures';
import { GLASSHOUSE_SCENE } from './GlasshouseScene';
import { slipsAway } from '../core/legendary';
import { OLD_QUARRY, QUIET_LAKE, SEA_PIER } from '../core/data/locations';
import type { Location, Spots } from '../core/location';
import { locationOf, withPlace } from '../core/place';
import { QuarryView } from './QuarryView';
import { SeaView } from './SeaView';
import { heldTide, tideAt, type Tide } from '../core/tide';
import { STREAK_RAIN_BOOST } from '../art/riverFx';
import { takeHandoff } from './travelHandoff';
import { RODS } from '../core/data/rods';
import type { GameEvent } from '../core/events';
import { applyEvent, activeRig, canCast, chosenBait, chosenLure, effectiveBarGear, equippedRod, hasNightKit, newPlayer, riverGearOf, quarryGearOf, seaGearOf, type PlayerState } from '../core/inventory';
import { FIGHT_TUNING, INITIAL_STATE, step, type FishingInput, type FishingState, type SessionContext } from '../core/fishingSession';
import { tr } from '../i18n';
import { syncBagWarning } from '../core/bags';
import type { LogNow } from '../core/fishLog';
import type { PanelHandle } from '../ui/panel';
import { baitCueText, baitRunOutToast, lureLostToasts } from './RigChip';
import { SpinView } from './SpinView';
import { PondView } from './PondView';
import type { JigState } from '../core/iceFishing';
import { FROSTJAW, POND_ID } from '../core/data/ice';
import { pondSeason, wakeFromPond } from '../core/pond';
import { companionEvent, companionPress, takePebbleRelease, pickLine, steamShows } from './companions/behaviour';
import { RECORD_LINES } from '../core/data/pajkelLines';
import { PajkelChat } from './PajkelChat';
import { luckyChargesOf, spendLucky } from '../core/luckyStone';
import { openChest } from '../core/treasure';
import { weatherHourKey } from '../core/daily/weather';
import { fishOfTheDay } from '../core/daily/fotd';
import { CompanionView } from './companions/CompanionView';
import { HAPTICS, setHapticsEnabled, vibrate } from './haptics';
import { enqueueToast, nextToast } from '../core/toastQueue';
import { TOAST_MS, ROD_HAND } from './lake/shared';
import { SleepCycle } from './lake/SleepCycle';
import { KitchenLines } from './lake/KitchenLines';
import { Roads } from './lake/Roads';
import { CaveWays } from './lake/CaveWays';
import { LakeMoments } from './lake/LakeMoments';
import { StoryDirector } from './lake/StoryDirector';
import { RareWindows } from './lake/RareWindows';
import { CatchFlow } from './lake/CatchFlow';
import { DevStart } from './lake/DevStart';
import { GearMoments } from './lake/GearMoments';
import { WeatherClock } from './lake/WeatherClock';
import { NoticeBoard } from './lake/NoticeBoard';
import { PebbleThrow } from './lake/PebbleThrow';
import { GlasshouseDoor } from './lake/GlasshouseDoor';
import { PajkelTalk } from './lake/PajkelTalk';
import { ShoreObjects } from './lake/ShoreObjects';
import { PlayerPanels } from './lake/PlayerPanels';
import { SaveKeeper } from './lake/SaveKeeper';
import { Scenery } from './lake/Scenery';
import { Hud } from './lake/Hud';
import { CatchCard } from './lake/CatchCard';
import { ShorePictures } from './lake/ShorePictures';
import { Season } from './lake/Season';
import { FishShadows } from './lake/FishShadows';
import { RodAndLine } from './lake/RodAndLine';

const RIPPLE_MS = 1200;
/** The clock is saved this often (real ms of play) besides every player change. */
const CLOCK_SAVE_MS = 10_000;
/** A white line vanishes on snow (slice 60): a blue-grey one over the pond. */
const ICE_LINE_TONE = 0x4a5a78;
/** How often the device date is re-read (a game left open past midnight gets the new crate). */
const DATE_CHECK_MS = 5000;
/** The tap areas of a place's shore things (the boxes are pure, in art/hitBoxes.ts). */
function hitRects(sp: Spots): { car: Phaser.Geom.Rectangle; sign: Phaser.Geom.Rectangle; crate: Phaser.Geom.Rectangle; trophy: Phaser.Geom.Rectangle; stones: Phaser.Geom.Rectangle | null; bed: Phaser.Geom.Rectangle; bowl: Phaser.Geom.Rectangle } {
  const rect = (b: { x: number; y: number; w: number; h: number }) => new Phaser.Geom.Rectangle(b.x, b.y, b.w, b.h);
  const b = shoreHitBoxes(sp);
  return { car: rect(b.car), sign: rect(b.sign), crate: rect(b.crate), trophy: rect(b.trophy), stones: b.stones ? rect(b.stones) : null, bed: rect(b.bed), bowl: rect(b.bowl) };
}

/** Lake screen: the angler on the dock, casting a float into the lake. */
export class LakeScene extends Phaser.Scene {
  state: FishingState = INITIAL_STATE;
  /** The place she is at (slice 25a): zones, fish, spots, background; set by applyPlace before the scenery is built. */
  loc: Location = QUIET_LAKE;
  hits = hitRects(QUIET_LAKE.spots);
  /** Coins, worms, bag, rod and log: one plain object, saved on every change via setPlayer. */
  player: PlayerState = newPlayer();
  ctx: SessionContext = {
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
    weatherFx: () => this.weather.weatherNow(),
    flow: () => this.riverFlowRate() * this.devFlow,
    riverGear: () => riverGearOf(this.player),
    quarryGear: () => quarryGearOf(this.player),
    seaGear: () => seaGearOf(this.player),
    tide: () => (this.loc.id === SEA_PIER.id ? this.tideNow().state : undefined),
    catchStyle: () => this.catchStyleNow(),
    plainLine: () => this.flags.plainLine,
    lucky: () => luckyChargesOf(this.player) > 0,
    sight: (x, distanceM) => sightAt(this.fishShadows.shadows, x, distanceToY(distanceM), lureRadius(this.fishShadows.glassesOn())),
  };
  /** A DOM panel (bag, shop) or the bag-full card is open: the lake waits. */
  panel: PanelHandle | null = null;
  /** The Underground lake's life (slice 61); only there. */
  caveView?: CaveView;
  /** The Firstborn's keepsake at the Quiet Lake camp (slice 61). */
  campMushroom?: CampMushroom;
  wormCue!: Phaser.GameObjects.Text;
  clock: GameClock = NEW_GAME_CLOCK;
  /** Dev flags in the URL: nothing is loaded or saved (see isSandbox). */
  sandbox = false;
  /** The URL dev flags, parsed once when the scene opens (devFlags.ts). */
  flags!: DevFlags;
  look: LookState = newLook(Math.random);
  /** Dev-only ?debug=look=left|right: freeze her gaze for screenshots. */
  lookOverride: LookDir | null = null;
  companions!: CompanionView;
  /** Slice 48: the Christmas clothes, the season's world (snow, tree, lights) and the party (cake, fireworks). */
  outfit!: OutfitView;
  swallowUp = false;
  /** Today's date on the device (YYYY-MM-DD), re-read every few seconds. */
  today = todayLocal();
  /** The real hour on the device (0-23), re-read with the date. */
  hourNow = hourLocal();
  derby!: DerbyController;
  private sinceDateCheck = 0;
  /** Dev flag ?rare=<id>: the next landed cast bites that trophy (once). */
  rareDev: string | null = null;
  /** Lake moments (slice 14): the next-one timer, the one on screen, and the dev spawn flag. */
  moments!: MomentsView;
  /** Story chapters (slice 21): the pictures, the chapter being told, the delivery timer and the line queue clock. */
  story!: StoryView;
  /** The finale (slice 51f, S5): the sea, the eye, the wave and the shine; the epilogue card (E1) after the next Pale One catch waits for a calm moment; the arming check's timer. */
  finale!: FinaleView;

  get spots(): Spots {
    return this.loc.spots;
  }

  get carPos(): { x: number; y: number } {
    return { x: this.loc.spots.car.x + this.shoreArt.carDx, y: this.loc.spots.car.y };
  }
  /** ?debug=bubble: ms until Pajkel says a line (dev only), or null. */
  debugBubbleInMs: number | null = null;
  debugToastInMs: number | null = null;
  /** The lantern, the camp, the dock posts' ripples and the fireflies (CampView). */
  camp!: CampView;
  /** The Frozen pond's holes, gauge and "Pull up" (slice 60); only there. */
  pondView?: PondView;
  /** The spinning retrieve's look and cues (slice 32). */
  spin!: SpinView;
  /** Dev flag ?catch=line|classic: the style of every fight this session, over the Settings choice (sandboxed). */
  catchStyleOverride: CatchStyle | null = null;
  /** Dev flag ?fotd=<id>: forces today's fish. */
  fotdOverride: string | undefined;
  /** The Old quarry's gate, boulders and shimmer (slice 35a); only there. */
  quarryView?: QuarryView;
  /** The Sea pier's swell, tide, gulls and beam (slice 51a); only there. */
  seaView?: SeaView;
  /** Dev flag ?flow=N: the river's drift runs N times faster (slice 25c). */
  devFlow = 1;
  action!: Phaser.GameObjects.Graphics;
  toast!: Phaser.GameObjects.Text;
  stateAge = 0;
  /** The Line fight's telegraph was showing last frame (the splash sound plays on the rise). */
  private wasWarn = false;
  private travelSent = false;
  /** True once the state being entered is the fight: set before a step's events are handled. */
  fightToasts = false;
  /** A line for Pajkel held back while the catch card is up (said once the show-off is over). */
  lateLine: string | null = null;
  /** Pajkel's tap chat and welcome back (slice 33; the rules are in core/pajkelChat.ts). */
  chat = new PajkelChat();
  private lastWoofMs = 0;
  /** The fetch phase last frame, to bark when it changes. */
  private lastPlayPhase: string | null = null;
  elapsed = 0;

  // The parts of the scene (scenes/lake/): each owns its own state and says in its `Host` type what it needs from here.
  readonly sleep: SleepCycle = new SleepCycle(this);
  readonly kitchen: KitchenLines = new KitchenLines(this);
  readonly roads: Roads = new Roads(this);
  readonly cave: CaveWays = new CaveWays(this);
  readonly happenings: LakeMoments = new LakeMoments(this);
  readonly chapters: StoryDirector = new StoryDirector(this);
  readonly windows: RareWindows = new RareWindows(this);
  readonly catches: CatchFlow = new CatchFlow(this);
  readonly dev: DevStart = new DevStart(this);
  readonly gear: GearMoments = new GearMoments(this);
  readonly weather: WeatherClock = new WeatherClock(this);
  readonly notices: NoticeBoard = new NoticeBoard(this);
  readonly pebbles: PebbleThrow = new PebbleThrow(this);
  readonly glass: GlasshouseDoor = new GlasshouseDoor(this);
  readonly talk: PajkelTalk = new PajkelTalk(this);
  readonly shore: ShoreObjects = new ShoreObjects(this);
  readonly panels: PlayerPanels = new PlayerPanels(this);
  readonly saving: SaveKeeper = new SaveKeeper(this);
  readonly scenery: Scenery = new Scenery(this);
  readonly hud: Hud = new Hud(this);
  readonly card: CatchCard = new CatchCard(this);
  readonly shoreArt: ShorePictures = new ShorePictures(this);
  readonly season: Season = new Season(this);
  readonly fishShadows: FishShadows = new FishShadows(this);
  readonly rig: RodAndLine = new RodAndLine(this);

  constructor() {
    super('Lake');
  }

  create(): void {
    applyCameraZoom(this);
    // The URL dev flags, parsed once (devFlags.ts): the scene reads this object, never the URL.
    const flags = parseDevFlags(pageParams());
    this.flags = flags;
    this.sandbox = flags.sandbox;
    const saveStatus = this.saving.setupSave(flags);
    // Arriving from a drive (or a place change by loading): the state comes in the handoff, since a sandbox cannot re-read it.
    const handoff = takeHandoff();
    sound.setTravel(false); // slice 52: a new scene is a new place: the drive's ambience duck ends here
    if (handoff) {
      this.player = handoff.player;
      // A loaded or restarted game goes through the same wake-up rule as a fresh page load; a drive keeps its clock.
      this.clock = handoff.arrive || handoff.keepClock ? handoff.clock : loadClock(handoff.clock, hasNightKit(handoff.player));
      this.roads.coverCard = handoff.card;
      if (handoff.arrive) {
        this.roads.arriveMs = 0;
        sound.play('thunk'); // the car door at the new place
      }
      this.saving.persist();
    }
    // The dev sandbox pretends every hint was seen (a clean lake for the other flags); ?debug=fresh pretends none was.
    if (this.sandbox) this.setPlayer({ ...this.player, seen: flags.hints === 'fresh3' ? ['cast1', 'cast2', 'cast3', 'crate', 'sign', 'dog'] : flags.hints === 'fresh' ? [] : allSeen().filter((id) => !(flags.tide && id === 'seaTide')) });
    // Same for Pajkel's weather line (slice 23b): only ?weather= (or ?debug=weatherline) lets him say it in the sandbox.
    if (this.sandbox && !flags.weatherLine) this.setPlayer({ ...this.player, weatherSeen: weatherHourKey(this.today, this.hourNow) });
    this.dev.startClock(flags, !!handoff);
    // The flags that put things on her (kit, gear, rod, purse, camp, kitchen, checklist, story, log ...), each through setPlayer as before.
    for (const step of devPlayerSteps(flags, { today: this.today, clock: this.clock, locId: this.loc.id, handoff: !!handoff })) {
      const next = step(this.player);
      if (next) this.setPlayer(next);
    }

    createTextures(this);
    createGlasshouseHudTexture(this);
    this.buildDerby(); // before any catch is noted (the dev one too)
    // Dev-only: ?debug=waiting forces the waiting state at 10 m (screenshots).
    if (flags.debug === 'waiting') {
      this.state = { kind: 'waiting', distanceM: 10, zone: 'shallow', hooked: { speciesId: 'perch', lengthCm: 20, weightG: 150 }, untilMs: 1e9, nibblesLeft: 0, hadNibble: false };
    }
    this.dev.readDevFlags(flags);
    this.wakeWhere(flags, handoff);
    this.applyPlace(locationOf(this.player));
    this.dev.placeDevLine(flags);
    this.syncRod();
    this.notices.syncQuestsNow();
    // Dev-only: ?qdone=1 finishes the first quest (see the Claim button); ?qdone=all finishes AND claims every quest (the board opens folded);
    // ?debug=weekly (&wkind= &wprog= &wdone=1|claimed, slice 33) puts a weekly quest part way through.
    for (const step of devQuestSteps(flags, this.today)) {
      const next = step(this.player);
      if (next) this.setPlayer(next);
    }
    this.hud.seenDone = doneCount(questsOf(this.player));
    const devCatch = this.dev.startDevFight(flags);
    this.scenery.buildScenery();
    applyWinterTextures(this, inWinter(this.today) && !this.loc.cave);
    this.hud.buildUi();
    this.shore.buildMorningFind();
    if (devCatch) this.catches.noteCatch(devCatch.hooked, devCatch.zone, false, devCatch.perfect); // the dev catch goes through the log like a real one
    sharpenTexts(this); // every Phaser text rasterises at device resolution
    if (saveStatus === 'broken') this.hud.showToast("Your save couldn't be read, starting fresh");
    if (handoff?.toast) this.hud.showToast(handoff.toast);

    this.panels.setupProfile(flags, handoff?.profile);
    this.panels.syncText();
    this.dev.setupDebugPanels(flags.debug);
    this.dev.settleCompanions(flags);

    const onVisible = () => {
      if (document.visibilityState === 'visible') this.refreshDate();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', onVisible));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(GLASSHOUSE_SCENE));

    setHapticsEnabled(sound.current.haptics);
    // A long press on a phone can fire the context menu: keep it off the game.
    this.input.mouse?.disableContextMenu();
    this.hookInput();

    // Dev-only: ?drive=<place id> starts the drive at once (screenshots of the road card).
    if (flags.drive) this.roads.startTravel(flags.drive);

    this.windows.updateEerie(0, true); // opening inside the window (or a dev fight) starts with the look already there
    this.render();
  }

  /** Where she is when the scene opens: the saved place, a dev `?place=`, or home from a pond that thawed. */
  private wakeWhere(flags: DevFlags, handoff: ReturnType<typeof takeHandoff>): void {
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
    this.roads.travelAny = flags.travel;
    this.cave.descending = false;
    // The cave (slice 61) is shut before the finale, whatever a save says; once she stands there she knows it.
    if (this.player.place === CAVE_ID) {
      if (!caveOpen(this.player)) this.player = withPlace(this.player, OLD_QUARRY.id);
      else if (!isSeen(this.player.seen, CAVE_SEEN)) this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, CAVE_SEEN) });
    }
  }

  /** Fingers: a press goes to the button or thing under it, else to the rod. */
  private hookInput(): void {
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.pebbles.stoneDown && pointer.isDown) this.pebbles.stoneDown.samples.push({ x: pointer.worldX, y: pointer.worldY, t: performance.now() });
      this.rig.slideThumb(pointer);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.shore.objDown = null;
      this.pebbles.stoneDown = null;
      if (this.panel || this.sleep.sleepFade || this.roads.travel || this.weather.dance || this.cave.descending) return;
      if (this.season.party?.tap()) {
        this.swallowUp = true; // the tap blew the candles out
        return;
      }
      // "Take a photo" in the show-off (slice 58): its tap never reaches the fishing state machine, so the fish stays up.
      if (this.catches.photoButtonOn() && this.state.kind === 'caught' && this.card.photoBtn.tap(pointer.worldX, pointer.worldY, this.catches.catchPhoto === 'none')) {
        if (this.catches.catchPhoto === 'none') {
          this.catches.keepPhoto(this.state.hooked, false);
          if ((this.catches.catchPhoto as string) !== 'full') sound.play('tap');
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
      if (this.shore.handleTap(pointer.worldX, pointer.worldY)) {
        this.swallowUp = true; // a pet or a button press never reaches the fishing state machine
        return;
      }
      if (this.state.kind === 'idle' && !canCast(this.player)) {
        this.swallowUp = true;
        this.panels.blockedCast();
        return;
      }
      // Dev only: the ?debug=caught card is frozen (no ticks, so the guard never passes); a tap thaws it and dismisses it.
      if (this.catches.freezeCaught && this.state.kind === 'caught') {
        this.catches.freezeCaught = false;
        this.state = { ...this.state, shownMs: this.ctx.showOffGuardMs ?? FIGHT_TUNING.showOffGuardMs };
      }
      if (this.catches.warnFullBag()) {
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
        this.rig.hole = hole;
      }
      companionPress(this.companions.state, this.state.kind);
      this.rig.leanThumb = { id: pointer.id, origin: pointer.worldX };
      this.send({ type: 'press', x: pointer.worldX, ...(hole !== undefined ? { hole } : {}) });
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.rig.leanThumb?.id === pointer.id) this.rig.leanThumb = null;
      // The glasshouse is open on top (slice 47): its taps are its own.
      if (this.panel) {
        this.swallowUp = false;
        return;
      }
      // A press that started on a shore object and never became a charge: released on it, it is the object's action.
      const od = this.shore.objDown;
      this.shore.objDown = null;
      // A press that started on the stones throws a pebble on release; it never reaches the fishing state machine.
      const stones = this.pebbles.stoneDown;
      this.pebbles.stoneDown = null;
      if (stones) {
        this.swallowUp = false;
        if (!pointer.wasCanceled) this.pebbles.releaseStones(stones, pointer.worldX, pointer.worldY);
        return;
      }
      if (od) {
        this.swallowUp = false;
        if (pointer.wasCanceled) return;
        if (this.shore.holdHit(od.obj, pointer.worldX, pointer.worldY)) this.shore.actOn(od.obj);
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
      if (this.shore.objDown) this.swallowUp = false;
      this.shore.objDown = null;
      this.pebbles.stoneDown = null;
      this.rig.leanThumb = null;
      this.send({ type: this.input.activePointer.wasTouch ? 'cancel' : 'release' });
    });
  }

  /** Makes a place the current one: its data drives the zones, fish, spots and pictures. */
  /** Waiting at an ice hole is waiting, to everyone but the fishing state machine (slice 60). */
  restKind(): FishingState['kind'] {
    return this.state.kind === 'jigging' ? 'waiting' : this.state.kind;
  }

  private applyPlace(loc: Location): void {
    this.loc = loc;
    this.panels.syncText();
    this.hits = hitRects(loc.spots);
    this.ctx = { ...this.ctx, location: loc };
    this.scenery.bg = loc.background === 'cave'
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
  tideNow(): Tide {
    return this.flags.tide ? heldTide(this.flags.tide) : tideAt(this.clock.day, this.clock.minute);
  }

  /** The one way the player state changes: it is saved right after. */
  setPlayer(p: PlayerState): void {
    this.player = recordMilestones(p);
    this.outfit?.setPlayer(this.player);
    this.catches.bagWarn = syncBagWarning(this.catches.bagWarn, this.player, this.loc.id);
    this.saving.persist();
  }

  update(_time: number, deltaMs: number): void {
    this.elapsed += deltaMs;
    this.stateAge += deltaMs;
    this.gear.updateDig(deltaMs);
    this.glass.updateGlassPending();
    const minuteBefore = this.clock.minute;
    this.clock = advanceClock(this.clock, deltaMs);
    this.saving.sinceClockSave += deltaMs;
    this.sinceDateCheck += deltaMs;
    if (this.sinceDateCheck >= DATE_CHECK_MS) this.refreshDate();
    this.weather.updateWeather(deltaMs);
    this.shore.updateObjectPress(deltaMs);
    if (this.lateLine !== null && this.state.kind !== 'caught') {
      const line = this.lateLine;
      this.lateLine = null;
      if (this.companions.state.mode !== 'bed') this.companions.say(line);
    }
    this.sleep.updateNapRest(deltaMs);
    if (this.saving.sinceClockSave >= CLOCK_SAVE_MS) this.saving.persist();
    // A map opened over a waiting line holds the line: no nibble or bite is missed behind the panel.
    const lineHeld = this.panel !== null && this.restKind() === 'waiting';
    if (!lineHeld && !(this.catches.freezeCaught && this.state.kind === 'caught')) this.send({ type: 'tick', dtMs: deltaMs });

    if (this.state.kind === 'casting' || this.state.kind === 'retrieving') {
      const durationMs = this.state.kind === 'casting' ? 350 + this.state.distanceM * 25 : 300 + this.state.distanceM * 15;
      this.rig.anim = Math.min(1, this.rig.anim + (this.spin.snagging ? 0 : deltaMs / durationMs)); // a snag holds the line tight first
      if (this.rig.anim >= 1) {
        if (this.state.kind === 'casting') {
          this.rig.addRipple(this.state.distanceM, false);
          sound.play('plop');
          this.send({ type: 'landed' });
        } else {
          this.send({ type: 'retrieved' });
        }
      }
    }

    tickLook(this.look, deltaMs, this.restKind(), Math.random);
    for (const r of this.rig.ripples) r.age += deltaMs;
    this.rig.ripples = this.rig.ripples.filter((r) => r.age < RIPPLE_MS);
    this.rig.nibbleAge += deltaMs;
    this.rig.biteAge = this.state.kind === 'bite' ? this.rig.biteAge + deltaMs : 0;
    this.spin.tick(deltaMs, this.state);
    this.hud.toastAge += deltaMs;
    this.fightToasts = this.state.kind === 'fighting';
    {
      const n = nextToast(this.hud.pendingToasts, { fighting: this.fightToasts, caught: this.state.kind === 'caught', busy: this.hud.toastAge < TOAST_MS });
      this.hud.pendingToasts = n.pending;
      if (n.show) this.hud.showToast(n.show);
    }
    this.hud.slipNoteAge += deltaMs;
    this.windows.updateEerie(deltaMs);

    this.sleep.updateBedtime(deltaMs, minuteBefore);
    this.updateSound(deltaMs);
    this.chapters.updateStory(deltaMs);
    this.happenings.updateMoments(deltaMs);
    this.roads.updateTravel(deltaMs);
    const rel = takePebbleRelease(this.companions.state);
    if (rel) this.pebbles.throwPebble(rel.skips, rel.side, rel.from);
    if (!this.pebbles.pebbleFrozen) this.pebbles.advancePebble(deltaMs);
    this.shore.updateFetchRounds();
    this.shore.morning.update(deltaMs, this.weather.look2().worldTint);
    this.shore.updateFeeding();
    this.gear.updateSpinGear();
    this.fishShadows.updateShadows(deltaMs);
    if (this.debugToastInMs !== null && (this.debugToastInMs -= deltaMs) <= 0) {
      this.debugToastInMs = null;
      this.hud.showToast('Quest done! +40 coins, +5 worms');
    }
    if (this.debugBubbleInMs !== null && (this.debugBubbleInMs -= deltaMs) <= 0) {
      this.companions.say(pickLine(RECORD_LINES));
      this.debugBubbleInMs = null;
    }
    this.weather.updateDance(deltaMs);
    this.companions.update(
      deltaMs,
      { fishing: this.finale.active ? 'casting' : this.restKind(), night: timeOfDay(this.clock.minute) === 'night', bed: hasCamp(this.player, 'dogbed'), fire: hasCamp(this.player, 'campfire'), grill: hasCamp(this.player, 'grill') && isCooking(this.player, 'grill') },
      this.elapsed,
      this.weather.look2().worldTint,
      steamShows(timeOfDay(this.clock.minute)),
    );
    this.kitchen.updateKitchen(deltaMs);
    this.season.updateXmasMoments(deltaMs);
    this.derby.update(deltaMs);
    this.render(deltaMs);
  }

  /** The weekend derby (slice 62b): the scene's side of it; the rest is DerbyController. */
  private buildDerby(): void {
    this.derby = new DerbyController({
      get: () => this.player,
      set: (p) => this.setPlayer(p),
      today: () => this.today,
      hour: () => hourLocal(),
      places: () => openPlaceIds(this.roads.travelAny || this.roads.roadFixed(), this.loc.id, this.roads.travelAny || checklistAllDone(this.player, 'river-bend'), isSeen(this.player.seen, 'seaTide') || this.player.place === SEA_PIER.id),
      reachM: () => rodReach(this.player),
      placeId: () => this.loc.id,
      calm: () =>
        this.state.kind === 'idle' && this.chapters.storyCalm() && !this.chapters.storyHolds() && this.talk.pajCanSpeak() && !this.panels.nameCardOpen && !this.roads.travel && !this.finale.active && this.companions.state.bubble === null &&
        this.lateLine === null && this.hud.pendingToasts.length === 0 && this.catches.chestLoot === null,
      say: (text) => this.companions.say(text),
      toast: (text) => (this.hud.pendingToasts = enqueueToast(this.hud.pendingToasts, text)),
      companionName: () => this.panels.profile.companion,
      open: (make) => {
        this.swallowUp = false;
        this.panel = make(() => (this.panel = null));
      },
      dev: { derby: this.flags.derby, sandbox: this.sandbox },
    });
  }

  /** Ambient follows the game clock; the reel clicks while the catch bar is held; the dog barks at fetch. */
  private updateSound(deltaMs: number): void {
    sound.setMinute(this.clock.minute);
    sound.setCamp(this.weather.weatherId(), hasCamp(this.player, 'campfire')); // slice 27: the rain, wind and campfire beds
    sound.setRiver(this.loc.background === 'river'); // M2 groundwork B: the river current layer
    sound.setSea(this.loc.background === 'sea'); // slice 51a: surf, gulls, a buoy bell, the foghorn in fog
    sound.setQuarry(this.loc.background === 'quarry' || this.loc.background === 'pond' || this.loc.cave === true);
    sound.setCave(this.loc.cave === true); // slice 35a: still water, a drip echo, no frogs
    if ((this.roads.travel !== null) !== this.travelSent) sound.setTravel((this.travelSent = this.roads.travel !== null)); // slice 52: the ambience ducks while the car drives off and comes back at the new place (only on a change, so the sound board's own switch stays)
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
    if (bp !== this.sleep.lastBedPhase) {
      if (bp === 'call') sound.play('boof');
      if (bp === 'doorShut' || bp === 'exitShut') sound.play('thunk');
    }
    this.sleep.lastBedPhase = bp;
  }

  send(input: FishingInput): void {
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
    if (prev.kind === 'charging' && next.kind === 'idle' && input.type === 'release') this.hud.showToast('Hold to charge, release to cast');
    for (const e of events) this.onEvent(e);
    if (next === prev) return;
    // The Firstborn's one visit of the night is used the moment it bites (slice 61): a missed hook or a reload gives no other.
    if (next.kind === 'bite' && prev.kind !== 'bite' && next.hooked.speciesId === FIRSTBORN.speciesId) this.setPlayer(spendFirstborn(this.player, this.clock));
    if (next.kind !== prev.kind) {
      this.rig.anim = 0;
      this.stateAge = 0;
    }
    // A fish hooked at the river fights from where the drifted bobber was (slice 25c).
    if (next.kind === 'fighting' && (prev.kind === 'bite' || prev.kind === 'spinning')) {
      const spot = this.rig.driftSpot(prev.kind === 'bite' ? prev.drift : prev.spin.drift, prev.kind === 'bite' ? prev.aimX : undefined);
      this.rig.fightFrom = spot.x === BOBBER_X && spot.dy === 0 ? null : { x: spot.x, dy: spot.dy };
    } else if (next.kind !== 'fighting') {
      this.rig.fightFrom = null;
    }
    this.state = next;
    if (next.kind === 'idle') this.spin.end();
    if (next.kind === 'caught' && prev.kind !== 'caught' && next.hooked.speciesId === FROSTJAW.speciesId) this.catches.sayAfterShowOff(tr('pond.caught'));
    // The show-off is over: the fish goes into the bag (or the bag-full card asks).
    if (prev.kind === 'caught' && next.kind === 'idle') this.catches.stowCatch(prev.hooked);
  }

  /** What a jig tap sounds like, and Pajkel's two words about it (slice 60). */
  private jigFeedback(before: JigState, after: JigState): void {
    if (after.sinceTapMs !== 0 || before.sinceTapMs === 0) return;
    sound.play('tap');
    const spooked = after.spookMs > before.spookMs;
    const calm = this.companions.state.bubble === null && this.talk.pajCanSpeak();
    if (spooked && calm) this.companions.say(tr('pond.spooked'));
    else if (calm && !isSeen(this.player.seen, 'pondJig')) {
      this.setPlayer({ ...this.player, seen: markHintSeen(this.player.seen, 'pondJig') });
      this.companions.say(tr('pond.jigLine'));
    }
  }

  /** The player's side of a game event: bait use and lure losses (the words are in RigChip). */
  private applyToPlayer(e: GameEvent): void {
    const prev = this.player;
    const r = applyEvent(this.player, e, this.ctx.rng);
    this.setPlayer(r.state);
    if (r.baitUsed) {
      // The "-1" cue floats up from the rig chip (the one bait counter, slice 22c).
      this.hud.wormCueAge = 0;
      this.wormCue.setText(baitCueText(r.baitUsed));
      const out = baitRunOutToast(prev, r.state);
      if (out) this.hud.showToast(out);
    }
    if (e.type === 'lureLost') for (const t of lureLostToasts(prev, r.state, e.lure, e.cause)) this.hud.pendingToasts = enqueueToast(this.hud.pendingToasts, t);
  }

  /** Keeps the session's rod and catch-bar gear in step with the equipped rod, line and reel. */
  syncRod(): void {
    this.ctx = { ...this.ctx, rod: equippedRod(this.player), barGear: effectiveBarGear(this.player) };
  }

  /** Feedback for things the core reports: ripples, haptics, messages. */
  private onEvent(e: GameEvent): void {
    if (e.type === 'driftSettled') {
      this.gear.onDriftSettled();
      return;
    }
    this.applyToPlayer(e);
    companionEvent(this.companions.state, e.type, false);
    lookEvent(this.look, e.type, Math.random);
    const s = this.state;
    const distanceM = 'distanceM' in s ? s.distanceM : 0;
    switch (e.type) {
      case 'nibble':
        this.rig.nibbleAge = 0;
        this.rig.addRipple(distanceM, false);
        vibrate(HAPTICS.nibble);
        sound.play('nibble');
        break;
      case 'shadowLured':
      case 'shadowSpooked': {
        // The state is still the casting one: the splash is where the bobber landed.
        const x = 'aimX' in s && s.aimX !== undefined ? s.aimX : BOBBER_X;
        const y = distanceToY(distanceM);
        if (e.type === 'shadowLured') lureShadow(this.fishShadows.shadows, e.id, x, y);
        else spookShadow(this.fishShadows.shadows, e.id, x, y);
        break;
      }
      case 'shadowTook':
        takeShadow(this.fishShadows.shadows, e.id);
        break;
      case 'shadowReleased':
        releaseShadow(this.fishShadows.shadows, e.id, Math.random);
        break;
      case 'bite':
        this.rig.addRipple(distanceM, true);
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
        this.catches.chestLoot = o.loot;
        this.chapters.queueCard('chest');
        break;
      }
      case 'hooked':
        if (e.snag) this.hud.showToast(tr('feature.snag')); // the sunken log (slice 54): the fish will slip sooner
        if (e.lucky) this.setPlayer(spendLucky(this.player)); // the lucky stone (slice 33): one fight used, win or lose
        vibrate(HAPTICS.hooked);
        sound.play('hook');
        break;
      case 'fishEscaped':
        this.hud.showToast(e.reason === 'tooEarly' ? 'Too early, you scared it off' : 'Too slow, it got away…');
        vibrate(HAPTICS.escaped);
        sound.play('slack');
        break;
      case 'fishCaught':
        this.catches.catchSight = e.sight === true;
        vibrate(HAPTICS.caught);
        this.catches.noteCatch({ speciesId: e.speciesId, lengthCm: e.lengthCm, weightG: e.weightG }, e.zone, true, e.perfect === true, (this.state as { distanceM?: number }).distanceM, e.lure !== undefined);
        sound.play(catchJingle({ outcome: this.catches.catchOutcome.kind, star: this.catches.catchStar, perfect: this.catches.catchPerfect, trophy: this.catches.catchTrophy !== 'none', slips: slipsAway(e.speciesId) }));
        // A fossil comes up on the hook now and then at the quarry (2026-12-08: the glint alone was too rare); kept at once with a toast, like a glint tapped while fishing.
        if (this.loc.id === OLD_QUARRY.id && catchFindsFossil(this.player, Math.random)) this.time.delayedCall(1600, () => this.happenings.openFossilCard(false));
        break;
      case 'follow':
      case 'followLost':
      case 'strike':
      case 'nip':
      case 'snag':
      case 'lureLost':
      case 'lureSpat':
        this.spin.onEvent(e, this.rig.bobberPosition());
        break;
      case 'fishLost':
        this.chat.noteLost(this.clock);
        this.hud.showToast(e.snapped ? 'The line snapped!' : e.slipped ? 'It slipped the hook!' : 'It got away…');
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
          this.gear.onRiverGearCast();
          this.gear.onQuarryGearCast(e.distanceM);
          this.gear.onSeaGearCast(e.distanceM);
          this.gear.onAimedPlaceCast();
        }
        // The state is still the charging one: a fuller charge makes a higher, louder whoosh.
        sound.play('cast', { charge: s.kind === 'charging' ? chargePower(s.heldMs) : 0.5 });
        break;
    }
  }

  private refreshDate(): void {
    this.sinceDateCheck = 0;
    const before = this.today;
    this.today = todayLocal();
    if (inWinter(before) !== inWinter(this.today)) {
      applyWinterTextures(this, inWinter(this.today) && !this.loc.cave);
      this.scenery.lastSkyKey = -1; // repaints the bands too
    }
    // The season ended while she stood on the ice (slice 60): as soon as it is calm, home to Quiet Lake.
    if (this.loc.ice && !this.flags.place && !pondSeason(this.today) && this.state.kind === 'idle' && !this.panel && !this.roads.travel) {
      const woke = wakeFromPond(this.player, this.today);
      if (woke) {
        this.setPlayer(woke);
        this.roads.remount(false, undefined, { say: tr('pond.thawed') });
      }
    }
    // The real midnight of New Year's Eve with the game open: the fireworks wait for a calm moment.
    if (crossedNewYear(before, this.today)) this.season.fireworksWant = 'midnight';
    this.hourNow = hourLocal();
    // A new real hour has a new weather; it waits for a calm moment (see updateWeather).
    const key = weatherHourKey(this.today, this.hourNow);
    // (Mid-dance the new weather waits: the dance hands it over itself, `applyDanceWeather`.)
    if (!this.weather.dance || this.weather.dance.flipped) this.weather.weatherWant = key !== this.weather.weatherKey ? { key, id: this.weather.weatherOverride ?? this.weather.forecastNow() } : null;
    this.notices.syncQuestsNow();
  }

  /** What today's weather does to the bites right now (the fog rule knows the clock). */
  /** The fight style a hooked fish gets: the dev flag, else the Settings choice. Read when the fight starts (core/fishingSession). */
  catchStyleNow(): CatchStyle {
    return this.catchStyleOverride ?? sound.current.catchStyle;
  }

  /** Where, when and with what she fishes, for the fish log's bites-now dot and rod line (slice 45). */
  logNow(): LogNow {
    return { placeId: this.loc.id, minute: this.clock.minute, weather: this.weather.weatherId(), fx: this.weather.weatherNow(), reachM: rodReach(this.player) };
  }

  /** Today's fish (slice 19): the dev flag, else the pure pick from the date and her gear. */
  fotdId(): string | undefined {
    return this.fotdOverride ?? fishOfTheDay(this.today, this.player)?.id;
  }

  private render(_deltaMs = 0): void {
    const look = this.weather.look2();
    this.scenery.applyLook(look);
    const wv = this.scenery.weatherView;
    this.scenery.weatherFrame(look, wv.frame);
    wv.drawWaterFx(this.scenery.underWaterFx);
    if (wv.hasRiver) wv.drawRiverFx();
    wv.drawEerie();
    this.seaView?.draw(this.scenery.seaFrame(look));
    wv.drawWeather();
    this.scenery.campFrame(look, _deltaMs, this.camp.frame);
    this.camp.drawPosts();
    if (!this.loc.ice && !this.loc.cave) this.camp.drawFireflies(); // none over the ice (slice 60) or underground (61)
    this.cave.drawCave(look, _deltaMs);
    this.moments.update(_deltaMs, look.worldTint);
    this.story.update(_deltaMs, look.worldTint);
    this.finale.update(_deltaMs, this.elapsed);

    this.rig.drawAlex();

    const g = this.action;
    g.clear();
    const tintFx = (c: number) => multiply(c, look.worldTint);
    // The Lantern's spots glow in the dark (slice 25f): a soft pale-green halo round the trout she holds up once the fireflies are out.
    if (this.state.kind === 'caught' && this.state.hooked.speciesId === 'lantern' && look.fireflyAlpha > 0.05) {
      const glow = Math.min(1, look.fireflyAlpha * 1.5) * (0.8 + 0.2 * Math.sin(this.elapsed / 420));
      const cx = Math.round(this.rig.showOffFish.x + this.rig.showOffFish.width / 2);
      const cy = Math.round(this.rig.showOffFish.y + this.rig.showOffFish.height / 2);
      g.fillStyle(0xd8ff8a, 0.1 * glow).fillEllipse(cx, cy, 52, 28);
      g.fillStyle(0xd8ff8a, 0.14 * glow).fillEllipse(cx, cy, 34, 18);
      g.fillStyle(0xf4ffb0, 0.16 * glow).fillEllipse(cx, cy, 20, 10);
    }

    for (const r of this.rig.ripples) {
      const t = r.age / RIPPLE_MS;
      const scale = r.big ? 2 : 1;
      pixelEllipse(g, r.x, r.y, (4 + t * 15) * scale, (1.5 + t * 5) * scale, tintFx(PAL.foam), (1 - t) * 0.9);
    }
    this.pebbles.drawPebble(g, tintFx);

    const s = this.state;
    const bobber = this.rig.bobberPosition();
    const tight = s.kind === 'bite' || s.kind === 'fighting';
    if (s.kind === 'fighting') {
      // The rod bends with the line: a classic fight by the thumb, a line fight by the tension (and the pull of a surge).
      const bendTo = s.line ? 5 + 19 * s.line.tension + 5 * surgeLevel(s.line) : s.bar.holding ? 18 : 8;
      this.rig.fightBend += (bendTo - this.rig.fightBend) * Math.min(1, _deltaMs / 110);
      this.rig.lineFightFeedback(s, _deltaMs);
    } else {
      this.rig.lineHaptic.phase = '';
    }
    const leanTo = s.kind === 'fighting' && s.line ? s.line.lean : 0;
    this.rig.rodLean += (leanTo - this.rig.rodLean) * Math.min(1, _deltaMs / 80);
    const tip = this.rig.rodTip();
    // The rod, line and bobber are put away while she shows off the catch.
    if (s.kind !== 'caught') {
      if (this.rig.spinRodOut()) this.spin.drawRod(g, tintFx, ROD_HAND, tip, s.kind === 'spinning' && s.spin.holding, this.elapsed);
      else this.rig.drawRod(g, look, tip);
    }
    if (bobber) {
      const slack = s.kind === 'lost' ? 22 * Math.min(1, this.stateAge / 220) : 0;
      if (s.kind === 'fighting' && s.line) {
        // A line fight: the line sags when slack, is straight when steady, and trembles and reddens near the snap.
        const lim = lineGearOf(this.ctx.barGear).snapLimit;
        const sag = Math.max(0, 1 - s.line.tension / s.line.goldLo);
        const strain = Phaser.Math.Clamp((s.line.tension - (lim - 0.12)) / 0.12, 0, 1);
        this.rig.drawLine(g, look, tip, bobber.x, bobber.y, strain > 0 ? Math.sin(this.elapsed / 28) * 1.6 * strain : 0, 26 * sag * sag, lerpColor(this.loc.ice ? ICE_LINE_TONE : 0xffffff, PAL.redLight, strain));
      } else {
        const ll = this.spin.lineLook(s); // a lure's line (slice 32) bows as it is reeled and goes tight when snagged
        this.rig.drawLine(g, look, tip, bobber.x, bobber.y, ll ? ll.sag : s.kind === 'waiting' ? 6 : tight ? 0 : s.kind === 'lost' ? 4 : 2, ll ? ll.droop : slack, this.loc.ice ? ICE_LINE_TONE : undefined);
      }
      if (s.kind === 'waiting' && !this.loc.ice) pixelEllipse(g, Math.round(bobber.x), Math.round(bobber.y) + 1, 4, 1, tintFx(PAL.foam), 0.45);
      if (this.spin.active) this.rig.bobberImg.setVisible(false);
      else {
        this.rig.placeBobber(bobber.x, bobber.y, tight, look);
        this.rig.drawBiteFx(g, tintFx, look, bobber.x, bobber.y, this.restKind());
      }
    } else {
      this.rig.bobberImg.setVisible(false);
    }
    this.rig.drawPond(look, tintFx);

    if (this.spin.active) this.spin.draw({ state: s, pos: bobber, tintFx, elapsedMs: this.elapsed });
    else this.spin.hide();
    this.rig.alertMark.setVisible(s.kind === 'bite' && bobber !== null);
    if (s.kind === 'bite' && bobber) {
      const pop = Math.round(Math.sin(this.elapsed / 60) * 2);
      this.rig.alertMark.setPosition(Math.round(bobber.x), Math.round(bobber.y) - 12 + pop);
    }

    if (s.kind === 'charging') this.rig.drawPowerMeter(g, chargePower(s.heldMs));
    this.rig.drawFightBar(look);
    this.card.drawCatchCard(_deltaMs);

    this.shoreArt.drawCrate();
    this.shoreArt.drawSign();
    this.shoreArt.drawTrophyBoard();
    this.shoreArt.drawCar(look, _deltaMs);
    this.scenery.campFrame(look, _deltaMs, this.camp.frame);
    this.camp.drawLantern();
    this.companions.setDeckChair(!this.loc.cave && hasCamp(this.player, 'deckchair'));
    this.camp.drawCamp();
    this.season.drawXmas(look, _deltaMs);
    this.shoreArt.drawFade();

    this.hud.drawLabels(_deltaMs);
    this.hud.drawPanels();
  }

  /** How fast the river runs now, 1 in normal weather: faster in rain, slower in the eerie calm and while the ferry rope creaks. The foam streaks and the bobber's drift (slice 25c) both follow it. */
  riverFlowRate(): number {
    return (1 + STREAK_RAIN_BOOST * this.weather.weatherVis('rain')) * (1 - 0.9 * this.windows.eerieCalm) * this.windows.ferryNow.current;
  }

  /** The last catch was a sight catch (slice 35c); the checklist of 35d and the Glass pike of 35e read it. */
  lastCatchSight(): boolean {
    return this.catches.catchSight;
  }
}
