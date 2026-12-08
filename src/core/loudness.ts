/**
 * Loudness maths for the sound pass (slice 52). Pure: it takes the samples of one rendered sound effect and says how loud it is. The renderer lives
 * in `audio/loudness.ts` (an OfflineAudioContext in a browser); the numbers it makes are written up in docs/SOUND_PASS.md.
 */

export interface Loudness {
  /** Highest sample, dBFS (0 = full scale). */
  peakDb: number;
  /** RMS over the stretch where the sound is audible (above `ACTIVE_FLOOR`), dBFS. */
  rmsDb: number;
  /** The loudest `LOUD_WINDOW_MS` window's RMS, dBFS: what a short click and a long jingle are compared by. */
  loudDb: number;
  /** Length of the audible stretch, ms. */
  activeMs: number;
}

/** A sample below this (about -60 dBFS) counts as silence at the edges of a sound. */
export const ACTIVE_FLOOR = 0.001;
export const LOUD_WINDOW_MS = 100;
const SILENT_DB = -120;

export const toDb = (amplitude: number): number => (amplitude <= 1e-6 ? SILENT_DB : 20 * Math.log10(amplitude));

export function analyse(samples: ArrayLike<number>, sampleRate: number): Loudness {
  let first = -1;
  let last = -1;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
    if (a >= ACTIVE_FLOOR) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) return { peakDb: SILENT_DB, rmsDb: SILENT_DB, loudDb: SILENT_DB, activeMs: 0 };
  const n = last - first + 1;
  let sum = 0;
  for (let i = first; i <= last; i++) sum += samples[i] * samples[i];
  // The loudest window: a running sum of squares over `LOUD_WINDOW_MS` (the whole sound when it is shorter).
  const w = Math.min(n, Math.max(1, Math.round((LOUD_WINDOW_MS / 1000) * sampleRate)));
  let run = 0;
  for (let i = first; i < first + w; i++) run += samples[i] * samples[i];
  let best = run;
  for (let i = first + w; i <= last; i++) {
    run += samples[i] * samples[i] - samples[i - w] * samples[i - w];
    if (run > best) best = run;
  }
  return { peakDb: toDb(peak), rmsDb: toDb(Math.sqrt(sum / n)), loudDb: toDb(Math.sqrt(Math.max(0, best) / w)), activeMs: (n / sampleRate) * 1000 };
}

export const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length === 0 ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** dB to a linear gain. */
export const fromDb = (db: number): number => 10 ** (db / 20);

/**
 * The trim (dB) that brings a sound's measured loudness to its target, rounded to half a dB. `loudDb` is the loudest window; the target is the
 * family's reference plus the family's offset (UI clicks sit under the world's sounds, jingles over them).
 */
export function trimFor(loudDb: number, targetDb: number): number {
  return Math.round((targetDb - loudDb) * 2) / 2;
}

/**
 * The most the sum of the ambient layers' nominal levels (gain x level) may come to before the whole bed is scaled down so it cannot crowd the
 * effects or clip the master. `1` is one layer at full level.
 */
export function capSum(gains: Readonly<Record<string, number>>, level: Readonly<Record<string, number>>, cap: number): number {
  let sum = 0;
  for (const k of Object.keys(gains)) sum += (gains[k] ?? 0) * (level[k] ?? 0);
  return sum > cap && sum > 0 ? cap / sum : 1;
}

export interface MeasuredSfx extends Loudness {
  name: string;
}
export interface SfxReportRow extends MeasuredSfx {
  family: string;
  /** The loudest-window level this sound should have (dB), from the reference and its family's offset. */
  targetDb: number;
  /** Measured minus target, dB (before any trim). */
  deltaDb: number;
  /** The trim that fixes it, dB (0 inside the dead band). */
  trimDb: number;
}

/**
 * The balance report: the reference is the median loud level of the families at offset 0 (the world's sounds); each effect's target is the
 * reference plus its family's offset; an effect further than `deadband` from its target gets the trim that lands it on the target, kept within `limits` (dB).
 */
export function balanceReport(
  rows: readonly MeasuredSfx[],
  family: Readonly<Record<string, string>>,
  offsetDb: Readonly<Record<string, number>>,
  deadband: number,
  limits: readonly [number, number] = [-8, 6],
): { referenceDb: number; rows: SfxReportRow[] } {
  const base = rows.filter((r) => (offsetDb[family[r.name] ?? ''] ?? 0) === 0).map((r) => r.loudDb);
  const referenceDb = median(base);
  const out = rows.map((r) => {
    const fam = family[r.name] ?? '?';
    const targetDb = referenceDb + (offsetDb[fam] ?? 0);
    const deltaDb = r.loudDb - targetDb;
    return { ...r, family: fam, targetDb, deltaDb, trimDb: Math.abs(deltaDb) > deadband ? Math.min(limits[1], Math.max(limits[0], trimFor(r.loudDb, targetDb))) : 0 };
  });
  return { referenceDb, rows: out };
}

/** The report as a markdown table (for docs/SOUND_PASS.md). */
export function reportMarkdown(rep: { referenceDb: number; rows: readonly SfxReportRow[] }): string {
  const f = (x: number) => x.toFixed(1);
  const lines = [`Reference (median loudest-100 ms RMS of the world, event and creature sounds): ${f(rep.referenceDb)} dBFS`, '', '| sound | family | peak dBFS | RMS dBFS | loudest 100 ms | target | delta | trim dB | length ms |', '|---|---|---|---|---|---|---|---|---|'];
  for (const r of rep.rows) lines.push(`| ${r.name} | ${r.family} | ${f(r.peakDb)} | ${f(r.rmsDb)} | ${f(r.loudDb)} | ${f(r.targetDb)} | ${r.deltaDb >= 0 ? '+' : ''}${f(r.deltaDb)} | ${r.trimDb === 0 ? '0' : r.trimDb} | ${Math.round(r.activeMs)} |`);
  return lines.join('\n');
}
