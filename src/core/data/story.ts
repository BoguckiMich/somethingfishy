import { tr } from '../../i18n';

/**
 * Story chapters (GAME_DESIGN section 3, slice 21). Texts are copied from docs/STORY.md section 3
 * (bottle <= 90 characters, bubble <= 40, card lines <= ~38). The rules live in core/story/; the
 * pictures in scenes/StoryView.ts. Chapter and line ids are saved: never rename them.
 *
 * Every place has its own ordered chapter list (Quiet Lake Q1-Q7, River bend R1-R6 since slice 25e, Old quarry O1-O7 since slice 35d);
 * the sea slots in later as one more key of CHAPTERS.
 */

/** How a chapter is told. */
export type ChapterKind =
  /** A sealed story bottle on the water; tapping it opens the note card. */
  | 'bottle'
  /** The duck takes Pajkel's sandwich (plays on its own). */
  | 'duck'
  /** The star reflection that blinks at night; the same chapter is a bottle by day or when Pajkel is awake. */
  | 'blink'
  /** Wet footprints on the dock (plays on its own). */
  | 'prints'
  /** A story card only (River bend R2, R6): it opens when she is calm, and closing it counts as seen. */
  | 'card'
  /** A story card, then Bestia's stick floats upstream out of sight (R1; plays on its own after the card). */
  | 'stick'
  /** The duck comes round the bend with a worm in its beak (R4; plays on its own). */
  | 'duckWorm'
  /** A glint in the quarry wall: tap it and the fossil shows (O3; the "Fossil found!" card follows and counts the chapter as seen). */
  | 'fossil'
  /** The ring of carved stones on the bottom at noon (O4; a tap and a cloud covers the sun; plays on its own). */
  | 'ring'
  /** The closed eye under the shelf by night (O5); the day version is a sealed bottle. */
  | 'eye'
  /** A story card, then dozens of corked empty bottles bob along the pier posts (S1; plays on its own after the card). */
  | 'posts'
  /** Three gulls land on the rail in a row; one distracts, two steal Pajkel's chips (S2; plays on its own). */
  | 'gulls'
  /** The finale (S5, slice 51f): the sea goes flat, a huge pale eye opens far out, a slow wave leaves a shining scale on the planks; plays on its own, then a tap and two cards. */
  | 'finale';

/** A chapter's card: a title and 2-4 short lines; with `tagLast` the last line is drawn as a gate tag (R6); with `plate` the lines from `from` on are drawn as a rusty sign or a folded note (O2, O7). */
export interface ChapterCard {
  title: string;
  lines: readonly string[];
  tagLast?: boolean;
  plate?: { from: number; look: 'rust' | 'paper' };
}

export interface ChapterDef {
  id: string;
  /** Place id (a `Location.id`); she must be there to get it. */
  place: string;
  kind: ChapterKind;
  /** The bottle's note (kind bottle; for blink: the day version). */
  text?: string;
  /** The card (kinds card and stick). */
  card?: ChapterCard;
  /** A sealed bottle that drifts slowly upstream instead of floating still (the river's R3). */
  drift?: true;
  /** The chapter is the ending: it ignores the day's cap (the finale, S5; STORY.md section 3). */
  ignoresCap?: true;
  /** Pajkel lines (ids of STORY_LINES) said before the picture appears (queued if he sleeps). */
  before?: readonly string[];
  /** Pajkel lines said after she has seen the chapter (queued; they wait while he sleeps). */
  after: readonly string[];
}

export const STORY_LINES: Record<string, string> = {
  // Slice 42: the "enough for today" line and the reactions to R5 and O6 (keys `pajkel.story.*`; getters, so they follow the language).
  get capToday() { return tr('pajkel.story.capToday'); },
  get r5() { return tr('pajkel.story.r5'); },
  get o6() { return tr('pajkel.story.o6'); },
  q1: 'A pen pal! Ask if they have snacks.',
  q2a: 'HEY. That was MY sandwich.',
  q2b: "...I know it's you, duck.",
  q3: 'Map says this lake is 9 metres deep.',
  q4: 'Did I miss something? Again?',
  q5a: '{dog}, did you go swimming?',
  q5b: '...{dog} is completely dry.',
  q6: 'Pale one? Like a really white bream?',
  q7: "Road trip? I'll fix the road!",
  /** Q7 told after the road was already fixed. */
  q7Road: "Good thing the road's already fixed!",
  pale: 'You caught WHAT? I was asleep?!',
  // River bend (slice 25e)
  r1: "...sticks don't do that.",
  r2: 'Back never, right? Classic W.',
  r4a: 'Is that... OUR duck? It followed us?',
  r4b: 'Fine. Duck is family now. Duck, sit.',
  r6: "Road to the quarry. I'm driving!",
  ferryman: 'It nodded. At you. A fish nodded at you.',
  // The Ironjaw bonus beat (slice 35e); STORY.md has no Pajkel line for it, this one is the build's.
  ironjaw: 'Armour. On a FISH. I am fine. I am fine.',
  // The Other Angler bonus beat (slice 51d); STORY.md has only the card, this line is the build's.
  otherAngler: 'A LANTERN. Of course. Why not.',
  // Old quarry (slice 35d)
  o1: '{dog}, no swimming. Stick only.',
  o2: 'Who digs a lake by accident?',
  o3: 'DINOSAUR! ...no. Older. Still counts!',
  /** O5 told by night: Pajkel says it at 05:00 when he wakes (the queue waits while he sleeps). The day bottle has no line. */
  o5: 'Why is {water}... warm?',
  o7: "Beach! I'm bringing two sandwiches.",
  // Sea pier (slice 51c). S1 and S3 have no Pajkel line in STORY.md.
  s2a: 'The gulls are organised. Unionised.',
  s2b: 'Duck would never. Duck has honour.',
  s4: "That's a final-boss line. 100%.",
  // The finale (slice 51f): said live while the shine lies on the planks (never queued), and the epilogue's line the morning after the Pale One came back.
  s5: '...okay. I saw that one.',
  e1: 'Old friend of yours?',
};

export const CHAPTERS: Record<string, readonly ChapterDef[]> = {
  'quiet-lake': [
    { id: 'Q1', place: 'quiet-lake', kind: 'bottle', text: 'To whoever fishes here next: the lake is deeper than it looks. Be kind to it. — W.', after: ['q1'] },
    { id: 'Q2', place: 'quiet-lake', kind: 'duck', after: ['q2a', 'q2b'] },
    {
      id: 'Q3',
      place: 'quiet-lake',
      kind: 'bottle',
      text: 'My line went down 40 metres last night. The map says 9. One of us is lying. — W.',
      before: ['q3'],
      after: [],
    },
    { id: 'Q4', place: 'quiet-lake', kind: 'blink', text: "Count the stars in the lake some night. Then count the sky. Don't tell me the answer. — W.", after: [] },
    { id: 'Q5', place: 'quiet-lake', kind: 'prints', after: ['q5a', 'q5b'] },
    { id: 'Q6', place: 'quiet-lake', kind: 'bottle', text: 'I caught the pale one once. I think. I wrote it down so I would remember. — W.', after: ['q6'] },
    { id: 'Q7', place: 'quiet-lake', kind: 'bottle', text: "This lake isn't a lake. It's a doorstep. The river knows more. Follow the bottles. — W.", after: ['q7'] },
  ],
  // River bend (slice 25e): texts from STORY.md section 3, triggers from RIVER_BEND.md decision 6 (see storyMilestones).
  'river-bend': [
    {
      id: 'R1',
      place: 'river-bend',
      kind: 'stick',
      card: { title: 'Arrival', lines: ['River bend.', 'The water here is in a hurry.', 'Mostly in one direction.'] },
      after: ['r1'],
    },
    {
      id: 'R2',
      place: 'river-bend',
      kind: 'card',
      card: { title: 'River bend', lines: ['An old hut by the bend.', 'Sign: W. - FERRY & BAIT.', 'Below it: GONE FISHING.', 'The kettle inside is still warm.'] },
      after: ['r2'],
    },
    {
      id: 'R3',
      place: 'river-bend',
      kind: 'bottle',
      drift: true,
      text: 'I ran the ferry for people. The Ferryman runs it for everything else. Be polite. — W.',
      after: [],
    },
    { id: 'R4', place: 'river-bend', kind: 'duckWorm', after: ['r4a', 'r4b'] },
    { id: 'R5', place: 'river-bend', kind: 'bottle', text: "Odd fish aren't really fish. They're dreams that swam too far from the one dreaming. — W.", after: ['r5'] },
    {
      id: 'R6',
      place: 'river-bend',
      kind: 'card',
      card: { title: 'River bend', lines: ['In the hut, a hook for a key.', 'The key is gone.', 'The tag is still there:', 'OLD QUARRY - GATE.'], tagLast: true },
      after: ['r6'],
    },
  ],
  // Old quarry (slice 35d): texts from STORY.md section 3, triggers from OLD_QUARRY.md section 8 (see storyMilestones).
  'old-quarry': [
    {
      id: 'O1',
      place: 'old-quarry',
      kind: 'card',
      card: { title: 'Arrival', lines: ['The Old quarry.', 'The water is so clear', 'you can see thirty metres down.', "You almost wish you couldn't."] },
      after: ['o1'],
    },
    {
      id: 'O2',
      place: 'old-quarry',
      kind: 'card',
      card: { title: 'Old quarry', lines: ['A rusted sign on the gate:', 'FLOODED IN ONE NIGHT, 1931.', 'THE WATER CAME UP WARM.', 'DO NOT DIG DEEPER.'], plate: { from: 1, look: 'rust' } },
      after: ['o2'],
    },
    { id: 'O3', place: 'old-quarry', kind: 'fossil', after: ['o3'] },
    { id: 'O4', place: 'old-quarry', kind: 'ring', after: [] },
    // O5: the night eye, or (day, or no kit) a sealed bottle; the bubble is only said for the night version.
    { id: 'O5', place: 'old-quarry', kind: 'eye', text: "That extra star in the lake? It's an eye. It's asleep. Mostly. Don't worry. — W.", after: [] },
    { id: 'O6', place: 'old-quarry', kind: 'bottle', text: "It isn't hungry or angry. It's lonely. Also: the note signed 'The Lake' wasn't me. — W.", after: ['o6'] },
    {
      id: 'O7',
      place: 'old-quarry',
      kind: 'card',
      card: { title: 'Old quarry', lines: ["W.'s last note was dry, folded small:", 'Every water ends in the sea.', 'So do I. Come and see.'], plate: { from: 1, look: 'paper' } },
      after: ['o7'],
    },
  ],
  // Sea pier (slice 51c): texts from STORY.md section 3, triggers from SEA_PIER.md section 8 (see storyMilestones).
  'sea-pier': [
    {
      id: 'S1',
      place: 'sea-pier',
      kind: 'posts',
      card: { title: 'Arrival', lines: ['The Sea pier at Dunwater.', 'Every river ends here.', 'So does every bottle.'] },
      after: [],
    },
    { id: 'S2', place: 'sea-pier', kind: 'gulls', after: ['s2a', 's2b'] },
    { id: 'S3', place: 'sea-pier', kind: 'bottle', text: "To the angler from Quiet Lake: I moved somewhere warm. It's yours now. Say hi. — W.", after: [] },
    {
      id: 'S4',
      place: 'sea-pier',
      kind: 'card',
      card: { title: 'The lighthouse', lines: ['The lighthouse keeper waves.', "'It's been restless,' she says.", "'Like it's waiting for someone.'"] },
      after: ['s4'],
    },
    // The finale (slice 51f): the trigger is not a milestone of the save but the clock (see core/story/finale rules in story.ts): the sea checklist done, then the next dawn.
    { id: 'S5', place: 'sea-pier', kind: 'finale', ignoresCap: true, after: [] },
  ],
};

/** O5's lines by version: the night eye makes Pajkel wonder (said when he is up, 05:00 at the latest); the day bottle says nothing. */
export const EYE_NIGHT_LINES: readonly string[] = ['o5'];
export const EYE_DAY_LINES: readonly string[] = [];

/**
 * A line the log adds to a species' page once a chapter was told (slice 35d): O3's fossil makes the Pale One's page happier.
 * Said once the chapter is in the story state; plain text, one sentence.
 */
export const STORY_FACTS: Record<string, readonly { chapter: string; text: string }[]> = {
  pale: [
    { chapter: 'O3', text: 'Its fossil is in the quarry wall, and the fossil looks happier.' },
    // E1 (slice 51f): after the epilogue the Pale One's page says this INSTEAD of its old fact (STORY_FACT_REPLACES); the name is the player's own.
    { chapter: 'E1', get text() { return tr('story.fact.pale2'); } },
  ],
};

/** The chapters whose fact replaces the species' own fact on its log page for good (E1: "Alex caught it twice."). */
export const STORY_FACT_REPLACES: Record<string, string> = { pale: 'E1' };

/** The night version of Q4 has its own line: Pajkel was asleep in the car. The day version has none. */
export const BLINK_NIGHT_LINES: readonly string[] = ['q4'];
export const BLINK_DAY_LINES: readonly string[] = [];

/** The Pale One bonus beat: the card shown the first time it slips back, and Pajkel's line. */
export const PALE_BEAT = {
  title: 'The Pale One',
  lines: ['It slipped back into the dark.', 'For a moment it looked at you.', 'Then you forgot why.'],
  after: ['pale'],
} as const;

/** The Ferryman bonus beat (slice 25f, STORY.md section 3): the card shown the first time it is let go, and Pajkel's line. */
export const FERRYMAN_BEAT = {
  title: 'The Ferryman',
  lines: ["It's as old as it looks.", 'On its back, a barnacle shaped like a W.', 'It nods, and swims on.'],
  after: ['ferryman'],
} as const;

/** The Ironjaw bonus beat (slice 35e, STORY.md section 3): the card shown the first time it is let go, and Pajkel's line. */
export const IRONJAW_BEAT = {
  title: 'The Ironjaw',
  lines: ['It has armour instead of scales.', "It looks at you like you're the odd one.", 'Fair.'],
  after: ['ironjaw'],
} as const;

/** The Other Angler bonus beat (slice 51d, docs/SEA_PIER.md section 5): the card shown the first time it is let go, and Pajkel's line. */
export const OTHER_ANGLER_BEAT = {
  title: 'The Other Angler',
  lines: ['Its lantern goes dim, politely.', "It has fished longer than you've lived.", 'It nods, one angler to another.'],
  after: ['otherAngler'],
} as const;

/** The finale's two cards (S5, STORY.md section 3, exact texts): what it did, then the gift. */
export const FINALE_CARD = {
  title: 'In Waves',
  lines: ['It looked at you for a long time.', 'Then it did something', 'it has never done before.', 'It remembered.'],
} as const;
export const FINALE_GIFT = {
  title: 'A gift',
  lines: ['The Pale Scale.', 'A pendant, warm to the touch.', '(Wear it from the wardrobe.)'],
} as const;

/** The epilogue (E1, slice 51f): the card shown the next time the Pale One is caught at Quiet Lake after the finale. Pajkel's line comes the next morning (`e1`). */
export const E1_BEAT = {
  title: 'The Pale One',
  lines: ['It came back.', 'So did you.'],
} as const;

/** The icons of the journal (slice 22d): a picture per way a chapter is told. */
export type JournalIcon = 'bottle' | 'duck' | 'star' | 'prints' | 'car' | 'pale' | 'stick' | 'hut' | 'key' | 'sign' | 'fossil' | 'ring' | 'eye' | 'gull' | 'lighthouse';

/** Who thinks the thought: Alex is the player, Pajkel the companion. */
export type Thinker = 'alex' | 'paj';

export interface JournalDef {
  icon: JournalIcon;
  /** One-line description of a moment (bottles show their own note instead). */
  text?: string;
  by: Thinker;
  /** The thought (<= 60 characters). */
  thought: string;
}

/** What the journal says about each chapter (ids are saved: never rename). Q4 has a night and a day version. */
export const JOURNAL: Record<string, JournalDef> = {
  Q1: { icon: 'bottle', by: 'alex', thought: 'A pen pal who signs with one letter. Who are you, W.?' },
  Q2: { icon: 'duck', by: 'paj', text: 'The duck paddled up to the dock, took the sandwich and left, quacking.', thought: 'Note to self: never trust a duck.' },
  Q3: { icon: 'bottle', by: 'alex', thought: 'Forty metres down in a nine-metre lake?' },
  Q5: { icon: 'prints', by: 'paj', text: 'Wet footprints crossed the dock to the car and back, then dried.', thought: "Wet footprints. Not mine, not {dog}'s. Hm." },
  Q6: { icon: 'bottle', by: 'alex', thought: 'How do you forget catching something like that?' },
  Q7: { icon: 'bottle', by: 'paj', thought: "A doorstep to what? I'm fixing the road anyway." },
  Q8: { icon: 'car', by: 'paj', text: 'The road to the river is open. The car is packed, stick and all.', thought: 'Car packed. Stick packed. Duck not invited.' },
  // River bend (slice 25e)
  R1: { icon: 'stick', by: 'alex', text: "{dog}'s stick floated upstream, slowly, and out of sight.", thought: 'The water is in a hurry. Mostly one way. Mostly.' },
  R2: { icon: 'hut', by: 'alex', text: 'An old hut by the bend. FERRY & BAIT, then GONE FISHING. The kettle is still warm.', thought: 'Still warm. W. must have just left. Or never did.' },
  R3: { icon: 'bottle', by: 'alex', thought: 'The Ferryman. Be polite. I can do polite.' },
  R4: { icon: 'duck', by: 'paj', text: 'The duck came round the bend with a worm still in its beak. It followed us.', thought: 'Duck is family now. Nobody tell the duck.' },
  R5: { icon: 'bottle', by: 'alex', thought: 'Dreams with fins. Someone is missing them.' },
  R6: { icon: 'key', by: 'paj', text: 'In the hut, a hook for a key. The key is gone. The tag says: OLD QUARRY - GATE.', thought: "A quarry gate and no key. I'll drive anyway." },
  // Old quarry (slice 35d). O5 has a night and a day version (JOURNAL_EYE_NIGHT, JOURNAL_EYE_DAY).
  O1: { icon: 'sign', by: 'alex', text: 'The Old quarry. The water is so clear you can see thirty metres down.', thought: 'You can see thirty metres down. I almost wish I could not.' },
  O2: { icon: 'sign', by: 'paj', text: 'A rusted sign on the gate: FLOODED IN ONE NIGHT, 1931. THE WATER CAME UP WARM. DO NOT DIG DEEPER.', thought: 'Do not dig deeper. Noted. Digging sideways.' },
  O3: { icon: 'fossil', by: 'paj', text: 'A glint in the cliff wall: a fossil, older than the dinosaurs.', thought: 'Very old thing. I am calling it Gerald.' },
  O4: { icon: 'ring', by: 'alex', text: 'At noon the light reached the bottom: a ring of carved stones, like a doorstep. Then a cloud came.', thought: 'Another doorstep. Who keeps leaving these?' },
  O6: { icon: 'bottle', by: 'alex', thought: 'Lonely. Not hungry, not angry. Lonely. I know that feeling.' },
  O7: { icon: 'bottle', by: 'paj', text: "W.'s last note, dry and folded small: Every water ends in the sea. So do I. Come and see.", thought: 'The sea. I am bringing two sandwiches.' },
  // Sea pier (slice 51c)
  S1: { icon: 'bottle', by: 'alex', text: 'The Sea pier at Dunwater. Dozens of corked bottles bobbed along the posts, all of them empty.', thought: 'So many bottles. All corked, all empty.' },
  S2: { icon: 'gull', by: 'paj', text: "Three gulls landed on the rail in a row. One distracted me. Two took the chips.", thought: 'Organised crime. With wings. And a union.' },
  S3: { icon: 'bottle', by: 'alex', thought: 'Somewhere warm. It is mine now. Hi, W.' },
  S5: { icon: 'eye', by: 'alex', text: 'The sea went flat and quiet. Far out a huge pale eye opened and looked at me for a long time. Then one slow wave left a shining scale on the planks.', thought: 'It remembered. I think I remembered too.' },
  S4: { icon: 'lighthouse', by: 'paj', text: "The lighthouse keeper waved. 'It's been restless,' she said. 'Like it's waiting for someone.'", thought: "Waiting for someone. I'm sure it's not me." },
};
export const JOURNAL_EYE_NIGHT: JournalDef = {
  icon: 'eye',
  by: 'alex',
  text: 'Right below the shelf, an eye the size of the car. Closed. It twitched, as if dreaming, and the water warmed.',
  thought: 'It was dreaming. I did not want to wake it.',
};
export const JOURNAL_EYE_DAY: JournalDef = { icon: 'bottle', by: 'alex', thought: 'An eye, asleep, mostly. W. says not to worry. I am worried.' };
export const JOURNAL_BLINK_NIGHT: JournalDef = {
  icon: 'star',
  by: 'alex',
  text: 'A star in the lake with no star above it. It blinked once, slowly, and sank.',
  thought: 'A star in the water with no star above it. It blinked.',
};
/** Q7 told after the road was already fixed (the journal's alternative thought). */
export const JOURNAL_Q7_LATE: JournalDef = { icon: 'bottle', by: 'paj', thought: "A doorstep to what? Good thing the road's already open." };
export const JOURNAL_BLINK_DAY: JournalDef = { icon: 'bottle', by: 'alex', thought: 'Count the stars tonight. Maybe. Probably.' };
export const JOURNAL_PALE: JournalDef = {
  icon: 'pale',
  by: 'alex',
  text: 'It slipped back into the dark. For a moment it looked at you. Then you forgot why.',
  thought: 'I caught it. I think. Why is it so hard to remember?',
};
export const JOURNAL_FERRYMAN: JournalDef = {
  icon: 'pale',
  by: 'alex',
  text: "It's as old as it looks. On its back, a barnacle shaped like a W. It nodded, and swam on.",
  thought: 'W. said to be polite. I was. It nodded.',
};
export const JOURNAL_IRONJAW: JournalDef = {
  icon: 'pale',
  by: 'alex',
  text: "It has armour instead of scales. It looked at me like I'm the odd one. Fair.",
  thought: 'Three hundred and sixty million years, and it still has opinions.',
};

export const JOURNAL_OTHER_ANGLER: JournalDef = {
  icon: 'lighthouse',
  by: 'alex',
  text: "Its lantern went dim, politely. It has fished longer than I've lived. It nodded, one angler to another.",
  thought: 'I think we were both fishing. I think I was the one who got caught.',
};

/** The epilogue's page (E1): a bonus page, like the Pale One's. */
export const JOURNAL_E1: JournalDef = {
  icon: 'pale',
  by: 'alex',
  text: 'The Pale One came back to the lake. So did I.',
  thought: 'Some friends take their time. So do I.',
};

export const STORY_TUNING = {
  /** Chapters that may be seen on one real date (they follow progress, not the calendar). */
  perDay: 2,
  /** The same cap once the road is fixed (catch-up): a little looser, never unlimited (balance A2: a tester saw the whole story on day one). */
  catchUpPerDay: 3,
  /** The in-game minute from which a visit counts as a night visit (21:00; Q4's milestone). */
  nightFromMinute: 21 * 60,
  /** R4 (the duck) also fires on this many river catches made after R3, so it never stalls behind a time of day (RIVER_BEND.md decision 6). */
  r4FallbackCatches: 3,
  /** O3 (the fossil glint) is forced on this many quarry catches made after O2, and O4 (the noon ring) on this many made after O3 (OLD_QUARRY.md section 8). */
  quarryFallbackCatches: 3,
  /** The sea (slice 51c): S2 also comes on this many sea catches made after S1, and S3 on this many made after S2, so neither waits for a second or third real day (SEA_PIER.md section 8). */
  seaFallbackCatches: 3,
  /** The finale (slice 51f): once it is due, it starts after this many ms of calm (not the usual minute or more; the dawn is short). */
  finaleDelayMs: 4000,
  /** E1's Pajkel line ("Old friend of yours?") comes the next game day, from this minute (06:00). */
  e1MorningMinute: 6 * 60,
  /** The quarry's noon: being there between these hours of the game clock opens O4. */
  quarryNoon: { fromHour: 11, toHour: 13 },
  /** While O3 is the next chapter, each quarry moment that would come by day is, with this chance, the glint instead (the flag that opens O3). */
  glintRollChance: 0.5,
  /** Q7 comes when this many checklist bundles are done. */
  q7Bundles: 5,
  /** Q4 unlocks without the night flag once this many bundles are done (day-only players get the bottle version). */
  q4FallbackBundles: 3,
  /** Real ms of calm play before today's chapter shows up. */
  delayMs: { min: 60_000, max: 90_000 },
  /** After a chapter was interrupted (a fight, a panel) the next try comes this much later. */
  retryMs: 20_000,
  /** Real ms between two queued Pajkel lines. */
  lineGapMs: { min: 3_000, max: 4_000 },
  /** Most lines kept in the queue (the saved list cannot grow without limit). */
  queueMax: 8,
  /** The night blink sinks by itself after this long if nobody taps it. */
  blinkMs: 20_000,
} as const;
