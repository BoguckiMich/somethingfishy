import { describe, expect, it } from 'vitest';
import { normalizeAlbum } from './album';
import { checklistFor } from './data/checklist';
import { COUNTED_SPECIES, speciesById, SPECIES } from './data/fish';
import { ALL_LOCATIONS, FROZEN_POND, isSidePlace, locationById, LOCATIONS } from './data/locations';
import { FROSTJAW, ICE_DRILL_COST, ICE_FISH, ICE_HOLES, ICE_TUNING as T, POND_ID } from './data/ice';
import { STARTER_BAR_GEAR } from './data/barGear';
import { RODS } from './data/rods';
import { bitesNow, masteryGain, speciesAtPlace, speciesCaught, wherePlaces, whereWhen } from './fishLog';
import { INITIAL_STATE, step, type FishingState, type SessionContext } from './fishingSession';
import { frostjawCanBite, newJig, pressJig, releaseJig, rollIceSpecies, tickJig, type JigState } from './iceFishing';
import { fittingSlots } from './checklist/checklist';
import { newPlayer, toBagFish, type PlayerState } from './inventory';
import { chainLocation, furthestPlace, locationOf, normalizePlace } from './place';
import { buyIceDrill, POND_SEEN, pondStatus, wakeFromPond } from './pond';
import { questsOf, retargetQuests, syncQuests } from './quests/quests';
import { seededRng } from './random';
import { boardShows } from './rare';
import { normalizeSave } from './save';

const WINTER = '2026-12-23';
const SUMMER = '2027-07-01';
const atPond = (p: PlayerState = newPlayer()): PlayerState => ({ ...p, place: POND_ID, iceDrill: true });

describe('the pond is a side place', () => {
  it('is not in the story chain', () => {
    expect(LOCATIONS.map((l) => l.id)).not.toContain(POND_ID);
    expect(ALL_LOCATIONS.map((l) => l.id)).toContain(POND_ID);
    expect(isSidePlace(POND_ID)).toBe(true);
    expect(locationById(POND_ID)).toBe(FROZEN_POND);
    expect(normalizePlace(POND_ID)).toBe(POND_ID);
    expect(locationOf(atPond()).id).toBe(POND_ID);
    expect(chainLocation(POND_ID).id).toBe('quiet-lake');
    expect(checklistFor(FROZEN_POND.checklistId ?? 'quiet-lake').id).toBe('quiet-lake');
  });

  it('pays the daily quests as before: standing on it is not progress along the road', () => {
    expect(furthestPlace(atPond())).toBe(furthestPlace(newPlayer()));
  });

  it("never asks for the pond's own fish, nor swaps the day's quests for the pond's", () => {
    for (let day = 1; day <= 60; day++) {
      const today = `2027-01-${String((day % 28) + 1).padStart(2, '0')}`;
      const p = syncQuests(atPond(), today).player;
      for (const q of questsOf(p).list) {
        const json = JSON.stringify(q);
        expect(json).not.toContain('frostjaw');
        expect(json).not.toContain(POND_ID);
      }
      expect(retargetQuests(p)).toBe(p);
    }
  });

  it('lands in the bag marked as a pond fish, which no story checklist takes', () => {
    const caught = toBagFish({ speciesId: 'perch', lengthCm: 30, weightG: 400 }, undefined, false, 600, { place: POND_ID, fetch: false, sight: false });
    expect(caught.ice).toBe(true);
    for (const l of LOCATIONS) {
      if (!l.checklistId) continue;
      expect(fittingSlots(newPlayer(), caught, l.checklistId)).toEqual([]);
    }
    expect(fittingSlots(newPlayer(), { ...caught, ice: undefined }, 'quiet-lake').length).toBeGreaterThan(0);
    const saved = normalizeSave({ version: 1, player: { ...newPlayer(), bag: [caught] }, clock: { day: 1, minute: 600 } }).player.bag[0];
    expect(saved.ice).toBe(true);
  });

  it('does not count toward "all fish" or any mastery-page reward', () => {
    expect(COUNTED_SPECIES).toHaveLength(SPECIES.filter((s) => !s.side).length);
    expect(COUNTED_SPECIES.map((s) => s.id)).not.toContain('frostjaw');
    const log = { frostjaw: { count: 1, bestLengthCm: 150, bestWeightG: 30000 }, perch: { count: 1, bestLengthCm: 20, bestWeightG: 100 } };
    expect(speciesCaught(log)).toBe(1);
    expect(speciesAtPlace(POND_ID).map((s) => s.id).sort()).toEqual(['burbot', 'frostjaw', 'perch', 'ruffe', 'vendace', 'whitefish']);
    for (const l of LOCATIONS) expect(speciesAtPlace(l.id).map((s) => s.id)).not.toContain('frostjaw');
    const species = speciesById('frostjaw')!;
    expect(wherePlaces(species)).toBe('Frozen pond');
    expect(whereWhen(species)).toContain('Frozen pond');
    expect(masteryGain(log, { ...log, frostjaw: { count: 2, bestLengthCm: 150, bestWeightG: 30000 } }, 'frostjaw').pages).toEqual([]);
  });

  it('shows its trophy board only once the Frostjaw is caught', () => {
    expect(boardShows({}, POND_ID, {})).toBe(false);
    expect(boardShows({}, POND_ID, { frostjaw: 1 })).toBe(true);
    expect(boardShows({}, 'quiet-lake', { frostjaw: 1 })).toBe(false);
  });

  it('bites now by the depth tables', () => {
    expect(bitesNow(speciesById('burbot')!, { placeId: POND_ID, minute: 22 * 60, reachM: 40 })).toBe(true);
    expect(bitesNow(speciesById('roach')!, { placeId: POND_ID, minute: 22 * 60, reachM: 40 })).toBe(false);
  });
});

describe('season, drill and waking', () => {
  const unlocked: PlayerState = { ...newPlayer(), place: 'river-bend' };

  it('is hidden before the River bend, needs the drill, then opens in winter only', () => {
    expect(pondStatus(newPlayer(), WINTER)).toBe('hidden');
    expect(pondStatus(unlocked, WINTER)).toBe('needDrill');
    expect(pondStatus({ ...unlocked, iceDrill: true }, WINTER)).toBe('open');
    expect(pondStatus({ ...unlocked, iceDrill: true }, '2027-02-28')).toBe('open');
    expect(pondStatus({ ...unlocked, iceDrill: true }, '2027-03-01')).toBe('thawed');
    expect(pondStatus(unlocked, SUMMER)).toBe('hidden');
    expect(pondStatus({ ...unlocked, seen: [POND_SEEN] }, SUMMER)).toBe('thawed');
  });

  it('sells the drill once', () => {
    expect(buyIceDrill({ ...unlocked, coins: ICE_DRILL_COST - 1 }).ok).toBe(false);
    const bought = buyIceDrill({ ...unlocked, coins: ICE_DRILL_COST + 5 });
    expect(bought.ok && bought.state.coins).toBe(5);
    expect(buyIceDrill(bought.state).ok).toBe(false);
  });

  it('wakes her at Quiet Lake with everything intact once winter is over', () => {
    const p = atPond({ ...newPlayer(), coins: 77 });
    expect(wakeFromPond(p, WINTER)).toBeNull();
    const woke = wakeFromPond(p, SUMMER)!;
    expect(locationOf(woke).id).toBe('quiet-lake');
    expect(woke.coins).toBe(77);
    expect(woke.iceDrill).toBe(true);
    expect(woke.seen).toContain(POND_SEEN);
    expect(wakeFromPond(newPlayer(), SUMMER)).toBeNull();
  });

  it('saves and validates the new field; old saves load', () => {
    const load = (player: object) => normalizeSave({ version: 1, player, clock: { day: 1, minute: 600 } }).player;
    expect(load({ ...newPlayer() }).iceDrill).toBeUndefined();
    expect(load({ ...newPlayer(), iceDrill: true, place: POND_ID }).iceDrill).toBe(true);
    expect(load({ ...newPlayer(), iceDrill: true, place: POND_ID }).place).toBe(POND_ID);
    expect(load({ ...newPlayer(), iceDrill: 'yes' }).iceDrill).toBeUndefined();
    expect(load({ ...newPlayer(), seen: [POND_SEEN, 'pondJig'] }).seen).toEqual([POND_SEEN, 'pondJig']);
  });

  it('keeps photos taken on the pond', () => {
    const photo = { species: 'frostjaw', cm: 150, date: WINTER, place: POND_ID, minute: 1200, weather: 'fog', caption: 0 };
    expect(normalizeAlbum([photo])[0]?.place).toBe(POND_ID);
  });
});

/** Runs a jig to its bite with a scripted thumb. */
function jigUntilBite(j: JigState, everyMs: number | null): number {
  for (let ms = 16; ms < 60_000; ms += 16) {
    if (everyMs !== null && ms % everyMs < 16) j = releaseJig(pressJig(j));
    const t = tickJig(j, 16);
    j = t.jig;
    if (t.bite) return ms;
  }
  return Infinity;
}

describe('the ice jig', () => {
  const idleLine = (): JigState => releaseJig(newJig(0, seededRng(3)));

  it('lets the line down while held and stops on release; a tap does not move it', () => {
    let j = newJig(1, seededRng(1));
    j = tickJig(j, T.tapMs - 1).jig;
    expect(j.depth).toBe(0);
    for (let i = 0; i < 100; i++) j = tickJig(j, 16).jig;
    expect(j.depth).toBeGreaterThan(0.5);
    const at = j.depth;
    j = tickJig(releaseJig(j), 500).jig;
    expect(j.depth).toBe(at);
    j = pressJig(j);
    for (let i = 0; i < 200; i++) j = tickJig(j, 100).jig;
    expect(j.depth).toBe(1);
  });

  it('counts the press that chose the hole, and a cancelled touch, as no jig', () => {
    expect(releaseJig(newJig(0, seededRng(1))).interest).toBe(0);
    expect(releaseJig(pressJig(idleLine()), true).interest).toBe(0);
  });

  it('rewards gentle taps and scares the fish with frantic ones', () => {
    const still = jigUntilBite(idleLine(), null);
    const gentle = jigUntilBite(idleLine(), 900);
    const frantic = jigUntilBite(idleLine(), 200);
    expect(still).toBeLessThan(Infinity);
    expect(gentle).toBeLessThan(still);
    expect(frantic).toBeGreaterThan(still);
  });

  it('picks fish by depth, and the Frostjaw only by its own rule', () => {
    const at = (depth: number, interest = 1) => ({ depth, interest });
    expect(frostjawCanBite(at(0.5), 'night')).toBe(true);
    expect(frostjawCanBite(at(0.5), 'day')).toBe(false);
    expect(frostjawCanBite(at(0.9), 'night')).toBe(false);
    expect(frostjawCanBite(at(0.5, 0.1), 'night')).toBe(false);
    const seen = new Set<string>();
    const rng = seededRng(9);
    for (let i = 0; i < 2000; i++) seen.add(rollIceSpecies(at(0.5), 'night', rng));
    expect(seen).toContain('frostjaw');
    for (const id of seen) expect(id === 'frostjaw' || ICE_FISH.middle.some((f) => f.id === id), id).toBe(true);
    for (let i = 0; i < 500; i++) expect(rollIceSpecies(at(0.1), 'day', rng)).not.toBe('frostjaw');
  });
});

describe('the session on the ice', () => {
  const ctx = (): SessionContext => ({ location: FROZEN_POND, rod: RODS[2], barGear: STARTER_BAR_GEAR, rng: seededRng(5), timeOfDay: () => 'day' });

  it('does nothing without a hole, drops the line into one, and never reels on a tap', () => {
    const c = ctx();
    expect(step(INITIAL_STATE, { type: 'press' }, c).state).toBe(INITIAL_STATE);
    const down = step(INITIAL_STATE, { type: 'press', hole: 2 }, c);
    expect(down.state.kind).toBe('jigging');
    expect(down.events.map((e) => e.type)).toEqual(['cast']);
    let s: FishingState = step(down.state, { type: 'release' }, c).state;
    for (let i = 0; i < 20; i++) {
      s = step(s, { type: 'press' }, c).state;
      s = step(s, { type: 'release' }, c).state;
      s = step(s, { type: 'tick', dtMs: 100 }, c).state;
      expect(s.kind).toBe('jigging');
    }
    expect(s.kind === 'jigging' && s.distanceM).toBe(ICE_HOLES[2].distanceM);
    const up = step(s, { type: 'reel' }, c).state;
    expect(up.kind).toBe('retrieving');
    expect(step(up, { type: 'retrieved' }, c).state.kind).toBe('idle');
  });

  it('bites on its own, hooks with a tap and fights in either style', () => {
    for (const catchStyle of ['classic', 'line'] as const) {
      const c = { ...ctx(), catchStyle: () => catchStyle };
      let s = step(INITIAL_STATE, { type: 'press', hole: 0 }, c).state;
      s = step(s, { type: 'release' }, c).state;
      for (let i = 0; i < 4000 && s.kind === 'jigging'; i++) s = step(s, { type: 'tick', dtMs: 16 }, c).state;
      expect(s.kind).toBe('bite');
      expect(step(s, { type: 'press' }, c).state.kind).toBe('fighting');
    }
  });

  it('honours a forced species', () => {
    const c = { ...ctx(), speciesOverride: FROSTJAW.speciesId };
    let s = step(INITIAL_STATE, { type: 'press', hole: 0 }, c).state;
    for (let i = 0; i < 4000 && s.kind === 'jigging'; i++) s = step(s, { type: 'tick', dtMs: 16 }, c).state;
    expect(s.kind === 'bite' && s.hooked.speciesId).toBe('frostjaw');
  });
});
