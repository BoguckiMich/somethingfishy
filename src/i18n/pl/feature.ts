import type { Value } from '../types';

/** Polish, area "feature" (slice 54): the water features, Pajkel's first-cast lines per place and the Log's "Likes" line. B5: proofread. */
export const feature = {
  'feature.name.lilyPads': 'grążele',
  'feature.name.reedBed': 'trzciny',
  'feature.name.sunkenLog': 'zatopiona kłoda',
  'feature.name.boulderEddy': 'woda za głazem',
  'feature.name.willow': 'wierzba',
  'feature.name.gravelRun': 'żwirowy próg',
  'feature.likes': 'Lubi: {list}',
  'feature.snag': 'Zaczepiła się o kłodę! Może się urwać.',
  'feature.pajkelLake': 'Grążele, trzciny, ta stara kłoda... ryby mają ulubione miejsca. Celuj kciukiem.',
  'feature.pajkelRiver': 'Wierzba, ten głaz, żwirowy próg... ryby mają ulubione miejsca. Celuj kciukiem.',
} satisfies Record<string, Value>;
