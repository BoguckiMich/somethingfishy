import type { Value } from '../types';

/**
 * English, area "christmas" (slice 48): the advent calendar, the wardrobe, the season's lines from Pajkel, the birthday surprise, the fireworks and
 * W.'s Christmas bottle notes. Bubble lines stay at 40 characters or fewer; `{player}`, `{companion}` and `{dog}` are never inflected.
 */
export const christmas = {
  // The cosmetics.
  'xmas.item.santaHat': 'Santa hat',
  'xmas.item.sweater': 'Christmas sweater',
  'xmas.item.scarf': 'Red scarf',
  'xmas.item.elfHat': 'Elf hat',
  'xmas.item.uglySweater': 'Ugly sweater',
  'xmas.item.antlers': 'Reindeer antlers',
  'xmas.item.bandana': 'Red bandana',
  'xmas.item.wreath': 'Wreath',
  'xmas.item.carLights': 'String lights',
  'xmas.item.tree': 'Little tree',
  'xmas.item.campLights': 'Camp lights',
  'xmas.item.snowman': 'Snowman',
  'xmas.item.paleScale': 'Pale Scale pendant',
  'xmas.item.partyAlex': 'Party hat',
  'xmas.item.partyPajkel': 'Party hat',

  // Who the wardrobe rows are for (the names are the player's own).
  'xmas.who.alex': '{player}',
  'xmas.who.paj': '{companion}',
  'xmas.who.dog': '{dog}',
  'xmas.who.car': 'The car',
  'xmas.who.camp': 'The camp',

  // The advent card.
  'xmas.advent.title': 'Advent calendar',
  'xmas.advent.intro': 'One door a day until Christmas Eve. Missed a day? Those doors wait for you.',
  'xmas.advent.ready': { one: '{n} door to open', other: '{n} doors to open' },
  'xmas.advent.allOpen': 'Every door open so far. See you tomorrow!',
  'xmas.advent.allDone': 'All 24 doors are open. Merry Christmas!',
  'xmas.advent.door': 'Door {n}',
  'xmas.advent.locked': 'Not yet! Door {n} opens on December {n}.',
  'xmas.advent.openHint': 'Tap a lit door.',
  'xmas.advent.box': 'Bait box',
  'xmas.advent.boxReady': 'Open the bait box',
  'xmas.advent.boxDone': "Today's bait box is open",
  'xmas.advent.close': 'Close',
  'xmas.advent.gotItem': 'You got: {item}',
  'xmas.advent.wornNow': 'Put on. Change it in Settings, Wardrobe.',
  'xmas.advent.wornShort': 'Put on. See Wardrobe.',
  'xmas.advent.coins': { one: '+{n} coin', other: '+{n} coins' },
  'xmas.advent.worms': '+{n} worms',
  'xmas.advent.bait': '+{n} {bait}',
  'xmas.advent.treats': { one: '+{n} dog treat', other: '+{n} dog treats' },
  'xmas.advent.lucky': 'A lucky stone! The next fights are steadier.',
  'xmas.advent.repeat': 'You already have the {item}. Coins instead!',
  'xmas.advent.another': 'Open another',

  // The wardrobe card.
  'xmas.wardrobe.row': 'Wardrobe',
  'xmas.wardrobe.title': 'Wardrobe',
  'xmas.wardrobe.intro': 'Switch your things on and off. What you own stays yours.',
  'xmas.wardrobe.empty': 'Nothing here yet. The advent calendar opens on December 1.',
  'xmas.wardrobe.on': 'On',
  'xmas.wardrobe.off': 'Off',
  'xmas.wardrobe.unknown': '?',
  'xmas.wardrobe.close': 'Close',

  // Pajkel's season lines (bubbles). Said now and then in his chat, and once when she arrives.
  'xmas.chat': [
    'Smells like pine and cold toes.',
    'Snow on the dock. Mind your step.',
    'Hot tea and a carp. Perfect.',
    'Is that a snowflake on my beard?',
    'The lake looks like a postcard.',
    'Did you open today\'s door?',
    '{dog} ate a bit of tinsel. Oops.',
    'Christmas lights on the water. Nice.',
  ],
  'xmas.greet': [
    'Snow! Right on schedule.',
    'Merry almost-Christmas, {player}!',
    'The lake wore its winter coat.',
    'Cold fingers, warm tea. Welcome!',
  ],
  'xmas.eve': [
    'Wigilia! The carp is in the bathtub.',
    'Carp tonight. Ours lives in the bath.',
  ],
  'xmas.eveCatch': 'The Christmas carp! Straight to the pot.',
  'xmas.newYearsEve': 'Almost midnight. Stay up with me?',
  'xmas.newYear': 'Happy New Year, {player}!',
  'xmas.fireworks': [
    'Fireworks! Happy New Year!',
    'Midnight! Look at the sky!',
    '{dog}! It is only noise! Good noise!',
  ],

  // The birthday surprise.
  'xmas.bday.hint': 'Tap to blow out the candles',
  'xmas.bday.alex.hello': 'Happy birthday, {player}!',
  'xmas.bday.alex.wish': 'Make a wish!',
  'xmas.bday.pajkel.hello': 'Happy birthday, {companion}!',
  'xmas.bday.pajkel.wish': 'Make a wish, old man!',
  'xmas.bday.dog': '{dog} gets the first slice.',
  'xmas.bday.dogAlex': 'Cake for you, {dog}. Not too much.',

  // W.'s bottle notes in the season (the notes are signed).
  'xmas.notes': [
    'Dear Santa: more perch, please. Fewer ducks. — W.',
    'The lake froze a little tonight. It was shy. — W.',
    'Tied a ribbon on a pike. He ate it. Merry Christmas. — W.',
    'Twelve carp swimming. Eleven were just reeds. — W.',
  ],
} satisfies Record<string, Value>;
