import { CLOTH, pajHat, topOf, weave, type Top } from './garments';
import { INK, Ink, type Place } from './ink';
import type { Dress } from './alexArt';
import { PAL } from './palette';
import type { Sprite } from './pixelGrid';

/**
 * Pajkel (slice 63): a big man with swept dark-blond hair, a red-brown beard and grey-blue eyes, in a plain black tee and jeans. In his chair on the dock
 * (seen from behind, his face to the right) and on his feet (three-quarter view to the right; the scene mirrors him). Pure: no Phaser. Sizes and
 * anchors are in GAME pixels; the pictures are `PEOPLE_DENSITY` times as fine.
 */

export const PAJ_SIZE = { w: 60, h: 66 };
/** The row that sits on the anchor: the chair legs and his shoe hang below it (slice 22a). */
export const PAJ_ORIGIN_Y = 60;
/** The top row of his hair (the speech bubble points at it). */
export const PAJ_HEAD_TOP = 5;
export type PajPose = 'sit' | 'sipLift' | 'sipDrink' | 'pourReach' | 'pour' | 'cheer' | 'look';
/** Every seated frame, in the order the textures are baked. */
export const PAJ_POSES: readonly PajPose[] = ['sit', 'sipLift', 'sipDrink', 'pourReach', 'pour', 'cheer', 'look'];

const SKIN = 0xf8cfab;
const SHADE = 0xe3a47e;
const HAIR = 0xb8905a;
const HAIR_HI = 0xdcba7c;
const HAIR_DARK = 0x8a663a;
const BEARD = 0x9a5830;
const BEARD_HI = 0xc07c48;
const BEARD_DARK = 0x6d3b20;
const WHITE = 0xfdfaf4;
const BLUSH = 0xf1a08c;
const IRIS = 0x6f8fae;
const TATTOO = 0xb57a4a;
/** His old jeans and trainers. */
const JEANS = [0x5f83c2, 0x41619c, 0x2c4270] as const;
const SHOE = 0xe6e1d6;
const SOLE = 0x4a4455;

const PLAIN: Dress = { wear: [], pad: { x: 0, top: 0 } };
const BARE: Top = { tones: [SKIN, SKIN, SHADE], long: false, bare: true };

type P2 = [number, number];
const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** An arm: skin and hand, then the sleeve, short or down to the wrist. `far` = the one behind him, in shade. */
function arm(k: Ink, top: Top, s: P2, e: P2, h: P2, o: { far?: boolean; hand?: boolean; band?: boolean } = {}): void {
  k.limbs([{ pts: [s, e, h], w: 13 }, ...(o.hand === false ? [] : [{ pts: [h], w: 14.5 }])], SKIN, SHADE);
  if (o.band) {
    const [a, b] = [mix(e, h, 0.5), mix(e, h, 0.72)];
    k.line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, 0x2a2730, 15);
    k.dot((a[0] + b[0]) / 2 - 2.6, (a[1] + b[1]) / 2, 1.2, 1.2, 0xd5d5dd).dot((a[0] + b[0]) / 2 + 2.6, (a[1] + b[1]) / 2, 1.2, 1.2, 0xd5d5dd);
  } else if (!o.far && !top.long) {
    const t = mix(e, h, 0.35);
    k.dot(t[0] - 1, t[1], 2, 2.8, TATTOO);
  }
  if (top.bare) return;
  k.limbs([{ pts: top.long ? [s, e, mix(e, h, 0.6)] : [s, mix(s, e, 0.72)], w: top.long ? 18 : 17 }], o.far ? CLOTH[2] : CLOTH[1], CLOTH[2]);
  if (top.long) k.line(`M${mix(e, h, 0.5).join(' ')}L${mix(e, h, 0.6).join(' ')}`, CLOTH[2], 16);
}

// ---- In the chair -----------------------------------------------------------------------------------------

const SEAT: Place = { from: [69, 177], to: [80, 189], scale: 0.926 };
/** A point of the seated drawing in game pixels of the frame. */
const seatPx = (x: number, y: number) => ({ x: Math.round((80 + (x - 69) * 0.926) / 3), y: Math.round((189 + (y - 177) * 0.926) / 3) });

/** Top centre of the cup in each pose that holds it at his chest or mouth. */
const CUPS = { sit: [131, 86], look: [131, 86], sipLift: [129, 70], sipDrink: [113, 49] } as const;
/** Where the cup's top centre is, per pose (game pixels): the steam wisps start just above it. */
export const PAJ_CUP: Partial<Record<PajPose, { x: number; y: number }>> = {
  sit: seatPx(...CUPS.sit),
  sipLift: seatPx(...CUPS.sipLift),
  sipDrink: seatPx(...CUPS.sipDrink),
};

/** His cup, its top centre at `(x, y)`. */
function cup(k: Ink, x: number, y: number): void {
  k.at({ from: [0, 0], to: [x, y] }, () => {
    k.line('M9 4Q17 4 15 10Q13 15 8 14', INK, 6).line('M9 4Q17 4 15 10Q13 15 8 14', 0xf1ece0, 2.8);
    k.shape('M-10 -2H10L8 18H-7Z', 0xf1ece0).flat('M4 1H9L7.500 17H3Z', 0xbdb5b6).dot(0, 1, 7, 2, 0x6b4630);
  });
}

function thermos(k: Ink, x: number, y: number, turn = 0): void {
  k.at({ from: [0, 0], to: [x, y], turn }, () => {
    k.shape('M-6 -26H6V0H-6Z', PAL.mug).flat('M-5 -25H-2V-1H-5Z', 0x86b8a2).flat('M3 -25H5V-1H3Z', PAL.mugDark);
    k.shape('M-5 -34H5V-26H-5Z', 0xc9c6cf);
  });
}

/** The camp chair from behind: a red canvas back on light crossed legs. `deck` (the camp shop, slice 23e): striped canvas on wood. */
function chair(k: Ink, deck: boolean, top: number): void {
  const [edge, leg] = deck ? [PAL.woodDark, PAL.woodHi] : [0x5c5866, 0xc9c6cf];
  const legs = 'M34 154L48 175M48 154L34 175M92 154L106 175M106 154L92 175';
  k.line(legs, INK, 6).line(legs, edge, 4.4).line(legs, leg, 2.4);
  const back = `M25 ${top}Q68 ${top + 6} 113 ${top}L110 156Q68 162 28 156Z`;
  if (!deck) {
    k.shape(back, 0xb4453f).flat(`M26 ${top}Q68 ${top + 6} 112 ${top}V${top + 6}Q68 ${top + 12} 26 ${top + 6}Z`, 0xdc6d58);
    k.line(`M69 ${top + 9}V158M46 ${top + 8}V157M92 ${top + 8}V157`, 0x8a302f, 1.6);
    return;
  }
  k.shape(back, PAL.cream);
  for (const x of [28, 45, 62, 79, 96]) k.flat(`M${x} ${top + 1}L${x + 8} ${top + 2}V158L${x + 1} 157Z`, PAL.mug);
  k.line(`M27 ${top + 1}Q68 ${top + 7} 111 ${top + 1}`, PAL.woodLight, 4).line(back, INK, 2.9);
}

/** A chair with nobody in it and the thermos beside it: drawn where he sits while he is away (22a), in his seated frame. */
export const EMPTY_CHAIR = { x: 13, y: 42, w: 42, h: 22 };
export function emptyChairSprite(deck = false): Sprite {
  const k = new Ink(PAJ_SIZE.w, PAJ_SIZE.h);
  k.at(SEAT, () => {
    chair(k, deck, 116);
    thermos(k, 149, 175);
  });
  return k.done();
}

/** A calm eye: a heavy upper lid, a grey-blue iris, a light in it. */
function eye(k: Ink, x: number, y: number): void {
  k.dot(x, y, 5, 4.4, WHITE).dot(x + 0.6, y + 0.2, 3.3, 4.2, IRIS).dot(x + 0.8, y, 1.9, 2.6, INK).dot(x - 0.8, y - 1.6, 1.4, 1.4, WHITE);
  k.line(`M${x - 6} ${y - 2.5}Q${x} ${y - 6.5} ${x + 6} ${y - 2.5}`, INK, 2.6);
}

/** Hair, beard, ear and one eye from behind his right shoulder. */
function seatedHead(k: Ink): void {
  k.shape('M56 50V70Q68 76 82 70V50Z', SHADE);
  k.shape('M62 14Q92 6 97 24L97 34L104 42Q104 46 98 46V54Q84 62 66 52Z', SKIN).shape('M72 32Q66 32 67 39Q68 46 74 45Z', SKIN);
  k.line('M69.500 37Q72 38 72 42', SHADE, 1.5).dot(90, 45, 4, 2, BLUSH);
  k.shape('M72 44C74 54 72 62 74 70C80 82 90 86 98 82C104 74 105 62 102 52Q98 48 92 49C84 52 78 50 72 44Z', BEARD).flat('M96 49Q100 49 102 52C105 62 104 74 98 82Q94 84 90 83C97 74 98 62 96 49Z', BEARD_DARK);
  k.line('M78 54C78 64 81 72 86 78M86 56C87 66 90 73 92 78', BEARD_DARK, 1.5).line('M82 55C82 63 85 69 88 73M75.500 54Q76 62 77 67', BEARD_HI, 2);
  eye(k, 92, 35);
  k.line('M86 26.500Q92 23.500 98 26.500', HAIR_DARK, 3);
  k.shape('M70 34C74 32 76 27 80 23C86 21 92 22 97 20C98 12 92 5 82 3C66 0 48 6 43 20C38 32 40 43 45 53L49 49L52 57L57 51L62 56L67 50L70 45C66 42 66 36 70 34Z', HAIR);
  k.flat('M43 20C38 32 40 43 45 53L49 49L52 57L56 52C49 42 48 30 54 12Q46 14 43 20Z', HAIR_DARK);
  k.line('M94 14C80 8 64 12 58 28C56 37 57 45 59 51M88 19C76 16 68 22 65 32C63 39 64 44 65 49', HAIR_DARK, 1.6).line('M84 8C70 6 60 12 55 22M78 14Q68 16 63 26', HAIR_HI, 2.6);
}

/** Facing the water squarely: the back of his head, the beard showing on both sides. */
function seatedHeadAway(k: Ink): void {
  k.shape('M47 42C45 58 51 72 58 77H86C93 72 99 58 97 42Z', BEARD).flat('M86 46H97C98 58 93 72 86 77Z', BEARD_DARK);
  k.ball(43.5, 38, 4, 6, SKIN).ball(100.5, 38, 4, 6, SKIN);
  k.shape('M44 32C41 12 54 2 72 2C90 2 103 12 100 32C100 46 96 56 92 60L87 56L82 62L77 57L72 62L66 57L61 62L57 56L52 60C47 54 44 44 44 32Z', HAIR);
  k.flat('M88 7C99 13 101 24 100 34C99 48 96 56 92 60L87 56C92 42 94 22 88 7Z', HAIR_DARK);
  k.line('M72 6C66 22 66 40 67 56M60 10C52 24 52 42 55 56M82 10C86 26 84 44 80 58', HAIR_DARK, 1.6).line('M52 26Q56 15 65 12M76 14Q82 16 84 24', HAIR_HI, 3);
}

/** Pajkel in his chair. `breath` sinks the head one picture pixel; the 'cheer' pose uses it to lift the cup instead. */
export function pajkelSittingSprite(pose: PajPose, breath: 0 | 1, deck = false, dress: Dress = PLAIN): Sprite {
  const { pad, wear } = dress;
  const k = new Ink(PAJ_SIZE.w + 2 * pad.x, PAJ_SIZE.h + pad.top, pad.x, pad.top);
  const top = topOf(wear);
  // The rod leans against the chair.
  k.line('M22 34L36 156', INK, 7).line('M22 34L36 156', PAL.woodDark, 4.2).line('M21 34L35 156', 0xdba75a, 2.2);
  const lean = pose === 'pourReach' ? 5 : pose === 'pour' ? 2 : 0;
  const upper: Place = { from: [69, 140], to: [69, 140], turn: lean };
  const head: Place = { from: [76, 62], to: [76, 65 + (pose === 'cheer' ? 0 : pose === 'sipDrink' ? -2 : 2.16 * breath)], scale: 1.2 };
  k.at(SEAT, () => {
    // The right leg comes out past the seat.
    k.shape('M98 134Q122 132 126 142L125 166H112L110 150H96Z', JEANS[1]).flat('M118 136Q126 140 125 166H119L118 146Z', JEANS[2]).line('M104 137Q114 136 118 139', JEANS[0], 3);
    k.shape('M110 165H126Q138 169 137 177H110Z', SHOE).line('M111 176H136', SOLE, 2.8);
    k.at(upper, () => {
      k.shape('M52 66C36 68 25 78 20 98L34 104L32 138H108L107 102L118 98C115 80 106 70 88 66Z', CLOTH[1]).flat('M92 67C108 71 115 82 118 98L107 102L108 138H95C101 112 100 88 92 67Z', CLOTH[2]);
      k.line('M50 74Q40 78 36 88', CLOTH[0], 4);
      arm(k, top, [31, 88], [25, 108], [27, 128]);
      k.line('M36 88L35 104', CLOTH[2], 2);
      weave(k, top);
      k.at(head, () => {
        if (pose === 'look') {
          seatedHeadAway(k);
          k.at({ from: [79, 0], to: [72, 0] }, () => pajHat(k, wear, true));
        } else {
          seatedHead(k);
          k.at({ from: [79, 0], to: [69, 0] }, () => pajHat(k, wear));
        }
      });
    });
    chair(k, deck, 128);
    const S: P2 = [107, 86];
    const lift = pose === 'cheer' ? 5 * breath : 0;
    if (pose === 'sit' || pose === 'look' || pose === 'sipLift' || pose === 'sipDrink') {
      const [x, y] = CUPS[pose];
      if (pose === 'sipDrink') arm(k, top, S, [130, 92], [122, 64]);
      else arm(k, top, S, [114, 108], [x - 6, y + 13]);
      cup(k, x, y);
      k.line(pose === 'sipDrink' ? `M${x + 9} ${y + 11}H${x + 3}` : `M${x - 9} ${y + 11}H${x - 3}`, SKIN, 5); // his fingers round it
    } else if (pose === 'cheer') {
      arm(k, top, S, [128, 78], [133, 34 - lift]);
      cup(k, 136, 18 - lift);
      k.line(`M128 ${29 - lift}H134`, SKIN, 5);
    } else {
      cup(k, 113, 118);
      k.limbs([{ pts: [[103, 130], [107, 130]], w: 12 }], SKIN, SHADE); // the left hand round the cup in his lap
      if (pose === 'pour') {
        k.line('M106 102Q112 106 112 118', 0x6b4630, 3.4);
        arm(k, top, S, [130, 104], [134, 88]);
        thermos(k, 139, 86, -112);
        k.line('M128 84L127 91', SKIN, 6).line('M133 82L132 90', SKIN, 5);
      } else arm(k, top, [109, 90], [128, 110], [146, 136]);
    }
    weave(k, top);
    if (pose !== 'pour') thermos(k, 149, 175);
  });
  return k.done();
}

// ---- On his feet ------------------------------------------------------------------------------------------

/** The frame of the walking and dancing poses; room for raised arms and the feathers of the dance. */
export const PAJ_WALK_SIZE = { w: 64, h: 76 };
/** The row under his soles, and the one that sits on the anchor (a little above them, like everyone else's). */
export const PAJ_WALK_FEET_Y = 74;
export const PAJ_WALK_ORIGIN_Y = 72;
/** The box of his body in it, for taps and the speech bubble. */
export const PAJ_BODY = { w: 36, h: 56 };
export type PajWalkPose = 'stand' | 'walk0' | 'walk1' | 'walk2' | 'walk3' | 'throw' | 'carry0' | 'carry1' | 'carry2' | 'carry3' | 'stretch0' | 'stretch1' | 'bend' | 'flick0' | 'flick1' | 'crouch0' | 'crouch1' | 'dance0' | 'dance1' | 'dance2' | 'dance3';
/** Number of frames in the walk cycle (walk0..walkN-1; carry0..carryN-1 is the same cycle with Bestia in his arms). */
export const PAJ_WALK_FRAMES = 4;
/** Every standing / walking pose, in the order the textures are baked. */
export const PAJ_WALK_POSES: readonly PajWalkPose[] = ['stand', 'walk0', 'walk1', 'walk2', 'walk3', 'throw', 'carry0', 'carry1', 'carry2', 'carry3', 'stretch0', 'stretch1', 'bend', 'flick0', 'flick1', 'crouch0', 'crouch1', 'dance0', 'dance1', 'dance2', 'dance3'];

const GROUND = PAJ_WALK_FEET_Y * 3;

/** One leg: hip, knee, ankle, and a shoe `lift` above the ground, its toe to the right. */
function leg(k: Ink, near: boolean, hip: P2, knee: P2, foot: P2, bare: boolean): void {
  const ankle: P2 = [foot[0], foot[1] - (bare ? 8 : 12)];
  k.limbs([{ pts: [hip, knee, ankle], w: bare ? 14 : 20 }], bare ? (near ? SKIN : SHADE) : JEANS[near ? 1 : 2], bare ? SHADE : JEANS[2]);
  if (near && !bare) k.line(`M${hip[0] - 5} ${hip[1] + 4}L${knee[0] - 5} ${knee[1]}`, JEANS[0], 3);
  k.at({ from: [0, 0], to: foot, turn: foot[1] < GROUND - 4 ? 14 : 0 }, () => {
    k.shape('M-9 -9Q2 -12 6 -8Q15 -7 15 -1H-10Z', bare ? SKIN : near ? SHOE : 0xc3bcb0);
    k.line('M-9 -1.500H14', bare ? SHADE : SOLE, 2.6);
  });
}

const RAISED = { from: [80, 66], to: [80, 66], scale: 1.2 } as const;

/** The three-quarter head: grey-blue eyes, a grin in the beard, hair swept back. */
function standingHead(k: Ink): void {
  k.shape('M66 48V64Q80 72 94 64V48Z', SHADE);
  k.shape('M57 26Q55 44 62 52L98 54Q106 46 104 26Q80 6 57 26Z', SKIN).shape('M56 32Q50 31 51 38Q52 45 58 44Z', SKIN).line('M53.500 36Q56 37 56 41', SHADE, 1.5).dot(93, 42, 4.5, 2.2, BLUSH);
  k.shape('M58 38C57 52 58 62 63 68C68 78 78 84 86 85C96 82 103 74 104 62C106 54 105 46 104 41C101 46 97 47 92 46C88 43 82 43 77 47C70 49 62 46 58 38Z', BEARD).flat('M92 47C98 48 102 46 104 41C106 54 105 58 104 62C103 74 96 82 86 85C94 74 97 60 92 47Z', BEARD_DARK);
  k.line('M64 52C64 62 68 70 74 76M72 58C72 66 77 74 82 80M84 60C85 68 86 74 86 80M95 58C95 66 93 72 91 76', BEARD_DARK, 1.5).line('M68 53C68 60 71 66 75 70M79 60C80 66 82 71 84 75', BEARD_HI, 2);
  k.shape('M79 51Q87 54 95 49Q94 56 87 57Q81 56 79 51Z', WHITE, 0x6d2f26, 1.5).line('M76 48Q82 45 87 47.500Q92 44.500 98 46', BEARD_HI, 2.6).line('M89 34Q95 40 90 42Q88 42.500 86 41.500', SHADE, 2);
  for (const x of [75, 97]) eye(k, x, 34.5);
  k.line('M68 25.500Q75 22 82 26M91 26Q97 22.500 103 25.500', HAIR_DARK, 3);
  k.shape('M57 34C50 30 50 14 60 9C70 0 90 1 99 8C107 12 108 22 105 28C102 20 98 17 92 16C84 18 74 16 68 19C64 22 63 26 62 33L58 30Z', HAIR).flat('M57 34C52 30 51 20 55 14L60 18C58 24 59 28 62 33L58 30Z', HAIR_DARK);
  k.line('M92 16C84 10 74 10 64 16M97 10C88 5 76 6 66 11', HAIR_DARK, 1.5).line('M70 13.500C78 9 88 10 96 14M66 9Q74 4 84 4.500', HAIR_HI, 2.4);
}

/** The weather dance's hat (slice 46): a fur-trimmed leather cap, three feathers and a string of beads. */
function shamanHat(k: Ink): void {
  for (const [turn, vane] of [[-42, 0x5f83c2], [-18, 0xffd35a], [6, 0xc8302e]] as const) {
    k.at({ from: [0, 0], to: [76, 8], turn }, () => k.shape('M0 0C-9 -12 -8 -28 0 -38C8 -28 8 -12 0 0Z', vane).line('M0 0V-33', PAL.cream, 2));
  }
  k.shape('M50 25C48 4 60 -4 79 -4C99 -4 110 5 107 24Q78 14 50 25Z', PAL.wood).line('M58 10Q64 2 74 1', PAL.woodLight, 4);
  k.shape('M47 22Q78 11 110 21L111 29Q78 19 46 31Z', PAL.cream).line('M54 27L55 22M64 24L65 19M76 22V17M88 22L88 17M100 25L100 20', PAL.sand, 2.4);
  for (const [i, c] of [0xc8302e, 0xffd35a, 0x5f83c2].entries()) k.ball(52, 36 + i * 7, 3, 3, c);
}

/** Bestia across his arms (slice 16), her head over his far arm. */
function carriedDog(k: Ink): void {
  const [c, hi, dk] = [PAL.ginger, PAL.gingerLight, PAL.gingerDark];
  k.line('M54 108C42 108 38 118 42 128', INK, 11).line('M54 108C42 108 38 118 42 128', c, 6);
  k.limbs([{ pts: [[62, 112], [60, 130]], w: 8 }, { pts: [[112, 112], [118, 128]], w: 8 }], c, dk);
  k.shape('M50 108C50 94 66 92 84 94C102 92 118 94 118 108C118 122 104 124 84 123C64 124 50 122 50 108Z', c).flat('M56 114Q84 124 114 113Q112 122 84 122Q60 122 56 114Z', hi);
  k.line('M104 94Q100 108 104 122', PAL.harness, 6);
  k.shape('M108 86C108 74 126 72 132 80L142 86Q145 92 139 95L126 98C114 100 108 96 108 86Z', c).flat('M128 88L141 88Q143 92 138 94L127 96Z', hi);
  k.shape('M112 76C104 78 103 92 108 97Q115 94 118 80Z', dk).ball(141, 87, 2.6, 2.4, INK).dot(126, 83, 2, 2.4, INK);
}

const stick = (k: Ink, x: number, y: number, turn: number) => k.at({ from: [0, 0], to: [x, y], turn }, () => k.line('M-28 0L28 0M12 0L19 -8', INK, 9).line('M-28 0L28 0M12 0L19 -8', 0x9a6a3c, 5).line('M-26 -1H24', 0xc99a5c, 2));
const pebble = (k: Ink, x: number, y: number) => k.ball(x, y, 6, 3.4, PAL.stoneLight).dot(x - 2, y - 1, 2, 1, WHITE);

/** The hand with the horns up, held at `(x, y)`, for the arm that ends there. */
function horns(k: Ink, x: number, y: number, flip: boolean): void {
  k.at({ from: [142, 58], to: [x, y], flip }, () => {
    k.shape('M133 60Q131 47 134 44L132 30Q135 26 138 30L140 42H145L149 24Q153 21 155 25L152 46Q152 56 149 61Z', SKIN);
    k.line('M139 42V49M143.500 42V49M134 50Q140 54 146 50', SHADE, 1.7);
  });
}

export function pajkelWalkSprite(pose: PajWalkPose, dress: Dress = PLAIN): Sprite {
  const { pad, wear } = dress;
  const k = new Ink(PAJ_WALK_SIZE.w + 2 * pad.x, PAJ_WALK_SIZE.h + pad.top, pad.x, pad.top);
  const frame = /\d$/.test(pose) ? Number(pose.slice(-1)) : 0;
  const kind = pose.replace(/\d$/, '');
  const dance = kind === 'dance';
  const walking = kind === 'walk' || kind === 'carry';
  const top = dance ? BARE : topOf(wear);
  const passing = (walking || dance) && frame % 2 === 1;
  // How far the body comes down: a crouch, a bend, the highest point of a step.
  const drop = kind === 'crouch' ? 20 : kind === 'bend' ? 10 : passing ? -3 : 0;
  const tilt = kind === 'bend' ? 24 : kind === 'crouch' ? 10 : 0;

  // Legs: contact frames apart with the back heel up, passing frames with one foot lifted.
  const hipY = 180 + drop;
  const near = (knee: P2, foot: P2) => leg(k, true, [84, hipY], knee, foot, dance);
  const far = (knee: P2, foot: P2) => leg(k, false, [108, hipY], knee, foot, dance);
  if (kind === 'crouch' || kind === 'bend') {
    far([118, 202], [106, GROUND]);
    near([98, 204], [84, GROUND]);
  } else if (walking || dance) {
    if (frame === 0) far([98, 198], [82, GROUND - 5]), near([95, 196], [106, GROUND]);
    else if (frame === 1) far([112, 194], [104, GROUND - 9]), near([86, 198], [88, GROUND]);
    else if (frame === 2) near([80, 198], [70, GROUND - 5]), far([114, 196], [122, GROUND]);
    else near([94, 194], [86, GROUND - 9]), far([106, 198], [106, GROUND]);
  } else {
    far([109, 198], [109, GROUND]);
    near([83, 198], [82, GROUND]);
  }

  k.at({ from: [80, 128], to: [96, 180 + drop], scale: 0.926, turn: tilt }, () => {
    // The seat of the jeans (or the red shorts of the dance) under the hem.
    if (dance) {
      k.shape('M46 118H116L119 143L90 146L82 138L74 146L45 143Z', 0xc8302e).flat('M100 120H116L119 142L104 144Z', 0x8c1f2a).flat('M46 119H116V124H46Z', WHITE);
    } else k.flat('M56 116H105V141H56Z', JEANS[1]).flat('M92 118H105V141H92Z', JEANS[2]).line('M56 118V138M105 118V138', INK, 2.9);

    // The far arm, behind him.
    const FS: P2 = [118, 78];
    const swing = walking ? [-1, 0, 1, 0][frame] : 0;
    if (kind === 'walk') arm(k, top, FS, [127 + swing * -6, 100], [126 - swing * 14, 122 - Math.abs(swing) * 4], { far: true });
    else if (kind === 'stand' || kind === 'throw' || kind === 'flick') {
      if (kind === 'stand') arm(k, top, FS, [128, 100], [125, 124], { far: true });
    } else if (kind === 'stretch' || dance) {
      const high = dance ? frame % 2 === 0 : frame === 1;
      for (const flip of [true, false]) {
        k.at({ from: [79, 0], to: [79, 0], flip }, () => {
          const hand: P2 = high ? [145, 40] : [150, 50];
          arm(k, top, [116, 80], high ? [142, 78] : [138, 88], hand, { hand: !(high && !dance), band: high && !dance && !top.long });
          if (high && !dance) horns(k, hand[0], hand[1] + 2, false);
        });
      }
    }
    weave(k, top);

    // The body: broad shoulders, a good belly.
    const hem = top.coat ? 140 : 126;
    if (dance) {
      k.shape('M62 60C48 62 40 68 38 80L42 96Q38 112 47 122H116Q124 110 118 96L122 82C120 68 112 62 98 60Q80 68 62 60Z', SKIN).flat('M104 63C114 66 120 74 122 82L118 96Q124 110 116 122H103C111 104 110 82 104 63Z', SHADE);
      k.line('M80 110V113M56 92Q62 96 68 93M92 93Q98 96 104 92', SHADE, 2);
    } else {
      k.shape(`M62 60C44 64 36 70 34 84L45 98L42 ${hem}Q80 ${hem + 10} 120 ${hem}L117 98L126 86C124 71 118 64 98 60Q80 68 62 60Z`, CLOTH[1]);
      k.flat(`M104 62C118 65 124 73 126 86L117 97L120 ${hem}Q108 ${hem + 4} 98 ${hem + 5}C108 110 108 86 104 62Z`, CLOTH[2]).line('M50 76Q56 69 64 68', CLOTH[0], 4);
      k.line(`M50 ${hem - 8}Q62 ${hem - 2} 74 ${hem - 4}`, CLOTH[2], 1.8);
      if (top.coat) k.line('M84 84V146', CLOTH[2], 2);
    }
    weave(k, top);
    if (top.coat) for (const y of [96, 112, 128]) k.dot(88, y, 2, 2, WHITE);

    const NS: P2 = [42, 80];
    if (kind === 'carry') {
      arm(k, top, FS, [130, 100], [118, 118], { far: true });
      weave(k, top);
      carriedDog(k);
      arm(k, top, NS, [42, 116], [78, 124]);
    } else if (kind === 'stand' || kind === 'throw' || kind === 'flick') arm(k, top, NS, [35, 104], [38, 126]);
    else if (kind === 'walk') arm(k, top, NS, [36 - Math.max(0, swing) * 5, 103], [38 + swing * 13, 125 - Math.abs(swing) * 2]);
    else if (kind === 'crouch' || kind === 'bend') arm(k, top, NS, [44, 106], [60, 122]);
    weave(k, top);

    k.at(RAISED, () => {
      standingHead(k);
      if (dance) shamanHat(k);
      else pajHat(k, wear);
    });

    // What his other arm is doing in front of him.
    if (kind === 'throw') {
      stick(k, 146, 44, -28);
      arm(k, top, FS, [140, 84], [146, 48], { band: !top.long });
    } else if (kind === 'flick') {
      if (frame === 0) pebble(k, 136, 126);
      arm(k, top, FS, frame === 0 ? [138, 98] : [138, 94], frame === 0 ? [130, 116] : [158, 84]);
    } else if (kind === 'bend') arm(k, top, FS, [138, 104], [150, 128]);
    else if (kind === 'crouch') {
      if (frame === 1) pebble(k, 150, 122);
      arm(k, top, FS, [138, 98], frame === 1 ? [142, 112] : [142, 124]);
    }
    weave(k, top);
  });
  return k.done();
}
