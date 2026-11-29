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
4. **35d Story + checklist + moments + fossils**: O1-O7, "Deep Time", the five quarry moments, the fossil
   collection and its Log page.
5. **35e Trophies + quarry board + the Ironjaw** with its noon window and "plated" signature.
6. **35f Quarry tackle**: polarised glasses, deep sinker.

**Done when (M4):** she can drive to the quarry; it has ~2 weeks of its own goals; casting at shadows
feels like a new way to fish; the Ironjaw is a real noon event.
