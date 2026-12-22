# Winter batch (grilled with the user 2026-12-23)

Decisions are the user's (all recommendations accepted, plus: Bestia sometimes shows up in the album photos). Slices 55-61. Each slice: own branch,
tests + tsc + build + a look in the game, review, then merge and push to main without asking. Personal game (user + Alex): no store, no online.
Alex plays Classic: **Classic's rules never change here**. "— P." bottles are NOT in this batch. Sounds are judged by the user on the phone
(`?debug=sounds`), so no sound retune here.

## 55 · Chests and daily quests
- `PLACE_COIN_MUL['sea-pier'] = 1.45`.
- Daily quest coins scale with the FURTHEST UNLOCKED place, not the current one. One quest is worth about 3-4 ordinary fish from that place (take
  the per-fish income from the price rules / ECONOMY_SIM, not a guess). `sellCoins` targets scale the same way. A player with only Quiet Lake sees
  today's numbers. Quests already on a saved board keep their stored numbers.

## 56 · Line: lean against the fish
Classic untouched. The thumb still holds to reel and lifts to give line. New: while holding, sliding the thumb left or right of where it went down
leans the rod.
- Leaning AGAINST the fish's sideways direction eases the tension climb and tires it faster; leaning WITH it makes both a little worse; no lean = as today.
- Characters: pike and other darters turn suddenly (switch sides fast); carp-like smooth fish pull long to one side; bream-like sinkers hardly turn.
- Big fish (trophies, legendaries) also head for cover (reeds, the ferry rope, rocks, by place): shown clearly, leaning steers them away; reaching it
  costs a heavy jerk, never an instant loss. One last run near the dock.
- Small fish are still landed by plain hold and release; leaning is only faster. Ordinary fish stay about as landable as now for a player who never
  leans. For trophies and legendaries the decent bot WITH leaning lands about today's rates (trophies 55-75 %, legendaries 45-60 %).
- The rod sprite / line and the gauge show the lean. Dev flag `?catch=line0` keeps the old Line for comparing.

## 57 · Pajkel's craving
- Once per real day (local date) Pajkel wants one dish. Only feasible ones: a species she has caught, living at an unlocked place, in a method she owns
  (grill / smoker). No kitchen yet = no craving. Skipping costs nothing.
- Giving it: he eats it (the dish is gone), pays double its price and comments. Every fifth craving fulfilled reveals a hint for an undiscovered recipe.
- Visible where she would look: said by Pajkel once a day, and shown in the cook card / dishes list.

## 58 · Album
- New tab in the Log. Automatic photos: trophies, legendaries, gold stars. Any other catch: a "Take a photo" button in the show-off.
- A Polaroid stores data, not pixels: species, length, date, place, time of day / weather look, a caption by Pajkel, Bestia's pose. Limit 60, photos can be
  deleted. When full: an automatic photo replaces the oldest ordinary automatic one, never a trophy, a legendary or one she took herself.
- Bestia is on about 1 photo in 4: sitting beside, asleep behind, a blurred run-through, and rarest her nose in the lens. Fixed when the photo is taken;
  the caption sometimes mentions her.

## 59 · Winter look
- Real date Dec 1 to end of February: snowy far forest, no blooming lily pads, a little ice at the shore, white letterbox bands below the game, snow on the
  pier planks. Christmas things (lights, tree, calendar, Christmas lines) still end Jan 6. River and quarry get the same treatment where it fits.

## 60 · Frozen pond
- A small separate place, open Dec 1 to end of February (real date), once River bend is unlocked. The ice drill costs 600 once. If she is there when it
  closes she wakes at Quiet Lake; nothing is lost.
- Pick one of three holes, hold to lower the bait to a depth, short taps jig it and draw fish; after the bite the normal fight (Classic or Line).
- Perch, ruffe, vendace, whitefish, burbot, and one new legendary: the Frostjaw (pike). Own Log page, never counted in any story checklist or in "all fish".
- Mood: thermos, a snowman, Bestia eating snow, one warm patch that never freezes.

## 61 · Underground lake
- After the finale (S5 seen), entered at the Old quarry's doorstep ring of stones. Dark, quiet, glowing mushrooms, Bestia's echo boof. Mysterious, never scary.
- Three new fish: blind white crucian, cave catfish, a small glowing fish. Legendary: the Firstborn, the Pale One's much older sibling.
- The Firstborn bites only at night, at most once a game night; about 35 % on the best gear in BOTH styles; losing costs only the bait.
- Reward: a short closing scene, a place on the trophy board, an album photo, a glowing mushroom for the camp. No big coin pile.
