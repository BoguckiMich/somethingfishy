/**
 * The Stick Museum (slice 26): every stick the dog can bring, with a deadpan one-line review. Pure data, in the order they are found.
 * `variant` picks one of the three ground-stick pictures (0..2). A stick marked for the River bend is defined but never awarded at
 * Quiet Lake.
 */
export interface StickDef {
  id: string;
  name: string;
  review: string;
  /** Which of the three ground-stick shapes it is drawn with. */
  variant: 0 | 1 | 2;
  /** The place it is found at (a Location id). */
  place: 'quiet-lake' | 'river-bend' | 'old-quarry' | 'sea-pier' | 'frozen-pond' | 'underground-lake';
}

export const STICKS: readonly StickDef[] = [
  { id: 'crooked-fork', name: 'The Crooked Fork', review: '10/10. Will not give back.', variant: 0, place: 'quiet-lake' },
  { id: 'wet-wednesday', name: 'Wet Wednesday', review: 'Too wet. Kept anyway.', variant: 1, place: 'quiet-lake' },
  { id: 'almost-boomerang', name: 'The Almost Boomerang', review: 'Came back once. Never again.', variant: 2, place: 'quiet-lake' },
  { id: 'sir-twigsalot', name: 'Sir Twigsalot', review: 'Knighted on the spot. Would not kneel.', variant: 0, place: 'quiet-lake' },
  { id: 'the-long-one', name: 'The Long One', review: 'Longer than it looks. It looks long.', variant: 1, place: 'quiet-lake' },
  { id: 'mr-splinter', name: 'Mr. Splinter', review: 'Firm handshake. Regrets nothing.', variant: 2, place: 'quiet-lake' },
  { id: 'bark-twain', name: 'Bark Twain', review: 'Great storyteller. Mostly bark.', variant: 0, place: 'quiet-lake' },
  { id: 'the-y-not', name: 'The Y-Not', review: 'Why a fork? Why not.', variant: 1, place: 'quiet-lake' },
  { id: 'old-reliable', name: 'Old Reliable', review: 'Chewed 400 times. Still straight.', variant: 2, place: 'quiet-lake' },
  { id: 'tiny-fiddle', name: 'The Tiny Fiddle', review: 'Smallest stick. Saddest tune.', variant: 0, place: 'quiet-lake' },
  // Kept for the River bend (not awarded at Quiet Lake).
  { id: 'ferry-fender', name: 'The Ferry Fender', review: 'Smells of river. Approved.', variant: 1, place: 'river-bend' },
  { id: 'driftwood-duke', name: 'The Driftwood Duke', review: 'Arrived by water. Very dignified.', variant: 2, place: 'river-bend' },
  { id: 'reed-between', name: 'Reed Between the Lines', review: 'Hollow. Deeply wise.', variant: 0, place: 'river-bend' },
  // The Old quarry (slice 41b).
  { id: 'dust-bunny', name: 'The Dust Bunny', review: 'Coated in stone dust. Sneezed twice.', variant: 0, place: 'old-quarry' },
  { id: 'rusty-wire', name: 'Rusty Wire Wrap', review: 'Mostly wire. Mostly rust. Mostly fine.', variant: 1, place: 'old-quarry' },
  { id: 'pick-handle', name: 'The Pick Handle', review: 'Retired miner. Still works hard.', variant: 2, place: 'old-quarry' },
  { id: 'echo-stick', name: 'The Echo', review: 'Barked at it. It barked back. Weird.', variant: 0, place: 'old-quarry' },
  { id: 'gravel-gus', name: 'Gravel Gus', review: 'Crunchy. Gritty. Great teeth feel.', variant: 1, place: 'old-quarry' },
  // The Sea pier, the Frozen pond and the Underground lake (2026-12-23, user: they had none).
  { id: 'salty-walter', name: 'Salty Walter', review: 'Licked once. Licked again. Needs water.', variant: 2, place: 'sea-pier' },
  { id: 'the-plank', name: 'Walk the Plank', review: 'Was part of the pier. Say nothing.', variant: 1, place: 'sea-pier' },
  { id: 'gull-bait', name: "The Gull's Regret", review: 'A gull had it first. Not any more.', variant: 0, place: 'sea-pier' },
  { id: 'captain-knot', name: 'Captain Knot', review: 'One big knot. Runs a tight ship.', variant: 2, place: 'sea-pier' },
  { id: 'low-tide', name: 'Low Tide Larry', review: 'Only shows up twice a day.', variant: 1, place: 'sea-pier' },
  { id: 'brrr-anch', name: 'The Brrr-anch', review: 'Tongue got stuck. Worth it.', variant: 0, place: 'frozen-pond' },
  { id: 'snowmans-arm', name: "The Snowman's Arm", review: 'He was not using it. Probably.', variant: 1, place: 'frozen-pond' },
  { id: 'stick-on-the-rocks', name: 'Stick on the Rocks', review: 'Served cold. Slides beautifully.', variant: 2, place: 'frozen-pond' },
  { id: 'pine-dine', name: 'Pine and Dine', review: 'Smells like a car. Tastes worse.', variant: 0, place: 'frozen-pond' },
  { id: 'the-thaw', name: 'The Long Thaw', review: 'Buried for later. Later is spring.', variant: 1, place: 'frozen-pond' },
  { id: 'root-of-it', name: 'The Root of It', review: 'Came through the ceiling. Brave root.', variant: 1, place: 'underground-lake' },
  { id: 'glow-stick', name: 'The Glow Stick', review: 'Easy to find. Hard to hide.', variant: 2, place: 'underground-lake' },
  { id: 'how-did-it', name: 'How Did It Get Here', review: 'No trees down here. No questions.', variant: 0, place: 'underground-lake' },
  { id: 'drip-dry', name: 'Drip Dry', review: 'It is neither. Good crunch, though.', variant: 1, place: 'underground-lake' },
  { id: 'older-than-us', name: 'Older Than Us', review: 'Very old. Chewed with respect.', variant: 2, place: 'underground-lake' },
];

export const stickById = (id: string): StickDef | undefined => STICKS.find((s) => s.id === id);

/** The sticks of a place, in finding order. */
export const sticksAt = (placeId: string): StickDef[] => STICKS.filter((s) => s.place === placeId);
