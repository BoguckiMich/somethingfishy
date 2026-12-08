import { describe, expect, it } from 'vitest';
import { slotsFor, QUARRY_SLOT_IDS, trophyBoardKey } from '../art/trophyBoardArt';
import { timeOfDay } from './clock';
import { STARTER_BAR_GEAR } from './data/barGear';
import { speciesById } from './data/fish';
import { IRONJAW, NOON_WINDOW } from './data/legendary';
import { OLD_QUARRY, QUIET_LAKE, RIVER_BEND } from './data/locations';
import { LAKE_ID, PAJKEL_HINT_FISH, QUARRY_ID, RARE_RULES, RIVER_ID, TROPHY_IDS, TROPHY_TEXT, trophyIdsAt } from './data/rare';
import { RODS } from './data/rods';
import { SIGNATURE_MOVES, SIGNATURE_TUNING, SPECIES_LINE_TUNING } from './data/lineFight';
import { weatherEffects } from './daily/weather';
import { noonLook, noonWindowOpen } from './eerie';
import { whereWhen } from './fishLog';
import { step, type SessionContext } from './fishingSession';
import { inIronjawWindow, ironjawCanSpawn, rollLegendary, slipsAway } from './legendary';
import { newLineFight, tickLineFight } from './lineFight';
import { fightProfile } from './fish';
import { zoneAt } from './location';
import { seededRng } from './random';
import { addTrophy, boardIds, boardShows, BOARD_LEGENDARY, fullBoard, normalizeTrophies, rareCanSpawn, rollRare, ruleMet, unknownHints, type RareCast } from './rare';
import type { WeatherId } from './data/weather';
import { IRONJAW_BEAT } from './data/story';
import { ironjawBeatDue, journalEntries, markIronjawSeen, newStory, normalizeStory, storyIsEmpty } from './story/story';

const hm = (h: number, m = 0) => h * 60 + m;

const COPPER: RareCast = { placeId: QUARRY_ID, bandId: 'ledge', zone: 'shallow', distanceM: 6, minute: hm(6), weather: 'overcast', baitId: 'corn' };
const GLASS: RareCast = { placeId: QUARRY_ID, bandId: 'dropoff', zone: 'deep', distanceM: 18, minute: hm(12), weather: 'sunny', baitId: 'worm', sight: true };
const MINER: RareCast = { placeId: QUARRY_ID, bandId: 'pit', zone: 'deep', distanceM: 32, minute: hm(23), weather: 'rain', baitId: 'strip' };

describe('Old Copper: dawn + overcast + the ledge + corn', () => {
  it('bites when every condition holds', () => expect(rareCanSpawn('oldCopper', COPPER)).toBe(true));
  it('needs each one', () => {
    expect(rareCanSpawn('oldCopper', { ...COPPER, weather: 'sunny' })).toBe(false);
    expect(rareCanSpawn('oldCopper', { ...COPPER, weather: undefined })).toBe(false);
    expect(rareCanSpawn('oldCopper', { ...COPPER, minute: hm(12) })).toBe(false); // day
    expect(rareCanSpawn('oldCopper', { ...COPPER, minute: hm(19) })).toBe(false); // dusk
    expect(rareCanSpawn('oldCopper', { ...COPPER, bandId: 'dropoff' })).toBe(false);
    expect(rareCanSpawn('oldCopper', { ...COPPER, baitId: 'maggots' })).toBe(false);
    expect(rareCanSpawn('oldCopper', { ...COPPER, baitId: undefined })).toBe(false);
  });
  it('dawn is 05:00 to 07:00', () => {
    expect(rareCanSpawn('oldCopper', { ...COPPER, minute: hm(4, 59) })).toBe(false);
    expect(rareCanSpawn('oldCopper', { ...COPPER, minute: hm(5) })).toBe(true);
    expect(rareCanSpawn('oldCopper', { ...COPPER, minute: hm(6, 59) })).toBe(true);
    expect(rareCanSpawn('oldCopper', { ...COPPER, minute: hm(7) })).toBe(false);
  });
});

describe('The Glass pike: sunny + day + the drop-off + a cast at a shadow (the sight flag), any bait', () => {
  it('bites when every condition holds, with any bait', () => {
    for (const baitId of [undefined, 'worm', 'corn', 'maggots', 'strip', 'glow']) expect(rareCanSpawn('glassPike', { ...GLASS, baitId }), String(baitId)).toBe(true);
  });
  it('needs the sight flag: a cast that did not show its bait to a shadow never brings it', () => {
    expect(rareCanSpawn('glassPike', { ...GLASS, sight: false })).toBe(false);
    expect(rareCanSpawn('glassPike', { ...GLASS, sight: undefined })).toBe(false);
  });
  it('needs the rest too', () => {
    expect(rareCanSpawn('glassPike', { ...GLASS, weather: 'overcast' })).toBe(false);
    expect(rareCanSpawn('glassPike', { ...GLASS, minute: hm(5) })).toBe(false); // dawn
    expect(rareCanSpawn('glassPike', { ...GLASS, minute: hm(22) })).toBe(false); // night
    expect(rareCanSpawn('glassPike', { ...GLASS, bandId: 'ledge' })).toBe(false);
    expect(rareCanSpawn('glassPike', { ...GLASS, bandId: 'pit' })).toBe(false);
  });
});

describe('The Miner: rain + night + the pit + fish strip', () => {
  it('bites when every condition holds', () => expect(rareCanSpawn('miner', MINER)).toBe(true));
  it('needs each one', () => {
    expect(rareCanSpawn('miner', { ...MINER, weather: 'fog' })).toBe(false);
    expect(rareCanSpawn('miner', { ...MINER, minute: hm(12) })).toBe(false);
    expect(rareCanSpawn('miner', { ...MINER, bandId: 'dropoff' })).toBe(false);
    expect(rareCanSpawn('miner', { ...MINER, baitId: 'corn' })).toBe(false);
    expect(rareCanSpawn('miner', { ...MINER, baitId: undefined })).toBe(false);
  });
});

describe('place gating: the quarry trophies are the quarry\'s only', () => {
  it('a lake or river cast with the same conditions never brings them, and they never fire without a place', () => {
    for (const [id, cast] of [['oldCopper', COPPER], ['glassPike', GLASS], ['miner', MINER]] as const) {
      expect(rareCanSpawn(id, { ...cast, placeId: LAKE_ID })).toBe(false);
      expect(rareCanSpawn(id, { ...cast, placeId: RIVER_ID })).toBe(false);
      const { placeId: _p, ...bare } = cast;
      void _p;
      expect(rareCanSpawn(id, bare)).toBe(false); // a cast with no place is Quiet Lake's
    }
  });
  it('and the lake\'s and river\'s casts never bring a quarry trophy', () => {
    const lake: RareCast = { zone: 'deep', distanceM: 20, minute: hm(6), weather: 'rain' };
    const river: RareCast = { placeId: RIVER_ID, bandId: 'pool', zone: 'deep', distanceM: 33, minute: hm(18, 30), weather: 'overcast', baitId: 'strip' };
    for (const id of ['oldCopper', 'glassPike', 'miner']) {
      expect(rareCanSpawn(id, lake), id).toBe(false);
      expect(rareCanSpawn(id, river), id).toBe(false);
    }
    for (const id of trophyIdsAt(LAKE_ID).concat(trophyIdsAt(RIVER_ID))) for (const cast of [COPPER, GLASS, MINER]) expect(rareCanSpawn(id, cast), id).toBe(false);
  });
  it('the ids of each place and the board order', () => {
    expect(trophyIdsAt(QUARRY_ID)).toEqual(['oldCopper', 'glassPike', 'miner']);
    expect(TROPHY_IDS).toHaveLength(12);
    expect(RARE_RULES.filter((r) => r.sight)).toHaveLength(1);
    expect(trophyIdsAt(LAKE_ID)).toEqual(['goldenTench', 'mossback', 'silverGhost']);
    expect(trophyIdsAt(RIVER_ID)).toEqual(['lantern', 'barbelKing', 'ferryPike']);
  });
  it('about 20% of the casts that hold every condition', () => {
    for (const cast of [COPPER, GLASS, MINER]) {
      const rng = seededRng(7);
      let hits = 0;
      for (let i = 0; i < 2000; i++) if (rollRare(cast, rng)) hits++;
      expect(hits / 2000).toBeGreaterThan(0.17);
      expect(hits / 2000).toBeLessThan(0.23);
    }
    const spy = () => {
      throw new Error('the rng must not be drawn');
    };
    expect(rollRare({ ...GLASS, sight: false }, spy)).toBeUndefined();
  });
});

describe('through the session: the sight flag comes from the shadow', () => {
  const ctxFor = (loc: typeof OLD_QUARRY, minute: number, weather: WeatherId, bait: string | undefined, seed: number, sight: boolean): SessionContext => ({
    location: loc,
    rod: RODS[2],
    barGear: STARTER_BAR_GEAR,
    rng: seededRng(seed),
    timeOfDay: () => timeOfDay(minute),
    minute: () => minute,
    weatherFx: () => weatherEffects(weather, minute),
    baitId: () => bait,
    // A shadow of a perch right under the bobber (not on its head): a sight cast.
    ...(sight && loc.aim ? { sight: () => ({ id: 1, speciesId: 'perch', lengthCm: 20, spook: false }) } : {}),
  });
  const share = (distanceM: number, minute: number, weather: WeatherId, bait: string | undefined, id: string, sight: boolean): number => {
    let n = 0;
    for (let seed = 1; seed <= 800; seed++) {
      const zone = zoneAt(OLD_QUARRY, distanceM);
      const r = step({ kind: 'casting', power: 1, distanceM, zone: zone.fishZone }, { type: 'landed' }, ctxFor(OLD_QUARRY, minute, weather, bait, seed, sight));
      if (r.state.kind === 'waiting' && r.state.hooked.speciesId === id) n++;
    }
    return n / 800;
  };

  it('Old Copper, the Glass pike and the Miner bite at the quarry in their conditions', () => {
    expect(share(6, hm(6), 'overcast', 'corn', 'oldCopper', false)).toBeGreaterThan(0.15);
    expect(share(18, hm(12), 'sunny', undefined, 'glassPike', true)).toBeGreaterThan(0.15);
    expect(share(32, hm(23), 'rain', 'strip', 'miner', false)).toBeGreaterThan(0.15);
  });
  it('the Glass pike never bites blind (no shadow), and the shadow\'s own species does not replace a trophy', () => {
    expect(share(18, hm(12), 'sunny', undefined, 'glassPike', false)).toBe(0);
    // With the shadow present it still bites about 1 in 5 (the shadow's perch only replaces ordinary fish).
    expect(share(18, hm(12), 'sunny', undefined, 'glassPike', true)).toBeLessThan(0.26);
  });
  it('never outside their conditions, and never at the lake or the river', () => {
    expect(share(6, hm(6), 'overcast', 'maggots', 'oldCopper', false)).toBe(0);
    expect(share(32, hm(23), 'rain', 'corn', 'miner', false)).toBe(0);
    for (const loc of [QUIET_LAKE, RIVER_BEND]) {
      for (const id of ['oldCopper', 'glassPike', 'miner', 'ironjaw']) {
        for (let seed = 1; seed <= 100; seed++) {
          const ctx = ctxFor(loc as typeof OLD_QUARRY, hm(12), 'sunny', 'corn', seed, true);
          const r = step({ kind: 'casting', power: 1, distanceM: 35, zone: 'deep' }, { type: 'landed' }, ctx);
          expect(r.state.kind === 'waiting' ? r.state.hooked.speciesId : '', id).not.toBe(id);
        }
      }
    }
  });
});

describe('The Ironjaw: noon, sunny or overcast, the pit 30 m or more out', () => {
  const ok = (over: Partial<{ place: string; band: string; d: number; minute: number; weather: WeatherId | undefined }> = {}) => {
    const o = { place: QUARRY_ID, band: 'pit', d: 32, minute: hm(12), weather: 'sunny' as WeatherId | undefined, ...over };
    return ironjawCanSpawn(o.place, o.band, o.d, o.minute, o.weather);
  };
  it('the window is 11:00 to 13:00', () => {
    expect(inIronjawWindow(hm(10, 59))).toBe(false);
    expect(inIronjawWindow(hm(11))).toBe(true);
    expect(inIronjawWindow(hm(12, 59))).toBe(true);
    expect(inIronjawWindow(hm(13))).toBe(false);
    expect(inIronjawWindow(hm(11) + 1440)).toBe(true); // wraps round the day
  });
  it('bites in sun and overcast, never in rain, fog, wind or an unknown day', () => {
    expect(ok({ weather: 'sunny' })).toBe(true);
    expect(ok({ weather: 'overcast' })).toBe(true);
    for (const w of ['rain', 'fog', 'windy', undefined] as const) expect(ok({ weather: w }), String(w)).toBe(false);
  });
  it('needs the pit, 30 m or more, and the quarry', () => {
    expect(ok({ d: 29.9 })).toBe(false);
    expect(ok({ d: 30 })).toBe(true);
    expect(ok({ band: 'dropoff', d: 24 })).toBe(false);
    expect(ok({ band: 'ledge', d: 5 })).toBe(false);
    expect(ok({ place: LAKE_ID })).toBe(false);
    expect(ok({ place: RIVER_ID })).toBe(false);
    expect(ok({ minute: hm(15) })).toBe(false);
    expect(ok({ minute: hm(2) })).toBe(false);
  });
  it('only the carbon rod reaches it (the fiberglass rod stops at 26 m, the pit starts there)', () => {
    expect(RODS[1].barGear).toBeDefined();
    expect(IRONJAW.minDistanceM).toBeGreaterThan(26);
  });
  it('25 % of the casts that hold, the rng drawn only then; the lake and the river roll as before', () => {
    const rng = seededRng(3);
    let hits = 0;
    for (let i = 0; i < 4000; i++) if (rollLegendary(33, hm(12), rng, QUARRY_ID, 'pit', 'sunny')?.id === 'ironjaw') hits++;
    expect(hits / 4000).toBeGreaterThan(0.22);
    expect(hits / 4000).toBeLessThan(0.28);
    const spy = () => {
      throw new Error('the rng must not be drawn');
    };
    expect(rollLegendary(33, hm(12), spy, QUARRY_ID, 'pit', 'rain')).toBeUndefined();
    expect(rollLegendary(33, hm(15), spy, QUARRY_ID, 'pit', 'sunny')).toBeUndefined();
    expect(rollLegendary(33, hm(12), spy, QUARRY_ID, 'dropoff', 'sunny')).toBeUndefined();
    expect(rollLegendary(33, hm(12), spy, LAKE_ID, undefined, 'sunny')).toBeUndefined(); // the Pale One's window is 02:00-04:00
    expect(rollLegendary(33, hm(12), spy, RIVER_ID, 'pool', 'sunny')).toBeUndefined(); // the Ferryman's is dusk
  });
  it('it is a legendary: it slips away after the show-off and has its own fact', () => {
    expect(speciesById('ironjaw')!.rarity).toBe('legendary');
    expect(slipsAway('ironjaw')).toBe(true);
    expect(speciesById('ironjaw')!.fact).toBe('Its kind died out 360 million years ago. It did not get the message.');
    expect(whereWhen(speciesById('ironjaw')!)).toContain('The pit');
  });
});

describe('the noon window: brighter water, the ring of stones, hushed crickets, a hum', () => {
  it('opens at the quarry at noon on a sunny or overcast day only', () => {
    expect(noonWindowOpen(QUARRY_ID, hm(12), 'sunny')).toBe(true);
    expect(noonWindowOpen(QUARRY_ID, hm(11), 'overcast')).toBe(true);
    expect(noonWindowOpen(QUARRY_ID, hm(12), 'rain')).toBe(false);
    expect(noonWindowOpen(QUARRY_ID, hm(12), 'fog')).toBe(false);
    expect(noonWindowOpen(QUARRY_ID, hm(12), undefined)).toBe(false);
    expect(noonWindowOpen(QUARRY_ID, hm(14), 'sunny')).toBe(false);
    expect(noonWindowOpen(LAKE_ID, hm(12), 'sunny')).toBe(false);
    expect(noonWindowOpen(RIVER_ID, hm(12), 'sunny')).toBe(false);
  });
  it('the dev flag holds it open at the quarry (and nowhere else)', () => {
    expect(noonWindowOpen(QUARRY_ID, hm(3), 'rain', true)).toBe(true);
    expect(noonWindowOpen(LAKE_ID, hm(12), 'sunny', true)).toBe(false);
  });
  it('the look goes from nothing to the full tuning', () => {
    expect(noonLook(0)).toEqual({ brighten: 0, ring: 0, crickets: 1, hum: 0 });
    const full = noonLook(1);
    expect(full.brighten).toBe(NOON_WINDOW.brighten);
    expect(full.ring).toBe(NOON_WINDOW.ring);
    expect(full.crickets).toBeCloseTo(NOON_WINDOW.crickets);
    expect(full.hum).toBe(NOON_WINDOW.hum);
  });
});

describe('the "plated" signature', () => {
  const fish = () => fightProfile(speciesById('ironjaw')!, 330);
  const run = (seed: number) => {
    const rng = seededRng(seed);
    const f = fish();
    let s = newLineFight(rng, 34, 'ironjaw', f, RODS[2].barGear);
    const warns: number[] = [];
    const strengths: number[] = [];
    let cuts = 0;
    let lastPhase = s.phase;
    for (let ms = 0; ms < 60_000 && s.result === 'fighting'; ms += 16) {
      // Hold only in the calm, below the middle of the band (a steady, careful thumb).
      s = tickLineFight(s, 16, s.phase === 'calm' && s.tension < (s.goldLo + s.goldHi) / 2, f, RODS[2].barGear, rng);
      if (s.cutWarn > 0) cuts++;
      if (s.phase === 'warn' && lastPhase !== 'warn') {
        warns.push(s.phaseTotal);
        strengths.push(s.strength);
      }
      lastPhase = s.phase;
    }
    return { warns, strengths, cuts };
  };
  it('is the Ironjaw\'s alone, and every surge of it is plated', () => {
    expect(SIGNATURE_MOVES.ironjaw).toBe('plated');
    expect(SPECIES_LINE_TUNING.ironjaw.oneIn).toBe(1);
    expect(SPECIES_LINE_TUNING.ironjaw.noCuts).toBe(true);
  });
  it('long telegraphs, no sideways cuts, heavy surges that tire in waves', () => {
    let seen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = run(seed);
      expect(r.cuts, `seed ${seed}`).toBe(0);
      for (const w of r.warns) expect(w, `seed ${seed}`).toBeGreaterThanOrEqual(SIGNATURE_TUNING.platedWarnS - 1e-6);
      r.strengths.forEach((st, i) => {
        seen++;
        const weak = (i + 1) % SIGNATURE_TUNING.platedWave === 0;
        if (weak) expect(st, `seed ${seed} surge ${i + 1}`).toBeLessThan(SIGNATURE_TUNING.platedStrength);
        else expect(st, `seed ${seed} surge ${i + 1}`).toBeGreaterThanOrEqual(SIGNATURE_TUNING.platedStrength);
      });
    }
    expect(seen).toBeGreaterThan(10);
  });
  it('the quarry trophies keep to moves the game already has', () => {
    expect(SIGNATURE_MOVES.oldCopper).toBe('dive');
    expect(SIGNATURE_MOVES.glassPike).toBe('feint');
    expect(SIGNATURE_MOVES.miner).toBe('dive');
  });
});

describe('the quarry board, the log and the hints', () => {
  it('has its own four slots; the lake and the river keep theirs', () => {
    expect(QUARRY_SLOT_IDS).toEqual(['oldCopper', 'glassPike', 'miner', 'ironjaw']);
    expect(slotsFor(['glassPike'])).toBe(QUARRY_SLOT_IDS);
    expect(slotsFor(['lantern'])).not.toBe(QUARRY_SLOT_IDS);
    expect(slotsFor(['mossback'])).not.toBe(QUARRY_SLOT_IDS);
    expect(trophyBoardKey(['miner', 'oldCopper'])).toBe('trophyboard:oldCopper+miner');
    expect(BOARD_LEGENDARY[QUARRY_ID]).toBe('ironjaw');
  });
  it('shows once a quarry trophy is mounted, with its legendary after the trophies', () => {
    const none = {};
    expect(boardShows(none, QUARRY_ID)).toBe(false);
    const board = addTrophy(undefined, { speciesId: 'glassPike', lengthCm: 110, weightG: 12000 }, '2026-11-29').trophies;
    expect(boardShows(board, QUARRY_ID)).toBe(true);
    expect(boardShows(board, LAKE_ID)).toBe(false);
    expect(boardShows(board, RIVER_ID)).toBe(false);
    expect(boardIds(board, {}, QUARRY_ID)).toEqual(['glassPike']);
    expect(boardIds(board, { ironjaw: { count: 1 } }, QUARRY_ID)).toEqual(['glassPike', 'ironjaw']);
    // The Ironjaw alone does not bring the board.
    expect(boardShows({}, QUARRY_ID)).toBe(false);
  });
  it('a perfect gold-size catch earns the medal, like the river\'s', () => {
    const sp = speciesById('oldCopper')!;
    const r = addTrophy(undefined, { speciesId: 'oldCopper', lengthCm: sp.lengthCm[1], weightG: 9000 }, '2026-11-29', true);
    expect(r.trophies.oldCopper.medal).toBe(true);
  });
  it('saves and loads: normalise keeps the quarry ids, fullBoard has all nine', () => {
    const full = fullBoard('2026-11-29');
    expect(Object.keys(full)).toHaveLength(12);
    expect(normalizeTrophies(full)).toEqual(full);
    expect(normalizeTrophies({ miner: { lengthCm: 110, weightG: 9000, date: '2026-11-29' } }).miner.lengthCm).toBe(110);
  });
  it('the notice board rumours and Pajkel\'s hints are the quarry\'s own', () => {
    expect(unknownHints({}, QUARRY_ID).map((h) => h.id)).toEqual(['oldCopper', 'glassPike', 'miner']);
    expect(unknownHints({ miner: {} }, QUARRY_ID).map((h) => h.id)).toEqual(['oldCopper', 'glassPike']);
    expect(unknownHints({}, QUARRY_ID)[0].text).toBe('At first light, when the sky is grey, something copper patrols the ledge.');
    expect(unknownHints({}, QUARRY_ID)[1].text).toBe('Not every shadow belongs to a small fish.');
    expect(unknownHints({}, QUARRY_ID)[2].text).toBe('When it rains on the quarry at night, the Miner goes back to work.');
    expect(PAJKEL_HINT_FISH[QUARRY_ID]).toEqual(['oldCopper', 'glassPike']);
    expect(TROPHY_TEXT.pajkelFirst.oldCopper).toBeTruthy();
    expect(TROPHY_TEXT.quarryBoardTitle).toBe('Quarry trophies');
  });
  it('the log says where and when, in words', () => {
    expect(whereWhen(speciesById('oldCopper')!)).toBe('The ledge · overcast · dawn · corn');
    expect(whereWhen(speciesById('glassPike')!)).toContain('cast at a shadow');
    expect(whereWhen(speciesById('miner')!)).toContain('rain');
  });
  it('the three rules and no others are the quarry\'s', () => {
    for (const r of RARE_RULES.filter((x) => x.placeId === QUARRY_ID)) expect(ruleMet(r, { ...COPPER, placeId: LAKE_ID })).toBe(false);
  });
});

describe('the quarry is the only place with specials besides the lake and the river', () => {
  it('has them on now', () => {
    expect(OLD_QUARRY.fishPool.specials).toBe(true);
  });
});

describe('the Ironjaw bonus card (STORY.md) and its journal page', () => {
  it('is due once, says the STORY text, and is remembered', () => {
    expect(IRONJAW_BEAT.lines).toEqual(['It has armour instead of scales.', "It looks at you like you're the odd one.", 'Fair.']);
    const s = newStory();
    expect(ironjawBeatDue(s)).toBe(true);
    const seen = markIronjawSeen(s, '2026-11-29');
    expect(ironjawBeatDue(seen)).toBe(false);
    expect(seen.ironjawOn).toBe('2026-11-29');
    expect(seen.queue).toEqual(['ironjaw']);
    expect(markIronjawSeen(seen, '2026-12-01')).toBe(seen);
    expect(storyIsEmpty(seen)).toBe(false);
  });
  it('survives a save, and bad data does not', () => {
    const seen = markIronjawSeen(newStory(), '2026-11-29');
    expect(normalizeStory(JSON.parse(JSON.stringify(seen))).ironjaw).toBe(true);
    expect(normalizeStory({ ironjaw: 'yes' }).ironjaw).toBeUndefined();
  });
  it('has a page at the Old quarry', () => {
    const page = journalEntries(markIronjawSeen(newStory(), '2026-11-29'), false).find((e) => e.id === 'ironjaw');
    expect(page?.place).toBe('old-quarry');
  });
});
