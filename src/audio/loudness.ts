import { FAMILY_OFFSET_DB, SFX_FAMILY, TRIM_DEADBAND_DB, TRIM_LIMITS_DB } from '../core/data/sfxMix';
import { AMBIENT_LAYERS, bedGains, finishBed, levelSum, type LayerGains } from '../core/ambientBed';
import { analyse, balanceReport, median, reportMarkdown, type Loudness } from '../core/loudness';
import { makeNoise, type AudioGraph } from './AudioEngine';
import { AmbientBed } from './ambient';
import { playSfx, SFX_NAMES, type SfxName } from './sfx';

/**
 * Dev tool for the sound pass (slice 52): renders one sound effect offline and measures it. The graph is the game's own `AudioGraph` with the sfx
 * bus on the destination at gain 1, so what is measured is what the synth makes before the bus volume, the master gain (0.8) and the limiter.
 * `trim` is off here on purpose: the measurement is what the trim corrects. Used by dev/sfx-loudness.html (see scripts/measure-sfx.mjs).
 */
const SAMPLE_RATE = 44_100;
const LENGTH_S = 3;
/** Renders per effect: the noise start and the bursts are random, so the median of a few is the number. */
const RUNS = 5;

export interface SfxLoudness extends Loudness {
  name: SfxName;
}

async function renderOnce(name: SfxName, trim: boolean): Promise<Loudness> {
  const ctx = new OfflineAudioContext(1, SAMPLE_RATE * LENGTH_S, SAMPLE_RATE);
  const sfxBus = ctx.createGain();
  sfxBus.connect(ctx.destination);
  const ambBus = ctx.createGain();
  const master = ctx.createGain();
  const g: AudioGraph = { ctx: ctx as unknown as AudioContext, master, sfxBus, ambBus, noise: makeNoise(ctx as unknown as AudioContext) };
  playSfx(g, name, { pitch: 1, volume: 1 }, { charge: 0.6 }, trim);
  const buffer = await ctx.startRendering();
  return analyse(buffer.getChannelData(0), SAMPLE_RATE);
}

export async function measureSfx(name: SfxName, trim = false): Promise<SfxLoudness> {
  const runs: Loudness[] = [];
  for (let i = 0; i < RUNS; i++) runs.push(await renderOnce(name, trim));
  return {
    name,
    peakDb: median(runs.map((r) => r.peakDb)),
    rmsDb: median(runs.map((r) => r.rmsDb)),
    loudDb: median(runs.map((r) => r.loudDb)),
    activeMs: median(runs.map((r) => r.activeMs)),
  };
}

export async function measureAll(trim = false): Promise<SfxLoudness[]> {
  const out: SfxLoudness[] = [];
  for (const name of SFX_NAMES) out.push(await measureSfx(name, trim));
  return out;
}

/**
 * The continuous ambient layers only (the scheduled bird, frog, rain-drop, crackle and drip calls need a running context and are not part of it),
 * rendered through the bed for `BED_S` seconds with the layer gains at their targets; the last 3 s are measured, after the fades have settled.
 * Peak and RMS are before the ambience bus, the master gain and the limiter.
 */
const BED_S = 14;
export async function measureBed(gains: LayerGains): Promise<Loudness> {
  const ctx = new OfflineAudioContext(1, SAMPLE_RATE * BED_S, SAMPLE_RATE);
  const ambBus = ctx.createGain();
  ambBus.connect(ctx.destination);
  const g: AudioGraph = { ctx: ctx as unknown as AudioContext, master: ctx.createGain(), sfxBus: ctx.createGain(), ambBus, noise: makeNoise(ctx as unknown as AudioContext) };
  const bed = new AmbientBed(g, () => 0.5);
  bed.setTargets(gains);
  const buffer = await ctx.startRendering();
  bed.stop();
  return analyse(buffer.getChannelData(0).subarray(SAMPLE_RATE * (BED_S - 3)), SAMPLE_RATE);
}

/** The ambient table: every layer alone at gain 1, the worst real mix, and every layer at once through the cap. */
export async function measureBedReport(): Promise<string> {
  const none = Object.fromEntries(AMBIENT_LAYERS.map((l) => [l, 0])) as LayerGains;
  const rows: [string, LayerGains][] = AMBIENT_LAYERS.filter((l) => l !== 'birds' && l !== 'frogs' && l !== 'drip').map((l) => [`${l} alone (gain 1)`, { ...none, [l]: 1 }]);
  const worst = bedGains({ minute: 1230, eerie: 0, uncanny: false, weather: 'rain', fire: true, river: true, quarry: false, sea: false, noon: 0 });
  rows.push(['worst real mix: rain, 20:30, river, fire (uncapped)', worst]);
  const all = Object.fromEntries(AMBIENT_LAYERS.map((l) => [l, 1])) as LayerGains;
  rows.push(['every layer at gain 1, no cap', all]);
  rows.push(['every layer at gain 1, through the cap', finishBed(all)]);
  rows.push(['worst real mix while driving (ducked)', finishBed(worst, 1)]);
  const lines = ['| ambient | level sum | peak dBFS | RMS dBFS |', '|---|---|---|---|'];
  for (const [name, gains] of rows) {
    const l = await measureBed(gains);
    lines.push(`| ${name} | ${levelSum(gains).toFixed(2)} | ${l.peakDb.toFixed(1)} | ${l.rmsDb.toFixed(1)} |`);
  }
  return lines.join('\n');
}

/** The whole report: the measured table with each sound's target and the trim that would fix it, as markdown and as JSON. */
export async function measureReport(trim = false): Promise<{ markdown: string; json: string }> {
  const rep = balanceReport(await measureAll(trim), SFX_FAMILY, FAMILY_OFFSET_DB, TRIM_DEADBAND_DB, TRIM_LIMITS_DB);
  return { markdown: reportMarkdown(rep) + '\n\n' + (await measureBedReport()), json: JSON.stringify(rep.rows.map((r) => ({ name: r.name, loudDb: r.loudDb, trimDb: r.trimDb }))) };
}
