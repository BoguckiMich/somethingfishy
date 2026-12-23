import type { DevFlags } from '../devFlags';
import { chapterById } from '../../core/story/story';
import { type ZoneId, zoneAt } from '../../core/location';
import { inCarWindow } from '../../core/bedtime';
import { aimCastX } from '../../core/casting';
import { NEW_GAME_CLOCK, timeOfDay } from '../../core/clock';
import type { FishProfile } from '../../core/catchBar';
import { beginFight, holdFight } from '../../core/fight';
import { speciesById, SPECIES } from '../../core/data/fish';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER } from '../../core/data/locations';
import type { TideState } from '../../core/tide';
import { fightProfile, rollHookedFish, weightG, type HookedFish } from '../../core/fish';
import { toBagFish, type BagFish } from '../../core/inventory';
import { bagSlotsOf } from '../../core/bags';
import { openSoundBoard } from '../../ui/soundBoard';
import { fightEveryMul } from '../../core/current';
import { startInCar, startNapNow, startPlayNow, tickCompanions } from '../companions/behaviour';
import { luckyChargesOf } from '../../core/luckyStone';
import { planTreasure, type Loot } from '../../core/treasure';
import { weatherHourKey } from '../../core/daily/weather';
import { lengthForStar } from '../../core/data/stars';
import type { LakeScene } from '../LakeScene';

/** Where a pebble leaves Pajkel's hand when no throw made it (the ?debug=pebbles picture): at the stones, hand out, facing the water. */
const DEBUG_PEBBLE_FROM = { x: 67, y: 457 };

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'catchStyleNow' | 'catchStyleOverride' | 'catches' | 'chapters' | 'clock' | 'companions' | 'ctx' | 'debugBubbleInMs' | 'debugToastInMs' | 'devFlow'
  | 'fishShadows' | 'flags' | 'fotdOverride' | 'glass' | 'happenings' | 'hourNow' | 'loc' | 'lookOverride' | 'notices' | 'panel' | 'panels' | 'pebbles'
  | 'player' | 'rareDev' | 'roads' | 'sandbox' | 'season' | 'setPlayer' | 'shore' | 'sleep' | 'state' | 'talk' | 'today' | 'weather' | 'windows'
>;

/** The scene as the dev flags in the URL ask for it: the clock, the state, the switches and the panels open at the start. */
export class DevStart {
  constructor(private readonly h: Host) {}

  /** The clock she starts at: `?time=22`, and the bedtime flags. */
  startClock(flags: DevFlags, arriving: boolean): void {
    // Dev helper: ?time=22 starts the clock at 22:00, to check night/dawn without waiting.
    if (flags.startHour !== null && !arriving) {
      this.h.clock = { ...NEW_GAME_CLOCK, minute: flags.startHour * 60 };
    }

    // Slice 16 dev flags: ?debug=bedtime starts the clock at 23:59:30 (the companions' midnight), ?debug=warn at 00:59:50 (the 01:00 warning),
    // ?debug=sleep at 01:59:30 (Alex's 02:00), ?debug=incar starts with Pajkel and Bestia asleep in the car (at 03:00, with the kit).
    const dbg = flags.debug;
    if (dbg === 'bedtime') this.h.clock = { ...this.h.clock, minute: 23 * 60 + 59.5 };
    if (dbg === 'warn') this.h.clock = { ...this.h.clock, minute: 59 + 50 / 60 };
    if (dbg === 'sleep') this.h.clock = { ...this.h.clock, minute: 119.5 };
    if (dbg === 'incar' && !flags.timeGiven) this.h.clock = { ...this.h.clock, minute: 3 * 60 };
  }

  /** The dev flags that only set a switch on some part of the scene. */
  readDevFlags(flags: DevFlags): void {
    const dbg = flags.debug;
    if (flags.momentKind) this.h.happenings.debugMoment = { kind: flags.momentKind, inMs: 1000 };
    if (dbg === 'bubble') this.h.debugBubbleInMs = 1000;
    // Dev-only: ?toast=<ms> says a long toast that many ms after load (default 1000) (during ?debug=fight it must wait for the fight to end).
    if (flags.toastMs !== null) this.h.debugToastInMs = flags.toastMs;
    if (flags.lookOverride) this.h.lookOverride = flags.lookOverride;
    // Dev-only: ?catch=line|classic picks the fight style for the whole session, over the Settings choice (sandboxed, never saved).
    this.h.catchStyleOverride = flags.catchStyle;
    // Treasure chests (slice 53): the roll uses its own rng, never the fight's. `?treasure=1` forces a chest in every fight of an ordinary fish (sandboxed).
    this.h.ctx = { ...this.h.ctx, treasure: { rng: Math.random, ...(flags.treasure ? { force: true } : {}) } };
    // Dev-only: ?fish=<pattern>&diff=<0..1> forces the fish; ?debug=fight / ?debug=caught jump into those states.
    if (flags.fishOverride) {
      const fishOverride: FishProfile = { pattern: flags.fishOverride.pattern, difficulty: flags.fishOverride.difficulty };
      this.h.ctx = { ...this.h.ctx, fishOverride };
    }
    // Dev-only: ?species=<id> forces the species that bites; ?rod=<id> picks a rod (carbon reaches deep water).
    if (flags.fotd) this.h.fotdOverride = flags.fotd;
    this.h.weather.weatherOverride = flags.weather;
    this.h.weather.weatherKey = weatherHourKey(this.h.today, this.h.hourNow);
    this.h.weather.weatherCur = this.h.weather.weatherOverride ?? this.h.weather.forecastNow();
    if (flags.danceWeather) this.h.weather.debugDanceIn = { ms: 1000, weather: flags.danceWeather };
    if (flags.weatherFlipSec !== null) this.h.weather.weatherFlipMs = flags.weatherFlipSec * 1000;
    if (flags.species) this.h.ctx = { ...this.h.ctx, speciesOverride: flags.species };
    // Dev-only (slice 33): ?welcome=1|back|away makes Pajkel say the welcome line (yesterday's or the 3+ days away kind) about 3 s after the lake settles, whatever the date.
    this.h.talk.welcomeForce = flags.welcome;
    this.h.season.xmasForce = flags.xmasDebug === 'fireworks' || flags.xmasDebug === 'birthday-alex' || flags.xmasDebug === 'birthday-pajkel' ? flags.xmasDebug : null;
    // Dev-only (slice 23d, 25f): ?rare=goldenTench|mossback|silverGhost|lantern|barbelKing|ferryPike makes that fish bite on the next cast; ?trophies=all fills the board.
    if (flags.rare) this.h.rareDev = flags.rare;
    // Dev-only (slice 25f): ?ferry=1 holds the Ferryman's window open (the rope creaks by itself every few seconds, the current slows) whatever the clock says.
    this.h.windows.ferryDev = flags.ferry;
    // Dev-only (slice 35e): ?noon=1 holds the Ironjaw's noon window open at the quarry (brighter water, the ring of stones, the hum) whatever the clock says.
    this.h.windows.noonDev = flags.noon;
    this.h.windows.lanternDev = flags.lantern;
    // Dev-only (slice 25c): ?flow=N runs the river's drift N times faster (?debug=waiting&place=river-bend&flow=5; &dist=N casts the dev line N metres out).
    if (flags.flow !== undefined) this.h.devFlow = flags.flow;
    // Dev-only: ?story=Q1..Q7 makes that chapter today's and starts it in ~3 s; ?story=pale shows the Pale One card.
    const storyParam = flags.story;
    if (storyParam === 'firstborn') this.h.chapters.queueCard('firstborn');
    else if (storyParam === 'pale') this.h.chapters.queueCard('pale');
    else if (storyParam === 'ferryman') this.h.chapters.queueCard('ferryman');
    else if (storyParam === 'ironjaw') this.h.chapters.queueCard('ironjaw');
    else if (storyParam === 'otherAngler') this.h.chapters.queueCard('otherAngler');
    else if (storyParam?.toLowerCase() === 'e1') this.h.chapters.queueCard('epilogue');
    else if (storyParam) {
      const ch = chapterById(storyParam.toUpperCase());
      if (ch) {
        this.h.chapters.storyDev = ch;
        // The finale plays about 2 s after load (STORY.md S5; the flags put her at the sea at dawn).
        this.h.chapters.storyTimerMs = ch.kind === 'finale' ? 2000 : 3000;
      }
    }
    this.h.chapters.milestonesAll = flags.milestonesAll;
    this.h.chapters.storyOn = !this.h.sandbox || storyParam !== null || this.h.chapters.milestonesAll || flags.q4day || flags.seen !== null;
    // ?journal=all fills the Story tab (see devPlayerSteps); with `&looked=1` the dot is already read. Nothing is queued, so Pajkel stays quiet.
    if (flags.journalAll) this.h.chapters.journalAll = true;
  }

  /** Dev only: the `?debug=waiting` line and the shadows it is meant for. */
  placeDevLine(flags: DevFlags): void {
    // ?debug=waiting at moving water: the dev line drifts like a real cast (and ?dist=N moves it out).
    if (this.h.state.kind === 'waiting' && (this.h.loc.current || flags.dist !== null)) {
      const distanceM = flags.dist !== null ? flags.dist : this.h.state.distanceM;
      this.h.state = { ...this.h.state, distanceM, zone: zoneAt(this.h.loc, distanceM).fishZone, ...(this.h.loc.current ? { drift: 0 } : {}) };
    }
    // Dev-only (slice 35c): ?debug=waiting&aim=<x> puts the dev line at that screen x (clamped like a real aimed cast); ?shadows=N puts N shadows in the water now (&shadowFish=<species id> makes them that fish).
    if (this.h.state.kind === 'waiting' && this.h.loc.aim && flags.aim !== null) this.h.state = { ...this.h.state, aimX: aimCastX(flags.aim, this.h.loc.aim) };
    if (flags.shadows) this.h.fishShadows.devShadows = { n: flags.shadows.n, fish: flags.shadows.fish };
  }

  /** Dev only: `?debug=fight` and `?debug=caught` start in that state. Returns the catch to note once Pajkel is there to speak. */
  startDevFight(flags: DevFlags): { hooked: HookedFish; zone: ZoneId; perfect: boolean } | undefined {
    const dbg = flags.debug;
    let devCatch: { hooked: HookedFish; zone: ZoneId; perfect: boolean } | undefined;
    if (dbg === 'fight' || dbg === 'caught') {
      // The forced species (default perch) at a rolled size, in its own zone.
      let hooked = rollHookedFish('shallow', timeOfDay(this.h.clock.minute), this.h.ctx.rng, this.h.ctx.speciesOverride ?? 'perch');
      const species = speciesById(hooked.speciesId)!;
      // ?star=gold|silver|bronze|none makes the show-off fish that star.
      const starParam = flags.star;
      if (starParam) {
        const lengthCm = lengthForStar(species, starParam);
        hooked = { ...hooked, lengthCm, weightG: weightG(species, lengthCm) };
      }
      const fish: FishProfile = this.h.ctx.fishOverride ?? fightProfile(species, hooked.lengthCm);
      const distanceM = species.zone === 'deep' ? 25 : 10;
      if (dbg === 'fight') {
        this.h.state = { kind: 'fighting', distanceM, zone: species.zone, hooked, fish, ...holdFight(beginFight(this.h.catchStyleNow(), fish, this.h.ctx.barGear, this.h.ctx.rng, distanceM, hooked.speciesId, fightEveryMul(this.h.loc.current, this.h.ctx.weatherFx?.()?.id === 'rain', fish.slipAfterMs !== undefined), luckyChargesOf(this.h.player) > 0, planTreasure(this.h.ctx.treasure, hooked.speciesId, this.h.catchStyleNow()), this.h.flags.plainLine), false) };
      } else {
        this.h.state = { kind: 'caught', distanceM, zone: species.zone, hooked, fish, shownMs: 0 };
        this.h.catches.freezeCaught = true;
        devCatch = { hooked, zone: species.zone, perfect: flags.perfect }; // noted after buildUi: Pajkel (companions) must exist to speak
      }
    }
    return devCatch;
  }

  /** The companions as they are when the game opens: dozing at night, in the car after midnight, or doing what a dev flag asks. */
  settleCompanions(flags: DevFlags): void {
    const dbg = flags.debug;
    // Let the companions settle in (at night the dog is already dozing when the game opens).
    for (let t = 0; t < 2000; t += 50) {
      tickCompanions(this.h.companions.state, 50, { fishing: 'idle', night: timeOfDay(this.h.clock.minute) === 'night' });
    }
    // Opening the game between 00:00 and 05:00 finds them already asleep in the car.
    if (inCarWindow(this.h.clock.minute) && !this.h.loc.cave) startInCar(this.h.companions.state);
    if (dbg === 'afk') {
      // Dev-only: jump into the grass play and fast-forward to a fetch in progress. &giveback=1 makes every round end with the stick given back.
      if (flags.giveback) this.h.companions.state.giveBackChance = 1;
      startPlayNow(this.h.companions.state);
      for (let t = 0; t < 1500; t += 50) tickCompanions(this.h.companions.state, 50, { fishing: 'idle', night: false });
    }
    // Dev-only (slice 27): ?debug=bedrest owns the camp and has Bestia asleep curled up in her bed.
    if (dbg === 'bedrest') startNapNow(this.h.companions.state);
    this.h.shore.roundsSeen = this.h.companions.state.roundsDone;
    // Dev-only (slice 26): ?debug=fetchround finishes one fetch round at once (the museum toast for the first stick).
    if (dbg === 'fetchround') this.h.companions.state.roundsDone += 1;
    this.h.pebbles.pebble = null;
    this.h.pebbles.pebbleRings = [];
    this.h.pebbles.stoneDown = null;
    this.h.pebbles.pebbleFrozen = false;
    // Dev-only (slice 26): ?debug=pebbles throws a 4-skip pebble at the start; &pebbleAt=ms stops it at that age (screenshots).
    if (dbg === 'pebbles') {
      this.h.pebbles.throwPebble(4, 0.2, DEBUG_PEBBLE_FROM);
      const at = flags.pebbleAt;
      if (at !== null) {
        for (let t = 0; t < at; t += 16) this.h.pebbles.advancePebble(16);
        this.h.pebbles.pebbleFrozen = true;
      }
    }
  }

  /** Dev-only: ?debug=log|shop|bag|bagfull open the panels with a filled bag (screenshots). */
  setupDebugPanels(dbg: string): void {
    // ?debug=treasure&loot=coins|big|bait|treats|lucky|fossil opens the chest card at once (slice 53).
    if (dbg === 'treasure') {
      const kind = this.h.flags.raw.get('loot') ?? 'coins';
      const loot: Loot = kind === 'bait' ? { kind: 'bait', baitId: 'corn', n: 4 } : kind === 'treats' ? { kind: 'treats', n: 4 } : kind === 'lucky' ? { kind: 'lucky', charges: 5 } : kind === 'fossil' ? { kind: 'fossil', fossilId: 'ammonite' } : kind === 'big' ? { kind: 'coins', coins: 205, big: true } : { kind: 'coins', coins: 45 };
      this.h.catches.openTreasureCard(loot);
      return;
    }
    if (dbg === 'advent') {
      this.h.notices.openBaitBox();
      return;
    }
    if (dbg === 'wardrobe') {
      this.h.notices.openWardrobe();
      return;
    }
    if (dbg === 'sounds') {
      this.h.panel = openSoundBoard(this.h.clock.minute, () => (this.h.panel = null));
      return;
    }
    if (dbg === 'box') {
      this.h.notices.openBaitBox();
      return;
    }
    if (dbg === 'nap') {
      this.h.sleep.openNapCard();
      return;
    }
    if (dbg === 'box') {
      this.h.notices.openBaitBox();
      return;
    }
    if (dbg === 'glasshouse') {
      this.h.glass.openGlasshouse();
      return;
    }
    if (dbg === 'gupgrades') {
      this.h.glass.openGlasshouse(true);
      return;
    }
    if (dbg === 'table' || dbg === 'tableplay') {
      this.h.notices.openTable(dbg === 'tableplay' ? { names: ['Babcia', 'Tata'], rounds: 1, guest: true } : undefined);
      return;
    }
    if (dbg === 'map') {
      this.h.roads.openMap();
      return;
    }
    if (dbg === 'checklist') {
      const mk = (id: string, share: number): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) });
      };
      // At the river the bag holds river fish, two caught at dusk, one while Bestia fetched and one perfectly.
      const river = this.h.loc.id === RIVER_BEND.id;
      const mkRiver = (id: string, share: number, perfect: boolean, minute: number, fetch: boolean): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) }, undefined, perfect, minute, { place: RIVER_BEND.id, fetch });
      };
      // At the quarry the bag holds quarry fish: three by day, one of them cast at a shadow, two in the warm hours, the burbot and the lamprey.
      const quarry = this.h.loc.id === OLD_QUARRY.id;
      const mkQuarry = (id: string, share: number, minute: number, sight: boolean): BagFish => {
        const sp = SPECIES.find((x) => x.id === id)!;
        const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
        return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) }, undefined, false, minute, { place: OLD_QUARRY.id, sight });
      };
      // At the sea the bag holds sea fish caught at four tide states, two herring, a cod and a conger, and a gold (perfect, big) fish from each of the four places.
      const sea = this.h.loc.id === SEA_PIER.id;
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
      const base = this.h.player.coins < 600 ? { ...this.h.player, coins: 600 } : this.h.player;
      const next = { ...base, bag };
      this.h.setPlayer(next);
      this.h.notices.openChecklist();
      return;
    }
    if (dbg === 'quests' || dbg === 'weekly') {
      this.h.notices.openQuests(new URLSearchParams(window.location.search).get('tab') === 'story' ? 'story' : 'quests');
      return;
    }
    if (dbg === 'baits') {
      this.h.panels.openPlayerPanel('bait');
      return;
    }
    if (dbg === 'settings') {
      this.h.panels.openPlayerPanel('settings');
      return;
    }
    if (dbg === 'log') {
      this.h.panels.openPlayerPanel('log', this.h.flags.speciesRaw ?? undefined);
      return;
    }
    if (dbg === 'sticks') {
      this.h.panels.openPlayerPanel('log', undefined, 'sticks');
      return;
    }
    if (dbg === 'fossils') {
      this.h.panels.openPlayerPanel('log', undefined, 'fossils');
      return;
    }
    if (dbg === 'album') this.h.panels.openPlayerPanel('log', undefined, 'album');
    if (dbg === 'recipes') {
      this.h.panels.openPlayerPanel('log', undefined, 'recipes');
      return;
    }
    if (dbg !== 'shop' && dbg !== 'bag' && dbg !== 'bagfull') return;
    const mid = (id: string, share: number): BagFish => {
      const sp = SPECIES.find((x) => x.id === id)!;
      const lengthCm = Math.round(sp.lengthCm[0] + (sp.lengthCm[1] - sp.lengthCm[0]) * share);
      return toBagFish({ speciesId: id, lengthCm, weightG: Math.round(sp.bodyFactor * lengthCm ** 3) });
    };
    const ids = ['roach', 'perch', 'bleak', 'crucian', 'eel', 'bream', 'tench', 'carp', 'pike', 'rudd'];
    const count = Number(this.h.flags.bagn ?? (dbg === 'bag' ? 7 : dbg === 'shop' ? 5 : bagSlotsOf(this.h.player)));
    // ?perfect=1: every second fish in the dev bag was caught perfectly (silver / gold / medal pictures in the rows).
    const perfectBag = this.h.flags.perfect;
    this.h.setPlayer({ ...this.h.player, bag: ids.slice(0, count).map((id, i) => ({ ...mid(id, 0.2 + ((i * 37) % 70) / 100), ...(perfectBag && i % 2 === 1 ? { perfect: true as const } : {}) })) });
    if (dbg === 'bagfull') this.h.catches.askBagFull(mid('catfish', 0.5));
    else this.h.panels.openPlayerPanel(dbg);
  }
}
