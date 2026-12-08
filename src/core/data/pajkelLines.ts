import { timeOfDay } from '../clock';

type WeatherLineId = 'sunny' | 'overcast' | 'rain' | 'windy' | 'fog';

/**
 * What Pajkel says in his speech bubble. Plain ASCII only (VT323 has no emoji); each line must fit
 * one line of the bubble at 360 px wide (about 25 characters at the 25 px font). 
 */
export const RECORD_LINES: readonly string[] = ["That's a beast... hehe", 'New record!', 'Look at the size of it!'];

/** Pajkel at 02:00, off to nap in the car (slice 16). The socks one is an inside joke. */
export const BEDTIME_LINES: readonly string[] = ["I'm off to nap in the car. {dog}, come!", 'Too late for me... {dog}! Car!', 'I need to change my socks.'];

/** Pajkel gives up chasing {dog}, who will not hand the stick over (slice 17). */
export const GIVE_UP_LINES: readonly string[] = ['{dog}, give!', 'No take, only throw?', 'Fine. Keep it.'];

/** The rare round where she does drop the stick at his feet. */
export const GIVE_BACK_LINE = '...thank you?';

/** Pajkel on a gold-star fish that is not also a new species or record (slice 19). Short: one line of the bubble. */
export const GOLD_LINES: readonly string[] = ['Gold! Look at that one!', 'A gold one! Wow!', 'Gold star, {player}!'];

/** Pajkel on a medal catch (slice 23f): a perfect catch of a gold-size fish. One bubble line each. */
export const MEDAL_LINES: readonly string[] = ['A MEDAL! Perfect, {player}!', 'Perfect catch! A medal!', 'Not one slip. A medal!'];

/** Pajkel on the day's weather, said on the first visit of each real date (slice 23b). One bubble line each (about 25 characters). */
export const WEATHER_LINES: Record<WeatherLineId, readonly string[]> = {
  sunny: ['Sunny and calm. Nice day!', 'Not a ripple. Lovely.', 'Sunny. Try the shallows.'],
  overcast: ['Grey sky. Fish like that.', 'Overcast. Good fishing.', 'Clouds today. Perfect.'],
  rain: ['Light rain. Faster bites!', 'A bit of rain. Carp time.', 'Rain! Nice and cosy.'],
  windy: ['Windy! Hold on tight.', 'Breezy. Pike will bite.', 'Hold on to your hat!'],
  fog: ['Fog on the water. Spooky.', 'Misty out. Odd fish?', "Can't see the far shore."],
};

/** The rain line in the Christmas season (slice 48), when the rain falls as snow: it still bites like rain. */
export const SNOW_LINES: readonly string[] = ['Snowing! Faster bites.', 'Snow on the water. Cosy.', 'Proper snow. Carp time.'];

/** Said at dusk and at night instead of the day lines for the weathers that read as daytime ones. */
export const WEATHER_NIGHT_LINES: Partial<Record<WeatherLineId, readonly string[]>> = {
  sunny: ['Calm, clear night.', 'Not a ripple. Lovely.', 'Quiet water tonight.'],
  overcast: ['Cloudy night. Cosy.', 'Overcast. Good fishing.', 'Dark and grey. Perfect.'],
};

/** The line that says what the weather is NOW: the weather change can come at any hour of the in-game day. */
export function weatherLinesFor(id: WeatherLineId, minute: number): readonly string[] {
  const tod = timeOfDay(minute);
  return (tod === 'dusk' || tod === 'night' ? WEATHER_NIGHT_LINES[id] : undefined) ?? WEATHER_LINES[id];
}
/** Pajkel on a new best at skipping pebbles, said the first time a record is beaten on a real date (slice 26). One bubble line each (about 25 characters). */
export const SKIP_RECORD_LINES: readonly string[] = ['New skip record. Humbling.', 'The water approves. Record!', 'I want a recount. Wow.', 'Pebble first, fish later.'];

/** Pajkel skips the pebbles (slice 26b): "One sec!" when the stones are tapped while he is busy; after a 5-skip throw; a small word after a lesser one (only now and then). */
export const ONE_SEC_LINE = 'One sec!';
export const SKIP_FIVE_LINES: readonly string[] = ['Five! Did you see that?', 'Five! Somebody write it down.', 'FIVE. I felt that one.'];
export const SKIP_MID_LINES: readonly string[] = ['Nice one.', 'That one had manners.', 'Good stone.'];
/** Bestia's one bark after a five-skip pebble. */
export const WOOF_TEXT = 'Woof!';
export const SKIP_LOW_LINES: readonly string[] = ['Plip.', 'It sank with dignity.', 'The stone tried.'];

/** Pajkel when she taps a stick in the middle of a round: he will throw it next (slice 26). */
export const NEXT_ONE_LINE = 'Next one!';

/**
 * Pajkel's chat (slice 33): what he says when she taps him. Picked by context in core/pajkelChat.ts (first match wins: a fish lost just now,
 * a medal or gold just now, the lucky stone, a full bag, the weather, Bestia, the time of day, the place, then anything). Generic for now; add
 * your own lines to any list (about 28 characters each, plain ASCII, names only as {player} {companion} {dog} placeholders).
 */
export const CHAT_LINES = {
  /** A fish got away in the last 2 game minutes: consolation. */
  lost: ['Next one is yours.', "It'll be back. They always are.", 'Happens to all. Twice to me.', 'Big ones need a second try.', 'That one was just showing off.', "No worries, {player}."],
  /** A medal or a gold star in the last 2 game minutes: praise. */
  praise: ['That was something, {player}!', 'I saw that. Wow.', 'You make it look easy.', 'Put that one on the board!', 'Not bad. Not bad at all.', 'Teach me that sometime.'],
  /** The lucky stone is active: teasing. */
  lucky: ['Lucky stone, huh? Show-off.', 'Is that my stone doing that?', 'Thank me later. Stone guy.', 'The stone likes you today.', 'Five skips. You are welcome.', 'Fish can feel a lucky stone.'],
  /** The bag is full or nearly full. */
  bag: ['Your bag is getting heavy.', 'Maybe visit the shop soon?', 'Room for one more, maybe.', 'The bag is bursting, {player}.', 'Full bag. Good problem.', 'Sell a few? I will watch.'],
  /** The weather now (rain, wind and fog always; sunny and overcast now and then). */
  weather: {
    sunny: ['Not a cloud. Rude, really.', 'Sunny. I brought a hat.', 'Good day for just sitting.', 'The water is a mirror.'],
    overcast: ['Grey sky. Fish like that.', 'Soft light. Nice.', 'Clouds make a cosy roof.', 'Good sweater weather.'],
    rain: ['Rain on the water. Lovely.', 'Hear that? Rain on {water}.', 'Wet but happy.', 'Rain makes everything quiet.'],
    windy: ['Hold on to your hat!', 'Windy! My tea is sideways.', 'All ripples out on {water}.', 'Breezy. Fish are hiding.'],
    fog: ['Fog. Can you see the far side?', 'Misty. Feels like a story.', 'Foggy. Fish may be odd.', 'It is so quiet in the fog.'],
  },
  /** Bestia: asleep, already fed today, or in the middle of a fetch. */
  dog: {
    asleep: ['Shh. {dog} is dreaming.', '{dog} is snoring. Cute.', 'Do not wake {dog}. Please.', '{dog} has had a big day.'],
    fed: ['{dog} had her treat. Happy.', '{dog} is very pleased now.', 'She ate. She is thrilled.', '{dog} loves her snack time.'],
    fetching: ['{dog} is on stick duty.', 'She never gets tired of it.', 'Stick! Where is the stick?', '{dog} is very busy.'],
  },
  /** The time of day (the in-game clock). */
  time: {
    dawn: ['Early light. My favourite.', 'Everything is just waking up.', 'Dawn. Coffee time.', 'Fresh and quiet out here.'],
    day: ['Nice and bright out.', 'Good fishing hours.', 'Lunch soon? Maybe.', 'A fine afternoon, {player}.'],
    dusk: ['The sky is going orange.', 'Dusk. Fish wake up now.', 'Lovely colours tonight.', 'Golden hour. Hold still.'],
    night: ['Stars are out, {player}.', 'Quiet night. I like it.', 'Dark and calm out there.', 'Night fishing is cosy.'],
  },
  /** The place (the lake, the river, the quarry, the sea). */
  place: {
    lake: ['{place} is a calm one.', 'I could sit here all week.', 'The lake keeps its secrets.', 'Nobody else for miles.', 'Good spot, this dock.', 'Still water. Perfect.'],
    quarry: ['Clear water. Nothing to see.', 'Spooky? I brought sandwiches.', 'That echo owes me a sandwich.', 'Old rock. Old sign. Old news.', 'Warm water in a quarry. Sure.', 'Just a big puddle, {player}.', 'Wind. It is always the wind.', 'Good rock to nap on, this.'],
    sea: ['The sea never sits still.', 'Tide is the sea breathing.', 'Gulls. Always with opinions.', 'Salt on everything. Even tea.', 'Long pier. Longer horizon.', 'Hear that? The sea is thinking.'],
    river: ['The river never stops talking.', '{place}. Hear that current?', 'Rivers hide the good ones.', 'Mind the current, {player}.', 'Cosy hut over there.', 'The water goes somewhere nice.'],
  },
  /** Anything else. */
  generic: ['Hmm?', 'Nice day for it, {player}.', 'Having fun?', 'I was just thinking about lunch.', 'You are doing great.', 'Another one soon, I can tell.', 'Pass the thermos? Never mind.', 'Just enjoying the view.'],
} as const;

/** Said once on the first launch of a real day, by how long she was away and the time of day (slice 33). "back" is yesterday or the day before, "away" is 3 days or more. */
export const WELCOME_LINES = {
  back: {
    dawn: ['Early again, {player}!', 'Back already? Lovely.', 'Morning! Kettle is on.'],
    day: ['Welcome back, {player}!', 'There you are again!', 'Back for more? Good.'],
    dusk: ['Back for the evening bites?', 'Nice to see you, {player}.', 'Evening, {player}. Sit down.'],
    night: ['A night visit! Cosy.', 'Late one, {player}?', 'Hello, night owl.'],
  },
  away: {
    dawn: ['Long time! Early start?', 'We missed you, {player}!', 'Look who is back! Morning!'],
    day: ['Where have you been, {player}?', 'We missed you! Truly.', 'The fish missed you, too.'],
    dusk: ['You are back! Good evening.', 'Been a while, {player}!', 'We kept your spot warm.'],
    night: ['Long time! Late night, huh?', 'We missed you, {player}.', 'Welcome back, night owl!'],
  },
} as const;

/** Pajkel's dino jokes when a fossil is found at the Old quarry (slice 35d). One bubble line each, plain ASCII, at most 40 characters; `{dog}` is the dog. */
export const FOSSIL_LINES: readonly string[] = [
  'A fossil! I can feel the history.',
  '{dog} wants to bury it. No.',
  "It's a dinosaur. Don't argue.",
  'Millions of years old. Like my jokes.',
  'I knew a dinosaur once. Briefly.',
];

/**
 * What Pajkel says when a rock-pool find is tapped at the Sea pier (slice 51c), by find. One bubble line each, plain ASCII, at most 40 characters; `{dog}` is the dog.
 * The crab's line is STORY.md's checklist flavour for Rock Pools.
 */
export const ROCK_FIND_LINES: Record<'crab' | 'starfish' | 'shell', readonly string[]> = {
  crab: ['{dog} found a crab. The crab found {dog}.'],
  starfish: ['A starfish! Five arms, zero opinions.'],
  shell: ['Put it to your ear. Low tide, it says.'],
};
