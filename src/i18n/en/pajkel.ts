import type { Value } from '../types';

/** English, area "pajkel": the companion's bubbles (40 characters or fewer; {dog}, {player} and {companion} are never inflected). */
export const pajkel = {
  /** After a bag-full bite: the creel hint. */
  'pajkel.bagLine': "A bigger creel's in the shop, you know.",
  'pajkel.feedBonus': 'Spoiled. Good.',
  /** The first time a bobber settles in the river's slack water (slice 25c). */
  'pajkel.eddyLine': "Slack water. Fish don't love it there.",
  'pajkel.shadowLine': 'See that shadow? Cast near it. Not ON it.',
  /** The first cast at the river with the trotting float / the heavy lead (slice 25g). */
  'pajkel.floatLine': 'That float rides it nicely. Longer in the seam.',
  'pajkel.leadLine': 'The lead holds it down there. Patient fish like that.',
  /** The first cast at the quarry with the polarised glasses / into the pit with the deep sinker (slice 35f). */
  'pajkel.glassesLine': 'Glasses on. Now I can see them glaring back.',
  'pajkel.sinkerLine': 'That sinker gets it right down to the old ones.',
  /** When the spinning rod is bought (slice 32), and when she brings the lure back. */
  'pajkel.spinLine': 'Hold to reel, let go to let it flutter. Watch for a shadow.',
  'pajkel.spinBringBack': "She's better at this than both of us.",
  // Slice 42 story lines (ids are saved in the story queue)
  /** Said once per real date when the next chapter is ready but today's cap is reached. */
  'pajkel.story.capToday': 'Enough mystery for today. Tomorrow!',
  /** After R5 ("Odd fish aren't really fish..."). */
  'pajkel.story.r5': 'Dreams? I dream about sandwiches.',
  /** After O6 ("It's lonely."). */
  'pajkel.story.o6': 'Lonely. Huh. Leave it a sandwich?',
  /** Slice 45: the first time a species is mastered (gold + 25 catches), and when a whole page is. `{fish}` is the species name; `{place}` the page's place. */
  'pajkel.masteredFish': ['{fish}: mastered. Look at you!', 'You know {fish} by heart now.', '{fish}? Mastered. Easy for you.', 'A crown for {fish}. Well earned.'],
  'pajkel.masteredPage': ['Every fish at {place} mastered!', 'A crown on every fish at {place}.'],
  /** Pajkel's craving (slice 57): what he says (bubbles, 40 characters with the dish name in), and the texts of the cook card, the dishes and the recipes. */
  'craving.ask': ['{dish}? I would weep.', 'I dream of this: {dish}.', 'Today I need: {dish}.', 'My belly says: {dish}.', '{dish}... just saying.'],
  'craving.eat': ['Mmm. Worth every coin.', "I'd marry this fish. Tell no one.", 'Gone. Who did that? Oh. Me.', 'Compliments to the chef. Me.', '{dog} got the tail. Shh.'],
  'craving.wants': '{companion} craves: {dish}',
  'craving.match': "That's {companion}'s craving!",
  'craving.give': 'Give to {companion}',
  'craving.pays': 'pays double',
  'craving.kept': "{companion}'s dish is not included.",
  'craving.ate': '{companion} ate it. You got',
  'craving.hint': 'Hint: something {family}.',
  'craving.newHint': 'Recipe hint! {dish}: something {family}.',
  'craving.extra': 'No recipe left to hint at. A tip: {n} coins.',
  'craving.family.plain': 'plainer',
  'craving.family.fresh': 'fresher',
  'craving.family.warm': 'warmer',
  'craving.family.sharp': 'sharper',
  'craving.family.briny': 'saltier',
  // Slice 59: plain winter lines, from Jan 7 to the end of February (no Christmas in them).
  'winter.chat': [
    'Crisp out here. Tea helps.',
    'Ice at the edge. Fish don\'t mind.',
    'My breath makes its own fog.',
    'Snow on everything. Very quiet.',
    '{dog} keeps rolling in the snow.',
    'Cold fingers. Good fishing though.',
  ],
} satisfies Record<string, Value>;
