import { describe, expect, it } from 'vitest';
import { SEA_SLOT_IDS, slotsFor, trophyBoardKey } from '../art/trophyBoardArt';
import { timeOfDay } from './clock';
import { speciesById } from './data/fish';
import { LANTERN_WINDOW, OTHER_ANGLER } from './data/legendary';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND, SEA_PIER } from './data/locations';
import { LAKE_ID, PAJKEL_HINT_FISH, QUARRY_ID, RARE_RULES, RIVER_ID, SEA_ID, TROPHY_TEXT, trophyIdsAt } from './data/rare';
import { SIGNATURE_MOVES, SIGNATURE_TUNING, SPECIES_LINE_TUNING } from './data/lineFight';
import { RODS } from './data/rods';
import { lureById } from './data/spinning';
import { OTHER_ANGLER_BEAT } from './data/story';
import { weatherEffects } from './daily/weather';
import { lanternLook, lanternWindowOpen } from './eerie';
import { whereWhen } from './fishLog';
import { anglerCanSpawn, inAnglerWindow, rollLegendary, slipsAway } from './legendary';
import { newLineFight, tickLineFight } from './lineFight';
import { fightProfile } from './fish';
import { seededRng } from './random';
import { addTrophy, boardIds, boardShows, BOARD_LEGENDARY, fullBoard, normalizeTrophies, rareCanSpawn, rollRare, SPADE_HINT_TAIL, trophyWindowNow, unknownHints, type RareCast } from './rare';
import { markOtherAnglerSeen, newStory, normalizeStory, otherAnglerBeatDue, journalEntries, storyIsEmpty } from './story/story';
import { followCandidates, newSpin, rollFollower } from './spinning';

const hm = (h: number, m = 0) => h * 60 + m;

const HARBOUR: RareCast = { placeId: SEA_ID, bandId: 'open', zone: 'deep', distanceM: 33, minute: hm(23), weather: 'fog', baitId: 'strip', tide: 'high' };
const KING: RareCast = { placeId: SEA_ID, bandId: 'surf', zone: 'shallow', distanceM: 6, minute: hm(10), weather: 'windy', tide: 'rising', lure: true };
const FLAT: RareCast = { placeId: SEA_ID, bandId: 'surf', zone: 'shallow', distanceM: 6, minute: hm(12), weather: 'sunny', baitId: 'lugworm', tide: 'low' };

describe('The Harbourmaster: night + fog + open sea + fish strip', () => {
  it('bites when every condition holds, at any tide', () => {
    expect(rareCanSpawn('harbourmaster', HARBOUR)).toBe(true);
    for (const tide of ['rising', 'high', 'falling', 'low'] as const) expect(rareCanSpawn('harbourmaster', { ...HARBOUR, tide }), tide).toBe(true);
  });
  it('needs each one', () => {
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, weather: 'rain' })).toBe(false);
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, weather: undefined })).toBe(false);
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, minute: hm(12) })).toBe(false);
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, minute: hm(19) })).toBe(false); // dusk
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, bandId: 'posts' })).toBe(false);
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, baitId: 'worm' })).toBe(false);
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, baitId: undefined })).toBe(false);
    expect(rareCanSpawn('harbourmaster', { ...HARBOUR, placeId: QUARRY_ID })).toBe(false);
  });
});

describe('Silver King: windy + rising tide + the surf + a spinning lure', () => {
  it('bites when every condition holds', () => expect(rareCanSpawn('silverKing', KING)).toBe(true));
  it('needs each one, and a float never rolls it', () => {
    expect(rareCanSpawn('silverKing', { ...KING, tide: 'high' })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, tide: 'falling' })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, tide: 'low' })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, tide: undefined })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, weather: 'sunny' })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, bandId: 'posts' })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, lure: false })).toBe(false);
    expect(rareCanSpawn('silverKing', { ...KING, lure: undefined })).toBe(false);
    // And a lure cast never meets a bait-only trophy.
    expect(rareCanSpawn('oldFlat', { ...FLAT, lure: true })).toBe(false);
  });
  it('any hour: dawn, day, dusk and night', () => {
    for (const h of [2, 6, 12, 19, 23]) expect(rareCanSpawn('silverKing', { ...KING, minute: hm(h) }), `hour ${h}`).toBe(true);
  });
});

describe('Old Flat: low tide + day + the surf + lugworm', () => {
  it('bites when every condition holds, in any weather', () => {
    expect(rareCanSpawn('oldFlat', FLAT)).toBe(true);
    for (const weather of ['sunny', 'overcast', 'rain', 'windy', 'fog'] as const) expect(rareCanSpawn('oldFlat', { ...FLAT, weather }), weather).toBe(true);
    expect(rareCanSpawn('oldFlat', { ...FLAT, weather: undefined })).toBe(false); // no weather known, no rare fish
  });
  it('needs each one', () => {
    for (const tide of ['rising', 'high', 'falling'] as const) expect(rareCanSpawn('oldFlat', { ...FLAT, tide }), tide).toBe(false);
    expect(rareCanSpawn('oldFlat', { ...FLAT, tide: undefined })).toBe(false);
    expect(rareCanSpawn('oldFlat', { ...FLAT, minute: hm(23) })).toBe(false);
    expect(rareCanSpawn('oldFlat', { ...FLAT, minute: hm(6) })).toBe(false); // dawn
    expect(rareCanSpawn('oldFlat', { ...FLAT, bandId: 'posts' })).toBe(false);
    expect(rareCanSpawn('oldFlat', { ...FLAT, baitId: 'worm' })).toBe(false);
    expect(rareCanSpawn('oldFlat', { ...FLAT, baitId: 'strip' })).toBe(false);
    expect(timeOfDay(hm(12))).toBe('day');
  });
});

describe('place gating and the roll', () => {
  it('the sea trophies are the sea\'s only; the other places\' trophies never bite at the sea', () => {
    expect(trophyIdsAt(SEA_ID)).toEqual(['harbourmaster', 'silverKing', 'oldFlat']);
    expect(trophyIdsAt(LAKE_ID)).toEqual(['goldenTench', 'mossback', 'silverGhost']);
    for (const id of trophyIdsAt(SEA_ID)) for (const place of [LAKE_ID, RIVER_ID, QUARRY_ID]) for (const cast of [HARBOUR, KING, FLAT]) expect(rareCanSpawn(id, { ...cast, placeId: place }), `${id} at ${place}`).toBe(false);
    for (const id of [...trophyIdsAt(LAKE_ID), ...trophyIdsAt(RIVER_ID), ...trophyIdsAt(QUARRY_ID)]) for (const cast of [HARBOUR, KING, FLAT]) expect(rareCanSpawn(id, cast), id).toBe(false);
    expect(RARE_RULES.filter((r) => r.lure)).toHaveLength(1);
  });
  it('about 20 % of the casts that hold every condition', () => {
    for (const cast of [HARBOUR, KING, FLAT]) {
      const rng = seededRng(7);
      let hits = 0;
      for (let i = 0; i < 2000; i++) if (rollRare(cast, rng)) hits++;
      expect(hits / 2000).toBeGreaterThan(0.17);
      expect(hits / 2000).toBeLessThan(0.23);
    }
    const spy = () => {
      throw new Error('the rng must not be drawn');
    };
    expect(rollRare({ ...FLAT, tide: 'rising' }, spy)).toBeUndefined();
  });
  it('the sea has `specials` on; the other places keep theirs', () => {
    expect(SEA_PIER.fishPool.specials).toBe(true);
    expect(QUIET_LAKE.fishPool.specials && RIVER_BEND.fishPool.specials && OLD_QUARRY.fishPool.specials).toBe(true);
  });
  it('Pajkel\'s window nudge needs the tide too, and skips what is caught', () => {
    const none = () => false;
    expect(trophyWindowNow(SEA_ID, 'fog', hm(23), none, 'high')).toBe('harbourmaster');
    expect(trophyWindowNow(SEA_ID, 'windy', hm(10), none, 'rising')).toBe('silverKing');
    expect(trophyWindowNow(SEA_ID, 'windy', hm(10), none, 'high')).toBeUndefined();
    expect(trophyWindowNow(SEA_ID, 'sunny', hm(12), none, 'low')).toBe('oldFlat');
    expect(trophyWindowNow(SEA_ID, 'sunny', hm(12), none, 'rising')).toBeUndefined();
    expect(trophyWindowNow(SEA_ID, 'fog', hm(23), (id) => id === 'harbourmaster', 'high')).toBeUndefined();
  });
});

describe('the sea board and the hints', () => {
  it('shows with the first sea trophy, in order, then the Other Angler once it is in the log', () => {
    expect(boardShows({}, SEA_ID)).toBe(false);
    const t = addTrophy({}, { speciesId: 'oldFlat', lengthCm: 80, weightG: 6000 }, '2026-12-09').trophies;
    expect(boardShows(t, SEA_ID)).toBe(true);
    expect(boardShows(t, QUARRY_ID)).toBe(false);
    expect(boardIds(t, {}, SEA_ID)).toEqual(['oldFlat']);
    expect(boardIds(t, { otherAngler: { count: 1 } }, SEA_ID)).toEqual(['oldFlat', 'otherAngler']);
    expect(BOARD_LEGENDARY[SEA_ID]).toBe('otherAngler');
    expect(boardShows({}, SEA_ID)).toBe(false);
  });
  it('the slots are the three, then the Other Angler, and the texture key follows', () => {
    expect(SEA_SLOT_IDS).toEqual(['harbourmaster', 'silverKing', 'oldFlat', 'otherAngler']);
    expect(slotsFor(['oldFlat'])).toBe(SEA_SLOT_IDS);
    expect(trophyBoardKey(['oldFlat'])).not.toBe(trophyBoardKey([]));
    expect(trophyBoardKey(['oldFlat'])).not.toBe(trophyBoardKey(['harbourmaster']));
    expect(TROPHY_TEXT.seaBoardTitle).toBe('Sea trophies');
  });
  it('save and load: normalise keeps the sea ids, fullBoard has twelve', () => {
    const full = fullBoard('2026-12-09');
    expect(Object.keys(full)).toHaveLength(12);
    expect(normalizeTrophies(full)).toEqual(full);
  });
  it('the hints: Old Flat says "if only you had a spade" until the spade is owned', () => {
    const noSpade = unknownHints({}, SEA_ID, false);
    expect(noSpade.map((h) => h.id)).toEqual(['harbourmaster', 'silverKing', 'oldFlat']);
    expect(noSpade[2].text.endsWith(SPADE_HINT_TAIL)).toBe(true);
    expect(noSpade[0].text).toBe(speciesById('harbourmaster')!.logHint);
    expect(unknownHints({}, SEA_ID, true)[2].text).toBe(speciesById('oldFlat')!.logHint);
    expect(unknownHints({ oldFlat: 1 }, SEA_ID).map((h) => h.id)).toEqual(['harbourmaster', 'silverKing']);
    expect(PAJKEL_HINT_FISH[SEA_ID]).toEqual(['oldFlat', 'silverKing']);
  });
  it('log tiles say where and when', () => {
    expect(whereWhen(speciesById('harbourmaster')!)).toBe('Open sea · fog · night · fish strip');
    expect(whereWhen(speciesById('otherAngler')!)).toContain('high tide');
  });
});

describe('The Other Angler: 00:00-03:00, high tide, open sea 34 m or more', () => {
  const can = (over: Partial<{ place: string; band: string; d: number; m: number; tide: 'rising' | 'high' | 'falling' | 'low' | undefined }> = {}) =>
    anglerCanSpawn(over.place ?? SEA_ID, over.band ?? 'open', over.d ?? 36, over.m ?? hm(1), 'tide' in over ? over.tide : 'high');
  it('holds when everything fits, needs each one', () => {
    expect(can()).toBe(true);
    expect(can({ m: hm(0) })).toBe(true);
    expect(can({ m: hm(2, 59) })).toBe(true);
    expect(can({ m: hm(3) })).toBe(false);
    expect(can({ m: hm(23, 59) })).toBe(false);
    expect(can({ tide: 'rising' })).toBe(false);
    expect(can({ tide: 'low' })).toBe(false);
    expect(can({ tide: undefined })).toBe(false);
    expect(can({ d: 33.9 })).toBe(false);
    expect(can({ d: 34 })).toBe(true);
    expect(can({ band: 'posts' })).toBe(false);
    expect(can({ place: LAKE_ID })).toBe(false);
    expect(inAnglerWindow(hm(1))).toBe(true);
    expect(OTHER_ANGLER.minDistanceM).toBeGreaterThan(26); // fiberglass reaches 26 m: carbon only
  });
  it('rolls 25 % of the landed casts in the window, never outside it, and no rng outside', () => {
    const rng = seededRng(3);
    let hits = 0;
    for (let i = 0; i < 4000; i++) if (rollLegendary(37, hm(1), rng, SEA_ID, 'open', 'sunny', 'high')?.id === 'otherAngler') hits++;
    expect(hits / 4000).toBeGreaterThan(0.22);
    expect(hits / 4000).toBeLessThan(0.28);
    const spy = () => {
      throw new Error('the rng must not be drawn');
    };
    expect(rollLegendary(37, hm(1), spy, SEA_ID, 'open', 'sunny', 'falling')).toBeUndefined();
    expect(rollLegendary(37, hm(12), spy, SEA_ID, 'open', 'sunny', 'high')).toBeUndefined();
    // The Pale One's window at the lake is untouched by the sea's rules.
    expect(rollLegendary(37, hm(1), seededRng(1), LAKE_ID)).toBeUndefined();
    expect(rollLegendary(37, hm(3), () => 0, LAKE_ID)?.id).toBe('pale');
  });
  it('is a legendary: it slips away, has the fact and the sea home', () => {
    const sp = speciesById('otherAngler')!;
    expect(slipsAway('otherAngler')).toBe(true);
    expect(sp.fact).toBe("It has fished longer than you've lived.");
    expect(sp.rarity).toBe('legendary');
  });
});

describe('the lantern window', () => {
  it('opens at the sea 00:00-03:00 at high tide only; the dev flag holds it', () => {
    expect(lanternWindowOpen(SEA_ID, hm(1), 'high')).toBe(true);
    expect(lanternWindowOpen(SEA_ID, hm(1), 'rising')).toBe(false);
    expect(lanternWindowOpen(SEA_ID, hm(4), 'high')).toBe(false);
    expect(lanternWindowOpen(SEA_ID, hm(1), undefined)).toBe(false);
    expect(lanternWindowOpen(LAKE_ID, hm(1), 'high')).toBe(false);
    expect(lanternWindowOpen(SEA_ID, hm(12), 'low', true)).toBe(true);
    expect(lanternWindowOpen(LAKE_ID, hm(12), 'low', true)).toBe(false);
  });
  it('its look scales with how open it is: light up, swell flatter, gulls quiet, tone in', () => {
    expect(lanternLook(0)).toEqual({ glow: 0, swell: 1, gulls: 1, tone: 0 });
    const on = lanternLook(1);
    expect(on.glow).toBe(LANTERN_WINDOW.glow);
    expect(on.swell).toBeLessThan(1);
    expect(on.gulls).toBe(0);
    expect(on.tone).toBe(LANTERN_WINDOW.tone);
  });
});

describe('the bonus beat, the story flag and the journal page', () => {
  it('shows once, queues Pajkel\'s line, survives a save and adds a journal page', () => {
    let s = newStory();
    expect(otherAnglerBeatDue(s)).toBe(true);
    expect(storyIsEmpty(s)).toBe(true);
    s = markOtherAnglerSeen(s, '2026-12-09');
    expect(otherAnglerBeatDue(s)).toBe(false);
    expect(s.queue).toContain('otherAngler');
    expect(markOtherAnglerSeen(s, '2026-12-10')).toBe(s);
    expect(normalizeStory(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(storyIsEmpty(s)).toBe(false);
    expect(journalEntries(s, false).some((e) => e.id === 'otherAngler')).toBe(true);
    expect(OTHER_ANGLER_BEAT.lines).toEqual(['Its lantern goes dim, politely.', "It has fished longer than you've lived.", 'It nods, one angler to another.']);
  });
});

describe('the spinning rod at the sea', () => {
  const env = (over: object = {}) => ({ location: SEA_PIER, time: 'day' as const, flow: 1, minute: hm(10), fx: weatherEffects('windy'), tide: 'rising' as const, ...over });
  const count = (lure: string, e: ReturnType<typeof env>, m: number, n = 20_000) => {
    const rng = seededRng(5);
    let followers = 0;
    let king = 0;
    const who = new Set<string>();
    for (let i = 0; i < n; i++) {
      const f = rollFollower({ ...newSpin(lure, m, SEA_PIER), depth: 0.4 }, lureById(lure)!, e, rng);
      if (f) {
        followers++;
        who.add(f.speciesId);
        if (f.speciesId === 'silverKing') king++;
      }
    }
    return { followers, king, who };
  };
  it('brings the sea\'s lure-takers, only predators', () => {
    const all = new Set<string>();
    for (const tide of ['rising', 'high', 'falling', 'low'] as const) for (const m of [5, 18, 33]) for (const c of followCandidates(lureById('spinner')!, 0.4, m, env({ tide }))) all.add(c.id);
    for (const c of followCandidates(lureById('jig')!, 0.85, 33, env({ time: 'night' }))) all.add(c.id);
    expect([...all].sort()).toEqual(expect.arrayContaining(['seabass', 'mackerel', 'garfish', 'cod']));
    for (const id of all) expect(['seabass', 'mackerel', 'garfish', 'cod']).toContain(id);
  });
  it('the Silver King follows a lure only windy + rising + the surf', () => {
    expect(count('spinner', env(), 6).king).toBeGreaterThan(50);
    expect(count('spinner', env({ tide: 'high' }), 6).king).toBe(0);
    expect(count('spinner', env({ tide: 'low' }), 6).king).toBe(0);
    expect(count('spinner', env({ tide: undefined }), 6).king).toBe(0);
    expect(count('spinner', env({ fx: weatherEffects('sunny') }), 6).king).toBe(0);
    expect(count('spinner', env(), 18).king).toBe(0); // the posts
    expect(count('spinner', env({ minute: undefined }), 6).king).toBe(0);
    expect(count('spinner', env({ location: QUIET_LAKE }), 6).king).toBe(0);
  });
  it('the rising tide brings sea bass into the surf for the lure', () => {
    const ids = (tide: 'rising' | 'falling') => followCandidates(lureById('spinner')!, 0.4, 6, env({ tide })).map((c) => c.id);
    expect(ids('rising')).toContain('seabass');
    expect(ids('falling')).not.toContain('seabass');
  });
});

describe('the Line fights of the sea trophies and the lantern signature', () => {
  it('has a signature each', () => {
    expect(SIGNATURE_MOVES.otherAngler).toBe('lantern');
    expect(SIGNATURE_MOVES.harbourmaster).toBe('dive');
    expect(SIGNATURE_MOVES.silverKing).toBe('flash');
    expect(SIGNATURE_MOVES.oldFlat).toBe('feint');
    expect(SIGNATURE_TUNING.lanternWarnS).toBe(0.5);
    expect(SPECIES_LINE_TUNING.otherAngler.noCuts).toBe(true);
  });
  it('the lantern fish: calms with a much slacker line than the same fish without the signature, a short telegraph, a hard pull, never a cut', () => {
    const sp = speciesById('otherAngler')!;
    const fish = fightProfile(sp, 180);
    const gear = RODS[2].barGear;
    const play = (id: string | undefined) => {
      const rng = seededRng(4);
      let s = newLineFight(rng, 36, id, fish);
      let calmTension = 0;
      let calmN = 0;
      let warnLen = 0;
      let maxStrength = 0;
      let cuts = 0;
      for (let ms = 0; ms < 120_000 && s.result === 'fighting'; ms += 16) {
        s = tickLineFight(s, 16, false, fish, gear, rng);
        if (s.phase === 'calm') {
          calmTension += s.tension;
          calmN++;
        }
        if (s.phase === 'warn') warnLen = Math.max(warnLen, s.phaseTotal);
        if (s.phase === 'run') maxStrength = Math.max(maxStrength, s.strength);
        if (s.cutWarn > 0) cuts++;
      }
      return { calm: calmTension / Math.max(1, calmN), calmN, warnLen, maxStrength, cuts };
    };
    const lantern = play('otherAngler');
    const plain = play(undefined);
    expect(lantern.cuts).toBe(0);
    expect(lantern.warnLen).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(lantern.calmN).toBeGreaterThan(0);
    expect(lantern.calm).toBeLessThan(plain.calm);
    expect(lantern.maxStrength).toBeGreaterThanOrEqual(0.8);
  });
});
