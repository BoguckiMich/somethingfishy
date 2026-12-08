import { ICON_SIZE, outlined } from './iconArt';
import { PAL } from './palette';
import { TRANSPARENT, sprite, type Sprite } from './pixelGrid';

/**
 * Pure art for the shop icons (slice 15b): 16 x 16, a 1 px outline, chunky enough to read at 48 px.
 * Look them up by item id with `shopIconSprite(id)`; baits (slice 15c) and later the lantern add ids here.
 * Ids match core/data: the worm pack plus RODS, LINES, REELS and BAITS (a test keeps them in step).
 */

const INNER = ICON_SIZE - 2; // the icon grid minus the outline ring
const PINK_DARK = 0xc4607e;
const PINK_LIGHT = 0xffc2d2;

/** Parses a 14 x 14 grid and outlines it. */
function fromGrid(grid: string, colours: Record<string, number>): Sprite {
  const s = sprite(grid, colours);
  if (s.width !== INNER || s.height !== INNER) throw new Error(`shop icon: grid must be ${INNER} x ${INNER}, got ${s.width} x ${s.height}`);
  return outlined((x, y) => s.pixels[y * INNER + x]);
}

/** A 14 x 14 pixel canvas to draw into, finished with `done()` (adds the outline). */
function painter() {
  const px = new Int32Array(INNER * INNER).fill(TRANSPARENT);
  return {
    set(x: number, y: number, col: number) {
      if (x >= 0 && y >= 0 && x < INNER && y < INNER) px[y * INNER + x] = col;
    },
    done: (): Sprite => outlined((x, y) => px[y * INNER + x]),
  };
}

/** A tin can with a cream label, a few pink worms peeking out of the top. */
export function wormPackSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ....P.....P...
    ...pPp...pP...
    ...dp.pPd.dp..
    ..dp.pdPpdp...
    ...dpPpdpd....
    .tttttttttttt.
    .tssssssssssk.
    .tsccccccccsk.
    .tscrcrcrccsk.
    .tsccccccccsk.
    .tssssssssssk.
    .kkkkkkkkkkkk.
    ..............
    `,
    { P: PINK_LIGHT, p: PAL.pink, d: PINK_DARK, t: PAL.stoneLight, s: PAL.stone, k: PAL.stoneDark, c: PAL.cream, r: PAL.red },
  );
}

interface RodColours {
  handle: number;
  /** Lit and shaded pixel of the two-pixel-thick lower part (the tip is one pixel, lit). */
  hi: number;
  body: number;
  joint: number;
  /** Optional stripe near the handle. */
  stripe?: number;
  /** The blank: a segmented cane (node bands every few px), a smooth blank (one ferrule), or a slim 1 px blank. */
  blank: 'cane' | 'smooth' | 'slim';
  /** The reel: ring, the spool face (lit top row, shaded bottom row) and the crank (arm and a bright knob). */
  reel: number;
  reelHi: number;
  reelDark: number;
  knob: number;
}

/**
 * A rod running from the lower left to the upper right, a small reel hanging under it and a crank (slice 39: each blank and reel reads
 * on its own at 16 px). The reel is a 4 x 4 ring with a 2 x 2 spool face, on a foot under the rod, and a crank with a bright knob.
 */
function rodSprite(c: RodColours): Sprite {
  const p = painter();
  for (let x = 1; x <= 12; x++) {
    const y = 13 - x;
    if (x <= 3) {
      p.set(x, y, c.handle);
      p.set(x + 1, y, c.handle);
    } else if (x <= 10) {
      const stripe = c.stripe && (x === 4 || x === 5);
      if (c.blank === 'cane') {
        const node = x === 6 || x === 9;
        p.set(x, y, node ? c.joint : c.hi); // a node is a darker band across the cane
        p.set(x + 1, y, node ? c.joint : c.body);
        if (node) p.set(x + 2, y - 1, c.joint); // with a small knuckle that sticks out on the top edge
      } else if (c.blank === 'smooth') {
        const joint = x === 10;
        p.set(x, y, stripe ? c.stripe! : joint ? c.joint : c.hi);
        p.set(x + 1, y, stripe ? c.stripe! : joint ? c.joint : c.body);
      } else {
        p.set(x, y, stripe ? c.stripe! : c.body);
        if (x > 5 && x % 3 === 0) p.set(x + 1, y, c.hi); // a glint now and then
      }
    } else {
      p.set(x, y, c.blank === 'slim' ? c.body : c.hi);
    }
  }
  // The reel: a foot under the rod, a 4 x 4 round ring, a two-tone spool face, and a crank with a knob.
  p.set(6, 9, c.reel);
  for (const [x, y] of [[7, 9], [8, 9], [6, 10], [9, 10], [6, 11], [9, 11], [7, 12], [8, 12]]) p.set(x, y, c.reel);
  p.set(7, 10, c.reelHi);
  p.set(8, 10, c.reelHi);
  p.set(7, 11, c.reelDark);
  p.set(8, 11, c.reelDark);
  p.set(10, 10, c.reelDark);
  p.set(10, 11, c.reelDark);
  p.set(11, 11, c.knob);
  return p.done();
}

const ROD_ART: Record<string, RodColours> = {
  // Bamboo: a tan cane with dark node bands, a small brass-and-wood reel.
  bamboo: { handle: PAL.woodDark, hi: PAL.sandLight, body: PAL.sand, joint: PAL.wood, blank: 'cane', reel: PAL.woodDark, reelHi: PAL.gold, reelDark: PAL.woodLight, knob: PAL.gold },
  // Fiberglass: a smooth bright yellow blank with one ferrule, a steel reel with a red crank.
  fiberglass: { handle: PAL.woodDark, hi: PAL.strawLight, body: PAL.straw, joint: PAL.strawDark, blank: 'smooth', reel: PAL.stoneDark, reelHi: PAL.white, reelDark: PAL.stoneLight, knob: PAL.red },
  // Carbon: a dark slim blank with a red wrap, a dark reel with a silver spool.
  carbon: { handle: PAL.teeLight, hi: PAL.stone, body: PAL.tee, joint: PAL.outlineSoft, stripe: PAL.red, blank: 'slim', reel: PAL.teeLight, reelHi: PAL.stoneLight, reelDark: PAL.stone, knob: PAL.redLight },
};

interface SpoolColours {
  /** Light, middle and dark winding. */
  a: number;
  b: number;
  c: number;
  /** Braided line shows a woven checker; plain line shows smooth bands. */
  woven: boolean;
  /** Pale see-through line: a bright glint on top. */
  glass?: boolean;
}

/** A wooden spool seen from the side, wound with line, a loose end leaving the right and curling down. */
function spoolSprite(s: SpoolColours): Sprite {
  const pad = (mid: string, left: number) => '.'.repeat(left) + mid + '.'.repeat(INNER - left - mid.length);
  const rows = [pad('', 0), pad('FFFFFFFFFF', 2), pad('ffffffffff', 2)];
  ['a', 'b', 'c', 'a', 'b', 'c', 'a', 'b'].forEach((ch, i) => {
    const other = ch === 'b' ? 'a' : 'b';
    const pair = i % 2 === 0 ? ch + other : other + ch;
    rows.push(pad(s.woven ? pair.repeat(4) : ch.repeat(8), 3));
  });
  rows.push(pad('ffffffffff', 2), pad('DDDDDDDDDD', 2), pad('', 0));
  rows[7] = pad('bbbbbbbbbb', 3);
  const out = fromGrid(rows.join('\n'), { F: PAL.woodHi, f: PAL.woodLight, D: PAL.woodDark, a: s.a, b: s.b, c: s.c });
  if (s.glass) {
    const at = (x: number, y: number) => (y + 1) * ICON_SIZE + x + 1;
    for (const [x, y] of [[3, 3], [4, 3], [3, 4]]) out.pixels[at(x, y)] = PAL.white;
  }
  return out;
}

/** A reel seen from the side: round body with a spool (ridged on the pro one) and a crank with a knob. */
function reelSprite(rim: number, face: number, spool: number, shine: number, ridge: boolean): Sprite {
  const p = painter();
  const cx = 5.5;
  const cy = 5.5;
  for (let y = 0; y < INNER; y++) {
    for (let x = 0; x < INNER; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      if (r > 4.9) continue;
      if (r > 3.9) p.set(x, y, dx + dy > 1 ? face : rim);
      else if (r < 1.3) p.set(x, y, rim); // hub
      else if (r < 3) p.set(x, y, ridge && Math.round(r) === 2 ? rim : spool);
      else p.set(x, y, face);
    }
  }
  for (const [x, y] of [[1, 4], [2, 3], [2, 4]]) p.set(x, y, shine);
  for (const [x, y] of [[7, 7], [8, 8], [9, 9]]) p.set(x, y, rim); // crank arm
  for (const [x, y] of [[10, 9], [11, 9], [10, 10], [11, 10]]) p.set(x, y, spool); // knob
  for (let x = 4; x <= 7; x++) p.set(x, 11, face); // foot
  for (let x = 2; x <= 9; x++) p.set(x, 12, rim);
  return p.done();
}

/** A yellow corn cob with rows of kernels and a green husk at the bottom. */
export function cornSprite(): Sprite {
  return fromGrid(
    `
    .....sYYs.....
    ....sYyYYs....
    ....YyYyYy....
    ....yYyYyY....
    ....YyYyYy....
    ....yYyYyY....
    ....YyYyYy....
    ...ggYyYygg...
    ..gGggyyggGg..
    ..gGGggggGGg..
    ...gGGggGGg...
    ....gGggGg....
    .....gGGg.....
    ......gg......
    `,
    { s: PAL.strawDark, Y: PAL.strawLight, y: PAL.straw, g: PAL.leaf, G: PAL.leafLight },
  );
}

/** A little clay pot with a cream label, a heap of pale maggots on top. */
export function maggotsSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ....c..c......
    ..c.Cc.Cc.c...
    ..cCcCcCcCcC..
    .rrrrrrrrrrrr.
    ..bbbbbbbbbb..
    ..bhbbbbbbbd..
    ..bhLLLLLLbd..
    ..bhLmLmLLbd..
    ..bhLLLLLLbd..
    ..bhbbbbbbbd..
    ..bbbbbbbbbd..
    ..dddddddddd..
    ..............
    `,
    { c: PAL.cream, C: PAL.white, r: PAL.shirtLight, b: PAL.shirt, h: PAL.shirtLight, d: PAL.shirtDark, L: PAL.cream, m: PAL.shirtDark },
  );
}

/** A strip of fish: silver skin along the edges, pink flesh with a few pale fat lines, running up to the right. */
export function stripSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ..........ssss
    ........ssSSSs
    ......ssSPPPps
    ....ssSPPwPPps
    ..ssSPPPwPPpps
    .sSPPwPPPPppp.
    .sPPPPPPpppp..
    .ssPPPPpppss..
    ..sssPPppss...
    ....sssss.....
    ..............
    ..............
    `,
    { s: PAL.stone, S: PAL.stoneLight, P: PAL.pink, p: PINK_DARK, w: PINK_LIGHT },
  );
}

/** Live bait (slice 49): a little silver fish, bright belly and a pale tail, eye to the left. */
export function liveBaitSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ......dd......
    ....ddSSdd..rr
    ..ddSSSSSSddrr
    .dSSeSSSSSSSdr
    .dwwwwwwwwwwdr
    ..ddwwwwwwddrr
    ....ddddddd.rr
    ..............
    ..............
    ..............
    ..............
    ..............
    `,
    { S: PAL.stoneLight, d: PAL.stone, w: PAL.white, e: PAL.outline, r: PAL.whiteShade },
  );
}

/** A tin of fish food (slice 49): a red lid, a cream label with a blue fish, a few flakes spilled in front. */
export function fishFoodIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ...RRRRRRRR...
    ..RRrrrrrrRR..
    ..dddddddddd..
    ..cccccccccc..
    ..ccbbbbcccc..
    ..cbbbbbbbcc..
    ..ccbbbbcccc..
    ..cccccccccc..
    ..dddddddddd..
    ...dddddddd...
    .oO.Ro.gO.oR..
    ..............
    ..............
    `,
    { R: PAL.red, r: PAL.redLight, d: PAL.redDark, c: PAL.cream, b: PAL.shallow1, o: PAL.gold, O: PAL.redLight, g: PAL.leafLight },
  );
}

/** A glowing green-yellow ball with a few light pixels around it. */
export function glowSprite(): Sprite {
  const p = painter();
  for (let y = 0; y < INNER; y++) {
    for (let x = 0; x < INNER; x++) {
      const r = Math.hypot(x - 6.5, y - 6.5);
      if (r > 4.6) continue;
      p.set(x, y, r < 1.8 ? PAL.sun : r < 3 ? PAL.firefly : r < 4 ? PAL.fireflyGlow : PAL.leaf);
    }
  }
  p.set(5, 5, PAL.white);
  p.set(6, 5, PAL.white);
  p.set(5, 6, PAL.white);
  // A little plus of light up left, and two single sparks.
  for (const [x, y] of [[2, 2], [1, 2], [3, 2], [2, 1], [2, 3]]) p.set(x, y, PAL.firefly);
  p.set(2, 2, PAL.white);
  p.set(11, 3, PAL.firefly);
  p.set(11, 11, PAL.firefly);
  return p.done();
}

/** The night kit's icon: an iron lantern with a lit flame (the blanket is not shown, it would not read at 16 px). */
export function lanternIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ....hhhhhh....
    ...h......h...
    ...h......h...
    ...kkkkkkkk...
    ..kKKKKKKKKk..
    ...gYYYYYYg...
    ...gYYwwYYg...
    ...gYwwwwYg...
    ...gYYwwYYg...
    ...gYYYYYYg...
    ..kKKKKKKKKk..
    ...kkkkkkkk...
    ..............
    `,
    { h: PAL.stoneLight, k: PAL.stoneDark, K: PAL.stone, g: PAL.stoneDark, Y: PAL.straw, w: PAL.white },
  );
}

// ---- Camp items (slice 23e), ids as in core/data/camp.ts -----------------------------------------

/** A campfire: red, orange and yellow flames over two logs and a few stones. */
export function campfireIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ......r.......
    .....rRr......
    ....rRYRr.....
    ....rRYYRr....
    ...rRYYwYRr...
    ...rRYwwYRr...
    ...rRYwwYRr...
    ....rRYYRr....
    .bbBBBBBBBBbb.
    .bBBbbbbbbBBb.
    ..bbBBBBBBbb..
    .ssss....ssss.
    ..............
    `,
    { r: PAL.red, R: PAL.redLight, Y: PAL.gold, w: PAL.strawLight, b: PAL.woodDark, B: PAL.wood, s: PAL.stone },
  );
}

/** A deck chair seen from the front: a wooden frame, teal and cream striped canvas. */
export function deckChairIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..WWWWWWWWWW..
    ..WtctctctcW..
    ..WtctctctcW..
    ..WtctctctcW..
    ..WtctctctcW..
    ..WtctctctcW..
    .WWWWWWWWWWWW.
    .WtcctcctcctW.
    ..W........W..
    ..W........W..
    .WW........WW.
    .W..........W.
    ..............
    `,
    { W: PAL.wood, t: PAL.mug, c: PAL.cream },
  );
}

/** A round dog bed from above: a blue rim, a cream cushion and a little bone. */
export function dogBedIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ..............
    ....dddddd....
    ..ddDDDDDDdd..
    .dDDssssssDDd.
    dDDcccccccccDd
    dDDcccwwwcccDd
    dDDccccccccDDd
    .dDDDDDDDDDDd.
    ..dddddddddd..
    ..............
    ..............
    ..............
    `,
    { d: PAL.denimDark, D: PAL.denimLight, c: PAL.cream, s: PAL.whiteShade, w: PAL.white },
  );
}

/** A small tent: cream canvas with red edges, the right side in shade, a dark door with a lighter flap. */
export function tentIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ......rr......
    .....rcsr.....
    ....rccssr....
    ...rcccsssr...
    ..rccccssssr..
    .rcccccsssssr.
    rcccccDDsssssr
    rccccDDDDssssr
    rccccDLLDssssr
    rccccDLLDssssr
    rrrrrrrrrrrrrr
    ..............
    ..............
    `,
    { r: PAL.red, c: PAL.cream, s: PAL.sandLight, D: PAL.woodDeep, L: PAL.woodLight },
  );
}

/** String lights: a wire sagging between two poles, four coloured bulbs. */
export function lightsIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ..............
    kk..........kk
    .kk........kk.
    ..kkkkkkkkkk..
    RR.GG.OO.YY.BB
    RR.GG.OO.YY.BB
    RR.GG.OO.YY.BB
    ..............
    ..............
    ..............
    ..............
    ..............
    `,
    { k: PAL.outlineSoft, R: PAL.redLight, B: PAL.blueFlower, G: PAL.leafHi, O: PAL.sunEdge, Y: PAL.gold },
  );
}

/** A windsock on a pole: an orange and white striped cone blowing to the right. */
export function windsockIconSprite(): Sprite {
  return fromGrid(
    `
    .WW...........
    .WW...........
    .WWooHHooHH...
    .WWooHHooHHooH
    .WWooHHooHHooH
    .WWooHHooHH...
    .WW...........
    .WW...........
    .WW...........
    .WW...........
    .WW...........
    .WW...........
    WWWW..........
    WWWW..........
    `,
    { W: PAL.wood, o: PAL.redLight, H: PAL.white },
  );
}

/** Dog treats (slice 30): two bone-shaped biscuits, a cream one and a toasted one. */
export function treatsSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    .CC........CC.
    CCCCCCCCCCCCCC
    CCCCCCCCCCCCCC
    .ss........ss.
    ..............
    ..............
    ..bb......bb..
    .BBBBBBBBBBBB.
    .BBBBBBBBBBBB.
    ..dd......dd..
    ..............
    ..............
    `,
    { C: PAL.cream, s: PAL.sand, B: PAL.straw, b: PAL.strawLight, d: PAL.strawDark },
  );
}

/** The trotting float (slice 25g): a slim stick float with a red tip standing in the water. */
export function floatIconSprite(): Sprite {
  return fromGrid(
    `
    ......AA......
    ......AA......
    ......RR......
    .....wwww.....
    .....wwwW.....
    .....wwwW.....
    .....wwWW.....
    ......WW......
    ......dd......
    ......dd......
    ..ff..ff..ff..
    .ssssssssssss.
    .SSSSSSSSSSSS.
    .DDDDDDDDDDDD.
    `,
    { A: PAL.redLight, R: PAL.red, w: PAL.white, W: PAL.whiteShade, d: PAL.stoneDark, f: PAL.foam, s: PAL.shallow2, S: PAL.shallow1, D: PAL.shallow0 },
  );
}

/** The heavy lead (slice 25g): a big grey sinker with a brass eyelet and a bit of line. */
export function leadIconSprite(): Sprite {
  return fromGrid(
    `
    .......l......
    .......l......
    ......gG......
    .....hSSS.....
    ....hhSSSD....
    ...hhSSSSSD...
    ..hhSSSSSSSD..
    ..hSSSSSSSSD..
    ..SSSSSSSSDD..
    ..SSSSSSSDDD..
    ...SSSSSDDD...
    ....SSSDDD....
    .....SDDD.....
    ......DD......
    `,
    { l: PAL.cream, g: PAL.strawLight, G: PAL.strawDark, h: PAL.stoneLight, S: PAL.stone, D: PAL.stoneDark },
  );
}

/** The polarised glasses (slice 35f): two dark rounded lenses with a blue-green glint on a thin frame and bridge. */
export function glassesIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ..............
    .ffffff.ffffff
    fDDDDDDfDDDDDD
    fDGgDDDfDGgDDD
    fDGDDDDfDDDDDD
    fDDDDDDfDDDDDD
    .fDDDDf.fDDDDf
    ..ffff...ffff.
    ..............
    ..............
    ..............
    ..............
    `,
    { f: PAL.stoneDark, D: PAL.deep0, G: PAL.shallow3, g: PAL.foam },
  );
}

/** The deep sinker (slice 35f): a long dark teardrop of lead on a bit of line, with a brass eyelet; slimmer and darker than the heavy lead. */
export function sinkerIconSprite(): Sprite {
  return fromGrid(
    `
    ......l.......
    ......l.......
    .....gG.......
    ......S.......
    .....hSD......
    .....hSD......
    ....hSSSD.....
    ....hSSSD.....
    ....SSSSD.....
    ....SSSDD.....
    ....SSSDD.....
    .....SDD......
    .....DDD......
    ......D.......
    `,
    { l: PAL.cream, g: PAL.strawLight, G: PAL.strawDark, h: PAL.stoneLight, S: PAL.stoneDark, D: PAL.deep0 },
  );
}

/** The grip lead (slice 51e): a heavy grey lead with three bent prongs that dig into the bottom, a brass eyelet and a bit of line on top. */
export function gripLeadIconSprite(): Sprite {
  return fromGrid(
    `
    ......l.......
    ......l.......
    .....gG.......
    ....hSSSD.....
    ...hSSSSSD....
    ...hSSSSSD....
    ....SSSSDD....
    ....SSSDD.....
    ....pSDDp.....
    ..p..pDp..p...
    ..pp.pDp.pp...
    ...ppp.ppp....
    ..............
    ..............
    `,
    { l: PAL.cream, g: PAL.strawLight, G: PAL.strawDark, h: PAL.stoneLight, S: PAL.stoneDark, D: PAL.deep0, p: PAL.stone },
  );
}

/** The bait spade (slice 51e): a small wooden-handled spade with a pale steel blade, on a bed of sand. */
export function baitSpadeIconSprite(): Sprite {
  return fromGrid(
    `
    ..........ww..
    ..........wW..
    ...........WW.
    ..........wW..
    .........wW...
    ........wW....
    .......bBb....
    ......bBBBb...
    .....bBBBBBb..
    .....bBBBBBb..
    ......bBBBb...
    .......bbb....
    ..aaaaaaaaaaa.
    ..............
    `,
    { w: PAL.woodHi, W: PAL.wood, b: PAL.stone, B: PAL.stoneLight, a: PAL.sandDark },
  );
}

/** A lugworm (slice 51e): a fat, ringed, reddish-brown worm curled in an S, with a few darker rings and a pale head. */
export function lugwormSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ....rrrrr.....
    ...rRrRrRr....
    ..rRrrrrrRr...
    ..rRr....rRr..
    ...rrr..rrRr..
    .......rRRr...
    ......rRrRr...
    .....rRrRr....
    ....rRrrr.....
    ...rRrRrr.....
    ...rhhRr......
    ....rrr.......
    ..............
    `,
    { r: 0x8c4a3a, R: 0xb86a52, h: PAL.sandLight },
  );
}

/** The spinning rod (slice 32): a slim green rod with a gold stripe and a bigger, fixed-spool reel. */
export function spinRodIconSprite(): Sprite {
  return rodSprite({ handle: PAL.woodDark, hi: PAL.pineLight, body: PAL.pine, joint: PAL.pineDark, stripe: PAL.gold, blank: 'smooth', reel: PAL.stoneDark, reelHi: PAL.white, reelDark: PAL.stoneLight, knob: PAL.gold });
}

/** The spinner (slice 32): a silver blade turning on a wire above a red bead and body, a treble hook below. */
export function spinnerIconSprite(): Sprite {
  return fromGrid(
    `
    ......ll......
    ......lL......
    .....SSSS.....
    ....SWWSSD....
    ....SWSSSD....
    ....SSSSSD....
    .....SSSD.....
    ......wR......
    ......Rr......
    ......Rr......
    ......rr......
    .....hwwh.....
    .....h..h.....
    ......hh......
    `,
    { l: PAL.cream, L: PAL.sand, S: PAL.stoneLight, W: PAL.white, D: PAL.stone, w: PAL.stone, R: PAL.redLight, r: PAL.red, h: PAL.stoneDark },
  );
}

/** The wobbler (slice 32): a fish-shaped plug, green back, yellow belly, dark stripes, an eye, a lip and two hooks. */
export function wobblerIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ....aaaaaaa...
    ..labbbdbbdaa.
    .lbbbEPbbdbbba
    ..LcccdcccdcB.
    .LLhccccccchB.
    .LL.h......h..
    ..............
    ..............
    ..............
    ..............
    ..............
    ..............
    `,
    { l: PAL.cream, a: PAL.leafDark, b: PAL.leaf, d: PAL.pineDark, E: PAL.white, P: PAL.outline, c: PAL.strawLight, B: PAL.straw, L: PAL.stoneLight, h: PAL.stoneDark },
  );
}

/** The soft jig (slice 32): a round grey lead head with an eye and a pink curly-tailed grub behind it, a hook in the head. */
export function jigIconSprite(): Sprite {
  return fromGrid(
    `
    ......ll......
    ......lL......
    .....hhh......
    ....hSSSh.....
    ....hSWSSD....
    ....hSSSSD....
    .....DDDD.....
    .....gGGG.....
    ....gGGGGG....
    ...gGGGGGg....
    ...gGGggG.....
    ....gG..gG....
    .....G...gg...
    ......G...g...
    `,
    { l: PAL.cream, L: PAL.sand, h: PAL.stoneDark, S: PAL.stoneLight, W: PAL.white, D: PAL.stone, g: PINK_LIGHT, G: PAL.pink },
  );
}

/** The canvas creel (slice 36): a green canvas satchel with a leather strap, a flap and a gold buckle. */
export function canvasCreelIconSprite(): Sprite {
  return fromGrid(
    `
    ....DDDDDD....
    ...D......D...
    ...D......D...
    ..dddddddddd..
    .dhhhhhhhhhhd.
    .dbbbbggbbbbd.
    .dddddggddddd.
    .dbbbbbbbbbbd.
    .dbbbbbbbbbbd.
    .dbbbbbbbbbbd.
    .dbbbbbbbbbbd.
    ..dddddddddd..
    ..............
    ..............
    `,
    { D: PAL.woodDark, d: PAL.leafDark, h: PAL.leafLight, b: PAL.leaf, g: PAL.gold },
  );
}

/** The wicker creel (slice 36): a woven basket with a lid and a leather strap over the top. */
export function wickerCreelIconSprite(): Sprite {
  return fromGrid(
    `
    ....DDDDDD....
    ...D......D...
    ..rrrrrrrrrr..
    .rssssssssssr.
    .rrrrrrrrrrrr.
    .abababababab.
    .babababababa.
    .abababababab.
    ..bababababa..
    ..ababababab..
    ...rrrrrrrr...
    ..............
    ..............
    ..............
    `,
    { D: PAL.woodDark, r: PAL.wood, s: PAL.woodHi, a: PAL.woodLight, b: PAL.sandDark },
  );
}

/** The keep net (slice 36): a wooden hoop with a mesh net hanging from it. */
export function keepNetIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ...hhhhhhhh...
    ..hSSSSSSSSh..
    ..hhhhhhhhhh..
    ..mkmkmkmkmk..
    ..kmkmkmkmkm..
    ...mkmkmkmk...
    ...kmkmkmkm...
    ....mkmkmk....
    ....kmkmkm....
    .....mkmk.....
    ......mm......
    ..............
    ..............
    `,
    { h: PAL.woodDark, S: PAL.deep0, m: PAL.foam, k: PAL.deep2 },
  );
}


// ---- Pajkel's kitchen (slice 40): the grill, the smoker and the spice jars, ids as in core/data/camp.ts and core/data/kitchen.ts ----------

/** A small kettle grill: a red dome with a handle over a grate and glowing coals, on two legs. */
export function grillIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    .....kkkk.....
    ....DRRRRD....
    ...DLLRRRRD...
    ..DLRRRRRRRD..
    ..DDDDDDDDDD..
    .kkkkkkkkkkkk.
    .gGgGgGgGgGgg.
    ..oYoYYoYoYo..
    ..DDDDDDDDDD..
    ...DDDDDDDD...
    ....k....k....
    ...kk....kk...
    ..............
    `,
    { k: PAL.stoneDark, R: PAL.red, D: PAL.redDark, L: PAL.redLight, g: PAL.stone, G: PAL.stoneLight, o: PAL.redLight, Y: PAL.gold },
  );
}

/** A tall wooden smoker: a chimney, a roof, a plank body with a door whose little window glows, and two feet. */
export function smokerIconSprite(): Sprite {
  return fromGrid(
    `
    ......kk......
    ......kK......
    ....bbbbbb....
    ...bBBBBBBb...
    ...wWWWWWWw...
    ...wWkkkkWw...
    ...wWkoYkWw...
    ...wWkoYkWw...
    ...wWkkkkWw...
    ...wWWWWWWw...
    ...wWWWWWWw...
    ...bbbbbbbb...
    ..bb......bb..
    ..............
    `,
    { k: PAL.stoneDark, K: PAL.stone, b: PAL.woodDark, B: PAL.wood, w: PAL.woodLight, W: PAL.woodHi, o: PAL.redLight, Y: PAL.gold },
  );
}

/** A glass jar with a wooden lid, filled with a spice colour and a cream label. */
function spiceJarSprite(fill: number, fillLight: number, fillDark: number): Sprite {
  const p = painter();
  // The lid (wood) and the neck.
  for (let x = 4; x <= 9; x++) {
    p.set(x, 1, PAL.woodLight);
    p.set(x, 2, PAL.wood);
  }
  p.set(4, 1, PAL.woodHi);
  // The glass body: a lit left edge, the spice, a shaded right edge.
  for (let y = 3; y <= 12; y++) {
    for (let x = 3; x <= 10; x++) {
      const edge = x === 3 ? PAL.foam : x === 10 ? PAL.shallow3 : undefined;
      p.set(x, y, edge ?? (y <= 4 ? fillLight : y >= 11 ? fillDark : fill));
    }
  }
  // The label.
  for (let y = 6; y <= 9; y++) for (let x = 4; x <= 9; x++) p.set(x, y, PAL.cream);
  p.set(5, 7, fillDark);
  p.set(6, 7, fillDark);
  p.set(7, 8, fillDark);
  p.set(8, 8, fillDark);
  return p.done();
}

const SPICE_ICON_COLOURS: Record<string, [number, number, number]> = {
  salt: [PAL.whiteShade, PAL.white, PAL.stoneLight],
  dill: [PAL.leaf, PAL.leafHi, PAL.leafDark],
  lemon: [PAL.straw, PAL.strawLight, PAL.strawDark],
  garlic: [PAL.sandLight, PAL.white, PAL.sandDark],
  paprika: [PAL.red, PAL.redLight, PAL.redDark],
  juniper: [PAL.denim, PAL.denimLight, PAL.denimDark],
  chilli: [PAL.redDark, PAL.red, PAL.woodDeep],
  seasalt: [PAL.blueFlower, PAL.white, PAL.denimLight],
};

// ---- The weather dance's ingredients (slice 46), ids as in core/data/dance.ts ------------------------------------------

/** A bundle of dried herbs: a fan of green sprigs tied with straw twine. */
function herbsSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ...h.....h....
    ..hgh...hgh...
    ..gGg.h.gGg.h.
    .hgGghgGgGghg.
    ..gGgGgHgGgG..
    ...gGgGgGgG...
    ....gGgGgG....
    .....gGgG.....
    .....ttTt.....
    .....tTtT.....
    ......gG......
    .....gGgG.....
    ..............
    `,
    { h: PAL.leafHi, g: PAL.leaf, G: PAL.leafDark, H: PAL.leafLight, t: PAL.straw, T: PAL.strawDark },
  );
}

/** An owl feather: a barred tawny vane on a cream shaft, leaning up to the right. */
function owlFeatherSprite(): Sprite {
  const p = painter();
  for (let t = 0; t <= 11; t++) {
    const cx = 1 + t;
    const cy = 12 - t;
    const half = t < 2 ? 0 : t > 10 ? 1 : Math.round(1 + Math.sin(((t - 1) / 10) * Math.PI) * 2.2);
    for (let k = -half; k <= half; k++) {
      const bar = t % 3 === 1 && k !== 0;
      const col = k === 0 ? PAL.cream : bar ? PAL.woodLight : k < 0 ? PAL.sandLight : PAL.sand;
      p.set(cx + k, cy + k, col);
      if (half > 0) p.set(cx + k + 1, cy + k, k === 0 ? PAL.sandLight : col);
    }
  }
  p.set(0, 13, PAL.cream); // the quill
  p.set(1, 13, PAL.cream);
  p.set(0, 12, PAL.cream);
  return p.done();
}

/** A glob of pine resin: an amber drop with a bright glint, resting on a scrap of bark. */
function pineResinSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ......aa......
    .....aAAa.....
    ....aAAAAa....
    ...aAhhAAAa...
    ..aAAhAAAAAa..
    ..aAAAAAAAda..
    ..aAAAAAAddda.
    ..aAAAAAAddda.
    ...aAAAAdddd..
    ....addddda...
    ..bBbBbBbBbB..
    ..bbBbBbBbbb..
    ..............
    `,
    { a: PAL.strawDark, A: PAL.straw, h: PAL.strawLight, d: PAL.sandDark, b: PAL.woodDark, B: PAL.wood },
  );
}

// ---- The glasshouse (slice 47): the camp item and the garden's three shop items, ids as in core/data/camp.ts and core/data/garden.ts ----------

/** A little glasshouse: a gabled roof of glass in white frames, a green plant and a pink flower inside, a wooden sill. */
export function glasshouseIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ......WW......
    .....WggW.....
    ....WgggGW....
    ...WgggggGW...
    ..WWWWWWWWWW..
    ..WggWggWggW..
    ..WgLWgLWgpW..
    ..WLLWLLWLLW..
    ..WLLWLLWLLW..
    ..WWWWWWWWWW..
    ..DDDDDDDDDD..
    ..............
    ..............
    `,
    { W: PAL.white, g: PAL.foam, G: PAL.shallow3, L: PAL.leaf, p: PAL.pink, D: PAL.woodLight },
  );
}

/** A seed packet: a cream packet with a green top flap and a golden corn kernel on the front. */
export function seedsIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ...gggggggg...
    ...gLgLgLgg...
    ...cccccccc...
    ...ccyyyycc...
    ...cyYYYYyc...
    ...cyYYYYyc...
    ...cyYYYYyc...
    ...ccyYYycc...
    ...cccyycc....
    ...cccccccc...
    ...ssssssss...
    ..............
    ..............
    `,
    { g: PAL.leafDark, L: PAL.leafLight, c: PAL.cream, y: PAL.straw, Y: PAL.gold, s: PAL.sandDark },
  );
}

/** A tied sack of fertiliser: a brown sack with a string at the neck and a green leaf on a cream label. */
export function fertiliserIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    .....sss......
    ....ssbss.....
    .....bbb......
    ...BBBBBBBB...
    ..BBBBBBBBBB..
    ..BBcccccBBB..
    ..BBcLLLcBBB..
    ..BBcLLLLBBB..
    ..BBBcLLcBBB..
    ..BBBBBBBBBB..
    ..DDDDDDDDDD..
    ...DDDDDDDD...
    ..............
    `,
    { s: PAL.sand, b: PAL.woodDark, B: PAL.woodLight, c: PAL.cream, L: PAL.leaf, D: PAL.wood },
  );
}

/** A pail of compost: dark crumbly soil heaped over a wooden pail, a fish bone sticking out and a leaf. */
export function compostIconSprite(): Sprite {
  return fromGrid(
    `
    ..............
    ..............
    ....nn.nnn....
    ...nNnNnNnn...
    ..nnNwNnNNnn..
    ..nNnNnwNnNn..
    ..DDDDDDDDDD..
    ..DwDwwDwDwD..
    ...DwDDwDwD...
    ...DwDDwDwD...
    ...DDDDDDDD...
    ...kkkkkkkk...
    ..............
    ..............
    `,
    { n: PAL.woodDark, N: PAL.woodDeep, w: PAL.whiteShade, D: PAL.wood, k: PAL.outlineSoft },
  );
}

const BUILDERS: Record<string, () => Sprite> = {
  worms: wormPackSprite,
  treats: treatsSprite,
  // Bags (slice 36), ids as in core/data/bags.ts.
  canvas: canvasCreelIconSprite,
  wicker: wickerCreelIconSprite,
  keepnet: keepNetIconSprite,
  bamboo: () => rodSprite(ROD_ART.bamboo),
  fiberglass: () => rodSprite(ROD_ART.fiberglass),
  carbon: () => rodSprite(ROD_ART.carbon),
  braided: () => spoolSprite({ a: PAL.leafHi, b: PAL.leaf, c: PAL.leafDark, woven: true }),
  fluoro: () => spoolSprite({ a: 0xeaf6fa, b: PAL.foam, c: PAL.shallow3, woven: false, glass: true }),
  smooth: () => reelSprite(PAL.stoneLight, PAL.stone, PAL.stoneDark, PAL.white, false),
  pro: () => reelSprite(PAL.sun, PAL.gold, PAL.strawDark, PAL.white, true),
  // River gear (slice 25g), ids as in core/data/riverGear.ts.
  float: floatIconSprite,
  lead: leadIconSprite,
  // Quarry gear (slice 35f), ids as in core/data/quarryGear.ts.
  glasses: glassesIconSprite,
  sinker: sinkerIconSprite,
  // Sea gear (slice 51e), ids as in core/data/seaGear.ts.
  grip: gripLeadIconSprite,
  spade: baitSpadeIconSprite,
  // The spinning rod and its lures (slice 32), ids as in core/data/spinning.ts.
  spinrod: spinRodIconSprite,
  spinner: spinnerIconSprite,
  wobbler: wobblerIconSprite,
  jig: jigIconSprite,
  // Baits (slice 15c), ids as in core/data/baits.ts.
  corn: cornSprite,
  maggots: maggotsSprite,
  strip: stripSprite,
  live: liveBaitSprite,
  lugworm: lugwormSprite,
  glow: glowSprite,
  // The night kit (slice 16), id as in core/data/nightKit.ts.
  lantern: lanternIconSprite,
  // Camp items (slice 23e), ids as in core/data/camp.ts.
  campfire: campfireIconSprite,
  deckchair: deckChairIconSprite,
  dogbed: dogBedIconSprite,
  tent: tentIconSprite,
  lights: lightsIconSprite,
  windsock: windsockIconSprite,
  grill: grillIconSprite,
  smoker: smokerIconSprite,
  // The weather dance's ingredients (slice 46), ids as in core/data/dance.ts.
  herbs: herbsSprite,
  owlFeather: owlFeatherSprite,
  pineResin: pineResinSprite,
  // The glasshouse (slice 47) and its shop items, ids as in core/data/camp.ts and core/data/garden.ts.
  glasshouse: glasshouseIconSprite,
  seeds: seedsIconSprite,
  fertiliser: fertiliserIconSprite,
  fishfood: fishFoodIconSprite,
  compost: compostIconSprite,
  // The spice jars (slice 40), ids as in core/data/kitchen.ts.
  ...Object.fromEntries(Object.entries(SPICE_ICON_COLOURS).map(([id, c]) => [id, () => spiceJarSprite(c[0], c[1], c[2])])),
};

/** Every item id that has a shop icon. */
export const SHOP_ICON_IDS: readonly string[] = Object.keys(BUILDERS);

const cache = new Map<string, Sprite>();

/** The 16 x 16 icon for a shop item id, or undefined when there is none. Do not mutate the result. */
export function shopIconSprite(id: string): Sprite | undefined {
  const build = BUILDERS[id];
  if (!build) return undefined;
  let s = cache.get(id);
  if (!s) {
    s = build();
    cache.set(id, s);
  }
  return s;
}
