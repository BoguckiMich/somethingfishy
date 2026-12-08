import { PAL } from './palette';
import { sprite, type Sprite } from './pixelGrid';

/**
 * Sprites of the Sea pier's moments and story pictures (slice 51c): the rock-pool finds, a gull on the rail, a seal's head, an empty corked bottle and a paper cone of chips.
 * Everything else the sea's pictures need (a gull in flight, the glowing wave, the tentacle) is drawn with rectangles by the views. All sprites are registered as moment
 * sprites (`MOMENT_SPRITES`), tinted by the day's look like the rest.
 */

/** 13 x 7: a small shore crab, claws up. */
export const CRAB = sprite(
  `
  .oo.......oo.
  oRRo.....oRRo
  oRRRoooooRRRo
  .oRRRRRRRRRo.
  .oRkRRRRRkRo.
  ..oRRRRRRRo..
  .o.o.o.o.o.o.
`,
  { o: PAL.outline, R: PAL.redLight, k: PAL.outline },
);

/** 9 x 9: a starfish. */
export const STARFISH = sprite(
  `
  ....o....
  ...oOo...
  ...oOo...
  ooooOoooo
  .oOOdOOo.
  ..oOOOo..
  ..oOooOo.
  .oOo..oOo
  .oo....oo
`,
  { o: PAL.outline, O: 0xe8884a, d: 0xf6c27a },
);

/** 9 x 7: a scallop shell. */
export const SHELL = sprite(
  `
  ..ooooo..
  .oPPPPPo.
  oPpPPpPPo
  oPPpPPpPo
  oPpPPpPPo
  .oPPPPPo.
  ..ooLoo..
`,
  { o: PAL.outline, P: PAL.cream, p: PAL.pink, L: PAL.sandDark },
);

/** 14 x 11: a herring gull standing on the rail, facing left. */
export const GULL_STAND = sprite(
  `
  .....ooo......
  ....oWWWo.....
  oyyooWkWWo....
  .oyoWWWWWo....
  ....oWWWWWoo..
  ...oWWWWWWWWo.
  ..oWWgggWWWWWo
  ..oWggggggWWWo
  ...oWWggggWWo.
  ....oWWWWWWo..
  .....oYo.oYo..
`,
  { o: PAL.outline, W: PAL.white, g: PAL.stone, y: PAL.gold, Y: PAL.redLight, k: PAL.outline },
);

/** 14 x 9: a seal's head and shoulders, the face to us. */
export const SEAL_HEAD = sprite(
  `
  ...oooooooo...
  ..oSSSSSSSSo..
  .oSSSSSSSSSSo.
  .oSSkSSSSkSSo.
  .oSSSSSSSSSSo.
  .oSSSSnnSSSSo.
  ..oSSwnnwSSo..
  ..oSSSSSSSSo..
  ...oooooooo...
`,
  { o: PAL.outline, S: 0x8a8690, k: PAL.outline, n: PAL.outline, w: PAL.whiteShade },
);

/** 4 x 9: an empty, corked glass bottle (S1: dozens bob along the posts). */
export const SEA_BOTTLE = sprite(
  `
  .kk.
  .gg.
  .gg.
  gggg
  gGGg
  gGGg
  gGGg
  gGGg
  gggg
`,
  { k: PAL.wood, g: 0x5aa88e, G: 0xcfeee0 },
);

/** 7 x 8: a paper cone of chips (Pajkel's, S2). */
export const CHIPS = sprite(
  `
  y.yy.y.
  yyyyyyy
  oWWWWWo
  oWrWrWo
  .oWWWo.
  .oWrWo.
  ..oWo..
  ...o...
`,
  { o: PAL.outline, W: PAL.white, r: PAL.red, y: PAL.gold },
);

/** What the finds look like, by name (`ROCK_POOL_TUNING.finds`). */
export const ROCK_FIND_SPRITES: Record<'crab' | 'starfish' | 'shell', Sprite> = { crab: CRAB, starfish: STARFISH, shell: SHELL };

/** Registered with the moment sprites (key = name). */
export const SEA_MOMENT_SPRITES: Record<string, Sprite> = {
  seaCrab: CRAB,
  seaStarfish: STARFISH,
  seaShell: SHELL,
  gullStand: GULL_STAND,
  sealHead: SEAL_HEAD,
  seaBottle: SEA_BOTTLE,
  chips: CHIPS,
};
