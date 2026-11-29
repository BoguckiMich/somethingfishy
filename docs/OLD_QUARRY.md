# Old quarry: design (M4)

_Draft 2026-11-29 by the main session while the user was away ("go as much without my help").
**Every ➡️ below is the main session's decision; the user may veto any of them.** Story beats, moments
and the checklist come from `docs/STORY.md` (§2 arc, §3 Old quarry O1-O7, §4 quarry moments, §5 "Deep
Time"); this doc fits them to the systems built for the River bend (location as data, per-band fish
pools, checklist + milestones, trophy board, legendary window, place gear, shop per place, log pages)._

## 1. The feel in one line

Quiet Lake is still water you wait on, the River bend is moving water you read. **The Old quarry is
clear water you look into.** By day you can see fish down there and cast to them; by night the water
goes black and the odd things come up. Grey-ochre cliffs, turquoise water, a rusted gate, a little
eerie, still cozy.

## 2. The place (360x640 portrait, same frame as the lake)

- **Top:** sky, the far quarry wall: terraced grey and ochre rock with a few birches clinging on, a
  dark crack (the bat swarm comes out of it at dusk), a rusted conveyor or a mine-cart rail stub.
- **Middle:** the flooded pit. The water is **clear turquoise**: near the shore you see the pale rock
  shelf under the water, then a hard **drop-off line** (the colour steps darker), then deep blue-black
  in the middle. Small shimmer bands on the surface; no current.
- **The stone shelf** instead of the dock: a flat rock ledge with a few old planks and an iron
  mooring ring; Alex stands at its edge, Pajkel's chair on the shelf, Bestia's bed beside it (the same
  companion spot data as the dock, so the bed and naps just work).
- **Near bank (bottom):** a gravel track where the car parks (left), the camp on the gravel flat
  (right of the car, as at the river), the **rusted gate** with the 1931 sign (O2) by the track, a few
  boulders for the pebble outing (skipping works here: flat calm water, best skips of all places).
- **Quarry board:** a small wooden board on the gate post for the quarry trophies (like the river's
  board by the hut).

## 3. Water zones

| Zone | Distance | Water | Fish |
|---|---|---|---|
| **Ledge** | 0-12 m | pale shelf, 1-3 m deep, sunlit | golden orfe, ruffe, perch, tench |
| **Drop-off** | 12-26 m | the wall going down; the money spot by day | whitefish, vendace (dawn/dusk), perch, pike |
| **The pit** | 26-40 m | black-blue, very deep | burbot (night), lamprey (night), whitefish, the Ironjaw (noon) |

➡️ Same three-rod reach as the other places (bamboo 14, fiberglass 26, carbon 40 m).

## 4. The new mechanic: clear water (sight fishing + aimed cast)

❓1. **What is new to do here?**
➡️ **Fish shadows + aiming the cast.** By day (07:00-19:00) 1-3 **fish shadows** cruise slowly under
the surface over the ledge and the drop-off (dark soft ovals, 10-24 px by species size, they turn and
pause). Each shadow is a real fish: its species is rolled from that band's pool when it appears.
- **Aim:** at the quarry the cast lands toward **the x where the thumb pressed** (clamped to the water,
  eased so it never jumps); the hold still sets the distance. Lake and river keep the fixed line
  (unchanged, pinned by tests) until we decide to bring aiming there too.
- **Casting at a shadow:** a bobber landing within ~22 px of a shadow "shows" it the bait: that fish
  turns to it; the first bite comes fast (wait x0.35) and **is that shadow's species** (70 %; else the
  normal roll). A splash right on top (within 6 px) spooks it: the shadow darts off and the wait is
  normal. So: aim close, not on its head.
- A shadow that took the bait is gone; new ones fade in every 20-40 s (at most 3).
- Weather: sunny = crisp shadows; overcast = fainter (still there); windy = surface ripples hide them
  half the time; rain and fog = no shadows. Night = no shadows.
- The pit has no shadows (too deep to see): that is where you fish "blind" for the night things and
  the Ironjaw.
- Shadows are drawn under the surface shimmer, never over the bobber, Alex or the UI.

❓2. **Does the fight change?** ➡️ No new fight rule. Clear water is about finding the fish. (The
Ironjaw has its own signature move, §5.)

## 5. Fish (6 new + shared + 3 trophies + the legendary)

| Species | Band | Time | Rarity | Pattern | Likes | Note / fact idea |
|---|---|---|---|---|---|---|
| Golden orfe | ledge | day | common | smooth | sunny | a gold ide; "Someone released one in 1960. Now there are hundreds, all very pleased with themselves." |
| Ruffe | ledge | any | common | darting | any | small, spiny, slimy; cheap and cheerful |
| Vendace | drop-off | dawn, dusk | common | floater | overcast | small silver shoal fish of deep clear lakes |
| Whitefish | drop-off, pit | day | uncommon | smooth | sunny | "It needs water clean enough to read through." |
| Burbot | pit | night | uncommon (odd) | sinker | rain, fog | the only freshwater cod; likes it cold and dark |
| Lamprey | pit | night | uncommon (odd) | abyssal-lite | any | jawless, a living fossil (~360 Myr), "It has a mouth like a sink plug, and opinions." |
| Perch, pike, tench (shared) | ledge / drop-off | as at the lake | as at the lake | | | |

"Odd catches" for the checklist = burbot and lamprey (log tag "odd").

**Trophies (quarry board):**
- **Old Copper**: a huge copper-gold orfe; **dawn + overcast + ledge + corn**. Hint: "At first light, when
  the sky is grey, something copper patrols the ledge."
- **Glass pike**: a pale, almost see-through pike; **sunny + day + drop-off + cast at a shadow** (any bait or
  lure). Hint: "Not every shadow belongs to a small fish."
- **The Miner**: a giant burbot with a lamp-like pale spot; **night + rain + pit + fish strip**. Hint: "When
  it rains on the quarry at night, the Miner goes back to work."

**Legendary: The Ironjaw** (STORY): an armoured placoderm. Bites **11:00-13:00**, sunny or overcast (not
rain/fog), **the pit ≥ 30 m**, carbon rod, 25 % per cast in the window. **Noon window** (like the Pale One's
eerie window): at noon the light reaches the bottom, the water brightens a step, a faint ring of carved
stones shows under the pit (O4's image), the crickets stop, a low ringing hum. Line fight signature
**"plated"**: few, very heavy surges with a long telegraph, no sideways cuts, the gold band narrow; it
tires in waves. Show-off: Alex can barely hold it (two hands, Pajkel helps lift the tail). Fact: *"Its kind
died out 360 million years ago. It did not get the message."* Bonus card from STORY on the first catch.

## 6. Weather at the quarry

| Weather | Quarry effect |
|---|---|
| Sunny | clearest water, shadows crisp, orfe and whitefish more, Glass pike's weather |
| Overcast | shadows faint, vendace more, Old Copper's weather |
| Rain | no shadows, burbot and lamprey more, the Miner's weather |
| Windy | ripples hide the shadows half the time |
| Fog | fog fills the pit to the rim until 10:00; rare fish x2 (as elsewhere) |

## 7. Systems carried over

- **Camp travels** (as at the river); the trophy board for quarry trophies is the gate-post board.
- **Shop per place:** basics everywhere; the quarry sells **"Quarry tackle"**: **polarised glasses**
  (1000 coins after 1 quarry bundle: shadows also show at dawn/dusk, never hidden by wind, and the
  "show it the bait" radius grows to 30 px) and a **deep sinker** (1200 after 2 bundles: in the pit the
  bite countdown runs x1.3). Owned forever, always on, only at the quarry.
- **Fossils (new small collection):** the "fossil glint" moment (day, rare, ~1 in 3 quarry days) gives one
  of **6 fossils** (O3's fossil fish with one eye too many is the first, then ammonite, trilobite, fern,
  shark tooth, a tiny "dino-fish" jaw), each a 16x16 icon and a one-line fact. A **Fossils** page in the
  Log (a tab next to the places), "found n/6". Pajkel's dino jokes when one is found.
- **Quests / fish of the day** pick from the place she is at (as at the river). Weekly "river" kind gets a
  quarry twin once the quarry is open.
- **Log page** "Old quarry" (slice 34's pages: data only).
- **Pebbles:** stones on the near bank; flat calm water, so the swipe speed thresholds are 10 % kinder.

## 8. Story and checklist

- **Milestones** (like the river): O1 first arrival · O2 first quarry catch · O3 first fossil glint (forced
  on the third quarry catch after O2 if it has not happened) · O4 first noon at the quarry (fallback: the
  third catch after O3) · O5 first quarry bundle (night version if it is night, else the day bottle) ·
  O6 second quarry bundle · O7 quarry checklist done. Cap 2 per real day, strict order.
- **Checklist "Deep Time"** (STORY's four + two):
  - Clear Water: 3 quarry species caught in daylight.
  - Living Fossils: burbot + lamprey.
  - Warm Spring: 2 fish caught 01:00-05:00.
  - Gate Key Fund: 1500 coins (never counts for gear gates).
  - **Sight Unseen**: 2 fish caught by casting at a shadow. *"You saw it. It saw you. You won."*
  - **Rock Collection**: 2 fossils found. *"Bestia wants to bury them. No."*
- **O7** opens nothing yet: the Sea pier pin stays "coming soon" with a new line ("Pajkel is checking the
  tide tables.").
- **Unlock:** the quarry pin opens when the River checklist is done (R6: the gate key tag).

## 9. Build order (slices 35a-35f)

1. **35a Place + travel + art**: `OLD_QUARRY` location data (zones, spots, companions, camp, stones),
   quarry pin opens after R6 (`?travel=1` dev), quarry background art (cliffs, clear water with the shelf
   and drop-off, gate, stone shelf), ambience (still water, a faint drip echo, crickets, no current),
   placeholder fish pools from shared species.
   **Built (35a, branch `slice/35a-quarry-place`, 2026-11-29):** `OLD_QUARRY` in `core/data/locations.ts` (`background: 'quarry'`; ledge 0-12 / drop-off 12-26 / the pit 26-40 with
   per-band placeholder pools from perch, roach, tench, bream, pike and `times` overrides so every band bites at every hour; no checklist, story, moments or trophies: those ids
   are `null`, `specials: false`; the spots are the lake's, so the shelf stands where the dock stands and the companions, bed, naps, bowl, stones and pebble outing just work);
   shop `OLD_QUARRY_STOCK` (basics, an empty "Quarry tackle" section with "W.'s quarry tackle comes later."); `MAP_PLACES` unchanged, the pin opens in `ui/mapPanel.ts` when the
   River checklist is done or `?travel=1` (which now opens both places), `openPlaceIds(roadFixed, current, riverDone)` feeds the Log's tabs, the checklist button is hidden
   at the quarry. Art `src/art/quarryArt.ts` (own colours `Q`, the shared palette is full): wall (3 terraces of slate and ochre, birches, the dark crack `CRACK`, a rail stub, ragged foot),
   water (`dropEdgeY`/`pitEdgeY` follow the 12 m and 26 m lines of `distanceToY`; pale ledge with submerged boulders, lit lip and a dark step, teal face, blue-black pit), flagstone shelf with
   two old planks and an iron ring, gravel flat with dry-grass patches and a faint track, the rusted gate with its plate (`GATE_BOX`), five boulders; `scenes/QuarryView.ts` adds the gate,
   boulders and the shimmer bands. Ambience: `quarryMix` (a `drip` layer with a stony echo, lapping x0.5, no frogs; crickets as usual), `Sound.setQuarry`. Dev: `?place=old-quarry`,
   `?debug=waiting&dist=N` now moves the dev line at any place. Tests: `art/quarryArt.test.ts`, `core/quarry.test.ts`, `scenes/companions/quarrySpots.test.ts`, `scenes/pebbleQuarry.test.ts`.
   Not done / for later: no quarry sticks (the Sticks tab says 0/0), Pajkel's chat uses the lake's lines, the drip and quarry sounds are not heard yet, the gate plate is not tappable (O2 comes with 35d).
2. **35b Quarry fish**: the 6 species (data, art, facts, line tuning), per-band pools, weather likes,
   log page data.
   **Built (35b, branch `slice/35b-quarry-fish`, 2026-11-29):** five new species in `core/data/fish.ts` (golden orfe, ruffe, vendace, whitefish, lamprey; pixel art in `art/fishSprites.ts`,
   small/medium/icon sizes come from the code shrink) plus the **burbot, which already existed as a lake species** (rare, erratic, night, rain/fog, 60 coins) and is simply shared with the pit,
   so the log counts 34 species, 9 on the quarry page. `Species.odd` (burbot, lamprey) is data for the "Living Fossils" bundle (35d); the log card shows an "Odd catch" line (`ODD_TAG`).
   Pools (`OLD_QUARRY` in `data/locations.ts`, the weights are multipliers on the rarity weight): ledge = orfe 1, ruffe 1, perch 0.6, tench 0.6 (tench also bites at night here); drop-off = whitefish 1,
   vendace 1, perch 0.8 (any hour), pike 0.5 (day, dusk, night); the pit = whitefish 1 (dawn, day, dusk), burbot x3 (dusk, night: x3 because it is "rare", so it weighs like an uncommon), lamprey 1
   (dawn, night), with `sizeSkew` so the pit rolls bigger fish (whitefish 1.3, burbot 1.4, lamprey 1.5). Every band bites at every hour in every weather; the roach and bream placeholders are gone.
   Numbers (length cm, base price, difficulty, pattern): orfe 20-55, 10, 0.14 smooth; ruffe 8-22, 5, 0.20 darting; vendace 12-32, 8, 0.18 floater (depth class "shallow", it is a small shoal fish);
   whitefish 25-65, 24, 0.50 smooth (deep); lamprey 25-60, 36, 0.70 sinker (deep, odd). The Line sim (`SIM=1 ... -t "quarry fish sim"`) puts the lamprey with the barbel (Line 100 % / 6.8 s,
   Classic 99 % carbon); whitefish and the commons are easy as intended. Log: quarry-only species say their bands ("Old quarry: the pit", locked tile "The pit · at dawn and night"), shared ones add
   them ("Quiet Lake · Old quarry: the pit"). Dev: `?log=quarry` fills the quarry page. Shots: `docs/shots/slice35b/`.
   **Deviations:** (1) the burbot keeps its lake numbers (rare, erratic) instead of "uncommon, sinker": changing it would change the lake; (2) the lamprey is `sinker`, the heaviest normal pattern
   (there is no "abyssal-lite"; abyssal is the legendaries'); (3) pit hours widened a little (burbot also at dusk, lamprey also at dawn) so every band has two kinds of bite at the edges of the day;
   (4) whitefish and lamprey difficulty raised from the first guess to 0.50 and 0.70 because the existing test wants every deep species to take a good player 8-15 s with fiberglass; (5) the log order
   is the roster order (perch, tench, pike, burbot, then the new fish), not the bands. Not done: "Fits the checklist!" still shows at the quarry (the scene falls back to the lake checklist when a place
   has none), no per-species `SPECIES_LINE_TUNING` was needed.
3. **35c Clear water**: fish shadows + aimed cast at the quarry (pure rules in `core/`, sim of bite times,
   tests that lake and river are unchanged).
   **Built (35c, branch `slice/35c-clear-water`, 2026-11-29):** **Aimed cast:** `Location.aim` (`{ minX 30, maxX 330, homeX 256 }`, the quarry only) and the pure `aimCastX(pressX, aim)` in `core/casting.ts` (the press x clamped to the water,
   a press within 10 px of the home column snaps to it); `press` carries the screen `x`, `charging` keeps `pressX`, the `casting` state gets `aimX`, and `aimX` rides through waiting, bite, fighting, lost and the reel-in like the river's `drift`
   (the scene's `driftSpot` returns it as the bobber's x, a line fight starts there and eases to the middle in 1.2 s, ripples and the charge marker use it). The cast arc, the line and the landing marker follow the thumb. A spinning (lure) cast is not aimed.
   Tests prove the lake and the river carry no `aimX`, `sight` or `shadow` keys and play byte-identically with or without a press position (`core/clearWater.test.ts`). **Shadows:** pure `core/shadows.ts` (a mutable `ShadowsState` ticked by
   `tickShadows` with an injected rng): 07:00-19:00, none in rain or fog, 1-3 at the start of a good stretch (fading in over 2.5 s), a new one every 20-40 s while under 3, only over `Location.shadowBands` (ledge, drop-off; never the pit) and on open
   water (`onQuarryWater`); each is a real fish (`pickSpecies` from the band's own pool at the hour's time of day, `rollLength`); 7-13 px/s, a turn or a 1.5-4 s pause every 3-8 s, turning back at the edge of its band. `shadowVisibility` = its fade x the
   weather's clarity: sunny 1, overcast 0.7 (the first guess 0.4 was unreadable at 360 px), windy a 9 s cycle that hides it about half the time with fades, rain and fog 0 (and the scene crossfades with its own weather blend). Drawn by `scenes/ShadowView.ts`
   (a pixel fish: rounded nose, belly, thin wrist and a wagging tail fin, a dark core and a soft rim, 10-24 px by length, tinted by the day look, under the shimmer and above the water). **Casting at a shadow:** `SessionContext.sight(x, distanceM)` (the scene
   asks `sightAt`): within 22 px the shadow is lured (it swims to the bobber and hovers), the first wait is x0.35 and the hooked fish is the shadow's species and length 70 % of the time (else the normal roll, which still happens first so the rng is
   the same); within 6 px it is spooked (darts off, fades, wait normal). Events `shadowLured`, `shadowSpooked`, `shadowTook` (at the bite: the shadow is gone), `shadowReleased` (reeled in early: it cruises on); `fishCaught` carries `sight: true` and the scene keeps
   it in `lastCatchSight()` for 35d's "Sight Unseen" and 35e's Glass pike. Pajkel's "See that shadow? Cast near it. Not ON it." is said once (`seen` id `shadows`) when a shadow is clearly visible, 9 s after the scene opens so the arrival lines are not replaced.
   Dev: `?shadows=N` (`&shadowFish=<id>`), `?debug=waiting&place=old-quarry&aim=<x>`. Sim (`SIM=1 npx vitest run src/sim/clearWater --silent=false`, 1500 casts per cell, carbon, day): mean seconds from landing to the first bite, ledge 6 m blind 6.4 / at a shadow
   3.6 / spooked 6.4, drop-off 18 m 7.5 / 3.8 / 7.5; the shadow's species is the hooked one in 77 % of casts at it (24-25 % blind, by chance). Shots: `docs/shots/slice35c/`.
   **Deviations:** (1) any cast that lured a shadow is a "sight catch" (`sight: true`) even in the 30 % where the roll gave another species, and the shadow still disappears at the bite (cozy: the player saw a fish take it); (2) the lure radius is a constant
   (22 px; the polarised glasses of 35f will widen it); (3) a spinning-rod cast is not aimed and does not lure shadows; (4) shadows tick in real play time, not in-game minutes (the clock runs faster than the 20-40 s spawn gap suggests); (5) a hidden (windy) shadow
   can still be lured: the fish is there, only the player's view is bad; (6) the dead zone round the home column (10 px) is mine, so a thumb "straight ahead" casts as ever. Not verified: the feel with a thumb on a real phone (the harness uses touch events but no
   real finger), a spook shot caught mid-dart (the headless pane only steps in 50 ms ticks; the aftermath is in `spook-2.png`), the shadows in dawn and dusk light.
4. **35d Story + checklist + moments + fossils**: O1-O7, "Deep Time", the five quarry moments, the fossil
   collection and its Log page.
   **Built (35d, branch `slice/35d-quarry-story`, 2026-11-29; the River's 25e is the precedent):** **Checklist "Deep Time"** (`QUARRY_CHECKLIST` in `core/data/checklist.ts`, panel header "Quarry checklist", map and board button "Old quarry checklist"): Clear Water
   (3 quarry catches made by day, tag `day`), Living Fossils (burbot + lamprey, the two `odd: true` species), Warm Spring (2 catches 01:00-05:00, tag `warm`, `inWarmWindow` in `core/clock.ts`), Gate Key Fund (1500 coins, never counts for gear gates: those count their own place),
   Sight Unseen (2 sight catches: the `sight` flag of 35c rides `catchCtx()` into the bag fish) and Rock Collection (2 fossils: a new slot kind `fossil` with a **Show** button; the fossil stays in the collection, one fossil shows once). Rewards (not written in STORY): 150 + 10 corn, 250 + 10 strip,
   250 + 3 glow, none, 300, 10 worms. `BagFish` carries `quarry`/`day`/`warm`/`sight` (saved, only valid on a quarry fish); the river's tags need a river fish and the quarry's a quarry fish. **The leftover is fixed:** `catchFits` asks the place's own checklist
   (and nothing when a place has none) instead of falling back to the lake's, and a test pins that a place's catches are checked against its own checklist only. **Chapters O1-O7** (`CHAPTERS['old-quarry']`, STORY.md's exact texts): O1 and O2 cards (O2's three sign lines on a rust plate, O7's note on a paper slip: `ChapterCard.plate`),
   O3 the glint (kind `fossil`: tap, the fish with one eye too many shows in the wall, the "Fossil found!" card follows, Pajkel's "DINOSAUR! ...no. Dino-fish. Close!"), O4 the noon ring (kind `ring`: 14 carved stones round an ellipse on the bottom of the pit, tap = a cloud's shadow sweeps over and the ring is gone, float "...a doorstep."),
   O5 the night eye (kind `eye`, 21:00-05:00: a huge closed eye under the water by the shelf, the lid twitches, the water warms a little, tap = ripples; the day version is a sealed bottle; the bubble "Why is the quarry... warm?" is queued only for the night version and waits until Pajkel is up), O6 a sealed bottle, O7 a card ("Beach! I'm bringing two sandwiches.").
   Milestones: O1 arrival, O2 first quarry catch, O3 the glint (when O2 is told and O3 is not, each daytime moment the scheduler rolls at the quarry is, 50 %, the glint flag instead of a moment) or the third catch after O2, O4 a visit between 11:00 and 13:00 or the third catch after O3, O5/O6 the first/second quarry bundle, O7 the checklist done (catch-up cap 3 then).
   The random "fossil glint" moment is held back until O3 was told. The Pale One's log page gets O3's extra line (`STORY_FACTS`, shown by the Log through `LogSticks.facts`). The map's Sea pier says "Pajkel is checking the tide tables." once Deep Time is done and stays "coming soon". Journal: new icons sign, fossil, ring, eye; O5 has a night and a day page (`eyeNight`).
   **Moments** (`QUARRY_KINDS`, pool `quarry`; same rules as the others): `pebbleFall` (any hour, no tap, four wide slow rings that travel far), `fossilGlint` (07-19, weight 0.8 against the pebble's 4, tap = the next fossil and its card, after all six a few coins), `bats` (18-21, 16 bats from the crack in the far wall; tap = one loops round the dock twice), `steam` (01-05, uncanny; tap stops it), `deepGlow` (22-04, uncanny, rare; tap dims it and the crickets come back). Steam and glow stop being uncanny the moment they are tapped.
   **Fossils:** pure `core/fossils.ts` + `core/data/fossils.ts` (eyeFish, ammonite, trilobite, fern, sharkTooth, dinoFish, each a one-line fact; `PlayerState.fossils`, normalised in `core/save.ts`, nothing stored when empty), 16x16 slate-slab icons in `art/fossilArt.ts`, the `ui/fossilCard.ts` card, Pajkel's dino jokes in `core/data/pajkelLines.ts` (`FOSSIL_LINES`, said after a random find),
   and a **Fossils** tab in the Log (third tab beside Fish and Sticks, "Fossils n/6", shown once the quarry was visited or a fossil found). Dev: `?fossils=N|all`, `?debug=fossils`, `?debug=moment=<kind>`, `?story=O1..O7`, `?debug=checklist` (quarry bag), `?journal=all`. Shots: `docs/shots/slice35d/`.
   **Deviations:** (1) Clear Water takes any three quarry catches made in daylight (07:00-18:00), not three different species; (2) Living Fossils is the two species slots (burbot, lamprey), so a lake-caught burbot fills it too; (3) Warm Spring has no "or at dusk without the kit" alternative; (4) the O5 bubble says "the quarry" instead of "the lake" (the `{water}` placeholder);
   (5) "night" for O5 is 21:00-05:00 on the game clock (`isNightVisit`), without needing Pajkel asleep in the car; (6) the Sea pier line shows when the checklist is done, not when O7 is read; (7) O3 and O4 do not wait for their real-world triggers forever: the glint rolls on the moment scheduler and both have the catch fallbacks; (8) the first fossil is given when the O3 picture is tapped, so a player who never taps it
   is offered the chapter again 20 s later; (9) the fossil icons are small slate slabs (all six look like pieces of rock) rather than free-standing objects. Not verified: the feel of the moments in motion on a phone (the harness steps in 50 ms ticks; the bats, the pebble rings and the eye's twitch were checked as stills at a few points), the real day-by-day pacing (O1-O7 over a week) and the 20-minute game day against the glint's roll chance.
5. **35e Trophies + quarry board + the Ironjaw** with its noon window and "plated" signature.
   **Built (35e, branch `slice/35e-quarry-trophies`, 2026-11-29; the River's 25f is the precedent):** **Three trophies** (`core/data/rare.ts`, rules in `core/rare.ts`; 20 % per landed cast inside ALL conditions, slip after 2.5 s; `OLD_QUARRY` now has `specials: true`): **Old Copper** (overcast + dawn + the ledge + corn; smooth 0.8, signature `dive`, 60-85 cm), the **Glass pike** (sunny + day + the drop-off + a cast at a shadow, any bait; darting 0.85, `feint`, the River's Ferry-pike tuning, 90-130 cm) and **The Miner** (rain + night + the pit + fish strip; sinker 0.9, `dive`, 95-130 cm). The new rule field `sight` and `RareCast.sight` carry 35c's flag: `step()` now asks the shadow (`ctx.sight`, which uses no rng) *before* the species roll and passes `sight: true` to `rollHookedFish` for a lured, not spooked, cast; a shadow's own species (70 %) never replaces a trophy or a legendary. Each has a pixel sprite of its own (`art/fishSprites.ts`: Old Copper a deep scaled body with a gill line and red fins; Glass pike pale blue-white with the spine and ribs showing; the Miner a dark mottled burbot with a pale lamp spot on its head, which also glows softly on the catch picture; the Ironjaw an armoured head with plate seams, a ringed eye and cream jaw blades), a fact and the half-hints of section 5 on the notice board, plus Pajkel's idle hints for Old Copper and the Glass pike. **The quarry board** (`QUARRY_SLOT_IDS`, the same wooden board as the lake's and river's, four slots: the three, then the Ironjaw) stands on the gravel left of the rusted gate (`spots.trophy` 252, 454), appears with the first quarry trophy, tap opens \"Quarry trophies\"; medals work as for the river. **The Ironjaw** (`IRONJAW` in `core/data/legendary.ts`, `ironjawCanSpawn` in `core/legendary.ts`): 11:00-13:00, sunny or overcast only (the legendary roll now takes the day's weather), the pit at 30 m or more (carbon rod), 25 % per cast; 280-400 cm, abyssal pattern, difficulty 0.9, slips away after the show-off, fact *\"Its kind died out 360 million years ago. It did not get the message.\"*, the bonus card of STORY.md on the first catch (`IRONJAW_BEAT`, `ironjaw` flag in the story state, a journal page at the quarry, Pajkel's line \"Armour. On a FISH. I am fine. I am fine.\"), a tile on the quarry log page and the fourth slot of the board. **Noon window** (`noonWindowOpen`/`noonLook` in `core/eerie.ts`, `NOON_WINDOW`): at the quarry, 11:00-13:00 on a sunny or overcast day, the water gets a pale wash (alpha 0.10), the O4 ring of 14 carved stones shows on the bottom of the pit (the stone drawing moved to `drawRingStones` in `QuarryView.ts`, shared with O4), the crickets drop to 10 % and a new ambient layer `hum` rings (five sines around 98 Hz, slowly swelling; `Sound.setNoon`), eased in and out over about 2.5 s, with a one-line toast per session (\"Something hums below...\"); the Ironjaw fight keeps the eerie drone but not the green wash. **Line signature `plated`** (`SIGNATURE_MOVES`/`SIGNATURE_TUNING.plated*`, `SPECIES_LINE_TUNING.ironjaw`): every surge is a heavy one (strength 0.8-0.92 x 1.1) with a 1.1 s telegraph and a 2.4 s run, no sideways cuts (`noCuts`), calm gaps x1.2 (fewer surges), every third surge a weak one x0.7 (it tires in waves), the reel x0.3 (`reelMul`: a long fight), flex budget x0.12 so a hasty thumb snaps the line. **Numbers** (decent bot, 400 fights, `SIM=1 npx vitest run src/sim/lineFight -t \"quarry trophies\" --silent=false`): Ironjaw carbon Line **52 % landed, median 23.4 s** (p25-p75 23.0-23.8), skilled 52 % / 23.3 s; with the best line and reel 100 % / 17.9 s; Classic carbon 82 % / 32.4 s. Old Copper Line 27 / 37 / 52 % (bamboo / fiberglass / carbon), median about 10 s, Classic 14 / 38 / 63 %; Glass pike Line 7 / 22 / 50 %, median 13-19 s, Classic 4 / 20 / 43 %; the Miner Line 66 / 85 % (fiberglass / carbon), 10.5 s, Classic 61 / 88 %. Dev: `?rare=oldCopper|glassPike|miner`, `?species=ironjaw`, `?noon=1` (holds the window open), `?story=ironjaw`, `?trophies=all`. Shots: `docs/shots/slice35e/`.
   **Deviations:** (1) the Glass pike's \"any bait or lure\": only floats and baits, because the spinning rod's cast is not aimed and so never lures a shadow (35c deviation 3); (2) the noon window and the Ironjaw ignore a windy day (section 5 says sunny or overcast); (3) \"Pajkel helps lift the tail\" was not built (no such pose exists): Alex strains under the hugged fish (it trembles and sags a pixel) while Pajkel cheers and Bestia spins, as for any first trophy; (4) the board stands on the gravel beside the gate rather than being fixed to the post, and it is the same wooden board as the other places', the quarry's slots simply differ; (5) the Ironjaw's gold band is the legendary's usual narrow one (difficulty 0.9) and was not narrowed further; (6) the Ironjaw's Classic catch bar is the plain abyssal pattern, which a decent bot with carbon lands 82 % of the time, easier than the 50 % target of the Line style (Classic is the non-default style; left as is); (7) the hum, the noon wash's feel and the strain wobble were checked as stills and code only, not heard or seen in motion; (8) the Ironjaw's Pajkel line is mine (STORY.md has only the card); (9) the Old Copper, Glass pike and Miner Line tuning is the River's: Glass pike reuses the Ferry pike's numbers with a gentler flex, Old Copper and the Miner use light tuning (strength x1.1, flex x0.8) to land within 12 points of Classic.
6. **35f Quarry tackle**: polarised glasses, deep sinker.
   **Built (35f, branch `slice/35f-quarry-tackle`, 2026-11-29; the River's 25g is the precedent):** two passive items in the quarry shop's "Quarry tackle" section (`OLD_QUARRY_STOCK.gear` = `glasses`, `sinker`; the empty-section line is gone), bought once, owned forever, always on, no toggle, acting only at the quarry (`core/data/quarryGear.ts` items, `core/quarryGear.ts` tuning `QUARRY_GEAR` and pure `sinkerBiteMul`, `glassesOn`, `quarryGearOf`; `buyQuarryGear`/`ownedQuarryGear` in `core/inventory.ts`). **Polarised glasses** 1000 coins after 1 quarry bundle: `shadowsActive(minute, weather, glasses)` also opens 05:00-07:00 and 19:00-21:00 (rain and fog still hide them), `weatherClarity(..., glasses)` is 1 in wind (overcast stays 0.7), `lureRadius(glasses)` 22 -> 30 px for `sightAt` (the spook radius stays 6); `ShadowEnv.glasses` is set by the scene only at the quarry. **Deep sinker** 1200 after 2 quarry bundles: in the waiting state the bite countdown runs x1.3 in the pit (`SessionContext.quarryGear?()`, read only where `location.id` is the quarry; everywhere else the multiplier is 1 and a test pins lake and river byte-identical). Gates (`GEAR_GATES`, `place: 'old-quarry'`) count the QUARRY checklist, the coin-only Gate Key Fund never counts, lock line "Unlocks after N quarry checklist bundles (k/N)", and finishing a quarry bundle that opens one raises the shop dot and the "New gear in the shop!" toast. Save keys `glasses` / `sinker` (optional, no version bump); 16x16 icons `glasses` (two dark blue lenses) and `sinker` (a slim dark lead on a bit of line), both in "Your tackle" once owned. Pajkel (saved in `seen` as `glassesLine` / `sinkerLine`): the first cast at the quarry with the glasses, "Glasses on. Now I can see them glaring back."; the first cast landing in the pit with the sinker, "That sinker gets it right down to the old ones." **Alex wears the glasses** at the quarry when owned: `alexSprite(head, breath, crank, glasses)` and `alexShowOffSprite(breath, glasses)` add a 4 px dark lens-and-arm band in profile (head turned left or right) and a bar across her eyes in the show-off pose; she is seen from behind when facing forward, so that frame has nothing to show; second set of textures keyed `alex:g:...`. Dev: `?gear=glasses,sinker` (extends the river's `?gear=` list), `&bundles=N` at `?place=old-quarry` (1 = glasses, 2 = sinker), `?debug=fresh` shows Pajkel's lines. Sim (`SIM=1 npx vitest run src/sim/clearWater --silent=false`): landing anywhere in a 45 px disc round a shadow lures it 21.9 % -> 42.7 % of the time (spook 1.6 % both); shadow hours on a sunny day 12 h -> 16 h (three in view at 05:30, 06:30, 19:30, 20:30 with the glasses, none without); a windy day, a shadow can be seen 53 % -> 100 % of the time; mean seconds from landing to the first bite, carbon, day, 1500 casts: pit 30 m and 38 m 7.5 -> 5.8 (ledge 6.4 and drop-off 7.5 unchanged). Shots: `docs/shots/slice35f/`.
   **Deviations:** (1) the first-use line for the sinker waits for a cast that lands in the pit, not just any cast at the quarry; (2) dawn and dusk shadows are as clear as the day's (weather clarity only), they do not fade with the light; the species come from the band's pool at the hour's own time of day; (3) "wind never hides them" is clarity 1 in wind (as sunny), overcast stays 0.7 as it did without the glasses; (4) the glasses show on Alex in profile and show-off only (from behind there is no face); the profile band is small at 360 px (the arm and lens read as a dark dash by her cheek); (5) the effect text and gate lines are mine. Not verified: the feel of dawn and dusk shadows on a phone, Alex's glasses in motion (the harness showed stills), the "New gear in the shop!" toast and dot through a real bundle hand-in (the pure `gearOpenedBy` is tested and the scene path is the river's).

**Done when (M4):** she can drive to the quarry; it has ~2 weeks of its own goals; casting at shadows
feels like a new way to fish; the Ironjaw is a real noon event.
