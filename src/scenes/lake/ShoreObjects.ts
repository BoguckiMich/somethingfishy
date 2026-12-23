import Phaser from 'phaser';
import { caveOpen } from '../../core/cave';
import { GLOW_CLUSTER, ROPE } from '../../art/caveArt';
import { RING_PLACE } from '../QuarryView';
import { inWinter } from '../../core/christmas/season';
import { birthdayDue } from '../../core/christmas/moments';
import { allDone as checklistAllDone } from '../../core/checklist/checklist';
import { sound } from '../../audio/sound';
import { isSeen } from '../../core/tips';
import { openPlaceIds } from '../../core/carMap';
import { timeOfDay } from '../../core/clock';
import { checkFeed, feedDog } from '../../core/feeding';
import { hasCamp } from '../../core/camp';
import { isSidePlace, OLD_QUARRY, SEA_PIER } from '../../core/data/locations';
import { DIG_SPOT } from '../../art/seaArt';
import { canCast } from '../../core/inventory';
import { tr } from '../../i18n';
import { treatInBowl, feedRequest, chairEmpty, companionPress, fetchStickNow, pebblesAllowed, stickAt, dogVisible, isInCar, pajVisible } from '../companions/behaviour';
import { finishFetchRound } from '../../core/sticks';
import { MorningFindView } from '../MorningFindView';
import { objectPressOutcome, type ShoreObject } from '../../core/tapHold';
import type { LakeScene } from '../LakeScene';

/** What this part reads and calls on the lake scene. */
type Host = Phaser.Scene & Pick<
  LakeScene,
  | 'catches' | 'cave' | 'chapters' | 'clock' | 'companions' | 'finale' | 'flags' | 'gear' | 'glass' | 'hits' | 'hud' | 'lateLine' | 'loc' | 'moments'
  | 'notices' | 'panel' | 'panels' | 'pebbles' | 'player' | 'roads' | 'sandbox' | 'season' | 'send' | 'setPlayer' | 'shoreArt' | 'sleep' | 'state'
  | 'story' | 'swallowUp' | 'talk' | 'today' | 'weather'
>;

/** Everything on the shore a finger can touch: what a tap hits, and the bowl, the bed and the sticks. */
export class ShoreObjects {
  /**
   * A press that started on a shore object while she could cast (A3): the rod has not moved and 'press' has not been sent.
   * A release on the object is its action; held past OBJECT_HOLD_MS, or slid off, the charge starts then. Null otherwise.
   */
  objDown: { obj: ShoreObject; heldMs: number } | null = null;
  morning!: MorningFindView;
  /** Fetch rounds already counted for the Stick Museum. */
  roundsSeen = 0;
  /** Meals finished that the scene has counted (slice 30). */
  private fedSeen = 0;
  /** The bowl was tapped with the line out: she eats as soon as it is back (slice 30). */
  private feedLater = false;

  constructor(private readonly h: Host) {}

  /** Does this.h point hit the shore object, and can it be touched in the current state? */
  holdHit(obj: ShoreObject, x: number, y: number): boolean {
    const k = this.h.state.kind;
    // Charging counts too, so a release can tell the finger is still on the object it pressed.
    const on = k === 'idle' || k === 'waiting' || k === 'charging';
    switch (obj) {
      case 'car':
        return !this.h.loc.cave && this.h.hits.car.contains(x, y);
      case 'ring':
        // The doorstep in the water (slice 61): tap to go down; holding still casts.
        return on && this.h.loc.id === OLD_QUARRY.id && caveOpen(this.h.player) && ((x - RING_PLACE.x) / (RING_PLACE.rx + 8)) ** 2 + ((y - RING_PLACE.y) / (RING_PLACE.ry + 8)) ** 2 <= 1;
      case 'rope':
        return on && this.h.loc.cave === true && x >= ROPE.x - 26 && x <= ROPE.x + 26 && y >= ROPE.top - 18 && y <= ROPE.foot + 12;
      case 'caps':
        return on && this.h.loc.cave === true && Math.abs(x - GLOW_CLUSTER.x) <= 34 && y >= GLOW_CLUSTER.y - 30 && y <= GLOW_CLUSTER.y + 18;
      case 'crate':
        return (k === 'idle' || k === 'waiting' || k === 'charging') && this.h.notices.crateVisible() && this.h.hits.crate.contains(x, y);
      case 'sign':
        return on && !this.h.loc.cave && this.h.hits.sign.contains(x, y);
      case 'chair':
        return on && chairEmpty(this.h.companions.state) && this.h.companions.chairRect().contains(x, y);
      case 'board':
        return on && this.h.shoreArt.trophyKey !== '' && this.h.hits.trophy.contains(x, y);
      case 'bed':
        return (k === 'idle' || k === 'charging') && hasCamp(this.h.player, 'dogbed') && this.h.hits.bed.contains(x, y);
      case 'bowl':
        return (on || k === 'casting') && !this.h.loc.cave && this.h.hits.bowl.contains(x, y);
      case 'dig':
        return on && this.h.gear.digOpen() && Math.hypot(x - DIG_SPOT.x, y - DIG_SPOT.y) <= DIG_SPOT.r;
    }
  }

  /**
   * A press landed on a shore object. While she can cast from idle, nothing starts yet: the rod stays put until the
   * press is held past OBJECT_HOLD_MS or slides off (updateObjectPress); a quick release is the object's action.
   * Otherwise it acts at once.
   */
  private objectTouched(obj: ShoreObject): boolean {
    if (this.h.state.kind === 'idle' && !this.h.panel && canCast(this.h.player)) {
      this.objDown = { obj, heldMs: 0 };
      return true;
    }
    this.actOn(obj);
    return true;
  }

  actOn(obj: ShoreObject): void {
    switch (obj) {
      case 'car':
        this.h.roads.tapCar();
        break;
      case 'ring':
        this.h.cave.goUnder(true);
        break;
      case 'rope':
        this.h.cave.goUnder(false);
        break;
      case 'caps':
        this.h.cave.tapCaps();
        break;
      case 'crate':
        this.h.notices.openBaitBox();
        break;
      case 'sign':
        this.h.notices.tapSign();
        break;
      case 'board':
        this.h.notices.openTrophies();
        break;
      case 'bed':
        this.h.panels.openPlayerPanel('log', undefined, 'sticks');
        break;
      case 'bowl':
        this.tapBowl();
        break;
      case 'dig':
        this.h.gear.tapDig();
        break;
      case 'chair': {
        const r = this.h.companions.chairRect();
        this.h.hud.showTag(1, `${this.h.panels.profile.companion}'s chair`, r.centerX, r.y - 2);
        break;
      }
    }
  }

  /**
   * Her food bowl (slice 30): with treats a tap puts one in and Bestia comes to eat (the treat leaves the bag when she has eaten it, see
   * updateFeeding); without any, or when she is full for today, a kind line; while she is asleep or it is bedtime, not now.
   */
  private tapBowl(): void {
    const k = this.h.state.kind;
    if ((k !== 'idle' && k !== 'waiting' && k !== 'casting') || this.h.panel || this.h.sleep.sleepFade) return;
    this.h.gear.markHint('bowl');
    const c = this.h.companions.state;
    if (treatInBowl(c) || this.feedLater) return; // a treat is already in the bowl
    const check = checkFeed(this.h.player, this.h.today);
    if (check === 'noTreats') return this.h.hud.showToast(tr('common.feedNoTreats'));
    if (check === 'full') return this.h.hud.showToast(tr('common.feedFull'));
    // The line is out: the rod stays as it is, she eats once it is reeled in.
    if (k !== 'idle') {
      this.feedLater = true;
      return this.h.hud.showToast(tr('common.feedAfter'));
    }
    const r = feedRequest(c, { night: timeOfDay(this.h.clock.minute) === 'night' });
    if (r === 'no') this.h.hud.showToast(c.mode === 'bed' && !isInCar(c) ? tr('common.feedBedtime') : tr('common.feedAsleep'));
  }

  /** A meal finished (slice 30): the treat leaves the bag, today's count goes up, a heart pops; the first of the day switches the cozy bonus on and Pajkel says so. */
  updateFeeding(): void {
    if (this.feedLater && this.h.state.kind === 'idle' && !this.h.panel && !this.h.sleep.sleepFade) {
      this.feedLater = false;
      this.tapBowl();
    }
    const done = this.h.companions.state.fedCount;
    while (this.fedSeen < done) {
      this.fedSeen++;
      const r = feedDog(this.h.player, this.h.today);
      this.h.companions.heart();
      sound.play('boof');
      if (!r) continue;
      this.h.setPlayer(r.player);
      if (r.bonus && this.h.talk.pajCanSpeak()) this.h.companions.say(tr('pajkel.feedBonus'));
    }
  }

  /** A finished fetch round (slice 26): it counts; now and then it brings a named stick for the museum. */
  updateFetchRounds(): void {
    const done = this.h.companions.state.roundsDone;
    while (this.roundsSeen < done) {
      this.roundsSeen++;
      const r = finishFetchRound(this.h.player, this.h.loc.id, this.h.today);
      this.h.setPlayer(r.player);
      if (r.found) this.h.hud.showToast(`${this.h.panels.profile.dog} found: ${r.found.name}`);
    }
  }

  /** A press on a shore object turns into a charge once it is held long enough or slides off the object (A3). */
  updateObjectPress(deltaMs: number): void {
    const od = this.objDown;
    if (!od) return;
    const p = this.h.input.activePointer;
    if (!p.isDown || this.h.panel || this.h.state.kind !== 'idle') {
      this.objDown = null;
      this.h.swallowUp = false;
      return;
    }
    od.heldMs += deltaMs;
    if (objectPressOutcome(od.heldMs, this.holdHit(od.obj, p.worldX, p.worldY)) === 'charge') {
      this.objDown = null;
      this.h.swallowUp = false;
      if (this.h.catches.warnFullBag()) return;
      companionPress(this.h.companions.state, this.h.state.kind);
      this.h.send({ type: 'press', x: p.worldX }); // the meter starts from zero here
    }
  }

  /** Taps on the dog, Pajkel or the pencil button are handled here. Returns true when consumed. */
  handleTap(x: number, y: number): boolean {
    // During the fight and the show-off every press belongs to the fishing state machine.
    if (this.h.state.kind === 'fighting' || this.h.state.kind === 'caught' || this.h.state.kind === 'spinning') return false;
    // The glasshouse button (slice 47), top right: opens the glasshouse while idle; a tap on it never casts.
    if (!this.h.loc.cave && hasCamp(this.h.player, 'glasshouse') && this.h.glass.glassRect().contains(x, y)) {
      // A bite: the tap is hers to hook the fish with, as anywhere else on the screen.
      if (this.h.state.kind === 'bite') return false;
      if (this.h.glass.glasshouseAllowed()) this.h.glass.openGlasshouse();
      // The line is out (fix 2026-12-08: the button used to do nothing then): reel in, then open.
      else if (this.h.glass.glasshouseQueueable()) {
        this.h.glass.glassPending = true;
        this.h.glass.updateGlassPending();
      }
      return true;
    }
    // The bottom bar: its buttons work only while idle, and a tap there never casts.
    if (this.h.state.kind === 'idle' && this.h.hud.bottomBar.covers(x, y)) {
      const hit = this.h.hud.bottomBar.hit(x, y);
      if (hit) this.h.panels.openPlayerPanel(hit);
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
    if (pebblesAllowed(this.h.state.kind) && this.h.state.kind !== 'bite' && !this.h.sleep.sleepFade && this.h.hits.stones?.contains(x, y)) {
      this.h.pebbles.stoneDown = { x, y, samples: [{ x, y, t: performance.now() }] };
      this.h.gear.markHint('stones');
      return true;
    }
    // A moment on the lake: a tap on it never starts a cast. The bottle opens a card, so only while idle.
    const momentOk = (this.h.state.kind === 'idle' || this.h.state.kind === 'waiting') && !this.h.panel;
    // The finale (slice 51f) holds the whole screen while it plays: a tap on the shine is hers, every other tap is swallowed (no cast).
    if (this.h.finale.active && !this.h.panel) {
      this.h.finale.tap(x, y);
      return true;
    }
    if (momentOk && this.h.story.tap(x, y, this.h.state.kind === 'idle')) return true;
    if (momentOk && this.h.moments.tap(x, y, this.h.state.kind === 'idle')) return true;
    // The notice-board sign: a tap never casts while idle or waiting; it acts only while idle. It wins over petting
    // Bestia (or tagging Pajkel) inside its box, so it is checked before them.
    if (this.holdHit('sign', x, y)) return this.objectTouched('sign');
    // A stick lying on the grass (slice 26) wins over petting Bestia where she sits on it: a tap starts (or queues) a fetch, and a tap
    // that cannot is swallowed (no cast, no hint, the family stays on the grass). Over Bestia herself it may still pet.
    if ((this.h.state.kind === 'idle' || this.h.state.kind === 'waiting') && this.h.companions.state.mode === 'play') {
      const near = stickAt(this.h.companions.state, x, y, true);
      if (near) {
        if (fetchStickNow(this.h.companions.state, near)) return true;
        if (!this.h.companions.dogRect().contains(x, y)) return true;
      }
    }
    // Her morning find on the planks (slice 62a) wins over petting her where they overlap.
    if (this.morning.tap(x, y)) return true;
    const dog = this.h.companions.dogRect();
    if (dogVisible(this.h.companions.state) && this.h.companions.state.mode !== 'bed' && dog.contains(x, y)) {
      this.h.gear.markHint('dog');
      this.h.companions.pet();
      sound.play('boof');
      this.h.hud.showTag(2, this.h.panels.profile.dog, dog.centerX, dog.bottom + 26); // below her: above her it covers Alex and Pajkel on the dock
      this.h.hud.showToast(`${this.h.panels.profile.dog} wags happily`);
      return true;
    }
    const paj = this.h.companions.pajRect();
    if (pajVisible(this.h.companions.state) && this.h.companions.state.mode !== 'bed' && paj.contains(x, y)) {
      this.h.talk.tapPajkel(paj);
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
  buildMorningFind(): void {
    this.morning = new MorningFindView(this.h, {
      get: () => this.h.player,
      set: (p) => this.h.setPlayer(p),
      today: () => this.h.today,
      winter: () => inWinter(this.h.today),
      places: () => openPlaceIds(this.h.roads.travelAny || this.h.roads.roadFixed(), this.h.loc.id, this.h.roads.travelAny || checklistAllDone(this.h.player, 'river-bend'), isSeen(this.h.player.seen, 'seaTide') || this.h.player.place === SEA_PIER.id),
      calm: () =>
        (this.h.state.kind === 'idle' || this.h.state.kind === 'waiting') && this.h.chapters.storyCalm() && !this.h.chapters.storyHolds() && !this.h.panels.nameCardOpen && !this.h.roads.travel && !this.h.weather.dance && !this.h.finale.active && !this.h.season.party.birthdayOn && !this.h.season.party.fireworksOn &&
        !this.h.season.fireworksWant && birthdayDue(this.h.player, this.h.today) === null && this.h.companions.state.bubble === null && this.h.lateLine === null && this.h.hud.pendingToasts.length === 0 &&
        this.h.chapters.pendingCards.size === 0,
      canTap: () => (this.h.state.kind === 'idle' || this.h.state.kind === 'waiting') && !this.h.panel && !this.h.sleep.sleepFade,
      here: () => !isSidePlace(this.h.loc.id),
      companions: () => this.h.companions.state,
      companionName: () => this.h.panels.profile.companion,
      open: (make) => {
        this.h.swallowUp = false;
        this.h.panel = make(() => (this.h.panel = null));
      },
      dev: { find: this.h.flags.find, sandbox: this.h.sandbox, shelf: this.h.flags.debug === 'treasures' },
    });
  }
}
