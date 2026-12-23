import { describe, expect, it } from 'vitest';
import { playLine } from '../sim/lineFight.sim.test';
import { STARTER_BAR_GEAR } from './data/barGear';
import { COVER_TUNING, LEAN_TUNING } from './data/lineFight';
import { SPECIES, speciesById } from './data/fish';
import { RODS } from './data/rods';
import { fightProfile, rollLength } from './fish';
import { beginFight, holdFight, leanFight, tickFight } from './fight';
import { leanOfThumb, lineGearOf, newLineFight, pullDir, tickLineFight, type LineFightState } from './lineFight';
import { seededRng } from './random';

const BOT = { delayMs: 200, noise: 0.05, jitterMs: 100, lapse: 0.03 };
const profile = (id: string, seed: number) => fightProfile(speciesById(id)!, rollLength(speciesById(id)!, seededRng(seed * 977)));

/**
 * Lean 0 is the old fight: [species, fish landed, checksum of every fight's length, red, slack and outcome] for 20 seeds with the fiberglass rod and the
 * decent bot that does not lean, recorded from the code BEFORE slice 56.
 */
const OLD: [string, number, number][] = [
  ['roach', 20, 887537574.4541786], ['rudd', 20, 154379562.7239313], ['bleak', 19, 534472297.42878723], ['perch', 19, 839859163.264745], ['crucian', 20, 186683883.29247284], ['eel', 19, 960849810.4175262], ['ide', 20, 408946944.37926865], ['asp', 20, 642036483.6911354], ['bream', 20, 516731500], ['tench', 20, 312166670.7557678], ['carp', 13, 834288151.4328117], ['pike', 12, 993058243.0248299], ['zander', 20, 358546978.35931015], ['burbot', 20, 126379874.33722973], ['catfish', 14, 817514061.2338295], ['trout', 20, 511745691.7966194], ['grayling', 20, 878216295.7396803], ['nase', 20, 784719721.7315307], ['chub', 20, 344247512.8228111], ['barbel', 20, 586820771], ['vimba', 20, 237587755.19710732], ['orfe', 20, 327969958.9154091], ['ruffe', 19, 247071509.07060814], ['vendace', 20, 931187556.2892303], ['whitefish', 20, 752925494.4948616], ['lamprey', 20, 574419243], ['herring', 20, 175694341.10720825], ['mackerel', 20, 730001696.0650558], ['flounder', 20, 812753869.333334], ['garfish', 20, 742474664.6235161], ['seabass', 20, 1822852.6666469574], ['cod', 20, 634393192.814045], ['conger', 20, 799853415.3120193],
];

describe('lean 0 is the old fight', () => {
  it('every ordinary species plays exactly as before the lean, seed for seed', { timeout: 120_000 }, () => {
    expect(OLD.map((o) => o[0])).toEqual(SPECIES.filter((s) => !s.side && s.rarity !== 'trophy' && s.rarity !== 'legendary').map((s) => s.id));
    for (const [id, landed, sum] of OLD) {
      let h = 0;
      let caught = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const r = playLine(profile(id, seed), BOT, seed, RODS[1].barGear, speciesById(id)!.zone === 'deep' ? 20 : 8, id);
        if (r.caught) caught++;
        h = (h * 31 + r.ms + (r.redMs ?? 0) * 7 + (r.slackMs ?? 0) * 13 + r.how.length) % 1000000007;
      }
      expect([id, caught, h]).toEqual([id, landed, sum]);
    }
  });
});

const CARBON = RODS[2].barGear;
const hard = profile('mossback', 1);
/** A fight held still in one phase, to look at one effect. */
const inRun = (): LineFightState => ({ ...newLineFight(seededRng(1), 20, undefined, hard, CARBON), phase: 'run', phaseT: 2, phaseTotal: 2, strength: 0.6, runDir: 1, tension: 0.5 });
const tickFor = (s: LineFightState, ms: number, lean: number, fish = hard, holding = true): LineFightState => {
  const rng = seededRng(5);
  for (let t = 0; t < ms; t += 16) s = tickLineFight(s, 16, holding, fish, CARBON, rng, lean);
  return s;
};

describe('leaning against a run', () => {
  it('eases the climb and tires the fish; leaning with it is a little worse', () => {
    const none = tickFor(inRun(), 400, 0);
    const against = tickFor(inRun(), 400, -1);
    const withIt = tickFor(inRun(), 400, 1);
    expect(against.tension).toBeLessThan(none.tension);
    expect(against.phaseT).toBeLessThan(none.phaseT);
    expect(withIt.tension).toBeGreaterThanOrEqual(none.tension);
    expect(withIt.phaseT).toBeGreaterThan(none.phaseT);
  });

  it('only a held thumb leans', () => {
    expect(tickFor(inRun(), 100, -1, hard, false).lean).toBe(0);
    expect(tickFor(inRun(), 100, -3).lean).toBe(-1);
  });

  it('the pull has a side only during a run, a telegraphed cut or a swim for cover', () => {
    expect(pullDir(inRun())).toBe(1);
    expect(pullDir({ ...inRun(), phase: 'calm' })).toBe(0);
    expect(pullDir({ ...inRun(), phase: 'calm', cutWarn: 0.2, cutTarget: -0.5, lateral: 0 })).toBe(-1);
    expect(pullDir({ ...inRun(), cover: { side: -1, atM: 10, stage: 'swim', warnLeft: 0, p: 0.5 } })).toBe(-1);
  });

  it('a cut jerks less against it', () => {
    const cut = (lean: number) => {
      const fish = profile('pike', 1);
      const s = { ...newLineFight(seededRng(1), 20, undefined, fish, CARBON), cutWarn: 0.001, cutTarget: 0.8, tension: 0.5 };
      return tickLineFight(s, 16, true, fish, CARBON, seededRng(2), lean);
    };
    const moved = (s: LineFightState) => s.tension + s.kickLeft;
    expect(moved(cut(-1))).toBeLessThan(moved(cut(0)));
    expect(moved(cut(1))).toBeGreaterThan(moved(cut(0)));
  });
});

describe('the swim for cover', () => {
  /** A mossback close enough for the last run, its swim already begun. */
  const swimming = (): LineFightState => ({ ...newLineFight(seededRng(1), 20, 'mossback', hard, CARBON), distanceM: 8, elapsedMs: 5000, covers: 2, phaseT: 30, cutTimer: 30, tension: 0.45, cover: { side: 1, atM: 8, stage: 'swim', warnLeft: 0, p: COVER_TUNING.startP } });

  it('leaning away turns the fish, with no jerk', () => {
    const s = tickFor(swimming(), 1200, -1);
    expect(s.cover).toBeUndefined();
    expect(s.coverHit).toBe(0);
    expect(s.distanceM).toBeLessThan(8.1);
  });

  it('nobody leaning: it gets there, takes line and jerks, but never takes the fish at once', () => {
    let s = swimming();
    const rng = seededRng(5);
    const flex = lineGearOf(CARBON).flexS;
    let hit = false;
    for (let t = 0; t < 4000 && !hit; t += 16) {
      s = tickLineFight(s, 16, false, hard, CARBON, rng);
      hit = s.coverHit > 0;
    }
    expect(hit).toBe(true);
    expect(s.distanceM).toBeGreaterThan(8 + 20 * COVER_TUNING.take - 0.5);
    // Even held straight into it with a nearly spent rod, the jerk does not snap the line while it is felt.
    let worst: LineFightState = { ...s, coverRedMax: -1, coverHit: COVER_TUNING.hitS, tension: 0.99, kickLeft: 0.35, redS: flex * 0.5 };
    for (let t = 0; t < COVER_TUNING.hitS * 1000 - 40; t += 16) worst = tickLineFight(worst, 16, true, hard, CARBON, rng);
    expect(worst.result).toBe('fighting');
  });

  it('a trophy and a legendary swim for cover twice at most; an ordinary fish and the old fight never', () => {
    const count = (id: string, plain = false) => {
      const fish = profile(id, 3);
      const rng = seededRng(3);
      let s = newLineFight(rng, 20, id, fish, CARBON, undefined, false, plain);
      let starts = 0;
      for (let t = 0; t < 60_000 && s.result === 'fighting'; t += 16) {
        const had = s.cover !== undefined;
        // A thumb that keeps the fish on without ever losing it, to see the whole fight.
        s = { ...tickLineFight(s, 16, s.tension < 0.5, fish, CARBON, rng), redS: 0, slackS: 0, releasedS: 0 };
        if (!had && s.cover) starts++;
      }
      return starts;
    };
    for (const id of ['mossback', 'pale']) expect(count(id)).toBe(2);
    expect(count('carp')).toBe(0);
    expect(count('mossback', true)).toBe(0);
  });

  it('the old fight (line0) ignores the thumb', () => {
    const plain = { ...inRun(), plain: true };
    expect(tickFor(plain, 400, -1)).toEqual(tickFor(plain, 400, 0));
  });
});

describe('the thumb', () => {
  const at = (x: number, origin = 180) => leanOfThumb(origin, x, 360);

  it('has a dead zone and full lean at 50 px', () => {
    expect(at(180 + LEAN_TUNING.deadPx).lean).toBe(0);
    expect(at(230).lean).toBe(1);
    expect(at(130).lean).toBe(-1);
    expect(at(211).lean).toBeCloseTo(0.5, 5);
  });

  it('drags the origin along when it slides far, so turning back answers at once', () => {
    const far = at(300);
    expect(far).toEqual({ origin: 250, lean: 1 });
    expect(leanOfThumb(far.origin, 280, 360).lean).toBeLessThan(1);
    expect(leanOfThumb(far.origin, 200, 360).lean).toBe(-1);
  });

  it('a press at a screen edge can still lean both ways', () => {
    for (const [origin, left, right] of [[20, 0, 70], [340, 290, 360]]) {
      expect(leanOfThumb(origin, left, 360).lean).toBe(-1);
      expect(leanOfThumb(origin, right, 360).lean).toBe(1);
    }
  });
});

describe('the fight seam', () => {
  it('a lean reaches the line fight and is dropped with the thumb; Classic ignores it', () => {
    const fish = profile('perch', 1);
    const line = leanFight(beginFight('line', fish, STARTER_BAR_GEAR, seededRng(1), 10, 'perch'), 0.7);
    expect(line.line!.lean).toBe(0.7);
    expect(tickFight(line, 16, fish, STARTER_BAR_GEAR, seededRng(2)).fight.line!.lean).toBe(0.7);
    expect(holdFight(line, false).line!.lean).toBe(0);
    const classic = beginFight('classic', fish, STARTER_BAR_GEAR, seededRng(1), 10, 'perch');
    expect(leanFight(classic, 0.7)).toBe(classic);
  });
});
