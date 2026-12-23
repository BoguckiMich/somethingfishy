/**
 * Treasure chests in the fight (slice 53, GAME_DESIGN "Slice 53: Treasure"). Every number lives here; the rules are in core/treasure.ts.
 * Never on a trophy or a legendary (their fights are already a test of nerve).
 */
export const TREASURE_TUNING = {
  /** Chance that a fight (ordinary fish only) carries a chest. */
  chance: 0.12,
  /** The chest shows up this many seconds into the fight (uniform). */
  appearS: [1.5, 3] as [number, number],
  classic: {
    /** Total time the green zone must cover the chest (not in one go) to grab it. */
    needMs: 1500,
    /** The chest sits somewhere in this part of the bar (bar units 0..1), so a zone can always reach it. */
    posMin: 0.1,
    posMax: 0.9,
    /**
     * How long the chest stays on the bar after it shows (ms). The design said "until the fight ends", but a bot that detours at once grabbed 93 % of them
     * (docs/ECONOMY_SIM.md "Treasure"); 4.5 s gives 73 % for the decent bot and 62 % for a sloppy one. A miss costs nothing.
     */
    windowMs: 4500 as number | undefined,
  },
  line: {
    /**
     * Line fights are about half as long as Classic's and an easy fish is over soon after its first surge, so the glint shows up sooner than 1.5-3 s (seconds).
     * (With 1.5-3 s and 2 s of gold the decent bot grabbed 13 %: the needle is above the gold for the 2-3 s of every surge whatever the thumb does.)
     */
    appearS: [0.3, 1.0] as [number, number],
    /** Total time the needle must spend in the gold band while the glint is showing (not in one go). */
    needMs: 1200,
    /** The glint stays this long, then sinks away (longer than most fights, so it is there to the end). A miss costs nothing. */
    windowMs: 12000,
  },
};

/** What a chest holds, by weight. The jackpot is a big pile of coins (at the Old quarry a fossil she still lacks). */
export const LOOT_WEIGHTS = {
  coins: 50,
  bait: 28,
  treats: 11,
  lucky: 8,
  jackpot: 3,
} as const;
export type LootKind = keyof typeof LOOT_WEIGHTS;

export const LOOT_TUNING = {
  /** Coins in an ordinary chest, before the place's multiplier. */
  coins: { min: 20, max: 80 },
  /** The jackpot (3 %): a big pile of coins. */
  jackpotCoins: { min: 150, max: 250 },
  /** Special bait in a chest (one of the kinds her shop at this place sells). */
  bait: { min: 3, max: 5 },
  /** Dog treats in a chest. */
  treats: { min: 3, max: 5 },
  /** Coins are rounded to a multiple of this, so the card reads nicely. */
  round: 5,
};

/** The coin range scales a little with the place (the harder water pays a bit more). Unknown places count 1. */
export const PLACE_COIN_MUL: Record<string, number> = { 'quiet-lake': 1, 'river-bend': 1.15, 'old-quarry': 1.3, 'sea-pier': 1.45, 'frozen-pond': 1.15, 'underground-lake': 1.3 };

/** Pajkel's line the first time she ever finds a chest (a `seen` id). */
export const TREASURE_SEEN_ID = 'chest';
