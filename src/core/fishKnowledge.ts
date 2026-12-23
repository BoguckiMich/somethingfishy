import { tx } from '../i18n';
import { BAITS, type Bait } from './data/baits';
import { isUnique, type Species } from './data/fish';
import { KNOWLEDGE_TIERS, NOT_FUSSY } from './data/fishKnowledge';
import { WEATHER_WORDS, type WeatherId } from './data/weather';
import { starFor } from './data/stars';
import { weightG } from './fish';
import { LURES } from './data/spinning';
import { favouriteLureIds } from './spinning';

/** One extra line on a species' log card (slice 22e). */
export interface KnowledgeRow {
  kind: 'range' | 'bait' | 'weather' | 'gold' | 'lure';
  /** Catches needed to learn it. */
  need: number;
  unlocked: boolean;
  /** The line itself; for a locked row "??? · catch 5 to learn". */
  text: string;
  /** For `bait`: the favourite baits (empty = not fussy). */
  baitIds: string[];
  /** For `weather` (slice 23b): the weathers it likes, shown with their icons. */
  weatherIds: WeatherId[];
  /** For `lure` (slice 32): the favourite lures (lure ids). */
  lureIds?: string[];
}

/** "20 g", "300 g", "1.6 kg", "43 kg": two significant figures, kg from 1000 g. */
export function formatWeightRounded(grams: number): string {
  if (grams < 100) return `${Math.max(1, Math.round(grams / 5) * 5)} g`;
  if (grams < 1000) return `${Math.round(grams / 10) * 10} g`;
  const kg = grams / 1000;
  return kg < 10 ? `${kg.toFixed(1)} kg` : `${Math.round(kg)} kg`;
}

/** "12-30 cm · 20-300 g" from the species data. */
export function sizeRangeText(species: Species): string {
  const [min, max] = species.lengthCm;
  const lo = formatWeightRounded(weightG(species, min));
  const hi = formatWeightRounded(weightG(species, max));
  // Same unit twice: say it once ("1.6-43 kg" only when both are kg).
  const [loN, loU] = lo.split(' ');
  const [hiN, hiU] = hi.split(' ');
  const weight = loU === hiU ? `${loN}-${hiN} ${hiU}` : `${lo}-${hi}`;
  return `${min}-${max} cm · ${weight}`;
}

/** The baits that boost this species by name (several can). Rarity boosts are not a "favourite". */
export function favouriteBaits(species: Species, baits: readonly Bait[] = BAITS): { id: string; name: string }[] {
  return baits.filter((b) => b.speciesBoost?.ids.includes(species.id)).map((b) => ({ id: b.id, name: b.name }));
}

/** The shortest whole length that earns the gold star. */
export function goldFromCm(species: Species): number {
  const [min, max] = species.lengthCm;
  for (let cm = min; cm <= max; cm++) if (starFor(species, cm) === 'gold') return cm;
  return max;
}

/** The extra lines of the card, unlocked by `count` catches. The legendary has none; old saves unlock from their counts. */
/** `withLures` (she owns the spinning rod, slice 32) adds the "Likes: <lure>" row of a predator, unlocked with the favourite bait's catches and hidden until then. */
export function knowledgeRows(species: Species, count: number, withLures = false): KnowledgeRow[] {
  if (isUnique(species)) return [];
  const lock = (need: number) => tx('??? · catch {0} to learn', need);
  const baits = favouriteBaits(species);
  const likes = species.likes ?? [];
  const lures = withLures ? favouriteLureIds(species.id, LURES) : [];
  const rows: { kind: KnowledgeRow['kind']; need: number; text: string; baitIds: string[]; weatherIds: WeatherId[]; lureIds?: string[] }[] = [
    { kind: 'range', need: KNOWLEDGE_TIERS.range, text: sizeRangeText(species), baitIds: [], weatherIds: [] },
    {
      kind: 'bait',
      need: KNOWLEDGE_TIERS.bait,
      text: baits.length ? tx('Bites best on: {0}', baits.map((b) => b.name.toLowerCase()).join(', ')) : tx(NOT_FUSSY),
      baitIds: baits.map((b) => b.id),
      weatherIds: [],
    },
    // The weather it likes comes with the favourite bait; a species with none has no such line, and it stays hidden until learned.
    ...(likes.length > 0 && count >= KNOWLEDGE_TIERS.bait
      ? [{ kind: 'weather' as const, need: KNOWLEDGE_TIERS.bait, text: tx('Likes: {0}', likes.map((w) => tx(WEATHER_WORDS[w])).join(', ')), baitIds: [], weatherIds: likes }]
      : []),
    ...(lures.length > 0 && count >= KNOWLEDGE_TIERS.bait
      ? [{ kind: 'lure' as const, need: KNOWLEDGE_TIERS.bait, text: tx('Likes: {0}', lures.map((id) => LURES.find((l) => l.id === id)!.name.toLowerCase()).join(', ')), baitIds: [], weatherIds: [], lureIds: lures }]
      : []),
    { kind: 'gold', need: KNOWLEDGE_TIERS.gold, text: tx('Gold from {0} cm', goldFromCm(species)), baitIds: [], weatherIds: [] },
  ];
  return rows.map((r) => {
    const unlocked = count >= r.need;
    return { ...r, unlocked, text: unlocked ? r.text : lock(r.need), baitIds: unlocked ? r.baitIds : [] };
  });
}
