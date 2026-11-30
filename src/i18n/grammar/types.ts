import type { CookMethod, SpiceId } from '../../core/data/kitchen';

/** The sentence pieces that need real grammar, per language (the rest is plain tables in `en/words.ts` / `pl/words.ts`). */
export interface Grammar {
  /** "Grilled perch", "Smoked eel with juniper" / "Grillowany okoń", "Wędzony węgorz z jałowcem". */
  dishName(d: { speciesId: string; method: CookMethod; spice?: SpiceId }): string;
  /** The species as the object of "Catch ...": EN "a perch" for 1 and "roach" / "eels" for more; PL the accusative for 1, then "płocie" / "płoci". */
  speciesPhrase(speciesId: string, n: number): string;
  /** A bait in the quest reward line ("+4 corn"); undefined for an id that is not a bait (the line then leaves it out). */
  baitInReward(id: string, n: number): string | undefined;
  /** A bait in a checklist bundle's reward line ("+10 fish strip"). */
  baitInChecklist(id: string, n: number): string;
}
