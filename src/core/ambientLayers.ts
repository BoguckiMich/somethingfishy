/**
 * Which ambient layers need their sound sources running (pure). A layer whose target gain is
 * (practically) 0 is silent, so its oscillators and noise loops are stopped instead of burning
 * CPU: the quarry hum at the lake, the river current at the quarry, rain in sunshine, and
 * every layer when the Ambience volume is 0 (the mix is zeroed then).
 */

/** Target gains below this count as silent. */
export const SILENT_GAIN = 0.0005;
/** A silent layer is stopped after this many of its fade time constants (the gain is ~0.2 % by then). */
export const TEARDOWN_TC_MULT = 6;

export function layersToRun<K extends string>(gains: Record<K, number>): Record<K, boolean> {
  const out = {} as Record<K, boolean>;
  for (const k of Object.keys(gains) as K[]) out[k] = gains[k] > SILENT_GAIN;
  return out;
}

/** The mix to aim for given the Ambience volume (0..100): everything off at 0. */
export function gateByVolume<K extends string>(gains: Record<K, number>, ambienceVolume: number): Record<K, number> {
  if (ambienceVolume > 0) return gains;
  const out = {} as Record<K, number>;
  for (const k of Object.keys(gains) as K[]) out[k] = 0;
  return out;
}
