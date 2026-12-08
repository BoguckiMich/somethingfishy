import type { JournalIcon } from '../core/data/story';
import { BLINK_OPEN, DUCK, FOOTPRINT, STICK, STORY_BOTTLE } from './momentArt';
import { PAL } from './palette';
import { sprite, type Sprite } from './pixelGrid';
import { fossilIconSprite } from './fossilArt';
import { GULL_STAND } from './seaMomentArt';

/** 16 x 9: a little car seen from the side (the road is open, chapter 8). */
const CAR_ICON = sprite(
  `
  ......oooooo....
  .....oWWWWWWo...
  ....oWWWoWWWWo..
  ..ooRRRRRRRRRRoo
  .oRRRRRRRRRRRRRo
  oRRRRRRRRRRRRRRo
  oRRoooRRRRRoooRo
  .ooOOOooooOOOoo.
  ...oOOo..oOOo...
`,
  { o: PAL.outline, W: PAL.foam, R: PAL.red, O: PAL.stoneDark },
);

/** 17 x 8: the Pale One, a white fish (the bonus page). */
const PALE_ICON = sprite(
  `
  ......ooooo......
  ....ooWWWWWoo..oo
  ..ooWWWWWWWWWooWo
  .oWWWWkWWWWWWWWWo
  .oWWWWWWWWWWWWWWo
  ..ooWWWWWWWWWooWo
  ....ooWWWWWoo..oo
  ......ooooo......
`,
  { o: PAL.outline, W: PAL.white, k: PAL.outline },
);

/** 20 x 14: W.'s hut by the bend (R2): weathered boards, a stove pipe with a wisp of steam. */
const HUT_ICON = sprite(
  `
  ..............oo....
  .............oWWo...
  ..........ooooWo....
  ..........oSSo.o....
  ...oooooooooSo......
  ..oHHHHHHHHHHHo.....
  .oHHhHHhHHhHHHHo....
  ooooooooooooooooo...
  .oBbBbBbBbBbBbBo....
  .oBbBbBbBbBbBbBo....
  .oBbooBbBbBsssBo....
  .oBbodBbBbBsWsBo....
  .oBbooBbBbBsssBo....
  .oooooooooooooooo...
`,
  { o: PAL.outline, W: PAL.white, S: PAL.stoneDark, H: PAL.woodDark, h: PAL.wood, B: PAL.wood, b: PAL.woodLight, d: PAL.gold, s: PAL.shallow2 },
);

/** 17 x 9: an old key hook with its gate tag, the key missing (R6). */
const KEY_ICON = sprite(
  `
  ...ooooooo.......
  ..oGGGGGGGo......
  ..oGooooGGo......
  ..oGoTTooGo......
  ...ooTTTTo.......
  .....oTTTTo......
  ......oTTTTo.....
  .......oTTTo.....
  ........ooo......
`,
  { o: PAL.outline, G: PAL.stone, T: PAL.sandLight },
);

/** 16 x 10: the rusted sign on the quarry gate (O1, O2): a flaking plate on two posts. */
const SIGN_ICON = sprite(
  `
  .oooooooooooooo.
  oRRRrRRRRrRRRRRo
  oRrRRRRRsRRRRrRo
  oRRRRsRRRRRRRRRo
  oRRRRRRRrRRsRRRo
  .oooooooooooooo.
  ...oWo....oWo...
  ...oWo....oWo...
  ...oWo....oWo...
  ...ooo....ooo...
`,
  { o: PAL.outline, R: 0x9c5a38, r: 0x6b3a2a, s: 0xc07a48, W: PAL.woodDark },
);

/** 16 x 8: a ring of carved stones seen from the side, lit from below (O4). */
const RING_ICON = sprite(
  `
  ....oooooooo....
  ..ooGGGGGGGGoo..
  .oGGSoSGGSoSGGo.
  oGSoo.oGGo.ooSGo
  oGSoo.oGGo.ooSGo
  .oGGSoSGGSoSGGo.
  ..ooGGGGGGGGoo..
  ....oooooooo....
`,
  { o: PAL.outline, G: PAL.stone, S: PAL.stoneLight },
);

/** 16 x 8: a closed eye, the lid a long curve with lashes (O5, the night version). */
const EYE_ICON = sprite(
  `
  ................
  ....oooooooo....
  ..ooBBBBBBBBoo..
  .oBBBBBBBBBBBBo.
  oBBoooooooooooBo
  .ooBBBBBBBBBBoo.
  ...oo.o..o.oo...
  ................
`,
  { o: PAL.outline, B: PAL.deep2 },
);

/** 14 x 11: a gull (S2), the same bird as the one on the rail. */
const GULL_ICON = GULL_STAND;

/** 9 x 16: the lighthouse, white and red bands, the lamp lit (S4). */
const LIGHTHOUSE_ICON = sprite(
  `
  ....o....
  ...ogo...
  ..ooyoo..
  ..oggyo..
  ..ooooo..
  ..oRRRo..
  ..oWWWo..
  ..oWWWo..
  .oRRRRRo.
  .oWWWWWo.
  .oWWWWWo.
  ooRRRRRoo
  oWWWWWWWo
  oWWWWWWWo
  ooooooooo
  .........
`,
  { o: PAL.outline, W: PAL.white, R: PAL.red, g: 0xb8d8e0, y: PAL.gold },
);

/** The picture a journal page starts with. */
export function journalIconSprite(icon: JournalIcon): Sprite {
  switch (icon) {
    case 'bottle':
      return STORY_BOTTLE;
    case 'duck':
      return DUCK;
    case 'star':
      return BLINK_OPEN;
    case 'prints':
      return FOOTPRINT;
    case 'car':
      return CAR_ICON;
    case 'pale':
      return PALE_ICON;
    case 'stick':
      return STICK;
    case 'hut':
      return HUT_ICON;
    case 'key':
      return KEY_ICON;
    case 'sign':
      return SIGN_ICON;
    case 'fossil':
      return fossilIconSprite('eyeFish');
    case 'ring':
      return RING_ICON;
    case 'eye':
      return EYE_ICON;
    case 'gull':
      return GULL_ICON;
    case 'lighthouse':
      return LIGHTHOUSE_ICON;
  }
}
