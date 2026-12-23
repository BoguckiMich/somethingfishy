import type { TimeOfDay } from '../clock';
import type { FishPattern } from '../catchBar';
import type { ZoneId } from '../location';
import type { WeatherId } from './weather';

/**
 * `legendary` and `trophy` fish are not in the weighted spawn pool: they have their own rules (core/legendary.ts,
 * core/rare.ts). A trophy (slice 23d) is one of the three rare Quiet Lake fish: caught only under special conditions.
 */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary' | 'trophy';

export interface Species {
  id: string;
  name: string;
  zone: ZoneId;
  /** When it bites (all four = any time). */
  times: TimeOfDay[];
  rarity: Rarity;
  pattern: FishPattern;
  /** Base difficulty of the fight (0..1). Size adds up to +0.10. */
  difficulty: number;
  /** Length range in cm. */
  lengthCm: [number, number];
  /** Fake-out nibbles before the real bite (inclusive range). */
  nibbles: [number, number];
  /** The `a` in weight(g) = a * length(cm)^3: body shape (eel light, bream/carp heavy). */
  bodyFactor: number;
  /** Coins when sold (used from slice 7). */
  basePrice: number;
  /** The plural of the name when it is not the same as the singular (most fish are: "2 roach"); lower case in quest text. */
  plural?: string;
  /** One short, real fact (shown in the fish log later). */
  fact: string;
  /** Shown on the log tile while the species is unknown, instead of where and when. */
  logHint?: string;
  /** How Alex shows it off: at her chest (default), or hugged head-up with the tail on the dock (too big for the chest). */
  showOff?: 'chest' | 'hug';
  /** The weather it bites best in (slice 23b): the multiplier lives in data/weather.ts. Missing = no favourite. */
  likes?: WeatherId[];
  /**
   * An "odd catch" (slice 35b): a strange old fish (burbot, lamprey). The log card says so, and the Old quarry's "Living Fossils" bundle
   * (35d) counts them.
   */
  odd?: boolean;
  /**
   * A fish of a side place (slice 60, the Frozen pond): it has its own log page and is never counted in the "all fish" totals
   * or asked for by any story checklist or quest.
   */
  side?: boolean;
  /** This fish's own Classic bar numbers (slice 61; see FishProfile). The Line fight's are in SPECIES_LINE_TUNING. */
  classic?: { drainMul?: number; fillMul?: number };
}

const ANY: TimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];

/** The v1 roster (GAME_DESIGN section 3). Tunable data; the legendary arrives in slice 12. */
export const SPECIES: Species[] = [
  {
    id: 'roach', name: 'Roach', zone: 'shallow', times: ['dawn', 'day'], rarity: 'common', pattern: 'smooth', difficulty: 0.1,
    lengthCm: [12, 30], nibbles: [0, 1], bodyFactor: 0.0111, basePrice: 6,
    fact: 'Roach live in big schools and cope with murky water better than most fish.',
  },
  {
    id: 'rudd', name: 'Rudd', zone: 'shallow', times: ['dawn', 'day'], rarity: 'common', pattern: 'floater', difficulty: 0.15,
    lengthCm: [12, 30], nibbles: [0, 3], bodyFactor: 0.0125, basePrice: 7,
    fact: 'The rudd has an upturned mouth, which suits feeding at the water surface.',
  },
  {
    id: 'bleak', name: 'Bleak', zone: 'shallow', times: ['dawn', 'day'], rarity: 'common', pattern: 'darting', difficulty: 0.2,
    lengthCm: [8, 18], nibbles: [0, 1], bodyFactor: 0.0074, basePrice: 4,
    fact: 'Bleak swim in shoals near the surface and snap up insects that fall on the water.',
  },
  {
    id: 'perch', name: 'Perch', zone: 'shallow', times: ['day'], rarity: 'uncommon', pattern: 'darting', difficulty: 0.25,
    lengthCm: [10, 35], nibbles: [2, 4], bodyFactor: 0.0128, basePrice: 14,
    fact: 'Perch have dark vertical stripes and hunt small fish in groups.',
    likes: ['windy'],
  },
  {
    id: 'crucian', name: 'Crucian carp', zone: 'shallow', times: ANY, rarity: 'common', pattern: 'sinker', difficulty: 0.12,
    lengthCm: [10, 30], nibbles: [0, 3], bodyFactor: 0.0224, basePrice: 8,
    fact: 'Crucian carp can survive in ponds with almost no oxygen, even under winter ice.',
  },
  {
    id: 'eel', name: 'Eel', plural: 'Eels', zone: 'shallow', times: ['night'], rarity: 'uncommon', pattern: 'erratic', difficulty: 0.3,
    lengthCm: [40, 100], nibbles: [0, 3], bodyFactor: 0.0023, basePrice: 22,
    fact: 'European eels are born in the Sargasso Sea and travel thousands of kilometres to reach our waters.',
  },
  {
    id: 'ide', name: 'Ide', plural: 'Ides', zone: 'shallow', times: ['dawn', 'dusk'], rarity: 'uncommon', pattern: 'smooth', difficulty: 0.35,
    lengthCm: [20, 55], nibbles: [1, 3], bodyFactor: 0.012, basePrice: 18,
    fact: 'The ide is a silvery cousin of the roach that swims in schools and runs up rivers in spring.',
    likes: ['overcast'],
  },
  {
    id: 'asp', name: 'Asp', zone: 'shallow', times: ['day'], rarity: 'rare', pattern: 'darting', difficulty: 0.5,
    lengthCm: [30, 85], nibbles: [0, 1], bodyFactor: 0.0085, basePrice: 25,
    fact: 'The asp is a carp relative that hunts small fish and slaps the surface to stun them.',
    likes: ['windy'],
  },
  {
    id: 'bream', name: 'Bream', zone: 'deep', times: ANY, rarity: 'common', pattern: 'sinker', difficulty: 0.66,
    lengthCm: [25, 60], nibbles: [2, 4], bodyFactor: 0.0144, basePrice: 20,
    fact: 'Bream graze along the bottom for insect larvae and worms.',
    likes: ['rain'],
  },
  {
    id: 'tench', name: 'Tench', zone: 'deep', times: ['dawn', 'dusk'], rarity: 'uncommon', pattern: 'smooth', difficulty: 0.55,
    lengthCm: [25, 55], nibbles: [2, 4], bodyFactor: 0.0172, basePrice: 30,
    fact: 'The tench is covered in thick slime, and old folklore called it the doctor fish.',
    likes: ['overcast'],
  },
  {
    id: 'carp', name: 'Carp', zone: 'deep', times: ANY, rarity: 'uncommon', pattern: 'smooth', difficulty: 0.7,
    lengthCm: [35, 90], nibbles: [2, 4], bodyFactor: 0.0175, basePrice: 38,
    fact: 'Common carp can live for several decades.',
    likes: ['rain'],
  },
  {
    id: 'pike', name: 'Pike', zone: 'deep', times: ['day'], rarity: 'uncommon', pattern: 'darting', difficulty: 0.75,
    lengthCm: [40, 110], nibbles: [0, 1], bodyFactor: 0.008, basePrice: 45,
    fact: 'Pike are ambush predators that strike in a fraction of a second.',
    likes: ['windy'],
  },
  {
    id: 'zander', name: 'Zander', zone: 'deep', times: ['dusk', 'night'], rarity: 'uncommon', pattern: 'erratic', difficulty: 0.7,
    lengthCm: [35, 80], nibbles: [0, 3], bodyFactor: 0.0106, basePrice: 48,
    fact: 'Zander have large glassy eyes that help them hunt in murky water and at dusk.',
    likes: ['windy', 'overcast'],
  },
  {
    id: 'burbot', name: 'Burbot', zone: 'deep', times: ['night'], rarity: 'rare', pattern: 'erratic', difficulty: 0.65,
    lengthCm: [25, 75], nibbles: [0, 2], bodyFactor: 0.0088, basePrice: 60,
    fact: 'The burbot is the only freshwater cod and is most active at night and in winter.',
    likes: ['rain', 'fog'],
    odd: true,
  },
  {
    id: 'catfish', name: 'Catfish', zone: 'deep', times: ['night'], rarity: 'rare', pattern: 'sinker', difficulty: 0.85,
    lengthCm: [60, 180], nibbles: [0, 3], bodyFactor: 0.0074, basePrice: 100,
    fact: 'The wels catfish is the largest freshwater fish in Europe and can pass two metres in length.',
  },
  // The River bend's own species (slice 25d, RIVER_BEND.md section 5). Which place and band they bite in lives in data/locations.ts;
  // `zone` is only their main depth class (the barbel is "deep": it feeds on the bottom and is no pushover).
  {
    id: 'trout', name: 'Brown trout', zone: 'shallow', times: ['dawn', 'dusk'], rarity: 'uncommon', pattern: 'darting', difficulty: 0.4,
    lengthCm: [20, 70], nibbles: [0, 2], bodyFactor: 0.012, basePrice: 30,
    fact: 'Brown trout read the current like a menu: they sit just behind a stone and let the river deliver.',
    likes: ['rain', 'overcast'],
  },
  {
    id: 'grayling', name: 'Grayling', zone: 'shallow', times: ['day'], rarity: 'uncommon', pattern: 'floater', difficulty: 0.3,
    lengthCm: [20, 50], nibbles: [1, 3], bodyFactor: 0.0095, basePrice: 26,
    fact: 'Grayling smell faintly of thyme, which is where their Latin name comes from. The big sail on the back is for show.',
    likes: ['sunny'],
  },
  {
    id: 'nase', name: 'Nase', zone: 'shallow', times: ['day'], rarity: 'common', pattern: 'smooth', difficulty: 0.12,
    lengthCm: [15, 45], nibbles: [0, 1], bodyFactor: 0.0116, basePrice: 6,
    fact: 'The nase scrapes algae off river stones with a sharp-edged lip, and travels in big crowds.',
    likes: ['sunny'],
  },
  {
    id: 'chub', name: 'Chub', zone: 'shallow', times: ANY, rarity: 'common', pattern: 'smooth', difficulty: 0.2,
    lengthCm: [15, 60], nibbles: [0, 2], bodyFactor: 0.016, basePrice: 9,
    fact: 'Some anglers swear a chub once winked at them; the chub has no comment.',
  },
  {
    id: 'barbel', name: 'Barbel', zone: 'deep', times: ['dusk', 'night'], rarity: 'uncommon', pattern: 'sinker', difficulty: 0.68,
    lengthCm: [30, 90], nibbles: [2, 4], bodyFactor: 0.0116, basePrice: 42,
    fact: 'Barbel feel along the river bed with four whiskers, and taste with them too.',
    likes: ['rain'],
  },
  {
    id: 'vimba', name: 'Vimba', zone: 'shallow', times: ['dawn', 'day'], rarity: 'uncommon', pattern: 'smooth', difficulty: 0.3,
    lengthCm: [20, 45], nibbles: [1, 3], bodyFactor: 0.0128, basePrice: 20,
    fact: 'Vimba swim upstream in summer to spawn, and for a few weeks their bellies glow orange.',
    likes: ['overcast'],
  },
  // The Old quarry's own species (slice 35b, OLD_QUARRY.md section 5). Which band and hour they bite in lives in data/locations.ts; `zone` is only the
  // depth class (the whitefish and lamprey are "deep": they live on and below the drop-off; the vendace is a small shoal fish, so "shallow"). The burbot above is shared with the lake.
  {
    id: 'orfe', name: 'Golden orfe', zone: 'shallow', times: ['day'], rarity: 'common', pattern: 'smooth', difficulty: 0.14,
    lengthCm: [20, 55], nibbles: [0, 2], bodyFactor: 0.012, basePrice: 10,
    fact: 'Someone released a few golden orfe here in 1960. Now there are hundreds, all very pleased with themselves.',
    likes: ['sunny'],
  },
  {
    id: 'ruffe', name: 'Ruffe', zone: 'shallow', times: ANY, rarity: 'common', pattern: 'darting', difficulty: 0.2,
    lengthCm: [8, 22], nibbles: [0, 1], bodyFactor: 0.0125, basePrice: 5,
    fact: 'The ruffe wears a spiny crown on its back and a coat of slime, and bites almost anything. Cheap and cheerful.',
  },
  {
    id: 'vendace', name: 'Vendace', zone: 'shallow', times: ['dawn', 'dusk'], rarity: 'common', pattern: 'floater', difficulty: 0.18,
    lengthCm: [12, 32], nibbles: [0, 3], bodyFactor: 0.0075, basePrice: 8,
    fact: 'Vendace travel in silver crowds through cold, clear water, and are gone from the top by breakfast.',
    likes: ['overcast'],
  },
  {
    id: 'whitefish', name: 'Whitefish', plural: 'Whitefish', zone: 'deep', times: ['day'], rarity: 'uncommon', pattern: 'smooth', difficulty: 0.5,
    lengthCm: [25, 65], nibbles: [1, 3], bodyFactor: 0.0105, basePrice: 24,
    fact: 'The whitefish needs water so clean you could read through it, which is why it likes the quarry.',
    likes: ['sunny'],
  },
  {
    id: 'lamprey', name: 'Lamprey', plural: 'Lampreys', zone: 'deep', times: ['dawn', 'night'], rarity: 'uncommon', pattern: 'sinker', difficulty: 0.7,
    lengthCm: [25, 60], nibbles: [2, 4], bodyFactor: 0.0017, basePrice: 36,
    fact: 'It has a mouth like a sink plug, and a grudge. Its family is 360 million years old and has not changed its mind.',
    odd: true,
  },
  // The Sea pier's own species (slice 51b, docs/SEA_PIER.md section 5). Which band, hour and tide they bite in lives in data/locations.ts and core/seaTide.ts; `zone` is only
  // the depth class (herring, mackerel, flounder and garfish are "shallow": surf and posts fish; the bass, cod and conger are "deep": they live out where the water is dark).
  // The eel is shared with the lake and bites in the open sea at night.
  {
    id: 'herring', name: 'Herring', plural: 'Herring', zone: 'shallow', times: ['dawn', 'dusk'], rarity: 'common', pattern: 'floater', difficulty: 0.2,
    lengthCm: [15, 38], nibbles: [0, 3], bodyFactor: 0.0074, basePrice: 11,
    fact: 'Herring talk to each other by farting. Scientists checked. Twice.',
    likes: ['overcast'],
  },
  {
    id: 'mackerel', name: 'Mackerel', plural: 'Mackerel', zone: 'shallow', times: ['day'], rarity: 'common', pattern: 'darting', difficulty: 0.34,
    lengthCm: [20, 55], nibbles: [0, 1], bodyFactor: 0.0085, basePrice: 14,
    fact: 'Mackerel wear tiger stripes and must keep swimming all their lives. No naps.',
    likes: ['sunny'],
  },
  {
    id: 'flounder', name: 'Flounder', plural: 'Flounder', zone: 'shallow', times: ANY, rarity: 'common', pattern: 'sinker', difficulty: 0.2,
    lengthCm: [20, 50], nibbles: [2, 4], bodyFactor: 0.0105, basePrice: 16,
    fact: 'One eye moved house when the flounder was young. Now both live on the sky side.',
  },
  {
    id: 'garfish', name: 'Garfish', plural: 'Garfish', zone: 'shallow', times: ['day'], rarity: 'uncommon', pattern: 'darting', difficulty: 0.32,
    lengthCm: [35, 78], nibbles: [0, 2], bodyFactor: 0.0011, basePrice: 30,
    fact: 'Its bones are bright green. Bright green. It is fine.',
    likes: ['sunny'],
    showOff: 'hug',
  },
  {
    id: 'seabass', name: 'Sea bass', plural: 'Sea bass', zone: 'deep', times: ['dawn', 'day', 'dusk'], rarity: 'uncommon', pattern: 'smooth', difficulty: 0.6,
    lengthCm: [30, 80], nibbles: [1, 3], bodyFactor: 0.0115, basePrice: 42,
    fact: 'Sea bass love rough water. They ride the rising tide in and hunt in the foam.',
    likes: ['windy'],
  },
  {
    id: 'cod', name: 'Cod', plural: 'Cod', zone: 'deep', times: ['dusk', 'night'], rarity: 'uncommon', pattern: 'sinker', difficulty: 0.66,
    lengthCm: [30, 110], nibbles: [2, 4], bodyFactor: 0.009, basePrice: 46,
    fact: 'A cod has a whisker on its chin and a head a third of its length. It is not sorry.',
    likes: ['rain', 'fog'],
  },
  {
    id: 'conger', name: 'Conger eel', plural: 'Conger eels', zone: 'deep', times: ['night'], rarity: 'rare', pattern: 'erratic', difficulty: 0.7,
    lengthCm: [60, 200], nibbles: [0, 2], bodyFactor: 0.003, basePrice: 85,
    fact: 'It has more teeth than opinions. Barely.',
    odd: true,
    showOff: 'hug',
  },
  {
    // Trophies (slice 23d): not in the weighted pool; spawn rules and tunables in core/data/rare.ts. The fight is harder than
    // the base difficulty suggests (it also slips away after a few seconds outside the green zone). basePrice is the worth;
    // a trophy is never bagged or sold, it goes on the trophy board. `times` is only informational.
    id: 'goldenTench', name: 'Golden tench', zone: 'deep', times: ['dawn', 'dusk'], rarity: 'trophy', pattern: 'darting', difficulty: 0.8,
    lengthCm: [45, 70], nibbles: [2, 4], bodyFactor: 0.0172, basePrice: 400,
    fact: 'Golden tench are real: a pale, yellow-orange form that breeders prize. This one has a red eye.',
    logHint: 'They say a golden tench rises in the rain, when the light is low.',
  },
  {
    id: 'mossback', name: 'Old Mossback', zone: 'deep', times: ['dawn', 'day', 'dusk', 'night'], rarity: 'trophy', pattern: 'sinker', difficulty: 0.9,
    lengthCm: [85, 130], nibbles: [2, 4], bodyFactor: 0.014, basePrice: 600,
    fact: 'A carp so old that moss grows on its back. Some say it was here before the dock.',
    logHint: 'An old carp, green as the shore, comes out of the fog for a sweet bite far out.',
    showOff: 'hug',
  },
  {
    id: 'silverGhost', name: 'Silver ghost', zone: 'shallow', times: ['day'], rarity: 'trophy', pattern: 'darting', difficulty: 0.8,
    lengthCm: [24, 40], nibbles: [1, 3], bodyFactor: 0.0074, basePrice: 300,
    fact: 'A bleak so pale it is almost white. It shimmers for a moment and is gone.',
    logHint: 'On bright noons, something pale flickers in the shallows. It likes maggots.',
  },
  {
    // The River bend's three trophies (slice 25f): same rules as the lake's, written against the river's bands in core/data/rare.ts.
    id: 'lantern', name: 'Rainbow trout "Lantern"', zone: 'shallow', times: ['night'], rarity: 'trophy', pattern: 'darting', difficulty: 0.8,
    lengthCm: [45, 75], nibbles: [2, 4], bodyFactor: 0.0105, basePrice: 450,
    fact: 'Some rainbow trout carry a faint glow in their spots, which scientists blame on the dark and an overactive imagination.',
    logHint: 'When it rains after dark, the riffle lights up like a window.',
  },
  {
    id: 'barbelKing', name: 'The Barbel King', zone: 'deep', times: ['dawn', 'dusk'], rarity: 'trophy', pattern: 'sinker', difficulty: 0.95,
    lengthCm: [90, 130], nibbles: [2, 4], bodyFactor: 0.0072, basePrice: 650,
    fact: 'Barbel can live for twenty years or more, and the old ones grow whiskers like a walrus. This one has earned them.',
    logHint: 'The old king eats at dawn or dusk, when the sky cannot make up its mind.',
    showOff: 'hug',
  },
  {
    id: 'ferryPike', name: 'Ferry pike', zone: 'shallow', times: ['day'], rarity: 'trophy', pattern: 'darting', difficulty: 0.85,
    lengthCm: [100, 140], nibbles: [1, 3], bodyFactor: 0.0033, basePrice: 550,
    fact: 'A big pike hangs in the shade of anything that overhangs the water, and strikes whatever dangles in it. Even a rope.',
    logHint: 'Something hunts under the rope when the wind shakes it.',
    showOff: 'hug',
  },
  {
    // The Old quarry's three trophies (slice 35e, docs/OLD_QUARRY.md section 5): written like the river's, rules in core/data/rare.ts.
    id: 'oldCopper', name: 'Old Copper', zone: 'shallow', times: ['dawn'], rarity: 'trophy', pattern: 'smooth', difficulty: 0.8,
    lengthCm: [60, 85], nibbles: [2, 4], bodyFactor: 0.012, basePrice: 500,
    fact: 'Golden orfe live for twenty years, and the old ones turn the colour of a coin that has been in a pocket for a long time.',
    logHint: 'At first light, when the sky is grey, something copper patrols the ledge.',
    showOff: 'hug',
  },
  {
    id: 'glassPike', name: 'Glass pike', zone: 'deep', times: ['day'], rarity: 'trophy', pattern: 'darting', difficulty: 0.85,
    lengthCm: [90, 130], nibbles: [1, 3], bodyFactor: 0.0033, basePrice: 600,
    fact: 'In very clear water a pike can look half made of glass. You can count its ribs. It can count yours.',
    logHint: 'Not every shadow belongs to a small fish.',
    showOff: 'hug',
  },
  {
    id: 'miner', name: 'The Miner', zone: 'deep', times: ['night'], rarity: 'trophy', pattern: 'sinker', difficulty: 0.9,
    lengthCm: [95, 130], nibbles: [2, 4], bodyFactor: 0.0072, basePrice: 650,
    fact: 'Burbot hunt in the dark and the cold, and this one carries a pale lamp. Nobody asked it to work nights.',
    logHint: 'When it rains on the quarry at night, the Miner goes back to work.',
    showOff: 'hug',
  },
  {
    // The Sea pier's three trophies (slice 51d, docs/SEA_PIER.md section 5): rules in core/data/rare.ts. `times` is only informational (the rules hold the clock and the tide).
    id: 'harbourmaster', name: 'The Harbourmaster', zone: 'deep', times: ['night'], rarity: 'trophy', pattern: 'sinker', difficulty: 0.9,
    lengthCm: [115, 160], nibbles: [2, 4], bodyFactor: 0.0085, basePrice: 700,
    fact: 'Cod can live for twenty years, and the old ones turn up in the same harbours year after year. Some scars are a kind of signature.',
    logHint: 'When the foghorn sounds, the Harbourmaster makes his rounds.',
    showOff: 'hug',
  },
  {
    id: 'silverKing', name: 'Silver King', zone: 'shallow', times: ['dawn', 'day', 'dusk', 'night'], rarity: 'trophy', pattern: 'darting', difficulty: 0.79, // Classic evened out 2026-12-08 (was 0.85: 36 % for a decent thumb)
    lengthCm: [90, 115], nibbles: [1, 3], bodyFactor: 0.0085, basePrice: 650,
    fact: 'Sea bass follow the rising tide in close to hunt in the surf, especially when the wind churns the water. They like a lure that flashes.',
    logHint: 'Something silver rides the rising tide when the wind is up. It wants a lure, not a worm.',
    showOff: 'hug',
  },
  {
    id: 'oldFlat', name: 'Old Flat', zone: 'shallow', times: ['day'], rarity: 'trophy', pattern: 'sinker', difficulty: 0.92, // Classic evened out 2026-12-08 (was 0.8: 96 %)
    lengthCm: [70, 100], nibbles: [2, 4], bodyFactor: 0.0125, basePrice: 550,
    fact: 'A young flounder starts out like any fish, then one eye moves house. This one has had a very long time to get comfortable.',
    logHint: 'At low tide, something as big as a door lies in the sand.',
    showOff: 'hug',
  },
  {
    // Legendary (slice 12): not in the weighted pool. Spawn rule and tunables: core/data/legendary.ts.
    // basePrice 0: it is never sold. `times` is only informational; the rule is the clock window.
    id: 'pale', name: 'The Pale One', zone: 'deep', times: ['night'], rarity: 'legendary', pattern: 'abyssal', difficulty: 0.9,
    lengthCm: [150, 220], nibbles: [0, 1], bodyFactor: 0.01, basePrice: 0,
    fact: 'No one has caught it twice. No one remembers why.',
    logHint: 'Deep, far water. When the clock shows 3.',
    showOff: 'hug',
  },
  {
    // The Ferryman (slice 25f): the river's legendary. Not in the weighted pool; rule and tunables in core/data/legendary.ts.
    id: 'ferryman', name: 'The Ferryman', zone: 'deep', times: ['dusk'], rarity: 'legendary', pattern: 'abyssal', difficulty: 0.9,
    lengthCm: [220, 320], nibbles: [0, 1], bodyFactor: 0.0055, basePrice: 0,
    fact: 'Sturgeons are older than the dinosaurs, and this one acts like it.',
    logHint: 'The deep pool by the far post, at dusk, when the rope creaks by itself.',
    showOff: 'hug',
  },
  {
    // The Ironjaw (slice 35e): the quarry's legendary, an armoured placoderm. Not in the weighted pool; rule and tunables in core/data/legendary.ts.
    id: 'ironjaw', name: 'The Ironjaw', zone: 'deep', times: ['day'], rarity: 'legendary', pattern: 'abyssal', difficulty: 0.9,
    lengthCm: [280, 400], nibbles: [0, 1], bodyFactor: 0.0055, basePrice: 0,
    fact: 'Its kind died out 360 million years ago. It did not get the message.',
    logHint: 'The deepest water at noon, when the light reaches the bottom.',
    showOff: 'hug',
  },
  {
    // The Other Angler (slice 51d): the sea's legendary, a deep-sea anglerfish with a lantern. Not in the weighted pool; rule and tunables in core/data/legendary.ts.
    id: 'otherAngler', name: 'The Other Angler', zone: 'deep', times: ['night'], rarity: 'legendary', pattern: 'abyssal', difficulty: 0.9,
    lengthCm: [140, 220], nibbles: [0, 1], bodyFactor: 0.012, basePrice: 0,
    fact: "It has fished longer than you've lived.",
    logHint: 'The deep open sea, after midnight at high tide, when a faint light bobs far out.',
    showOff: 'hug',
  },
  // The Frozen pond (slice 60): a pale pike that hunts under the ice. Which depth and how it takes the bait live in data/ice.ts.
  {
    id: 'frostjaw', name: 'The Frostjaw', zone: 'deep', times: ['dusk', 'night'], rarity: 'legendary', pattern: 'abyssal', difficulty: 0.98,
    lengthCm: [130, 190], nibbles: [0, 1], bodyFactor: 0.0068, basePrice: 0,
    fact: 'It has not thawed since before the pond had a name.',
    logHint: 'Half way down under the ice, after dark, for a bait that dances gently.',
    showOff: 'hug',
    side: true,
  },
  // The Underground lake (slice 61): the cave's own three and its legendary. `side`, so no total, quest or checklist ever counts them.
  {
    id: 'blindCrucian', name: 'Blind crucian', plural: 'Blind crucians', zone: 'shallow', times: ANY, rarity: 'common', pattern: 'smooth', difficulty: 0.14,
    lengthCm: [10, 28], nibbles: [1, 2], bodyFactor: 0.017, basePrice: 9,
    fact: 'White as milk, with skin where the eyes were. In the dark there is nothing to miss.',
    side: true,
  },
  {
    id: 'glowGudgeon', name: 'Glow gudgeon', plural: 'Glow gudgeons', zone: 'shallow', times: ANY, rarity: 'common', pattern: 'erratic', difficulty: 0.2,
    lengthCm: [7, 16], nibbles: [1, 3], bodyFactor: 0.0095, basePrice: 8,
    fact: 'It carries its own light. Nobody has asked what it is looking for.',
    side: true,
  },
  {
    id: 'caveCatfish', name: 'Cave catfish', plural: 'Cave catfish', zone: 'deep', times: ANY, rarity: 'uncommon', pattern: 'abyssal', difficulty: 0.45,
    lengthCm: [30, 85], nibbles: [0, 1], bodyFactor: 0.008, basePrice: 42,
    fact: 'Long whiskers, no hurry. It finds supper by the taste of the water.',
    side: true,
  },
  {
    id: 'firstborn', name: 'The Firstborn', zone: 'deep', times: ['night'], rarity: 'legendary', pattern: 'abyssal', difficulty: 0.95,
    lengthCm: [230, 320], nibbles: [0, 1], bodyFactor: 0.0062, basePrice: 0,
    fact: 'The elder of the Pale One. It was already old when the water was new.',
    classic: { drainMul: 2.4, fillMul: 1.4 },
    logHint: 'The black water, after dark, to something that glows.',
    showOff: 'hug',
    side: true,
  },
];

/** The species that bite through a weighted pool (everything but the legendaries and the trophies), a side place's own included. */
export const BITING_SPECIES: Species[] = SPECIES.filter((s) => s.rarity !== 'legendary' && s.rarity !== 'trophy');
/** The pool species of the story's road: what quests, totals, the plain zones and the lake's pool know. A side place's own are never among them. */
export const POOL_SPECIES: Species[] = BITING_SPECIES.filter((s) => !s.side);
/** The species the "all fish" totals count: everything but the side places' own (the Frostjaw). */
export const COUNTED_SPECIES: Species[] = SPECIES.filter((s) => !s.side);

export function speciesById(id: string): Species | undefined {
  return SPECIES.find((s) => s.id === id);
}

/** True for a legendary species (never in the normal pool, never bagged or sold). */
export const isLegendary = (s: Species | undefined): boolean => s?.rarity === 'legendary';

/** True for a trophy species (slice 23d): never bagged or sold, it goes on the trophy board. */
export const isTrophy = (s: Species | undefined): boolean => s?.rarity === 'trophy';

/** A legendary or a trophy: no stars, no checklist slot, no species quest, no fish-knowledge rows. */
export const isUnique = (s: Species | undefined): boolean => s?.rarity === 'legendary' || s?.rarity === 'trophy';
