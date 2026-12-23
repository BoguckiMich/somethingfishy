import { FIRSTBORN } from '../../core/data/cave';
import { inWinter, isChristmasEve } from '../../core/christmas/season';
import { fittingSlots } from '../../core/checklist/checklist';
import { epilogueDue, recordQuarryCatch, ferrymanBeatDue, ironjawBeatDue, otherAnglerBeatDue, paleBeatDue, recordRiverCatch, recordSeaCatch, storyOf, withFlag } from '../../core/story/story';
import { applyCatchToPlayer } from '../../core/quests/quests';
import { applyWeeklyCatch } from '../../core/quests/weekly';
import { type ZoneId, zoneAt } from '../../core/location';
import { isSeen, markSeen as markHintSeen } from '../../core/tips';
import { timeOfDay } from '../../core/clock';
import { isTrophy, isUnique, speciesById } from '../../core/data/fish';
import { RARE_TUNING, TROPHY_TEXT } from '../../core/data/rare';
import { addTrophy } from '../../core/rare';
import { FERRYMAN, IRONJAW, OTHER_ANGLER, PALE_ONE } from '../../core/data/legendary';
import { slipsAway } from '../../core/legendary';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER, locationById } from '../../core/data/locations';
import type { TideState } from '../../core/tide';
import type { HookedFish } from '../../core/fish';
import { addCatch, releasePending, toBagFish, type BagFish } from '../../core/inventory';
import { FIGHT_TUNING } from '../../core/fishingSession';
import { tr, trList, tx } from '../../i18n';
import { cheapestSwappable, swapForCheapestOrdinary } from '../../core/keepers';
import { showBagFullCard } from '../../ui/bagFullCard';
import { showBagWarnCard } from '../../ui/bagWarnCard';
import { ackBagWarning, bagSlotsOf, newBagWarning, nextBag, shouldWarnAtCast, syncBagWarning, type BagWarning } from '../../core/bags';
import { showOffGuardMs } from '../../core/showOffGuard';
import { addPhoto, isAutoPhoto, takePhoto } from '../../core/album';
import { masteryGain, recordCatch, type CatchOutcome } from '../../core/fishLog';
import { FROSTJAW } from '../../core/data/ice';
import { companionEvent, trophyCheer, isInCar, pickLine } from '../companions/behaviour';
import { GOLD_LINES, MEDAL_LINES, RECORD_LINES } from '../../core/data/pajkelLines';
import { chestsOf, type Loot } from '../../core/treasure';
import { TREASURE_SEEN_ID } from '../../core/data/treasure';
import { showTreasureCard } from '../../ui/treasureCard';
import { isGoldOrBetter, tierFor as catchTierFor, type Tier } from '../../core/data/stars';
import { enqueueToast } from '../../core/toastQueue';
import type { LakeScene } from '../LakeScene';

/** The show-off of a first-of-its-kind catch stays up longer (tap works after the usual guard). */
const NEW_SPECIES_SHOW_OFF_MS = 8000;

/** What this part reads and calls on the lake scene. */
type Host = Pick<
  LakeScene,
  | 'card' | 'chapters' | 'chat' | 'clock' | 'companions' | 'ctx' | 'derby' | 'fotdId' | 'hud' | 'lateLine' | 'loc' | 'panel' | 'panels' | 'place'
  | 'player' | 'roads' | 'setPlayer' | 'state' | 'swallowUp' | 'talk' | 'today' | 'weather'
>;

/** What happens to a fish she landed: the log, the quests, the photo, the bag and its full-bag cards. */
export class CatchFlow {
  /** What the last catch did on the trophy board: not a trophy, first, bigger than the mounted one, or no bigger. */
  catchTrophy: 'none' | 'first' | 'better' | 'same' = 'none';
  /** A chest grabbed in the fight was opened (the loot is already in the pocket); its card waits for the catch screen to be over (slice 53). */
  chestLoot: Loot | null = null;
  /** Dev-only ?debug=caught: the show-off never times out or gets dismissed. */
  freezeCaught = false;
  /** What the current show-off means for the log (set on fishCaught, shown on the catch screen). */
  catchOutcome: CatchOutcome = { kind: 'normal' };
  /** The star of the current catch (slice 19) and whether it was today's fish. */
  /** The tier of the catch on show (stars or a medal), already raised by a perfect catch (slice 23f). */
  catchStar: Tier = 'none';
  /** The fish never left the green zone (slice 23f); a perfect catch is also stored on the bag fish. */
  catchPerfect = false;
  /** Bestia was playing fetch when the fish was landed (the river checklist's stick slot, slice 25e). */
  private catchFetch = false;
  catchFotd = false;
  /** The caught fish fits an open checklist slot and has room in the bag (slice 20). */
  catchFits = false;
  /** The game minute the catch was noted at (the bag entry and the checklist check use this one, not the clock seconds later). */
  private catchMinute = 0;
  catchPhoto: 'none' | 'taken' | 'auto' | 'full' = 'none';
  /** The last catch was a sight catch (a cast that showed the bait to a shadow, slice 35c): 35d's checklist and 35e's Glass pike read it. */
  catchSight = false;
  /** The full-bag warning at the cast (slice 36): whether she already chose "Fish anyway" in this full episode. Never saved. */
  bagWarn: BagWarning = newBagWarning('quiet-lake');

  constructor(private readonly h: Host) {}

  /** Where and how the fish in hand was caught, for the river checklist's story slots (slice 25e). */
  private catchCtx(): { place: string; fetch: boolean; sight: boolean; tide?: TideState } {
    const tide = this.h.place.tide();
    return { place: this.h.loc.id, fetch: this.catchFetch, sight: this.catchSight, ...(tide ? { tide: tide.state } : {}) };
  }

  /**
   * A won fight goes in the log before the bag decision. A new species gets the longer show-off;
   * a new species or record makes the companions react bigger.
   */
  noteCatch(hooked: HookedFish, zone: ZoneId, celebrate: boolean, perfect = false, distanceM?: number, lure = false): void {
    const logBefore = this.h.player.log;
    const r = recordCatch(logBefore, hooked, perfect);
    const species = speciesById(hooked.speciesId);
    this.catchPerfect = perfect;
    this.catchMinute = this.h.clock.minute;
    this.catchFetch = this.h.companions.state.mode === 'play';
    this.catchStar = species ? catchTierFor(species, hooked.lengthCm, perfect) : 'none';
    this.catchFotd = hooked.speciesId === this.h.fotdId();
    this.catchFits = !slipsAway(hooked.speciesId) && !isTrophy(species) && this.h.player.bag.length < bagSlotsOf(this.h.player) && this.h.loc.checklistId !== null && fittingSlots(this.h.player, toBagFish(hooked, undefined, perfect, this.catchMinute, this.catchCtx()), this.h.loc.checklistId).length > 0;
    // The catch also moves today's quests (the game clock gives the time of day, the log the record). Not underground (slice 61).
    const q = this.h.loc.cave ? { player: { ...this.h.player, log: r.log } } : applyCatchToPlayer({ ...this.h.player, log: r.log }, {
      speciesId: hooked.speciesId,
      zone,
      timeOfDay: timeOfDay(this.h.clock.minute),
      isRecord: r.outcome.kind === 'newRecord',
      lure,
    });
    // ...and the weekly quest (slice 33).
    const wk = this.h.loc.cave ? { player: q.player, completed: false } : applyWeeklyCatch(q.player, { speciesId: hooked.speciesId, timeOfDay: timeOfDay(this.h.clock.minute), isRecord: r.outcome.kind === 'newRecord', gold: isGoldOrBetter(this.catchStar), placeId: this.h.loc.id, lure });
    if (wk.completed) this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, tx('Weekly quest done! Claim it on the board'));
    q.player = wk.player;
    this.h.setPlayer(zone === 'deep' && this.h.loc.id === QUIET_LAKE.id ? withFlag(q.player, 'deep') : this.h.loc.id === RIVER_BEND.id ? recordRiverCatch(q.player, distanceM === undefined ? 'riffle' : zoneAt(this.h.loc, distanceM).id) : this.h.loc.id === OLD_QUARRY.id ? recordQuarryCatch(q.player) : this.h.loc.id === SEA_PIER.id ? recordSeaCatch(q.player) : q.player);
    this.h.derby.caught(hooked); // the weekend derby (slice 62b)
    this.catchOutcome = r.outcome;
    this.catchPhoto = 'none';
    this.h.card.photoBtn.reset();
    // A rare trophy (slice 23d) goes on the board, not in the bag; its first catch gets the longest show-off and a special cheer.
    let trophyFirst = false;
    this.catchTrophy = 'none';
    if (isTrophy(species)) {
      const t = addTrophy(this.h.player.trophies, hooked, this.h.today, perfect);
      if (t.changed) this.h.setPlayer({ ...this.h.player, trophies: t.trophies });
      this.catchTrophy = t.first ? 'first' : t.improved ? 'better' : 'same';
      trophyFirst = t.first;
    }
    // A trophy, a legendary or a gold star goes in the album by itself (slice 58).
    if (isAutoPhoto(hooked.speciesId, this.catchStar)) this.keepPhoto(hooked, true);
    const showOffMs = slipsAway(hooked.speciesId) ? PALE_ONE.showOffMs : trophyFirst ? RARE_TUNING.showOffMs : r.outcome.kind === 'newSpecies' ? NEW_SPECIES_SHOW_OFF_MS : undefined;
    this.h.ctx = { ...this.h.ctx, showOffMs, showOffGuardMs: showOffGuardMs({ outcome: r.outcome.kind, tier: this.catchStar, unique: isUnique(species) }) };
    if (celebrate && r.outcome.kind !== 'normal') companionEvent(this.h.companions.state, 'fishCaught', true);
    // The Ironjaw is too heavy for Alex alone: Pajkel cheers and Bestia spins on the first one (slice 35e).
    if ((hooked.speciesId === IRONJAW.speciesId || hooked.speciesId === OTHER_ANGLER.speciesId) && r.outcome.kind === 'newSpecies') trophyCheer(this.h.companions.state);
    if (trophyFirst) {
      trophyCheer(this.h.companions.state);
      const line = TROPHY_TEXT.pajkelFirst[hooked.speciesId];
      if (line && this.h.companions.state.mode !== 'bed') this.sayAfterShowOff(line);
    }
    // Pajkel praises a record out loud (slice 15a). The dev catch (celebrate = false) speaks too, so ?debug=caught&log=all shows it.
    // Not while he is off to bed or asleep in the car: then the car only puffs a sleepy Zzz.
    const medal = this.catchStar === 'medal';
    const gold = isGoldOrBetter(this.catchStar) && r.outcome.kind === 'normal';
    if (medal || isGoldOrBetter(this.catchStar)) this.h.chat.notePraise(this.h.clock); // his chat may praise it for the next 2 game minutes
    if ((r.outcome.kind === 'newRecord' || gold || medal) && !trophyFirst) {
      const c = this.h.companions.state;
      if (c.mode !== 'bed') this.sayAfterShowOff(pickLine(medal ? MEDAL_LINES : gold ? GOLD_LINES : RECORD_LINES));
      else if (isInCar(c)) this.h.roads.spawnZzz(true);
    }
    // The catch that masters a species (gold + 25 catches), or a whole page, gets a warm line; it wins over the record and gold lines.
    const gain = masteryGain(logBefore, r.log, hooked.speciesId);
    if (gain.species && species && this.h.talk.pajCanSpeak()) {
      const page = gain.pages[0];
      this.sayAfterShowOff(page ? pickLine(trList('pajkel.masteredPage', { place: locationById(page).name })) : pickLine(trList('pajkel.masteredFish', { fish: species.name })));
    }
    // Christmas Eve's fish of the day is the carp: Pajkel's Wigilia line (slice 48).
    if (isChristmasEve(this.h.today) && hooked.speciesId === 'carp' && this.catchFotd && this.h.companions.state.mode !== 'bed') this.sayAfterShowOff(tr('xmas.eveCatch'));
  }

  /** A Polaroid of the fish in hand goes in the album (slice 58). One per catch; a full album of protected photos keeps them all. */
  keepPhoto(hooked: HookedFish, auto: boolean): void {
    if (this.catchPhoto !== 'none') return;
    const photo = takePhoto({ species: hooked.speciesId, cm: hooked.lengthCm, tier: this.catchStar, date: this.h.today, place: this.h.loc.id, minute: this.catchMinute, weather: this.h.weather.weatherId() ?? 'sunny', snow: inWinter(this.h.today) && !this.h.loc.cave, auto }, Math.random);
    const r = addPhoto(this.h.player.album ?? [], photo);
    if (!r.added) {
      this.catchPhoto = 'full';
      this.h.hud.pendingToasts = enqueueToast(this.h.hud.pendingToasts, tr('album.fullToast'));
      return;
    }
    this.catchPhoto = auto ? 'auto' : 'taken';
    this.h.setPlayer({ ...this.h.player, album: r.album });
  }

  /** The button is live once the show-off ignores no more taps, so the thumb that ended the fight never presses it. */
  photoButtonOn(): boolean {
    return this.h.state.kind === 'caught' && (this.freezeCaught || this.h.state.shownMs >= (this.h.ctx.showOffGuardMs ?? FIGHT_TUNING.showOffGuardMs));
  }

  /** Pajkel's line after a catch waits until the show-off card is gone: his bubble would cover Alex holding the fish up. */
  sayAfterShowOff(text: string): void {
    this.h.lateLine = text;
  }

  stowCatch(hooked: HookedFish): void {
    // A legendary is a trophy: no bag slot (so the bag-full card never shows), no coins. It was logged already.
    if (slipsAway(hooked.speciesId)) {
      this.h.hud.slipNoteAge = 0;
      if (hooked.speciesId === FIRSTBORN.speciesId) {
        if (!isSeen(this.h.player.seen, 'firstbornCard')) this.h.chapters.queueCard('firstborn');
      } else if (hooked.speciesId === FROSTJAW.speciesId) {
        // The pond's has no story card of its own.
      } else if (hooked.speciesId === FERRYMAN.speciesId) {
        if (ferrymanBeatDue(storyOf(this.h.player))) this.h.chapters.queueCard('ferryman');
      } else if (hooked.speciesId === IRONJAW.speciesId) {
        if (ironjawBeatDue(storyOf(this.h.player))) this.h.chapters.queueCard('ironjaw');
      } else if (hooked.speciesId === OTHER_ANGLER.speciesId) {
        if (otherAnglerBeatDue(storyOf(this.h.player))) this.h.chapters.queueCard('otherAngler');
      } else {
        if (paleBeatDue(storyOf(this.h.player))) this.h.chapters.queueCard('pale');
        // After the finale the next Pale One catch also shows E1's card (slice 51f).
        if (epilogueDue(storyOf(this.h.player))) this.h.chapters.queueCard('epilogue');
      }
      return;
    }
    // A trophy goes straight to the board (it was put there when it was caught): no bag slot, no coins.
    if (isTrophy(speciesById(hooked.speciesId))) {
      if (this.catchTrophy === 'better') this.h.hud.showToast(tx('A bigger one for the board!'));
      else if (this.catchTrophy === 'same') this.h.hud.showToast(TROPHY_TEXT.backInLake);
      return;
    }
    const r = addCatch(this.h.player, hooked, this.h.fotdId(), this.catchPerfect, this.catchMinute, this.catchCtx());
    if (r.result === 'added') {
      this.h.setPlayer(r.state);
      this.h.hud.showToast(tx('{0} goes in the bag', speciesById(hooked.speciesId)?.name ?? tx('Fish')));
      return;
    }
    this.askBagFull(r.fish);
  }

  /**
   * A press to cast with a full bag (slice 36): idle and the warning not yet acknowledged in this full episode shows a small card instead of
   * charging. Returns true when it did (the press goes no further). "Fish anyway" makes the next press cast; "Sell at the shop" opens the shop on its sell list.
   */
  warnFullBag(): boolean {
    if (this.h.state.kind !== 'idle' || this.h.panel) return false;
    this.bagWarn = syncBagWarning(this.bagWarn, this.h.player, this.h.loc.id);
    if (!shouldWarnAtCast(this.bagWarn, this.h.player, this.h.loc.id)) return false;
    this.h.swallowUp = false;
    const placeId = this.h.loc.id;
    this.h.panel = showBagWarnCard(
      () => this.h.panels.openPlayerPanel('shop', undefined, undefined, 'sell'),
      () => {
        this.bagWarn = ackBagWarning(placeId);
      },
      () => (this.h.panel = null),
    );
    // Pajkel mentions the bigger bag once, the first time the card shows and the next one is affordable.
    const next = nextBag(this.h.player);
    if (next && this.h.player.coins >= next.price && !isSeen(this.h.player.seen, 'bagLine') && this.h.talk.pajCanSpeak() && this.h.companions.state.bubble === null) {
      this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, 'bagLine') });
      this.h.companions.say(tr('pajkel.bagLine'));
    }
    return true;
  }

  askBagFull(fish: BagFish): void {
    const swap = cheapestSwappable(this.h.player, this.h.loc.checklistId);
    const cheapest = this.h.player.bag[swap.index];
    this.h.swallowUp = false;
    this.h.panel = showBagFullCard(
      fish,
      cheapest,
      () => {
        this.h.setPlayer(releasePending(this.h.player));
        this.h.panel = null;
        this.h.hud.showToast(tr('common.releasedBack'));
      },
      () => {
        this.h.setPlayer(swapForCheapestOrdinary(this.h.player, fish, this.h.loc.checklistId).state);
        this.h.panel = null;
        this.h.hud.showToast(tx('Swapped'));
      },
      swap.keeper,
    );
  }

  /** The "Treasure!" card (slice 53); Pajkel's line the first time she ever finds a chest. */
  openTreasureCard(loot: Loot): void {
    this.h.panel = showTreasureCard(loot, chestsOf(this.h.player), () => {
      this.h.panel = null;
      this.h.chapters.storyLineMs = Math.max(this.h.chapters.storyLineMs, 1000);
      if (!isSeen(this.h.player.seen, TREASURE_SEEN_ID)) {
        this.h.setPlayer({ ...this.h.player, seen: markHintSeen(this.h.player.seen, TREASURE_SEEN_ID) });
        if (this.h.talk.pajCanSpeak()) this.h.companions.say(tr('treasure.pajkelFirst'));
      }
    });
  }
}
