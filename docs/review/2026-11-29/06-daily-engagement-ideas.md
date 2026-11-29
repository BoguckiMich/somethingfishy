# 06 — Daily Casual Engagement: Fixes & 15 Ranked Ideas

**Authors:** Full Panel (UI/UX, Engineering, Story, Marketing) — **Ranked & Ruled by CEO**  
**Goal:** Give a casual mobile player a genuine reason to open *Something Fishy* for **1–5 minutes every day** (and stay for 30 minutes when they want) for weeks or months, using existing systems.

---

## Part 1: Fix What Already Exists Before Adding Anything New

Today the game has **9 overlapping timers/caps** across **4 incompatible clocks** (`03-story.md §4`), creating friction without habit. Fix these 7 structural flaws first:

| Existing System | Why It Fails Today (Evidence) | Fix Before Adding New Ideas |
|---|---|---|
| **1. Four conflicting clocks** | `"today"` means 24 real hours in Quests (`questPanel.ts:196`) and 20 real minutes in Kitchen (`bagShop.ts:306`). Napping every 2 min (`bedtime.ts:106`) trivially resets the 2-dish cooking cap. | Make kitchen daily cap **per real day** (e.g., 4 grill + 4 smoker per real day, OR 2 free "Pajkel Specials" per real day + unlimited lower-multiplier cooking) so `"today"` means one thing everywhere and naps can't exploit it. |
| **2. Daily Quests (`quests.ts`)** | Pay **20–60 coins** (`quests.ts:44–54`) when late gear costs 1,000–3,500 coins, AND duplicate Weekly objectives (`fish`, `night`, `records`, `lure`) on the same cluttered board. | Scale daily quest coins by unlocked location (Lake 1×, River 2.5×, Quarry 4×), OR replace coin pennies with **1 Daily Stamp** (3 stamps = bonus bait/spice jar). Cut overlapping kinds so Dailies are 2-minute micro-goals (`Catch 2 fish in rain`, `Cook 1 dish`, `Pet Bestia`) and Weekly is the long arc. |
| **3. Daily Bait Box (`daily.ts`)** | Flattens permanently at Day 5 (`DAILY_BOX.maxTier = 5`) and drops pocket-change worms/coins. | Keep Tier 5 worms/coins, add a **7-day Sunday/Milestone crate** (guaranteed rare spice jar, lure, or glow bait) and make the crate visibly stand out on the dock (red ribbon/tag, not brown-on-brown). |
| **4. Fish of the Day (`fotd.ts`)** | No arrival toast, no Pajkel mention, and silently mutates species every time you drive (`fotd.ts:18`). | Pin **1 global Fish of the Day** (from any unlocked place) announced by Pajkel on first visit (`"Hear the pike are biting at Quiet Lake today."`), giving a real reason to pick *where* to drive today. |
| **5. Hourly Weather (`weather.ts`)** | Rotating every **real hour** pushes trophy hunters to check hourly instead of building a cozy daily ritual, with zero forecast. | Keep hourly changes for live variety, but add a **3-hour / Today's Forecast** (Idea #1) so a 1-minute morning check tells you when to come back tonight. |
| **6. Lucky Stone (`skipping.ts`)** | Infinite on-demand 5-skip refills turn a charming shore toy into pre-fight busywork; tapping can't reach 5 skips (`skipping.ts:11`). | Teach swipe clearly and make Lucky Stone a **once-per-real-day charm** (your best skip of the day sets 3/5/7 steadier fights) so skipping stones is a 10-second daily warm-up ritual, not a chore. |
| **7. Story `perDay: 2` wall (`story.ts:286`) & Quarry `Sticks 0/0`** | Hits silent wall with zero tomorrow teaser; Quarry has 0 sticks and burns feeding's `cozy` bonus (`sticks.ts:54–58`). | Show a 1-line tomorrow teaser when capped (`"The water's quiet now. Check the shore tomorrow."`) and add 5 Quarry sticks immediately. |

---

## Part 2: Stakes Philosophy — "Cozy ≠ Toothless"

The developer suspects that "zero consequences ever" weakens attachment. **The panel agrees — selectively.**

- **Where gentle stakes RAISE attachment (use these):**
  1. **Perishable opportunity / freshness (never deleting owned items):** A fresh catch loses its *bonus* sell multiplier if you wait until tomorrow, or a rare travelling boat/event leaves at midnight. You never lose your fish or coins — you lose the *extra* magic if you procrastinate.
  2. **Earned momentum that cools off gently:** A weekly streak or derby ranking that can slip if you skip 2+ days — with a **1-day Grace Token ("Rain Check")** so real life never feels punitive.
  3. **Emotional presence (warmth, not guilt):** Pajkel noticing you were gone 4 days (`"Saved your spot. Bestia kept checking the gate."`) creates attachment through *affection*, not shame.
- **Where stakes HURT the cozy tone (hard reject):**
  - Making Bestia hungry, sad, sick, or run away if you miss a day (toxic Tamagotchi guilt).
  - Breaking/deleting permanent rods, camp items, or trophies.
  - Energy bars, loot boxes, or pay-to-skip timers (developer's hard no's — panel 100% agrees).

---

## Part 3: 15 Daily Engagement Ideas (Panel Co-Design)

Tags: **[Story/Char]** (4) · **[Surprise]** (3) · **[Stakes]** (3) · **[Online + Offline]** (3) · **[WoM/Monetisation]** noted explicitly.  
Effort for solo dev: **S** (≤1 day) · **M** (≤1 week) · **L** (>1 week).

---

### 1. Morning Radio Forecast & "Lake Quirk" `[Surprise]`
- **One-line pitch:** Tap the car (or hear Pajkel at launch) for today's 3-window weather forecast plus one unpredictable daily water quirk (e.g., *"Big-fish morning"*, *"Bite frenzy in the shallows"*, *"Spices half off"*).
- **Day 1 / Day 7 / Day 30:** D1: Pajkel reads the morning forecast on arrival ("Rain hits around 6 tonight — good for tench"). D7: Player checks for 30 s over coffee to see if tonight's rain matches a trophy they still need. D30: Quirks keep already-cleared Quiet Lake surprising.
- **Why she comes back tomorrow:** Every real day rolls a fresh forecast + quirk; checking takes 10 seconds and plants a "come back at 6 PM" hook.
- **Cost:** **S** (uses seeded `weatherForHour` lookahead + 8 pure quirk modifiers).
- **Risk:** Text clutter on HUD (keep it to a 1-line Pajkel bubble + tap clock tooltip).
- **Hooks into:** Weather (`weather.ts`), Clock, Pajkel welcome line, Car radio flavour.

### 2. Pajkel's Daily Craving (Kitchen Order) `[Story/Char]` `[Stakes]`
- **One-line pitch:** Every real morning Pajkel craves one specific dish (*"I'd kill for smoked bream with paprika tonight"*) — cook it before real midnight for **2× coins + a free spice jar + a heartfelt character line**; miss midnight and he sighs, makes toast, and picks a new craving tomorrow.
- **Day 1 / Day 7 / Day 30:** D1 (once Grill owned): Simple lake fish + salt. D7: Sends you to River Bend for trout + dill. D30: Gives the 52-recipe Kitchen a real daily purpose beyond raw coin farming.
- **Why she comes back tomorrow:** A concrete 5-minute fishing+cooking mission with a real midnight deadline (stakes: lose the bonus + unique dinner line; **softer fallback:** if you're missing the spice, Pajkel accepts *any* spice for 1.5×).
- **Cost:** **S** (seeded daily pick in `cooking.ts` + 1 banner in Bag/Kitchen).
- **Risk:** Feels grindy if it demands an unowned location's fish (filter strictly to unlocked places/devices).
- **Hooks into:** Kitchen (`cooking.ts`), Spices, Recipe Book, Pajkel bubbles.

### 3. The "Icebox Bonus" (Fresh Catch Stakes) `[Stakes]`
- **One-line pitch:** Fish caught in your current real-day session carry a **"Fresh (+25%)"** sheen when sold or cooked today; leave them in your bag overnight and they lose the freshness bonus (never rot or vanish — they stay normal base value).
- **Day 1 / Day 7 / Day 30:** D1: Rewards selling/cooking before closing for the night. D7: Creates a crisp 3-minute session rhythm ("catch 4 fish, grill 1, sell the fresh ones, done"). D30: Adds mild economic stakes without punishing hoarders of checklist keepers.
- **Why she comes back tomorrow:** Clean daily session closure + fresh-catch boost every visit. (**Softer fallback:** Keepers/checklist fish ignore freshness so you never regret saving them.)
- **Cost:** **S** (store optional `caughtDate` on `BagFish`; 10 lines in `inventory.ts`/`cooking.ts`).
- **Risk:** Could feel nagging if wording sounds gross ("rotten" — **never** use rotten; use *"Fresh today +25%"* vs plain normal fish).
- **Hooks into:** Bag, Shop Sell, Kitchen, Keepers.

### 4. W.'s Sunday Postcards & Post-Story Letters `[Story/Char]` `[Surprise]`
- **One-line pitch:** Once a week (or on real-day milestones 3/7/14/30/60), a colourful wax-sealed postcard from W. (or optional `"— P."` gift notes) washes ashore with a short story, a cryptic tip, or a tiny sketch — never announced in advance.
- **Day 1 / Day 7 / Day 30:** D1: Teases the mystery. D7: First milestone postcard arrives unexpectedly while waiting on a bobber. D30: Continues W.'s travels ("The Warm Place") even after checklists are done.
- **Why she comes back tomorrow:** Unpredictable narrative warmth that outlives the 20 main chapters.
- **Cost:** **S** (pure data pool in `moments.ts` / `story.ts`, reuses sealed bottle + journal).
- **Risk:** Pool eventually empties (write 20–30 short notes; slow cadence = 6 months of surprises).
- **Hooks into:** Story Journal, Sealed Bottles, Lake/River/Quarry moments.
- **Monetisation / WoM:** Directly powers a future **"Gift Edition: Write 5 Custom Bottle Notes for Someone"** feature in the $3.99 Road Trip unlock — huge viral gift hook!

### 5. Pajkel's Campfire Journal & "Growing Taller" Trophy Tales `[Story/Char]` `[WoM]`
- **One-line pitch:** Every few real days after you mount a trophy, Pajkel rewrites its plaque caption to exaggerate the story (*Day 1: "92 cm carp." → Day 7: "Had to brace both feet." → Day 30: "Swear it tried to drive the car."*), plus unlocks a 1-sentence evening campfire memory when you tap him after dusk.
- **Day 1 / Day 7 / Day 30:** D1: Normal plaque. D7: Player checks the trophy board and laughs out loud at the edited plaque. D30: Full trophy wall becomes a comedy archive worth screenshotting and sharing.
- **Why she comes back tomorrow:** Pure character delight that rewards checking back on things you *already* accomplished.
- **Cost:** **S** (pure date-diff lookup on `Trophy.date` in `trophyCard.ts`, already tracked in save!).
- **Risk:** Very low — zero UI bloat, zero grind.
- **Hooks into:** Trophy Board (`rare.ts`), Campfire, Pajkel chat. *(Already in ROADMAP Idea Pool as Pitch #4 — should be pulled forward!)*

### 6. Bestia's Morning Treasure (Unpredictable Shore Find) `[Surprise]` `[Story/Char]`
- **One-line pitch:** On ~1 in 3 real mornings (never predictable), Bestia greets you on the dock with something weird at her paws — a lost lure, a shiny bottle cap (coins), a rare spice packet, a funny stick, or a tiny mystery clue — and does a proud spin when you tap her.
- **Day 1 / Day 7 / Day 30:** D1: Normal morning. D7: Surprise! Bestia drops a Wobbler and Pajkel says *"Where did you even get that?"* D30: Keeps launching the app for 30 seconds feel genuinely alive.
- **Why she comes back tomorrow:** Variable-ratio cozy delight ("Did Bestia find anything today?").
- **Cost:** **S** (1 real-date roll in `LakeScene`, reuses `bringRequest` lure-drop animation from `behaviour.ts`).
- **Risk:** None if capped at 1 surprise roll/day; never punishes missed days.
- **Hooks into:** Bestia (`behaviour.ts`), Daily Bait Box, Feeding, Lures/Spices.

### 7. The Weekend Bait Boat (Time-Limited Visitor) `[Stakes]` `[Surprise]`
- **One-line pitch:** Every real **Friday 18:00 – Sunday 22:00**, an old wooden bait boat drifts past the far shore with a brass bell; tap it to buy **2 rotating weekend specials** (discount lures, cross-place spices you haven't reached yet, or a unique bobber paint) before it leaves Monday morning.
- **Day 1 / Day 7 / Day 30:** D1 (weekday): Pajkel mentions *"Old boat usually swings by on weekends."* D7 (Saturday): Boat arrives with Quarry Juniper spice early + a striped bobber! D30: Weekly calendar ritual without daily nagging.
- **Why she comes back tomorrow:** Genuine time-limited weekend event with real stakes (miss Sunday night and that stock rotates out for weeks; **softer fallback:** every cosmetic cycles back eventually, nothing is permanently missable).
- **Cost:** **M** (1 boat sprite in `MomentsView`, 1 small shop card reusing `bagShop.ts` rows, real-weekday schedule).
- **Risk:** Clutter if shown on weekdays (hide completely Mon–Fri afternoon).
- **Hooks into:** Moments, Shop/Spices/Lures, Real Calendar (`dates.ts`), Wardrobe/Bobbers.
- **Monetisation:** Natural home for free earned bobbers alongside Road Trip cosmetics.

### 8. Offline/Online "Rival on the Far Bank" — Weekend Fishing Derby `[Stakes]` `[Online + Offline]` `[WoM]`
- **One-line pitch:** Every Saturday–Sunday, enter a relaxed 1-species derby (*"Biggest Bream this weekend"*): beat 3 quirky NPC anglers offline (W.'s old score, the Lighthouse Keeper, and Pajkel's terrible 14 cm entry) — OR opt into a **Friend-Code / Small Pod Derby** (up to 12 friends, no global cheaters!) to win a ribbon on your Catch Polaroid.
- **Day 1 / Day 7 / Day 30:** D1: Sign posts next weekend's derby species. D7: 5-minute Saturday casts trying to beat the Keeper's 46 cm bream. D30: Sunday night ribbon reveal + shareable Polaroid keeps long-term players chasing size records.
- **Why she comes back tomorrow:** Concrete competitive stakes (win/lose the weekend ribbon; **softer fallback:** participation bait bundle even if you place 4th — losing only costs bragging rights, never coins).
- **Online architecture & solo-dev cost:**
  - **Offline version (build first!):** 100% deterministic seeded NPC targets from ISO week — zero server.
  - **Smallest online version:** **Cloudflare Worker + KV / D1** (~$0–$5/month free tier covers 100k req/day). No accounts/passwords: random 6-char **Pod Code** (`PIKE-42`) shared via WhatsApp/text with friends; players submit `{ podCode, displayName, speciesId, lengthCm, medal }` (signed with basic sanity bounds from `fish.ts` max lengths). **Moderation:** near-zero because pods are invite-only friend groups (profanity filter on 16-char display names + 1-tap "Leave Pod").
- **Cost:** **M** (offline NPC derby) / **L** (add Cloudflare Worker friend pods).
- **Risk:** Global public leaderboards attract hackers (that's why **friend-only pods** win!).
- **Hooks into:** Weekly Quest, Notice Board, Fish Log personal bests, Shareable Polaroid.
- **WoM:** Invite-a-friend Pod Codes directly drive organic installs!

### 9. "Bottle in the Current" — Async Friendly Notes `[Online + Offline]` `[Story/Char]` `[WoM]`
- **One-line pitch:** Once per real day, toss a bottle with a **Mad-Libs-style cozy postcard** built from safe preset phrases (*"Rainy evening at [River Bend]. Caught a [Gold Pike]. Say hi to your dog!"*) — and wash up one bottle from another real player (or W.'s offline archive when offline).
- **Day 1 / Day 7 / Day 30:** D1: Pulls up a stranger's bottle ("Sunny morning at Quiet Lake. Bestia stole 3 sticks!"). D7: Sends own bottle after catching a trophy. D30: Gentle *Dark Souls / Webfishing / Journey* feeling of fishing beside other cozy humans.
- **Why she comes back tomorrow:** Human warmth and surprise in a 60-second session.
- **Online architecture & solo-dev cost:** **Cloudflare Worker + D1** ($0–$5/mo). **Zero moderation burden** because players compose from **structured preset templates + their catch stats** (no free-text profanity or abuse possible!). **Offline fallback:** Seamlessly draws from the local W. + NPC postcard pool when offline.
- **Cost:** **M** (template composer + tiny Worker endpoint + offline fallback).
- **Risk:** Tone breaks if free text is allowed (strictly preset phrases only!).
- **Hooks into:** Bottle Moments (`MomentsView`), Bottle Card, Notice Board.
- **WoM / Monetisation:** Screenshot-worthy, cozy social proof that makes the game feel alive without live-ops bloat.

### 10. Streak "Campfire Flame" with Gentle Rain-Check Token `[Stakes]`
- **One-line pitch:** Replace the invisible Day-5 bait-box cap with a visual **7-day Campfire Streak** (warm glow + escalating Day-7 Rare Box); missing 1 day consumes a **Rain Check** (earned automatically every 5 days, max 2 held) so life happens safely — missing 2+ days cools the ember down by 2 steps (never resets to 0).
- **Day 1 / Day 7 / Day 30:** D1: Lit ember (1/7). D7: Big Sunday Crate (rare lure + spice + glow bait) + Pajkel cheers. D30: Meaningful habit loop with real-but-fair stakes.
- **Why she comes back tomorrow:** Visual momentum you want to keep warm — with real stakes when Rain Checks run out, and zero guilt-spiral because it drops steps instead of wiping to zero (**softer fallback:** built right in via Rain Checks).
- **Cost:** **S** (extends `daily.ts` + 1 ember icon on Bait Box card).
- **Risk:** Feels mobile-gacha if made loud or nagging (keep it subtle, warm, no push-notification spam).
- **Hooks into:** Daily Bait Box (`daily.ts`), Campfire.

### 11. "First Cast of the Day" Warm-Up Ritual (1-Minute Hook)
- **One-line pitch:** Your very first landed fish each real day triggers a **"Morning/Evening First Catch"** bonus (double quest progress + instant Pajkel greeting + 1 free bait of your active type refunded).
- **Day 1 / Day 7 / Day 30:** D1–D30: Even on a slammed Tuesday with 90 seconds on the bus, casting *once* feels rewarding and complete.
- **Why she comes back tomorrow:** Lowers the daily commitment floor to literally **one cast (~45 seconds)**.
- **Cost:** **S** (1 `firstCatchDay` date check in `LakeScene.noteCatch`).
- **Risk:** Minimal; slightly speeds up early quests (offset by scaling daily targets cleanly).
- **Hooks into:** Fishing loop, Daily Quests, Pajkel welcome line.

### 12. Pajkel's Glovebox Polaroids (Trip Milestone Album) `[Story/Char]` `[WoM]`
- **One-line pitch:** Major milestones (first night fish, first river drive, first trophy, 10th recipe, Bestia's 5th stick, catching the Ironjaw) silently add a hand-framed pixel **Polaroid** to the Car's glovebox with Pajkel's handwritten caption — tap any Polaroid to share it.
- **Day 1 / Day 7 / Day 30:** D1: First catch Polaroid drops into the glovebox. D7: 5 memories collected. D30: A 16-photo visual diary of your whole road trip.
- **Why she comes back tomorrow:** Turning milestones into keepsakes deepens emotional attachment to *this* save file.
- **Cost:** **M** (12–16 small procedural composite frames + simple album tab in Car panel; already in ROADMAP Idea Pool as Pitch #3).
- **Risk:** Art time if hand-drawn (solve by procedurally compositing existing sprites + location palettes!).
- **Hooks into:** Car/Map panel, Story Milestones, Shareable Image Export.
- **WoM / Monetisation:** Best organic marketing asset in the entire game; strong perk for the $3.99 Road Trip unlock.

### 13. Morning Kettle Brew (1 Free Daily Perk)
- **One-line pitch:** Once per real day, tap Pajkel's thermos/campfire kettle to pour **1 of 3 free brews** lasting 15 real minutes: *Black Coffee* (faster bites −15%), *Honey Tea* (wider Line gold band +10%), or *Spiced Cider* (20% bonus coin value).
- **Day 1 / Day 7 / Day 30:** D1: Pick a brew matching your 5-minute goal. D7: Pair Honey Tea with a rain trophy window. D30: Replaces infinite Lucky Stone grinding with a cozy 1-tap daily ritual.
- **Why she comes back tomorrow:** Free daily boost tailored to today's session plan.
- **Cost:** **S** (1 `brewDay` + `brewUntil` timer in core; reuses `lucky` / `waitFactor` / `price` hooks).
- **Risk:** Power creep if stacked with Lucky Stone (make them mutually exclusive or let Kettle replace Lucky Stone's infinite grind).
- **Hooks into:** Campfire / Pajkel's thermos, Line Fight, Bite wait, Economy.

### 14. Rare "Golden Hour" Drift Event (Unpredictable Live Moment) `[Surprise]`
- **One-line pitch:** Roughly once every 3–4 real days of play, a 5-minute **"Silver Shoal"** (surface ripples + circling birds) or **"Drifting Lanterns"** appears on the water — casting into the shimmer boosts gold-star odds 2× and guarantees uncommon+ bites until it drifts away.
- **Day 1 / Day 7 / Day 30:** D1: Normal water. D7: Suddenly birds wheel over the seam and Pajkel yells *"Look at the water — cast there!"* — turning a 3-minute check-in into an unforgettable 10-minute session.
- **Why she comes back tomorrow:** Genuine unpredictability ("something rare might happen while I fish").
- **Cost:** **M** (surface shimmer renderer + 1 temporary multiplier in `fishingSession.ts`).
- **Risk:** FOMO if tied to strict wall-clock hours (trigger dynamically during *active play* so every player actually experiences it!).
- **Hooks into:** Moments, Aimed Casting / Zones, Size Stars, Pajkel bubbles.

### 15. Opt-In Cloud Save + "Catch of the Week" Community Spotlight `[Online + Offline]` `[WoM]`
- **One-line pitch:** Optional anonymous cloud backup (using Google Play Games Services on Android or a sync code) + a tiny read-only Notice Board pin showing **one anonymized weekly community stat** (*"This week's biggest Pike worldwide: 128 cm · 14,200 sticks stolen by dogs"*).
- **Day 1 / Day 7 / Day 30:** D1: Zero login friction (completely opt-in in Settings). D7: Sees the community stat slip on the Notice Board and smiles. D30: Peace of mind switching phones without manually copying `FISHY1-` strings.
- **Online architecture & solo-dev cost:** **Google Play Games Services** (free on Android for cloud save!) + **Cloudflare Worker** ($0–$5/mo) aggregating anonymous weekly counters. **Zero moderation** (pure aggregated numbers, no user strings!). **Offline fallback:** Local save + export code already work; Notice Board hides the community slip gracefully when offline.
- **Cost:** **L** (Play Games Capacitor plugin + Worker aggregator).
- **Risk:** Scope creep before v2.0 — **strictly post-v2.0** (except GPGS cloud save if Capacitor setup makes it cheap).
- **Hooks into:** Save system (`save.ts`), Notice Board.
- **Monetisation:** Cloud save dramatically reduces 1-star "lost my save on new phone" reviews on Google Play.

---

## Part 4: CEO's Ranked Roadmap Table

**Panel Disagreement on Ranking:**
- **Marketing** pushed Online Friend Derby (#8) and Bottle in the Current (#9) into the top 3 for viral growth.
- **Engineering** pushed back hard: adding *any* backend before M3 closed beta delays Google Play by months and adds operational risk.
- **CEO Ruling:** **Engineering is right for M3–M5; Marketing is right for v2.1.** Ship the **6 highest-ROI `S`-sized offline ideas** (and fix the 7 broken existing systems) first. Only open the Cloudflare Worker backend *after* v2.0 proves strangers stay past Day 7.

| Rank | Idea | Effort | Category Tags | Monetisation / WoM | Build Window |
|---:|---|---|---|---|---|
| **0** | **Fix the 7 broken existing retention systems** (unified `"today"`, scale Daily coins, 1 global FOTD, Quarry sticks, tomorrow story teaser) | **M** | Foundation | Retention floor | **Pre-M3 / M3** |
| **1** | **#1 Morning Radio Forecast & Lake Quirk** | **S** | `[Surprise]` | Daily check-in hook | **M3** |
| **2** | **#2 Pajkel's Daily Craving (Kitchen Order)** | **S** | `[Story/Char]` `[Stakes]` | Gives Kitchen daily loop | **M3** |
| **3** | **#5 "Growing Taller" Trophy Tales + Campfire Lines** | **S** | `[Story/Char]` | High **WoM** screenshots | **M3** |
| **4** | **#6 Bestia's Morning Treasure** | **S** | `[Surprise]` `[Story/Char]` | High **WoM** dog clips | **M3** |
| **5** | **#11 First Cast of the Day Warm-Up** | **S** | 1-min session hook | Day-7 retention lift | **M3** |
| **6** | **#10 7-Day Campfire Streak + Rain Check** | **S** | `[Stakes]` | Gentle daily habit | **M3 / M4.5** |
| **7** | **#4 W.'s Sunday Postcards (+ Gift Edition Custom Notes)** | **S** | `[Story/Char]` `[Surprise]` | Huge **Monetisation + WoM** gift hook | **M4.5 / M5** |
| **8** | **#12 Pajkel's Glovebox Polaroids (Shareable Album)** | **M** | `[Story/Char]` | #1 **WoM** organic growth + **Road Trip** perk | **M4.5 / M5** |
| **9** | **#3 Icebox Fresh-Catch Bonus (+25% today)** | **S** | `[Stakes]` | Session closure | **M4.5** |
| **10** | **#7 Weekend Bait Boat** | **M** | `[Stakes]` `[Surprise]` | Cosmetic sink + weekend spike | **M5** |
| **11** | **#8 Weekend Derby (Offline NPCs first → Online Friend Pods)** | **M / L** | `[Stakes]` `[Online+Offline]` | Friend-invite **WoM** | **M5 (offline) / v2.1 (online)** |
| **12** | **#14 Rare "Golden Hour" Drift Event** | **M** | `[Surprise]` | Mid-session excitement | **v2.1** |
| **13** | **#9 Bottle in the Current (Preset Async Notes)** | **M** | `[Online+Offline]` `[Story/Char]` | Cozy social **WoM** | **v2.1** |
| **14** | **#13 Morning Kettle Brew** | **S** | Daily perk | Risk of duplicating Lucky Stone | **Park / Merge with Lucky Stone** |
| **15** | **#15 Opt-In Cloud Save + Community Stats** | **L** | `[Online+Offline]` | Protects Play Store rating | **v2.1 (GPGS save sooner if cheap)** |
