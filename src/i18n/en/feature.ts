import type { Value } from '../types';

/** English, area "feature" (slice 54): the water features (lily pads, the sunken log...), Pajkel's first-cast lines per place, and the Log's "Likes" line. */
export const feature = {
  /** The name of each feature, as the Log lists it ("Likes: lily pads, reed bed"). */
  'feature.name.lilyPads': 'lily pads',
  'feature.name.reedBed': 'reed bed',
  'feature.name.sunkenLog': 'sunken log',
  'feature.name.boulderEddy': 'boulder eddy',
  'feature.name.willow': 'willow',
  'feature.name.gravelRun': 'gravel run',
  /** The Log's fish card: `{list}` is the feature names, comma separated. */
  'feature.likes': 'Likes: {list}',
  /** A hook in the sunken log's tangle (the fish will slip the hook sooner; nothing is lost). */
  'feature.snag': 'Snagged on the log! It may slip.',
  /** Pajkel, the first cast at a place after slice 54 (saved as seen; once per place). */
  'feature.pajkelLake': 'Lily pads, reeds, that old log... fish have favourite spots. Aim with your thumb.',
  'feature.pajkelRiver': 'The willow, that boulder, the gravel run... fish have favourite spots. Aim with your thumb.',
} satisfies Record<string, Value>;
