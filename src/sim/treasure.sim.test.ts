/**
 * Tuning sim for the treasure chest (slice 53). Skipped by default; run it with
 *
 *     SIM=1 npx vitest run src/sim/treasure < /dev/null
 *
 * Pure core only. A decent bot (200 ms reaction, noise) plays ordinary fish in both catch styles with a forced chest. Classic: it tracks the fish and,
 * once the fight is going well (progress at least `CHASE_FROM`), steers the zone onto the chest until it is grabbed. Line: it plays the usual
 * gold-band pulses; the chest counts whenever the needle is in the gold. Reported: chests that showed up before the fight ended, the share of those
 * grabbed, and the catch rate with and without a chest (a chest must not make the fight itself much harder). Numbers go in docs/ECONOMY_SIM.md.
 */
import { describe, it } from 'vitest';
import { RODS } from '../core/data/rods';
import { SPECIES, speciesById } from '../core/data/fish';
import { fightProfile, rollLength } from '../core/fish';
import type { BarGear } from '../core/gear';
import { beginFight, holdFight, tickFight } from '../core/fight';
import { seededRng } from '../core/random';
import { TREASURE_TUNING } from '../core/data/treasure';
import { planTreasure } from '../core/treasure';

declare const process: { env: Record<string, string | undefined> };
const ON = process.env.SIM === '1';
const N = Number(process.env.SIM_FIGHTS ?? 600);
const TICK = 16;
const LINECHASE = Number(process.env.SIM_LINECHASE ?? 1);
const CHASE_FROM = Number(process.env.SIM_CHASE ?? 0.55);

if (process.env.SIM_CNEED) TREASURE_TUNING.classic.needMs = Number(process.env.SIM_CNEED);
if (process.env.SIM_CWIN) TREASURE_TUNING.classic.windowMs = Number(process.env.SIM_CWIN);
if (process.env.SIM_LAPP) TREASURE_TUNING.line.appearS = process.env.SIM_LAPP.split(',').map(Number) as [number, number];
if (process.env.SIM_LNEED) TREASURE_TUNING.line.needMs = Number(process.env.SIM_LNEED);
if (process.env.SIM_LWIN) TREASURE_TUNING.line.windowMs = Number(process.env.SIM_LWIN);
const [BAMBOO, FIBER, CARBON] = RODS.map((r) => r.barGear);
const pct = (x: number) => `${Math.round(x * 100)}%`;

interface Bot {
  delayMs: number;
  noise: number;
  jitterMs: number;
  lapse: number;
}
const DECENT: Bot = { delayMs: 200, noise: 0.05, jitterMs: 100, lapse: 0.03 };
const SLOPPY: Bot = { delayMs: 320, noise: 0.1, jitterMs: 150, lapse: 0.08 };

interface Out {
  caught: boolean;
  appeared: boolean;
  grabbed: boolean;
}

function play(style: 'classic' | 'line', id: string, seed: number, gear: BarGear, withChest: boolean, chase: boolean, bot = process.env.SIM_BOT === 'sloppy' ? SLOPPY : DECENT): Out {
  const sp = speciesById(id)!;
  const fish = fightProfile(sp, rollLength(sp, seededRng(seed * 977)));
  const startM = sp.zone === 'deep' ? 20 : 8;
  const rng = seededRng(seed);
  const react = seededRng(seed + 104729);
  const noise = seededRng(seed + 7919);
  const chest = withChest ? planTreasure({ rng: seededRng(seed + 31337), force: true }, id, style) : undefined;
  let f = beginFight(style, fish, gear, rng, startM, id, undefined, false, chest);
  const q: boolean[] = [];
  const d = Math.round(bot.delayMs / TICK);
  let holding = true;
  let switchAt = -1;
  let prevT = f.line?.tension ?? 0;
  let vel = 0;
  let appeared = false;
  for (let ms = 0; ms < 120_000; ms += TICK) {
    let want: boolean;
    if (style === 'classic') {
      const seek = chase && f.treasure?.phase === 'shown' && f.bar.progress >= CHASE_FROM ? f.treasure.pos : f.bar.fish;
      q.push(seek - f.bar.zone + (bot.noise ? (noise() * 2 - 1) * bot.noise : 0) > 0);
      want = q.length > d ? q.shift()! : false;
      if (want !== f.bar.holding) f = holdFight(f, want);
    } else {
      const l = f.line!;
      vel = vel * 0.8 + ((l.tension - prevT) / TICK) * 0.2;
      prevT = l.tension;
      const target = l.goldLo + (l.goldHi - l.goldLo) * 0.5;
      const hunting = chase && f.treasure?.phase === 'shown';
      // Hunting the glint: pulse to keep the needle mid-gold even through the telegraph (mode 1) or the whole surge (mode 2); never in a cut's warning.
      const surging = hunting && LINECHASE >= 2 ? l.cutWarn > 0 : hunting && LINECHASE === 1 ? l.phase === 'run' || l.cutWarn > 0 : l.phase === 'warn' || l.phase === 'hush' || l.phase === 'run' || l.cutWarn > 0;
      const wantNow = !surging && l.tension + vel * bot.delayMs < target;
      if (wantNow === holding) switchAt = -1;
      else if (switchAt < 0) switchAt = ms + bot.delayMs + (react() * 2 - 1) * bot.jitterMs + (react() < bot.lapse ? 600 : 0);
      if (switchAt >= 0 && ms >= switchAt) {
        holding = wantNow;
        switchAt = -1;
      }
      if (holding !== f.bar.holding) f = holdFight(f, holding);
    }
    if (process.env.SIM_TRACE && style === 'line' && seed === 1 && withChest && ms % 200 < TICK) console.log(`T ${(ms / 1000).toFixed(1)} t=${f.line!.tension.toFixed(2)} gold=${f.line!.goldLo.toFixed(2)}-${f.line!.goldHi.toFixed(2)} ${holding ? 'H' : ' '} ${f.line!.phase} ch=${f.treasure?.phase} ${f.treasure?.progressMs.toFixed(0)} d=${f.line!.distanceM.toFixed(1)}`);
    const r = tickFight(f, TICK, fish, gear, rng);
    f = r.fight;
    if (f.treasure && f.treasure.phase !== 'hidden') appeared = true;
    if (r.outcome.kind !== 'fighting') { return { caught: r.outcome.kind === 'caught', appeared, grabbed: f.treasure?.phase === 'grabbed' }; }
  }
  return { caught: false, appeared, grabbed: false };
}

describe.skipIf(!ON)('treasure sim (SIM=1)', () => {
  it('decent bot: chests that showed up, share grabbed, and the catch rate with and without one', { timeout: 900_000 }, () => {
    const rows = ['style    species   rod         catch(no chest)  catch(chest, chasing)  chest shown  grabbed (of shown)'];
    const tot = { classic: { shown: 0, grabbed: 0, n: 0 }, line: { shown: 0, grabbed: 0, n: 0 } };
    const picks: [string, BarGear, string][] = [['roach', BAMBOO, 'bamboo'], ['perch', BAMBOO, 'bamboo'], ['bream', FIBER, 'fiberglass'], ['carp', FIBER, 'fiberglass'], ['pike', CARBON, 'carbon'], ['catfish', CARBON, 'carbon']];
    void SPECIES;
    for (const style of ['classic', 'line'] as const) {
      for (const [id, gear, label] of picks) {
        let plain = 0;
        let withC = 0;
        let shown = 0;
        let grabbed = 0;
        for (let seed = 1; seed <= N; seed++) {
          if (play(style, id, seed, gear, false, false).caught) plain++;
          const o = play(style, id, seed, gear, true, true);
          if (o.caught) withC++;
          if (o.appeared) shown++;
          if (o.grabbed) grabbed++;
        }
        tot[style].shown += shown;
        tot[style].grabbed += grabbed;
        tot[style].n += N;
        rows.push(`${style.padEnd(8)} ${id.padEnd(9)} ${label.padEnd(11)} ${pct(plain / N).padStart(5)}            ${pct(withC / N).padStart(5)}                 ${pct(shown / N).padStart(5)}        ${pct(grabbed / Math.max(1, shown)).padStart(5)}`);
      }
    }
    for (const style of ['classic', 'line'] as const) rows.push(`TOTAL ${style}: chest showed in ${pct(tot[style].shown / tot[style].n)} of forced fights, grabbed ${pct(tot[style].grabbed / Math.max(1, tot[style].shown))} of those`);
    console.log(rows.join('\n'));
  });
});
