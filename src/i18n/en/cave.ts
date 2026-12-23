import type { Value } from '../types';

/**
 * English, area "cave" (slice 61): the Underground lake. Pajkel's bubbles are 40 characters or fewer. `cave.hint` are his hints about
 * the Firstborn: its hour, its water and what calls it. `cave.story.*` is the closing card of the first catch.
 */
export const cave = {
  'cave.tab': 'Cave',
  'cave.boardTitle': 'Cave trophies',
  'cave.wayUp': 'Way up',
  'cave.down': 'Down through the ring of stones...',
  'cave.up': 'Climbing back up...',
  'cave.skip': 'Tap to skip',
  'cave.ringLine': 'Those stones glow. Like a door.',
  'cave.arrive': 'Oh. Listen to it drip.',
  'cave.boofEcho': 'Even the echo boofs politely.',
  'cave.picked': 'The caps give a little glow: +{n} glow bait',
  'cave.enough': 'You carry enough glow for now.',
  'cave.tonight': 'The caps are dim. Come another night.',
  'cave.pickedLine': 'Only a little. They grow back.',
  'cave.after': 'Big sibling. Very big. Very polite.',
  'cave.campNew': 'A little light for the camp.',
  'cave.hint': ['Black water. Night. Something glows.', 'It likes a bait that shines.', 'One visit a night. It is very old.', 'Glow lives on the mushrooms.'],
  'cave.chat': ['Cosy. For a hole.', 'I can hear myself chewing.', 'Your lantern makes it ours.', 'Mind the drips. Mind the dog.', '{dog} likes it. {dog} likes echo.'],
  'cave.story.title': 'The Firstborn',
  'cave.story.lines': ["The Sleeper's first try at company.", 'Nobody was there to see it. Until now.', 'It looks at you a long while.', 'You let it go. It stays quite close.'],
} satisfies Record<string, Value>;
