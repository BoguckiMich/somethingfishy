import type { Value } from '../types';

/**
 * English, area "dance" (slice 46): the weather dance's ingredients in the shop, Pajkel's offer, the weather pick card and his smug lines.
 * Placeholders: {player} {companion} {dog} from the text context, plus the call's params. See ../index.ts.
 */
export const dance = {
  'dance.shopHeading': 'Weather dance',
  'dance.shopNote': 'One of each makes one dance. {companion} does the rest.',
  /** A shop name with the count she holds. */
  'dance.nameHave': '{name} (have {n})',
  'dance.herbs.name': 'Dried herbs',
  'dance.herbs.effect': 'Smells like Sunday dinner. Weather finds that hard to resist.',
  'dance.owlFeather.name': 'Owl feather',
  'dance.owlFeather.effect': 'Found, not plucked. The owl has been told.',
  'dance.pineResin.name': 'Pine resin',
  'dance.pineResin.effect': 'Sticky and serious. Keep it away from your hair.',
  /** {companion}'s card when she taps him with the full kit. */
  'dance.offerTitle': 'Weather dance?',
  'dance.offerLine': 'Herbs, feather, resin. I could dance us some other weather.',
  'dance.offerDance': 'Weather dance',
  'dance.offerChat': 'Just chat',
  /** The pick card. */
  'dance.pickTitle': 'Weather dance',
  'dance.pickSub': 'Uses one of each ingredient',
  'dance.pickNote': 'The weather you pick holds until the end of the next hour.',
  'dance.pickNow': 'now',
  'dance.pickGo': 'Dance!',
  'dance.weather.sunny': 'Sunny',
  'dance.weather.overcast': 'Overcast',
  'dance.weather.rain': 'Rain',
  'dance.weather.windy': 'Windy',
  'dance.weather.fog': 'Fog',
  /** Bestia's howl over the fire. */
  'dance.howl': 'Awooo!',
  /** {companion}'s smug line when the dance is done (a pool). */
  'dance.doneLines': [
    'Told you. I have connections.',
    'Weather: ordered. Delivered.',
    '{dog} did most of it. Mostly the howling.',
    'The sky owed me one.',
    'Was it the hips? It was the hips.',
  ],
} satisfies Record<string, Value>;
