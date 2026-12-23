// The scenes `scripts/golden.mjs` plays. Each covers a part of LakeScene; add one when a feature gets its own module.
const RICH = 'camp=all&log=all&travel=1&finale=1&coins=5000&kit=1&spices=all';
const CAST = [['hold', 180, 300, 700], ['wait', 'bite'], ['tap', 180, 300], ['step', 600]];
const LAND = [['fight'], ['step', 1500], ['tap', 180, 300], ['step', 800]];
/** The middle hole in the ice, 18 m out. */
const HOLE_Y = 254;
const PLACES = ['quiet-lake', 'river-bend', 'old-quarry', 'sea-pier', 'frozen-pond', 'underground-lake'];

export const SCENES = [
  // Every place by day and by night, idle, and a tap on every corner of the shore.
  ...PLACES.flatMap((p) => [
    { name: `idle-day-${p}`, url: `place=${p}&time=11&weather=sunny&drill=1&${RICH}`, steps: [['step', 5000], ['step', 20000]] },
    { name: `idle-night-${p}`, url: `place=${p}&time=22&weather=rain&drill=1&${RICH}`, steps: [['step', 5000], ['step', 15000]] },
  ]),
  { name: 'line-lake', url: 'time=12&catch=line&species=perch&weather=overcast&' + RICH, steps: [...CAST, ...LAND, ['tap', 60, 618]] },
  { name: 'classic-lake', url: 'time=12&catch=classic&species=roach&weather=windy&' + RICH, steps: [...CAST, ...LAND] },
  { name: 'line-river', url: 'place=river-bend&time=18.5&catch=line&species=chub&' + RICH, steps: [...CAST, ['swipe', 180, 300, 240, 300], ...LAND] },
  { name: 'classic-quarry', url: 'place=old-quarry&time=12&noon=1&catch=classic&species=perch&shadows=3&gear=glasses,sinker&' + RICH, steps: [...CAST, ...LAND] },
  { name: 'line-sea', url: 'place=sea-pier&time=21&lantern=1&tide=low&catch=line&species=mackerel&gear=grip,spade&dig=1&' + RICH, steps: [['step', 2000], ...CAST, ...LAND] },
  { name: 'pond-line', url: 'place=frozen-pond&time=12&catch=line&drill=1&' + RICH, steps: [['hold', 190, HOLE_Y, 500], ['step', 2500], ['tap', 180, 420], ['step', 800], ['tap', 180, 420], ['wait', 'bite', 60000], ['tap', 180, 300], ['step', 500], ['fight'], ['step', 1500], ['tap', 180, 300], ['step', 800]] },
  { name: 'pond-pull-up', url: 'place=frozen-pond&time=12&drill=1&' + RICH, steps: [['hold', 84, HOLE_Y + 22, 400], ['step', 2500], ['tap', 180, 544], ['step', 2000]] },
  { name: 'cave-line', url: 'place=underground-lake&time=23&catch=line&' + RICH, steps: [...CAST, ...LAND] },
  { name: 'fight-line', url: 'debug=fight&species=pike&catch=line&treasure=1&time=12', steps: [['step', 800], ['hold', 180, 300, 900], ['step', 600], ['fight'], ['step', 2500]] },
  { name: 'caught-trophy', url: 'debug=caught&species=goldenTench&time=12&perfect=1', steps: [['step', 2000], ['tap', 180, 300], ['step', 1500]] },
  { name: 'retrieve', url: 'time=12&' + RICH, steps: [['hold', 180, 300, 900], ['step', 1500], ['tap', 180, 300], ['step', 3000]] },
  { name: 'spin', url: 'place=river-bend&time=12&spinrod=1&lures=all&rig=spin&species=asp&' + RICH, steps: [['hold', 180, 300, 700], ['step', 2000], ['hold', 180, 300, 1500], ['step', 3000]] },
  // Bedtime, naps, the sleep fade.
  { name: 'bedtime-kit', url: 'debug=bedtime&kit=1&' + RICH, steps: [['step', 3000], ['step', 10000]] },
  { name: 'bed-warning', url: 'debug=warn', steps: [['step', 3000], ['step', 5000]] },
  { name: 'sleep-fade', url: 'debug=sleep', steps: [['step', 3000], ['step', 3000], ['step', 8000]] },
  { name: 'in-car', url: 'debug=incar&kit=1', steps: [['step', 3000], ['tap', 40, 520], ['step', 1000]] },
  { name: 'nap', url: 'debug=nap&time=12&' + RICH, steps: [['step', 500], ['click', '1'], ['step', 3000], ['step', 6000]] },
  // Travel, the cave, remounts.
  { name: 'drive-river', url: 'drive=river-bend&time=12&' + RICH, steps: [['step', 2000], ['step', 2000], ['real', 2500], ['step', 1500], ['real', 1500], ['step', 4000]] },
  { name: 'map', url: 'debug=map&time=12&' + RICH, steps: [['step', 500], ['click', 'Old quarry'], ['step', 200]] },
  { name: 'cave-down', url: 'place=old-quarry&time=23&' + RICH, steps: [['step', 9000], ['tap', 176, 218], ['real', 3500], ['step', 2500], ['real', 1200], ['tap', 318, 522], ['step', 1500], ['tap', 270, 470], ['real', 3500], ['step', 2500]] },
  // Kitchen, craving, dance, glasshouse, dig, pebbles, feeding.
  { name: 'kitchen', url: 'time=12&kitchen=1&cooking=both&dishes=2&craving=perch:grill&' + RICH, steps: [['step', 5000], ['step', 30000], ['tap', 132, 618]] },
  { name: 'dance', url: 'debug=dance=storm&time=12&' + RICH, steps: [['step', 3000], ['step', 4000], ['step', 8000]] },
  { name: 'dance-fog', url: 'debug=dance=fog&time=12&' + RICH, steps: [['step', 3000], ['step', 4000], ['step', 8000]] },
  { name: 'dance-pick', url: 'dance=1&time=12&' + RICH, steps: [['step', 3000], ['tap', 150, 392], ['step', 500]] },
  { name: 'glasshouse', url: 'debug=glasshouse&garden=mixed&time=12', steps: [['step', 800], ['tap', 40, 22], ['step', 500], ['tap', 330, 60], ['step', 500]] },
  { name: 'dig', url: 'place=sea-pier&dig=1&time=12&' + RICH, steps: [['step', 1500], ['tap', 168, 498], ['step', 1500], ['step', 3000]] },
  { name: 'pebbles', url: 'debug=pebbles&time=12', steps: [['step', 500], ['step', 700], ['step', 2500], ['swipe', 95, 462, 120, 400], ['step', 2500]] },
  { name: 'fetch', url: 'debug=afk&giveback=1&time=12', steps: [['step', 4000], ['step', 10000]] },
  { name: 'feed', url: 'time=12&treats=5&' + RICH, steps: [['step', 1000], ['tap', 28, 556], ['step', 6000]] },
  // Story, moments, windows, finale, season.
  ...['Q1', 'Q4', 'R1', 'R3', 'O2', 'O5', 'S1', 'S3'].map((q) => ({ name: `story-${q}`, url: `story=${q}&time=${q === 'O5' || q === 'Q4' ? 23 : 12}${q[0] === 'R' ? '&place=river-bend' : q[0] === 'O' ? '&place=old-quarry' : q[0] === 'S' ? '&place=sea-pier' : ''}`, steps: [['step', 4000], ['step', 4000], ['step', 8000]] })),
  { name: 'finale', url: 'story=S5', steps: [['step', 4000], ['step', 8000], ['step', 12000], ['step', 15000]] },
  ...['pale', 'ferryman', 'ironjaw', 'otherAngler', 'firstborn', 'E1'].map((q) => ({ name: `card-${q}`, url: `story=${q}&time=12`, steps: [['step', 4000], ['step', 3000]] })),
  { name: 'ferry', url: 'place=river-bend&ferry=1&time=18&' + RICH, steps: [['step', 6000], ['step', 9000]] },
  ...Object.entries({ 'quiet-lake': ['duck', 'frog', 'jump', 'star', 'bottle', 'shape'], 'river-bend': ['kingfisher', 'otter', 'paperBoat', 'lantern'], 'old-quarry': ['fossilGlint', 'bats', 'steam'], 'sea-pier': ['gullHeist', 'seal', 'rockPool', 'tentacle'] }).flatMap(([place, kinds]) => kinds.map((m) => ({ name: `moment-${m}`, url: `debug=moment=${m}&place=${place}&tide=low&time=${['star', 'lantern', 'bats', 'tentacle'].includes(m) ? 23 : 12}`, steps: [['step', 3000], ['step', 4000], ['tap', 180, 260], ['step', 3000]] }))),
  { name: 'fireworks', url: 'debug=fireworks&time=22', steps: [['step', 5000], ['step', 5000]] },
  { name: 'birthday', url: 'debug=birthday=alex&time=12&advent=all', steps: [['step', 5000], ['step', 5000]] },
  { name: 'morning-find', url: 'find=1&time=9&' + RICH, steps: [['step', 8000], ['step', 12000]] },
  { name: 'derby', url: 'derby=perch&derbybest=300&time=12&' + RICH, steps: [['step', 9000], ['step', 3000]] },
  { name: 'welcome', url: 'welcome=away&time=9', steps: [['step', 5000], ['tap', 150, 392], ['step', 1000]] },
  { name: 'trophies', url: 'trophies=all&rare=goldenTench&time=5&' + RICH, steps: [['step', 1000], ...CAST, ['fight'], ['step', 1500]] },
  // Every panel the scene opens.
  ...['shop', 'bag', 'bagfull', 'log', 'sticks', 'album', 'recipes', 'quests', 'weekly', 'settings', 'baits', 'box', 'advent', 'wardrobe', 'checklist', 'treasure', 'fresh'].map((d) => ({ name: `panel-${d}`, url: `debug=${d}&time=12&${RICH}`, steps: [['step', 500], ['step', 2000]] })),
  // Every tap target of the lake, one after another.
  { name: 'taps', url: 'time=12&' + RICH, steps: [[40, 520], [276, 490], [212, 490], [22, 440], [300, 520], [230, 430], [260, 470], [330, 618]].flatMap(([x, y]) => [['tap', x, y], ['step', 600], ['clear']]).filter((s) => s[0] !== 'clear') },
];
