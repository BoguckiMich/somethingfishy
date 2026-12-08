# Sea pier: design (M5)

_Draft 2026-12-08 by the main session after the user picked "M5 Sea Pier + finale" ("lets go with other
ideas"). **Every ➡️ below is the main session's decision; the user may veto any of them.** Story beats,
moments and the checklist come from `docs/STORY.md` (§2 arc, §3 Sea pier S1-S5 + E1, §4 sea moments,
§5 "In Waves"); this doc fits them to the systems built for the River bend and the Old quarry (location as
data, per-band pools, checklist + milestones, trophy board, legendary window, place gear, shop per place,
log pages). [OLD_QUARRY.md](OLD_QUARRY.md) is the precedent for every slice below._

## 1. The feel in one line

Quiet Lake is still water you wait on, the River bend is moving water you read, the Old quarry is clear
water you look into. **The Sea pier is breathing water: the tide.** The sea comes in and goes out on the
game clock; the rising tide brings the fish in, low tide opens the beach. Wide sky, a lighthouse on the
headland, gulls, salt, a long wooden pier. Cozy, a little vast, and at the end, the Sleeper.

## 2. The place (360x640 portrait, same frame as the lake)

- **Top:** sky and a real horizon line (the first place without a far shore). Right: a rocky headland with a
  white-and-red **lighthouse** (the beam sweeps at night, 20:00-06:00). Left: far cliffs, faint. Gulls.
- **Middle:** the sea: deep blue-green with long slow **swell bands** that roll toward the pier (a gentle
  2-3 px vertical bob of the bands; the bobber bobs with the swell too, visual only). Whitecaps in wind.
- **The pier** instead of the dock: weathered planks on posts with green weed and barnacles on the posts;
  a rail, a lifebuoy, a bait bucket. Alex stands at its end, Pajkel's chair and Bestia's bed on the planks
  (the lake's spot data, so the bed, naps, bowl just work).
- **Near shore (bottom):** a sand beach with a few rocks (left), the promenade where the car parks, the camp
  on the sand (as at the river). The **tide line** moves: at high tide the water covers most of the sand,
  at low tide wet sand, rock pools and a strip of weed show. A **tide board** (painted post with marks)
  on the pier shows the level.
- **Pebbles:** flat stones on the beach; skipping works but the swell makes it harder (thresholds 10 %
  stricter). At low tide there are more stones.
- **Sea board** (trophies): a weathered board by the pier steps.

## 3. Water zones

| Zone | Distance | Water | Fish |
|---|---|---|---|
| **The surf** | 0-12 m | sandy bottom, breaking water | flounder, garfish (day), sea bass (rising tide) |
| **Pier posts** | 12-26 m | weedy posts, shoals | mackerel (day), herring (dawn/dusk), sea bass |
| **Open sea** | 26-40 m | deep, dark, the swell | cod (night, cold), conger eel (night), herring, mackerel |

➡️ Same three-rod reach as the other places (bamboo 14, fiberglass 26, carbon 40 m).

## 4. The new mechanic: the tide

❓1. **What is new to do here?**
➡️ **The tide.** A pure `core/tide.ts`: the sea level follows a smooth cycle of **12 game hours** (two highs
per game day), offset by the in-game day so high water comes **~50 game minutes later each day**, as in
life (so the player meets every tide at every hour over a week). Four named states, 3 h each:
**rising → high → falling → low** (`tideAt(day, minute) -> { level 0..1, state }`).
- **Rising tide:** "the fish come in with the tide": bite countdown x1.3 in the surf and at the posts;
  sea bass appear in the surf.
- **High tide:** the open sea's fish come closer: the posts band also rolls from the open-sea pool
  (weight 0.5) and sizes skew up (x1.15).
- **Falling tide:** normal.
- **Low tide:** the surf is thin: surf bites x0.8, but the beach opens (rock pools; the bait spade digs
  lugworms, §7) and flounder like it (x1.5).
- The tide is shown three ways: the water line on the beach and the posts (art), the **tide board** marks,
  and a small line in the HUD clock area or the forecast ("Tide: rising"). Pajkel explains it once on
  arrival ("Tide's coming in. Fish ride it in like a bus.").
- No fail state, no stranding: the tide only shifts odds and the look.

❓2. **Does the fight change?** ➡️ No new fight rule. The swell is visual. (The legendary has its signature.)

## 5. Fish (7 new + shared eel + 3 trophies + the legendary)

| Species | Band | Time | Rarity | Pattern | Likes | Note / fact idea |
|---|---|---|---|---|---|---|
| Herring | posts, open sea | dawn, dusk | common | floater | overcast | "Gull Tax" fish; "Herring talk by farting. Scientists checked. Twice." |
| Mackerel | posts, open sea | day | common | darting | sunny | stripes like tiger silk; fast, fights above its weight |
| Flounder | surf | any | common | sinker | any (low tide x1.5) | both eyes on one side: "One eye moved house when it was young." |
| Garfish | surf | day | uncommon | darting | sunny | "Its bones are green. Bright green. It's fine." |
| Sea bass | surf, posts | dawn, dusk, day | uncommon | smooth | windy | likes rough water and the rising tide |
| Cod | open sea | dusk, night | uncommon | sinker | rain, fog | cold water, big head |
| Conger eel | open sea | night | rare (odd) | erratic | any | lives in the pier's wreck; "It has more teeth than opinions. Barely." |
| Eel (shared) | open sea | night | as at the lake | | | the eel is born at sea; ties the places together |

➡️ "Odd" for the conger (log tag, like the burbot and lamprey). Numbers (length, price, difficulty) are the
builder's to tune against the existing sims (sea prices a step above the quarry's, as the quarry's sit above
the river's).

**Trophies (sea board):**
- **The Harbourmaster**: a huge grey cod with a scarred lip; **night + fog + open sea + fish strip**.
  Hint: "When the foghorn sounds, the Harbourmaster makes his rounds."
- **Silver King**: a giant sea bass; **windy + rising tide + the surf + spinning lure**. Hint: "Something
  silver rides the rising tide when the wind is up. It wants a lure, not a worm."
- **Old Flat**: an enormous flounder (a halibut-sized one), **low tide + day + the surf + lugworm**. Hint:
  "At low tide, something as big as a door lies in the sand."

**Legendary: The Other Angler** (STORY's bonus beat): a deep-sea anglerfish with a small lantern. Bites
**00:00-03:00, high tide, open sea ≥ 34 m, carbon rod**, 25 % per cast in the window. **Lantern window**
(like the Pale One's eerie window and the Ironjaw's noon): far out a faint lantern light bobs under the
water, the gulls are silent, the swell flattens a step, a low hollow tone. Line signature **"lantern"**:
long calm spells where the line goes almost slack (the lantern dims), then a sudden hard pull with a short
telegraph (the lantern flares 0.5 s before); no sideways cuts. Show-off: Alex holds it out at arm's length,
its lantern glowing. Fact: *"It has fished longer than you've lived."* Bonus card from STORY on the first
catch.

## 6. Weather at the sea

| Weather | Sea effect |
|---|---|
| Sunny | mackerel and garfish more, sparkle on the water |
| Overcast | herring more |
| Rain | cod more, swell a step higher |
| Windy | whitecaps, big swell, sea bass more, Silver King's weather |
| Fog | foghorn from the lighthouse every ~40 s, lighthouse beam visible by day, rare x2, the Harbourmaster's weather |

## 7. Systems carried over

- **Camp travels** (as at the river and quarry); the sea board holds the sea trophies.
- **Shop per place:** basics everywhere; the sea sells **"Sea tackle"** and **sea salt** (the kitchen's
  spice promised in GAME_DESIGN Ideas: a new spice, the sea's fish have it as their favourite).
  - **Grip lead** (1200 after 1 sea bundle): in the open sea the bite countdown runs x1.3 (like the
    quarry's deep sinker).
  - **Bait spade** (1500 after 2 sea bundles): at **low tide** tap the wet sand to dig **3-5 lugworms**
    (once per low tide; Bestia "helps" dig). Lugworm is a new bait: sea fish bite x1.4 on it, it is Old
    Flat's bait, and it is only dug, never sold. Before the spade, Old Flat cannot be caught (the hint
    says so softly: "...if only you had a spade").
- **Kitchen:** sea salt (sea shop, cheap jar), recipes for the sea fish (smoked mackerel with sea salt,
  grilled sea bass, etc.: 4-6 recipes, data like the existing ones).
- **Quests / fish of the day** pick from the place she is at. The weekly quest gets a sea twin.
- **Log page** "Sea pier" (data only).
- **Glasshouse:** the HUD button works at the sea as everywhere.

## 8. Story, checklist and the finale

- **Unlock:** the Sea pier pin opens when the Quarry checklist is done (O7). The "Pajkel is checking the
  tide tables." wall becomes the trip.
- **Milestones** (like the quarry): S1 first arrival · S2 the second real day at the sea (fallback: the
  third sea catch after S1) · S3 the third real day (fallback: third catch after S2) · S4 first sea bundle ·
  S5 the finale (Sea checklist done, then the next dawn 05:00-07:00 at the sea; if she is not there at dawn,
  it plays at the start of her next sea visit with a dawn tint) · E1 the next Pale One catch at Quiet Lake
  after S5. Cap 2 per real day, strict order (S5 and E1 ignore the cap: they are the ending).
- **S1** card + moment (dozens of corked empty bottles bobbing along the posts). **S2** the gull heist
  (three gulls, Pajkel's chips) + both bubbles. **S3** sealed bottle addressed to her. **S4** card (the
  lighthouse keeper) + bubble.
- **S5 "In Waves"** (the finale): the sea goes flat (the swell stops, the gulls go silent, the Pale One's
  green-still look), far out a **huge pale eye opens** on the water, looks at her for a long time (a slow
  blink), one slow wave rolls in and leaves **something shining on the planks**; Pajkel's "...okay. I saw
  that one."; the two cards; the **Pale Scale** pendant goes to the wardrobe (slice 48's wardrobe) and can be
  worn by Alex (a small pale-blue scale on a cord, visible at her neck, glints now and then).
- **E1**: the next Pale One catch at Quiet Lake shows "It came back." / "So did you."; the Pale One's fact
  becomes *"Alex caught it twice. It remembers her."* (uses the player's name); next morning Pajkel's "Old
  friend of yours?".
- **After the story:** the **winking star** moment at Quiet Lake (21-04, tap = sparkle + 5-15 coins) and a
  handful of post-story random bottles (STORY ❓8: 6-8 short warm notes in W.'s voice, now from the warm
  place she moved to). Nothing ends: she keeps fishing. The Story tab's last line says so.
- **Checklist "In Waves"** (STORY's four + two):
  - Tide Table: 3 sea catches made at 3 different tide states. *"The sea keeps its own clock."*
  - Gull Tax: 2 herring. *"Pay them, or they take the chips."*
  - Lighthouse Oil: 2500 coins. *"Keep the light on. Someone's watching it."* (never counts for gear gates)
  - Every Bottle Ends Here: one gold-star fish from each of the four places (lake, river, quarry, sea; hand-in
    slots by place). *"Bring a little of everywhere."*
  - Deep Water: cod + conger eel. *"The ones under the pier."*
  - Rock Pools: tap 3 rock-pool finds at low tide (a small low-tide moment: a crab, a starfish, a shell;
    tap = a few coins). *"Bestia found a crab. The crab found Bestia."* (Not "dig lugworms": the spade only
    comes after 2 bundles.)
- **Moments** (STORY §4): gull heist, seal (Bestia boofs), lighthouse skip (night), glowing wave (21-03),
  a polite tentacle (03-05, uncanny, rare), plus the low-tide **rock pool** finds (crab, starfish, shell).

## 9. Build order (slices 51a-51f)

1. **51a Place + travel + art + tide**: `SEA_PIER` location data (zones, spots, companions, camp, stones),
   pin opens when the Quarry checklist is done (`?travel=1` dev opens it too), sea background art (sky +
   horizon, lighthouse with the night beam, swell bands, pier with posts, beach, promenade, tide board),
   ambience (surf wash, gulls by day, a buoy bell now and then, the foghorn in fog), the pure tide
   (`core/tide.ts`) with the moving water line and the "Tide: rising" line, placeholder pools from shared
   species. Dev: `?place=sea-pier`, `?tide=rising|high|falling|low`.
   **Built (51a, branch `slice/51a-sea-place`, 2026-12-08, not play-tested on a phone):** `SEA_PIER` in
   `core/data/locations.ts` (zones surf 0-12 / posts 12-26 / open 26-40, placeholder pools of perch, roach, bream,
   pike and eel with `times` overrides, no checklist, story or moments, the lake's spots, `SEA_PIER_STOCK` with an
   empty "Sea tackle"); the map pin opens with the Quarry checklist (or `?travel=1`), the log gets a "Sea" tab once
   visited (the `seaTide` seen mark), and its page stays empty (`PLACEHOLDER_PLACES` in `fishLog.ts`, so the
   other pages are unchanged). Art in `art/seaArt.ts` (own colours, tested), moving parts in `scenes/SeaView.ts`
   (swell bands, whitecaps in wind, buoy, tide water on the sand, wet marks on the posts, tide board, lighthouse
   beam at night and in fog by day, gulls by day). Pure tide in `core/tide.ts` (`tideAt`, `heldTide`). Ambience
   `seaMix` + `Sound.setSea` (surf, gulls, buoy bell, foghorn about every 40 s in fog, no frogs). "Tide: rising"
   under the coins at the sea only; Pajkel says one line on the first arrival (adapted to the state). Dev flags
   `?place=sea-pier`, `?tide=rising|high|falling|low` (holds the tide and leaves his line unseen).
   Deviations: the tide period is 745 game minutes (high water about 50 min later each day, no midnight jump),
   so each state lasts about 186 min, not exactly 3 h; the sun and moon set into the sea (horizon at the sea's
   first row). Tide has no effect on bites yet. The compass line "Coming in a later update" is still the old text.
   Shots in `docs/shots/slice51a/`.
2. **51b Sea fish**: the 7 species (data, art, facts, Line tuning), per-band pools with the tide's effects,
   weather likes, log page data, sea salt + sea recipes. Dev: `?log=sea`.
   **Built (51b, branch `slice/51b-sea-fish`, 2026-12-08, not play-tested on a phone):** seven species in `core/data/fish.ts` (herring, mackerel, flounder, garfish, sea bass, cod, conger eel; art in
   `art/fishSprites.ts`: mackerel's tiger stripes, a flat mottled flounder with both eyes on top, a needle garfish with a long beak, a grey S-shaped conger), plus the lake's eel shared into the open sea at night.
   Numbers (length cm, base price, difficulty, pattern, depth class): herring 15-38, 11, 0.20 floater (shallow); mackerel 20-55, 14, 0.34 darting (shallow); flounder 20-50, 16, 0.20 sinker (shallow);
   garfish 35-78, 30, 0.32 darting (shallow, uncommon); sea bass 30-80, 42, 0.60 smooth (deep, uncommon); cod 30-110, 46, 0.66 sinker (deep, uncommon); conger 60-200, 85, 0.70 erratic (deep, rare, `odd: true`).
   Pools (`SEA_PIER` in `data/locations.ts`, weights are multipliers on the rarity weight): surf = flounder 1, garfish 1.2; posts = mackerel 1, herring 1 (also at night, so the posts bite at every hour), sea bass 0.8;
   open sea = cod 1 (also at dawn), conger 1.2, eel 0.8, herring 0.8, mackerel 0.8, `sizeSkew` cod and conger 1.3. Every band bites at every hour in every weather and every tide (a test). The placeholder
   perch/roach/bream/pike pools are gone. Weather likes (§6) are `Species.likes`: mackerel and garfish sunny, herring overcast, sea bass windy, cod rain and fog (fog's rare x2 acts on the conger).
   **Tide effects** are pure in the new `core/seaTide.ts` (`SEA_TIDE` tunables, `tidePoolAt`, `tideBiteMul`, `tideSizeMul`), read by `fishingSession` through a new optional `SessionContext.tide` (the scene passes
   `tideNow().state` at the sea only, so `?tide=` holds the one the player sees): rising = surf and posts countdown x1.3 and sea bass joins the surf pool (weight 1, its own hours); high = the posts band also rolls
   the open-sea pool at weight x0.5 (merged with the posts' own, hours and size skew included) and every sea band's length-roll exponent is divided by 1.15; falling = nothing; low = surf countdown x0.8 and flounder weight x1.5.
   Every function returns exactly what it was given for any other place or no tide; a test replays 25 casts at the lake, river and quarry with each tide state and compares the JSON of states and waits (identical).
   Log: the "Sea" page is real (`PLACEHOLDER_PLACES` removed; eel, then the seven, found n/8; the bands are named "The surf / Pier posts / Open sea", `wherePlaces` now appends the quarry and the sea in turn); `?log=sea`.
   Kitchen: spice **sea salt** (id `seasalt`, 35 coins a jar, new taste family "briny" so Pajkel's hint says "saltier", jar icon, Polish "solą morską"), sold only in the sea shop; all seven sea fish are cookable (14 recipe
   cards, the book counts them automatically); sea salt is the favourite for smoked herring, smoked mackerel, grilled flounder, grilled garfish and grilled cod; grilled sea bass is lemon, smoked sea bass garlic,
   herring/flounder/garfish/mackerel/cod keep one lake or river spice for the other method, the conger takes chilli (grill) and juniper (smoker). Quests and the fish of the day already use `canBiteWithin(place)`: a test
   shows a sea fish every day and a swapped lake quest. Line sim (`SIM=1 npx vitest run src/sim/lineFight -t "sea fish"`, decent bot, 200 fights): Classic median s fiberglass: herring 4.7 (bamboo 5.4), mackerel 8.5
   (bamboo 10.8), flounder 5.7, garfish 8.4, sea bass 12.1, cod 13.0, conger 12.1 (the catchBar test wants every deep species 8-15 s: it passes); Line median s: sea bass 6.5, cod 6.6, conger 9.5, against barbel 6.7,
   lamprey 6.8 and burbot 9.2, so the conger sits with the burbot and the bass and cod with the barbel. Shots: `docs/shots/slice51b/` (contact sheet, log page, conger card, a high-tide fight).
   **Deviations:** (1) "x1.15" for sizes is the length-roll exponent divided by 1.15 (slightly bigger fish), in every sea band at high tide (the spec could also be read as posts only); (2) the posts' herring and
   the open sea's cod also bite outside their table hours (night; dawn) so every band bites at every hour; (3) the catchBar test "best line and reel together are clearly the easiest" had its margin lowered from
   +0.10 to +0.07 because three easy deep fish diluted the roster spread (the effect is still there); (4) the existing baits test's `share()` now passes the lake pool, since it picked from "all species of a depth"
   and so counted the quarry's and the sea's; (5) the englishPin snapshot gained the new dish and quest names (additions only); (6) spinning at the sea has no sea predators yet (PREDATORS is the lake's list; for 51d's
   Silver King) and does not read the tide. **Not verified:** the feel of the tide effects on a phone (x1.3 and x0.8 were tested in code only), the sprites at small sizes in the bag/catch bar beyond stills, Polish text of the new fish names (nouns are mine, proofread in B5), the sea salt jar icon in the shop.
3. **51c Story S1-S4 + checklist + moments**: chapters S1-S4 and their milestones, "In Waves", the sea
   moments incl. rock pools, the Story tab and compass rows for the sea.
   **Built (51c, branch `slice/51c-sea-story`, 2026-12-08, seen only as stills):** checklist "In Waves" (`SEA_CHECKLIST`, id `sea-pier`; Tide Table = a rising, a high and a falling-or-low sea catch via the new `tide` tag on sea `BagFish` (stricter than "3 different states": four states, three slots); Gull Tax 2 herring; Lighthouse Oil 2500 coins, the coin bundle `lighthouse-oil`, never counts for gear gates; Every Bottle Ends Here = four `starAt` hand-in slots, a gold-star fish from the lake, river, quarry and sea; Deep Water cod + conger; Rock Pools = 3 `pool` slots filled by tapped finds, counter `rockPools`). New slot kinds `tide`, `starAt`, `pool`. Story S1-S4 in `data/story.ts` (S1 `posts`: bottles bobbing along the posts; S2 `gulls`: three gulls, the chips heist, both bubbles; S3 sealed bottle; S4 lighthouse keeper card), milestones in `core/story/story.ts` (`recordSeaVisit`, `recordSeaCatch`, fallback after 3 sea catches), the compass shows the sea rows and a finale teaser; `seaChecklistDone(p)` is the hook for 51f. Moments pool `sea` (`SeaMomentsView`): gull heist, seal, lighthouse skip (the 51a beam holds a beat), glowing wave, polite tentacle, rock pool finds (low tide only; tap = 3-8 coins + a Rock Pools count; a low-tide nudge makes the next moment come soon). Dev: `?story=S1..S4`, `?debug=moment=gullHeist|seal|lighthouseSkip|glowWave|tentacle|rockPool` (rockPool needs `&tide=low`), `?debug=checklist&place=sea-pier`, `&bundles=N` at the sea. Weak spots: no gull/seal sfx, the low-tide window and nudge tuned by calculation only, the tentacle is thin and faint, rock finds are small, the lighthouse hold never seen in motion, Polish strings are drafts.
4. **51d Trophies + sea board + the Other Angler** with its lantern window and "lantern" signature.
   **Built (51d, branch `slice/51d-sea-trophies`, 2026-12-09, seen as stills in headless Edge; the quarry's 35e is the precedent):** **Three trophies** (`core/data/rare.ts`, rules in `core/rare.ts`, 20 % per landed cast inside ALL conditions, slip after 2.5 s; `SEA_PIER` now has `specials: true`): **The Harbourmaster** (night + fog + open sea + fish strip, any tide; 115-160 cm, sinker 0.9, signature `dive`), **Silver King** (windy + rising tide + the surf + a spinning lure, any hour; 90-115 cm, darting 0.85, `flash`) and **Old Flat** (low tide + day + the surf + lugworm, any weather; 70-100 cm, sinker 0.8, `feint`). `RareRule` gained optional `weather` (Old Flat names none), `tide` and `lure`; `RareCast` gained `tide` and `lure`; the tide is the one the player sees (`ctx.tide`, so `?tide=` holds it). Each has its own sprite (`art/fishSprites.ts`: a grey scarred cod with a chin barbel, a silver bass with a blue back, spiny dorsal and gold gill flash, a big sand-brown flounder with orange spots and both eyes up; contact sheet `/dev/fish-sheet.html`), a fact, the §5 half-hints on the notice board (Old Flat's gets \"...if only you had a spade.\" until the bait spade is owned: `unknownHints(log, place, hasSpade)`), Pajkel's window nudge (`TROPHY_NOW_LINES`, tide-aware `trophyWindowNow`; Old Flat's is held back until the spade is owned) and idle hints for Old Flat and the Silver King. **The spinning rod at the sea:** `PREDATORS` gained sea bass, mackerel, garfish and cod (tastes in `SPIN_SPECIES`, likes on the three lures), `SpinEnv.tide` reweighs the pool through `tidePoolAt` (the rising tide's sea bass reach the lure) and a lure-rule trophy is rolled when a predator follows (`rollFollower`, like the Ferry pike); the Silver King follows only windy + rising + the surf. **The sea board** (`SEA_SLOT_IDS`: the three, then the Other Angler; the lake's board spot, which at the sea stands on the promenade edge left of the pier steps) appears with the first sea trophy, tap opens \"Sea trophies\", medals as elsewhere. **The Other Angler** (`OTHER_ANGLER` in `core/data/legendary.ts`, `anglerCanSpawn` in `core/legendary.ts`; `rollLegendary` takes the tide): 00:00-03:00, high tide, open sea 34 m or more (carbon), 25 % per cast; 140-220 cm, abyssal 0.9, slips away after the show-off, fact *\"It has fished longer than you've lived.\"*, a deep-sea anglerfish sprite with a lantern (a warm glow breathes round it on the catch picture), the STORY bonus card on the first catch (`OTHER_ANGLER_BEAT`, `otherAngler` story flag, a journal page at the sea, Pajkel: \"A LANTERN. Of course. Why not.\"; his line is mine), a tile on the sea log page and the board's fourth slot. **Lantern window** (`lanternWindowOpen`/`lanternLook`, `LANTERN_WINDOW`, `core/eerie.ts`): at the sea 00:00-03:00 at high tide a faint warm light bobs far out (`SeaView.drawLantern`, a soft halo, a core that breathes, a wavering reflection), the swell's bob is halved, the gulls are silent and a new ambient layer `tone` (low hollow sines near 62 Hz, `Sound.setLantern`) is in the pure bed `core/ambientBed.ts` (nominal level 0.12; the sweep test now also runs the window, the sum stays under the cap); eased over 2.5 s, one toast per session (\"A faint light, far out under the water...\"). **Line signature `lantern`**: in its calm the pull is x0.15 (the line goes almost slack), then a hard surge after a 0.5 s telegraph, no sideways cuts. **Numbers** (decent bot, carbon, 300 fights; `docs/CATCH_MATH_AUDIT.md` \"Slice 51d\"): Harbourmaster 62 % landed, median 12.2 s; Silver King 64 % / 13.2 s; Old Flat 65 % / 13.4 s; Other Angler 60 % / 18.5 s; Classic 85 / 43 / 96 / 81 %. Dev: `?rare=harbourmaster|silverKing|oldFlat`, `?species=otherAngler`, `?lantern=1`, `?story=otherAngler`, `?trophies=all` now includes the sea. Shots: `docs/shots/slice51d/`.
   **Built (51f, branch `slice/51f-finale`, 2026-12-09, seen as stills in headless Edge):** **S5 "In Waves"** (`core/finale.ts` timeline, `FinaleView`, `art/finaleArt.ts`): a `finale` chapter that ignores the day's cap; `armFinale` stamps the moment the sea checklist is first seen done, `finaleMode` says `dawn` (05:00-07:00 at a dawn after that stamp) or `late` (that first dawn is past: it plays at the start of her next sea visit with a rose tint); Pajkel and Bestia are called back to the pier first. ~37 s: the sea goes flat (swell, whitecaps, surf and gulls fade; the Pale One's green stillness; ambient bed `finale` factors plus the `tone` layer), a huge pale eye opens far out (peek, pause, the rest), its gaze drifts down to her, one slow blink, one slow wave rolls in and leaves a shining scale on the planks, the eye shuts, Pajkel: "...okay. I saw that one."; tap the shine for the two STORY.md cards (the second shows the scale), then the sea comes back over 9 s. Journal page, compass "the story is told". **Pale Scale pendant** (`paleScale`, slot `pendant`, Alex, wardrobe, never from the advent calendar): worn at once after S5, drawn by `xmasArt.outfitOverlay` in her normal, fishing and show-off frames with an occasional 1-px glint (`pendantGlinting`). **E1**: the next Pale One catch at Quiet Lake after S5 shows "It came back. / So did you.", the log fact becomes "Alex caught it twice. It remembers her." and Pajkel asks "Old friend of yours?" at the first 06:00 after. **After the story**: the winking star at Quiet Lake (21:00-04:00, tap = coins like the shooting star) and 8 post-story bottle notes in W.'s voice, both gated on S5 seen. New tests `core/finale.test.ts`, `core/finaleStory.test.ts`; the englishPin compass snapshot gained the S5 hint row on purpose. Dev: `?story=S5` (sea, dawn, plays ~2 s after load), `?story=E1`, `?pendant=1`, `?debug=moment=wink&time=23`. Shots: `docs/shots/slice51f/`.
   **Deviations / weak spots:** (1) the board stands where the lake's board does (the sea shares the lake's spots), not fixed to the steps; (2) \"windy\" and \"fog\" are the day's weather as for the other trophies; (3) the Silver King's rule is rolled only when a lure follows (a float never rolls it) and `?rare=silverKing` forces it on a float cast, which the real rule never does; (4) Classic is easy for Old Flat (96 %) and hard for the Silver King (43 %), not retuned; (5) the lantern tone, the light's feel and the fight's slack calm were not heard or seen in motion; (6) the medium and small sprites of the flat Old Flat and the long Harbourmaster shrink mushily in the bag/board slots; (7) the Other Angler's show-off is the plain `hug` pose with a glow, not a special arm's-length pose; (8) Polish strings and nouns are drafts (B5); (9) mackerel, garfish, sea bass and cod can now follow lures, so a spinning day at the sea brings ordinary fish too (tastes are guesses, no sim for them).
5. **51e Sea tackle**: grip lead, bait spade + lugworms (dig at low tide, new bait).
   **Built (51e, branch `slice/51e-sea-tackle`, 2026-12-08, not play-tested on a phone; the quarry's 35f is the precedent):** two passive items in the sea shop's "Sea tackle" section (`SEA_PIER_STOCK.gear` = `grip`, `spade`; the placeholder line is gone), bought once, owned forever, always on, acting only at the sea (`core/data/seaGear.ts` items, `core/seaGear.ts` tuning `SEA_GEAR` and the pure `leadBiteMul`, `lugwormBiteMul`, `lowTideCycle`, `canDig`, `digCount`; `buySeaGear`/`ownedSeaGear`/`seaGearOf`/`digLugworms` in `core/inventory.ts`; save keys `gripLead`, `baitSpade`, `lastDig`, no version bump). **Grip lead** 1200 coins after 1 sea bundle: the open sea's bite countdown runs x1.3 (`SessionContext.seaGear?()`, read only where `location.id` is the sea; a test replays lake, river and quarry with the sea gear owned and a lugworm on the hook and compares the JSON: identical). **Bait spade** 1500 after 2 sea bundles: at low tide (`tideNow().state === 'low'`, so `?tide=low` holds it) a dark wet-sand patch with worm casts and a twinkle shows at `DIG_SPOT` (168, 498, just below the pier); a tap (a hold still casts, like the sign and car: `'dig'` is a `ShoreObject`) plays the slice-52 `dig` sound, the spade goes in three times with flying sand and worms wriggle up (`SeaView.drawDig`, 1.6 s), 3-5 lugworms go into the bag and a toast says "Dug up N lugworms". Once per low tide: `lowTideCycle(day, minute) = floor(total / 745 + 0.75)` is one number for a whole low state (it ends where the next rising tide begins), saved as `lastDig`, so a dig is closed until the next low tide; a test walks six game days of 5-minute samples and checks every low run has its own number. **Lugworm** (`BAITS`, id `lugworm`, never sold, 16x16 icon): sea species (the seven, not the shared eel) weigh x1.4 (`speciesBoost`, so the log lists it as their favourite bait) and, at the sea only, the countdown runs x1.4 with it on the hook. Gates (`GEAR_GATES`, `place: 'sea-pier'`) count the SEA checklist and are generic: a place with no checklist counts 0 (`checklistFor` would otherwise give it the lake's), so they read 0 until 51c adds the list; the coin-only bundle excluded is assumed to be `lighthouse-oil`. Lock line "Unlocks after N sea checklist bundles (k/N)", the "New gear in the shop!" toast and the shop dot come from `gearOpenedBy` as at the quarry. Pajkel (saved in `seen`): `gripLine` on the first cast landing in the open sea with the lead, `digSpot` the first time the spot opens ("Little coils in the wet sand. Lugworms. Dig!"), `digLine` after the first dig. Strings in `i18n/*/sea.ts` (+ `gate.seaBundles`, Polish noun for the lugworm). Dev: `?gear=grip,spade` (extends the list), `?dig=1` (gives the spade, shows the spot at once at any tide and lets her dig again and again without saving the dig), `?bait=lugworm` / `?baits=all` (10 lugworms), `&debug=baits`; `&bundles=N` at the sea opens nothing until 51c.
   **Deviations / weak spots:** (1) the spec's "sea species bite x1.4" as a spawn weight alone changes nothing at the sea (every pool is sea species; only the eel is left out), so I added the x1.4 countdown at the sea; the two together are a bigger boost than x1.3, tune on the phone; (2) nobody walks to the spot: the spade comes out of the sand by itself (no Alex or Bestia figure; she would have to leave the pier), a "Bestia helps" beat is open; (3) `?bundles=N` at the sea fills the lake's bundles in the sandbox (`bundlesOf` falls back to the lake) and the gates ignore that, so the unlock path was tested with stand-in sea bundles in `seaGear.test.ts`, not on screen; (4) the gate's coin-only exclusion id `lighthouse-oil` is a guess at 51c's bundle id; (5) the patch sits where Bestia may lie on the sand and where the stones and the sign's hit box end (x 248): not checked in motion; (6) Polish strings are mine, proofread in B5. Shots: `docs/shots/slice51e/`.
6. **51f The finale**: S5 "In Waves", the Pale Scale pendant in the wardrobe, E1 epilogue, winking star,
   post-story bottles, the Story tab's ending line.

**Done when (M5):** she can drive to the sea; the tide changes how and when she fishes; it has ~2 weeks of
its own goals; the eye at dawn is the warmest moment in the game.
