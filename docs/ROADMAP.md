# Roadmap

_Rewritten 2026-11-29 from the second adversarial review ([review/2026-11-29/](review/2026-11-29/): 00 verdict,
01 UI/UX, 02 engineering, 03 story, 04 CEO, 05 marketing, 06 daily engagement) and the user's answers the same
evening. The review's top bug claims were spot-checked in code before this rewrite (spin gear, keepers, kitchen
clamp, no Back handler: all real). The previous roadmap (2026-11-27) is in git history; the first review is in
[review/](review/). Design details live in [GAME_DESIGN.md](GAME_DESIGN.md), the story in [STORY.md](STORY.md),
state and workflow in [HANDOFF.md](HANDOFF.md)._

Rule of thumb (unchanged): every slice ends in something Alex can play on her phone, even if we stopped there.

## 0. Direction change (2026-12-07): our game, not a product

The user: "I want it to be my game, not a game for people. Maybe sometime, when it is polished, it will be out.
Now I am doing it for my own pleasure and my wife's pleasure."

This overrides the public-release framing below (2026-11-29). From now on:
- **The test for a slice is "will the user or Alex enjoy it?"**, not retention, stores or strangers.
- **The content freeze (decision 1) is lifted**: it only existed to get to the closed test.
- **Parked, not deleted** (for a someday release): M3 "ready for strangers" (B1 title screen for strangers,
  B4-B5 string migration and Polish, B6 Android, B7 store prep), Phase C closed test, Phase D money and online,
  §5 Google Play account and testers. New strings through `src/i18n/` is optional, not a rule.
- **Still worth doing because they make it better for us**: bug fixes, A-phase items, guidance that helped Alex
  (story compass), fish log depth, Line/Classic balance, sound pass, LakeScene moves (strangler fig), M4.5 looks,
  M5 Sea Pier and the finale, personal "— P." bottles.

**2026-12-08 progress:** slices 45 fish log depth (bites-now dot, filters, mastery crowns), 46 weather dance, 47 glasshouse, 48 Christmas (advent, wardrobe, snow, birthdays Dec 30 / Jan 1, fireworks) and 49 maggots + live bait are merged and pushed. Next: slice 50 glasshouse upgrades and decorations, then the §0 list (sound pass, Line balance, M4.5 looks, M5 Sea Pier and the finale, "— P." bottles).

**2026-12-09 progress:** M5 done: Sea Pier slices 51a-51f built, including the finale (S5), the Pale Scale pendant, E1 and the post-story notes and winking star.

**2026-12-08 (later):** the user picked the next batch: **M5 Sea Pier + finale** (design in [SEA_PIER.md](SEA_PIER.md), slices 51a-51f), **52 Line balance + sound pass**, **53 treasure chests in the catch bar**, **54 aimed casting with lake and river features**. "— P." bottles and M4.5 looks not picked this round.

---

## 1. Where we are (2026-11-29)

| Milestone | State |
|---|---|
| **M1 · Quiet Lake** | Done and played. |
| **M2 · River Bend** | Done and played (spinning, weekly quest, log pages included). Open: Line difficulty, phone sound pass. |
| **M4 · Old Quarry** | Built 2026-11-29 (slices 35a-35f), being played. Triage only, no new content. |
| Slices 36-40 | Bag tiers, comfort batch, robustness, polish, Pajkel's kitchen: built and pushed. |
| **M3 · Ready for strangers** | **Next.** Nothing but the error log / boot screen / WebGL recovery from slice 38. |
| M4.5 · Make it yours | After the closed test. |
| M5 · Sea Pier, v2.0 public | After M3 and the closed test. |

We skipped M3 to build M4 and the kitchen. `LakeScene.ts` is now 4,972 lines, the game has 24 DOM panels, a
stranger opens it to a bare three-name form, and only ~1 % of the text goes through `src/i18n/`.

---

## 2. What we learned from the players (2026-11-29)

- **Alex** plays daily and is trying to catch every fish. She plays **Classic**, not Line (she is used to
  Stardew Valley's bar). The recipes may give her more to chase.
- **Friends** play **Line** and find it more fun. **The user** plays Line, has a lot of fun, and is now chasing
  recipes.
- **The fish log is the most fun.** Filling a collection is the core loop; recipes are a second collection.
- **Alex on the story:** it feels "everywhere", not guided, and she does not know why she cannot have more. She
  does **not** want more per day; she wants to understand why there is no more today and what comes next.
- **Testers are mostly Polish**, so the closed test needs the Polish translation.
- **Money:** the user does not need it and will not change jobs. The goal is to see whether it pays for one great
  dinner with Alex. No monetisation work before v2.0.

## 3. Decisions (2026-11-29)

1. **Feature freeze on content**: no new places, rods, minigames or panels until the closed test is running.
   Bug fixes, guidance, translation, Android and *fixing* existing systems are allowed.
2. **Classic stays a first-class option** (overrules the review, which wanted it buried): Stardew players expect
   it, and Alex plays it. Line stays the default; the first fight offers the choice (see B2). Classic balance
   (CATCH_MATH_AUDIT B1/B2) is back on the list.
3. **Polish is in M3.** From now on every *new* player-facing string goes through `src/i18n/`, starting with the
   next slice.
4. **Default crew**: keep Alex / Pajkel / Bestia as the canonical crew behind a title screen with two choices,
   "Play as Alex, Pajkel & Bestia" or "Name your own crew". Fix every hard-coded name. "DS4" becomes "the car".
5. **Daily-engagement ideas wait until the test runs**: before the test we only fix the daily systems that already
   exist; new hooks ship as updates during the 14 days, so the testers tell us whether they help.
6. **No big LakeScene rewrite**: every slice that touches `LakeScene.ts` moves the part it touches into its own
   file with a test (strangler fig), plus one pure-move slice (A3).
7. **Money**: decided at v2.0, not before. Review's suggestion on file: Quiet Lake free with no ads, a one-time
   unlock (~$3.99 / ~15 zł) for the road trip, maybe a small tip. Alex and friends get promo codes. Realistic
   year-1 estimate in the review: $120-550 net, i.e. the dinner, probably.
8. **Online**: nothing before v2.0. Afterwards, friend-only pods or async bottles (review 06 ideas #8, #9), never
   global leaderboards.

---

## 4. The plan, in order

Each item is a slice (branch, Sonnet builds, Opus reviews, tester agent, merge and push). Sizes: S ≤ 1 day,
M ≤ 1 week.

### Phase A · For Alex, now

**A1 · Bug sweep (M). Done 2026-11-29 as slice 41** (41a gameplay, 41b words, 41c battery; tester pass 10/10). All confirmed or plausible from review 02 and 01.
- Spinning fights tick with the float gear and a free Corn calm: `fishingSession.ts:306` (and the render in
  `LakeScene.ts` ~3616) must use `spinBarGear` when a lure is on. Regression test in `spinning.test.ts`.
- Keepers: `keepers.ts` locks every copy of a fish that fits a slot (4 rudds for a 1-rudd slot); keep only as many
  as the open slots need. Bag Full "Swap" (`LakeScene.ts` ~2239, `cheapestIndex`) must skip keepers.
- Kitchen rollback clamp is discarded (`LakeScene.ts:1291` checks events, not a changed player).
- Show-off clock drift: snapshot the catch minute in `noteCatch`, pass it to `stowCatch`.
- Bag/Shop: kitchen timer frozen when cooking starts from an empty kitchen, stale `Bag (N/M)` title, spice Buy
  plays the coin sound and fails silently at a full jar (`bagShop.ts` ~350-580).
- Story tab dot never clears at 100 % (`looked` clamp 23 vs 24 entries).
- O3 gives the wrong fossil when a random glint came first; award the third-eye fish by id.
- Quarry: 0 sticks (and feeding burns the `cozy` bonus), Pajkel's chat thinks he is at the lake, 5 lines say
  "the lake" instead of `{water}`.
- Six hard-coded Pajkel/Bestia strings (`bootError.ts:25`, `bagShop.ts:306`, `logPanel.ts:241,252`,
  `LakeScene.ts:1312`, `mapPanel.ts:64`, `checklist.ts:154`); "The DS4" → "The car"; `camp.ts:23` smoker says
  three fish (it holds two); `camp.ts:17` says the bed is by the car.
- Battery: `setColor` every frame on hint and bottom-bar labels (cache the last colour); `AudioEngine`
  pause/resume re-entrancy; stop or disconnect ambient layers at zero gain / zero volume.
- Small ones: error-log timestamp clamp, `freeWormsIfStuck` ignores dishes/lures, ShadowView negative-x wrap,
  update-toast double tap, save-code input size cap.

**A2 · Story compass (S-M). Done 2026-11-30 as slice 42** (with the bait box in rounds of five, a bug the user found). Alex's feedback, highest value per hour for her.
- The Story tab shows **what comes next**: the next chapter's place and a soft hint of its trigger, written as
  a W.-style line, not a checklist ("Something waits at Quiet Lake after dark", "Finish another bundle at the
  river", "The quarry is quiet at noon"). Data: `storyMilestones` + chapter order already know this.
- When the 2-a-day cap is reached, say so warmly instead of going silent: a Pajkel line and a note in the Story
  tab ("W.'s bottles drift in slowly. More tomorrow."), plus the date-based "tomorrow" in the tab.
- Chapters grouped by place with seen / next / locked, so it reads as one road, not loose notes.
- Pajkel reacts to R5 and O6 (now silent); a short "tomorrow teaser" line.
- The O7 "Coming soon" wall becomes a warm closing beat until Sea Pier exists (W.'s letter, Pajkel packing
  sandwiches, "the road continues").
- No change to the per-day cap.

**A3 · LakeScene pure moves (S-M). Done 2026-11-30 as slice 43** (LakeScene 5,026 → 4,305 lines; 20 screenshots pixel-identical before/after). Move out the 40+ dev URL flags (`DevFlags`), camp drawing
(`CampRenderer`) and weather drawing (`WeatherRenderer`) with no behaviour change. Makes A1-B3 cheaper and safer.

### Phase B · Ready for strangers (M3)

**B1 · i18n foundation (M). Done 2026-12-07 as slice 44** (EN/PL key tables in `src/i18n/en|pl/`, `tr(key, params)`, plurals, `{water:gen}` cases, per-language grammar, bar widths from labels; Polish bar words "Wór / Sklep / Log" are width compromises for B5; Settings language row dev-only until B5 flips `LANGUAGE_SWITCH_PUBLIC`). `tr(key, params)` with Polish plurals (`Intl.PluralRules`: one / few / many), string
tables per area, a check that EN and PL have the same keys, a `?lang=pl` flag and a language switch in Settings.
Grammar builders (`article()`, `dishName()`, quest text) become per-language. Bottom bar and Log tabs stop using
fixed pixel widths (Polish words are longer).

**B2 · First ten minutes (M).**
- Title screen with the crew choice (decision 4) and a one-line premise.
- Guided first cast, bite and fight: explain the gold band and letting go on a surge. After the first fight, offer
  the choice: "Prefer a Stardew-style bar? Try Classic" (Settings keeps the toggle).
- Pajkel speaks on the first tap; the grill and smoker are tappable and open the kitchen; a hint to tap the bait
  chip after buying the spinning rod; a `!` over the lure on a spin strike; aiming hint at the quarry.
- "Log 0/38" counts only places she can reach; "Tap to continue" appears only when a tap works.
- Teach the lucky-stone swipe; badge on the Log when Recipes or Fossils first appear.

**B3 · Readability and reach (S-M).** `COLORS.dim` to ≥ 4.5:1, Log tabs off the 18 px size, tap targets ≥ 44 px
(bed buried under the dog, quarry trophy over crate and sign, map pins, gear button), `prefers-reduced-motion`
for the 7-11 Hz flashes and shakes, catch-screen stack clear of the HUD, medal icon background.

*B4 and B5 are done (slice 64, 2026-12-23): the whole game is in Polish; a proofread by the user is still welcome.*

**B4 · String migration (M, 2-3 slices).** Move the ~2,500 hard-coded strings into the tables: UI panels, then
scenes and Pajkel lines, then data (fish facts, story, checklist, recipes). While moving them: rewrite the 8 dry
Quiet Lake fish facts, cut 3 of the 5 "has opinions", drop duplicate weather lines and dead `FOG_LIFTED_LINES`,
add an anti-repeat memory to `pickLine`, grow the tiny line pools (record, gold, bedtime, grill done).

**B5 · Polish translation (M).** The agent drafts Polish for every key, keeping W.'s dry voice and Bestia's reviews
(not a literal translation); **the user proofreads** (only he can judge the jokes). Polish default when the phone
language is Polish.

**B6 · Android (M).** Capacitor (`core`, `android`, `app`, `preferences`), service worker off on native, Back
button closes the top panel (and asks before leaving the game), safe-area insets on the HUD, bottom bar and
panels, save mirrored to Preferences, the first real save migration test (`MIGRATIONS` is empty), new save
codes `FISHY1-` (old `RYBKI1-` still read). Performance: bake the quarry's static stone ring, cut per-frame
allocations in ShadowView, check FPS on a mid-range phone.

**B7 · Store prep (S).** Privacy policy page, About & licences (VT323 OFL, Phaser MIT), Data safety form (we
collect nothing), content rating, Polish and English listing, icon, screenshots (review 05 has the shot list).

### Phase C · Closed test (14 days, 12+ testers, mostly Polish)

Ship to the closed track, then update it while the test runs:
- **Fix the daily systems that already exist** (review 06 part 1): one meaning of "today" (the kitchen cap per
  real day, naps cannot reset it), daily quests that pay in proportion to the place and do not repeat the weekly,
  the bait box with a day-7 crate that stands out, one fish of the day announced by Pajkel.
- **New daily hooks, one by one** (review 06 ranking, all S): Pajkel's daily craving (cook it today for a bonus:
  ties into the recipes Alex and the user are chasing), trophy captions that grow with the days ("Pajkel's
  Version"), Bestia's morning find, the first catch of the day, the morning forecast.
- **Fish log depth** (the most fun part): where/when hints for missing fish, mastery per species, a "fish
  still missing here" filter. Specs before building; this is the strongest candidate after the test starts.
- **Line difficulty**: tune with the user and the friends who play Line (not Alex, she plays Classic).
- **Classic balance** B1/B2 from CATCH_MATH_AUDIT, since Classic stays.
- **Phone sound pass** on `?debug=sounds`.
- Collect crashes (diagnostic log) and feedback; keep the list short before going public.

### Phase D · v2.0 public

- **M5 Sea Pier** and the finale (S1-S5, E1), the Pale Scale pendant, epilogue at Quiet Lake.
- **M4.5 Make it yours**: looks for Alex and Pajkel, dog coats, car colour, wardrobe card (small).
- Shareable pictures: catch Polaroid, Bestia's stick review card (review 05).
- Decide money (decision 7), then Play Billing if any.
- Personal "— P." bottles for Alex's build (or as a gift feature: write bottle notes for someone).

---

## 5. Things only the user can do

- **Google Play developer account** (one-time fee, identity check): start early, the check can take days.
- **Find 12+ testers** willing to keep the app for 14 days; collect their Google account emails for the test list.
- **Proofread the Polish** (B5).
- Play each pushed slice on the phone, as now; ask Alex what she thinks of the story compass (A2).

## 6. Open questions

1. Line difficulty: the user found the Ferryman too easy (3-5 s) on 2026-11-27 but has a lot of fun with Line now.
   Retune, or leave it?
2. Shop pace: Quiet Lake shop in 4.2 h vs the 6 h aim (ECONOMY_SIM). Re-sim once the kitchen income is known
   (+23 % in the slice 40 sim).
3. Merge Bag into Shop? Review says yes later; not before M3.
4. Personal "— P." bottles: gift build only, or the public "write a bottle for someone" feature?

---

## 7. Idea pool (not scheduled)

From review 06 (ranked there), after the closed test: Sunday postcards from W. (#4), glovebox Polaroids (#12),
fresh-catch bonus (#3), weekend bait boat (#7), weekend derby with NPC anglers, then friend pods online (#8),
golden-hour shoal (#14), async bottles (#9), cloud save via Play Games (#15). The kettle brew (#13) only if it
replaces the lucky-stone grind.

Older pool: spin-only trophy; switch between owned rods; species that need a special bait; aimed casting with
lake/river features; feeder rod; mastery crowns; dinosaur hoodie for 3/3 lake trophies; drive and foley sounds;
bespoke trophy silhouettes; Lock No. 4 canal (STORY §7), seasons.

**Parked on purpose:** landscape/walkable world, music, global online leaderboards, ads of any kind.

---

## Google Play: how it would work

**Capacitor** (chosen): bundles `dist/` into a real Android app, fully offline, saves in the app's storage
(mirrored to Preferences). `npx cap sync android`, then build in Android Studio. The PWA service worker and update
toast are off in the native build; the GitHub Pages PWA keeps working for Alex.

Google asks for: a developer account (fee, identity check); for new personal accounts a **closed test with at
least 12 testers for 14 days** before production; a privacy policy URL, the Data safety form, a content rating,
listing text, icon and screenshots; a recent target API level. Check the current rules when we get there.
