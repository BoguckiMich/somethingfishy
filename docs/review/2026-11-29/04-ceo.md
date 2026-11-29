# 04 — CEO / Studio Head Review

**Reviewer:** CEO / Studio Head  
**Mandate:** Judge *Something Fishy* first as a real product strangers install, keep, and pay for; second as a daily gift for Alex. Make the hard calls on scope, milestones, monetisation, and panel disagreements.

---

## 1. Is This a Viable Product — and Does It Still Work as a Gift?

**As a gift for Alex:** Yes — it is already extraordinary. She plays it daily, her ideas (`Bestia's bed on the dock`, `Pajkel's kitchen`) are in the game, and the personal warmth is unmistakable.

**As a product for strangers today:** **Not yet — and it is actively drifting in the wrong direction.**

Look at the git and roadmap history (`ROADMAP.md:19–26`): on 2026-11-27, the roadmap explicitly recommended **M3 groundwork before M4 Old Quarry** (`ROADMAP.md:131–132`). On 2026-11-29, while the developer stepped away and said *"do as much as possible from roadmap"*, the project built **all of M4 Old Quarry (6 slices), Bag Tiers, Comfort, Robustness, Polish, AND Slice 40 Pajkel's Kitchen** — while leaving **M3 ("Ready for strangers") virtually untouched** (0 onboarding, 0 Capacitor build, 1% i18n, 0 UI tests, 0 audio tests).

That is the classic solo-developer **content trap**: building fun new systems feels like progress, while the unglamorous work that turns a prototype into a shippable product sits undone — and every new slice bloats `LakeScene.ts` (now **4,972 lines**, up from 3,320 four days ago) and adds more panels (now **24 DOM surfaces**) that strangers don't understand.

---

## 2. The Single Biggest Risk

**Shipping a 24-panel, 38-species, 3-location game to strangers who bounce in the first 3 minutes.**

Why they bounce (all verified in our 360×640 playtest and code audit):
1. Minute 0: A sterile 3-input form pre-filled with someone else's inside-joke names (`Alex`, `Pajkel`, `Bestia`), zero framing.
2. Minute 1: Default Line fight shows an unexplained speedometer dial and a clipped hint touching both edges of the screen (`11-line-fight-pike-surge.png`).
3. Minute 5: After catching 8 ordinary fish, `"Sell all"` is **greyed out** (`Only keepers left`) because `keepers.ts:19` locks all 4 rudds for a 1-rudd slot.
4. Hour 1+: Spinning fights silently revert to float-rod gear (`fishingSession.ts:306`), tapping Grill/Smoker on shore does nothing, Lucky Stone is unreachable without guessing a swipe gesture, and the story ends on an unbuilt `"Coming soon"` wall at `O7`.
5. Mid-range Android: Idle frames trigger **360 Canvas2D redraws + WebGL texture uploads/second** (`BottomBar.ts:129`, `LakeScene.ts:3745`) while **50 Web Audio nodes** run permanently even when Ambience is at `0%`.

More content will NOT fix any of those five failure modes. More content makes every single one of them worse.

---

## 3. What to Stop Building Immediately

**Hard feature freeze on new locations, new rods, new minigames, and M5 Sea Pier until M3 closed beta completes its 14-day run.**

Specifically, STOP:
- **No M5 Sea Pier** until 12+ strangers have played M3 on real Android phones for 14 days and retention/onboarding data is back.
- **No new rods** (no feeder rod, no fly rod) and **no new camp/kitchen mechanics**.
- **No new UI panels or Log tabs.** The game already has 24 DOM surfaces and 13 tabs/sub-tabs; the next UI work must be **subtraction and consolidation**, not addition.
- **No online backend** before M5 proves strangers finish Quiet Lake and want more.

---

## 4. M3 (12+ Testers Closed Test) vs. More Content

**Unconditional verdict: M3 FIRST.**

Every week spent adding M5 content before running the 14-day Play closed test compounds three costs:
1. Every string you add makes the 2,535-string i18n migration harder.
2. Every feature you add to `LakeScene.ts` (4,972 lines) makes bugs like the spinning-gear overwrite (`fishingSession.ts:306`) and kitchen rollback bug (`LakeScene.ts:1291`) more likely.
3. You still have **zero signal** on whether strangers understand Line fights, stay past Day 2, or experience battery/audio/touch issues on real mid-range Android devices.

*Important note on Alex:* Freezing new content for 3–4 weeks while polishing M3 does **not** hurt Alex — she just got Old Quarry (M4), Spinning, Weekly Quests, Bag Tiers, and Pajkel's Kitchen all in one week! She has weeks of content to play while you harden the product.

---

## 5. Monetisation Decision & Realistic Year-1 Numbers

### CEO Decision: **Approve Marketing's Model B (Free Quiet Lake + $3.99 One-Time "Road Trip" Unlock) — with Two Conditions**
1. **Free tier = full Quiet Lake (`Q1–Q8`, 19 species, trophies, camp, kitchen preview, offline, zero ads).** This gives Google Play strangers 4–5 hours of genuine, ad-free delight, drives organic 4.8★ reviews, and makes the 12-tester closed beta effortless.
2. **One-time $3.99 IAP ("Full Road Trip") unlocks River Bend + Old Quarry + Sea Pier + Wardrobe forever.** Optional **$1.99 "Treats for Bestia" supporter tip** only if easy to add in the same Play Billing pass.
3. **Condition A (do NOT monetise at M3):** Ship M3 closed test 100% free (no Play Billing integration yet). Prove Day-7 retention and fix onboarding first. Wire Play Billing only for M5 v2.0 when Sea Pier closes the story arc (nobody should pay $3.99 to hit an `O7` `"Coming soon"` wall!).
4. **Condition B (Keep the Gift Sacred):** Use Google Play promo codes (or keep the GitHub Pages PWA build free for Alex & friends) so Alex never sees a paywall.

### Brutally Honest Year-1 Revenue Expectation
Solo indie mobile games with zero ad spend get **near-zero organic discovery** on Google Play. Be realistic so you don't burn out:
- **Baseline (launch on Play + 2–3 Reddit posts in `r/CozyGames`, `r/AndroidGaming`, `r/StardewValley`):** 1,500–4,000 free installs × 3–5% unlock rate × $3.99 = **$180–$800 gross (~$120–$550 net after Google's 15% cut & taxes)**. That is genuinely "a few bucks" — pays for the $25 Play Console fee, a domain, and nice dinners with Alex.
- **Upside (one short-form video of Bestia's Stick Museum / Catch Polaroid pops on TikTok/Reels or gets covered by a cozy-games newsletter):** 15,000–40,000 installs → **$2,000–$6,500 net**.
- **Downside (ship without onboarding, zero marketing, broken Day-1 `"Sell all"`):** <500 installs, 3.6★ rating, **<$50**.

You will not quit your day job on Year 1. Treat Year 1 as: **a beloved gift + a real shipped Play Store credit + $200–$1,000 pocket money + an audience for v2.0/game #2.**

---

## 6. Panel Disagreements & CEO Rulings

| Conflict | Positions | CEO Ruling |
|---|---|---|
| **1. Default character names (`Alex / Pajkel / Bestia`)** | **Marketing** wants neutral public defaults (`Alex / Sam / Maple`) so `"Pajkel"` doesn't read like a typo. **Storyteller** argues named canonical protagonists (like Celeste's Madeline & Theo) beat generic blanks. | **Storyteller wins on keeping canonical charm — with a Marketing guardrail.** Keep `Alex` and `Bestia` (or offer a 2-choice launch screen: **"Play as Alex, Pajkel & Bestia"** vs **"Name your own crew"** with a 1-line intro: *"A cozy fishing road trip made for two anglers and one stubborn dog."*). Fix all 6 hardcoded name leaks immediately, especially `"send it to Pajkel"` in `bootError.ts:25`. |
| **2. Classic Catch Bar in public build** | **UI/UX** wants Classic cut to stop maintaining two fight tutorials/UIs. **Engineer** notes Classic is already isolated behind `core/fight.ts` (63 lines) and works as an accessibility fallback for players who dislike tension gauges. | **Keep Classic in Settings as an opt-in accessibility/alternate style, NEVER advertise or tutorialize it.** Don't spend time fixing B1/B2 Classic balance quirks unless testers specifically ask. Focus 100% of onboarding and tuning on **Line**. |
| **3. Merge Bag into Shop?** | **UI/UX** wants Bag folded into Shop (`Creel & Shop`) to cut panel count. **Engineer** notes `bagShop.ts` is already 740 lines and Bag is used mid-session for Cooking. | **UI/UX is right on the UX goal, wrong on the timing.** Do NOT rewrite `bagShop.ts` before M3. Instead, fix the biggest pain right now: make tapping the **Grill/Smoker on shore** open a clean Kitchen view directly, and keep Bag/Shop separate until post-M3 refactoring. |
| **4. Stakes & Online features in Daily Engagement** | **Marketing** wants online leaderboards for retention/virality. **Engineer** warns client-side saves make competitive leaderboards trivially cheatable and add server ops/moderation cost. **Storyteller** rejects punishing/guilt-tripping Bestia. | **Hybrid ruling (details in `06-daily-engagement-ideas.md`):** Allow **gentle, diegetic stakes** (fresh-catch bonus that cools overnight, weekly derby deadlines, missed-weather windows) — NEVER pet guilt or lost items. Keep M3–M5 **offline-first**; if online ships post-v2.0, limit it to a tiny serverless **Daily Seeded Community Board / Friend Postcard** (not cheat-prone global high-score leaderboards). |

---

## 7. Milestone Go / No-Go Verdicts

| Milestone | Verdict | Hard Conditions to Pass |
|---|---|---|
| **M2 · River Bend (close-out)** | **CONDITIONAL GO** (2–3 days left) | Fix P0 spinning-gear bug (`fishingSession.ts:306`), retune Line difficulty on Ferryman/trophies (`ROADMAP §3a.1`), do the real phone speaker listening pass (`ROADMAP §3c.11`). |
| **M4 · Old Quarry (already built)** | **HOLD / TRIAGE ONLY** | Do not expand. Fix Quarry bugs shipped in the sprint: `trophy` hitbox overlaps (`crate`/`sign`), `Sticks 0/0` + wasted `cozy` bonus, Quarry Pajkel chat fallback (`LakeScene.ts:2928`), `O3` fossil mismatch, `ShadowView` negative-X wrap. |
| **M3 · Ready for Strangers (Closed Beta, 12+ testers)** | **NO-GO TODAY → PRIMARY FOCUS** | Fix P0/P1 bugs (Keepers duplicate-lock & `bagFullCard` swap, Kitchen rollback clamp, `setColor` 360/s redraws, 50-node audio idle drain); add 60-second playable onboarding; fix WCAG contrast + `bed` hitbox + hardcoded names; ship Capacitor Android (Back button, safe areas, SW disabled on native, `@capacitor/preferences` save mirror); host Privacy Policy + About/Licenses. *(English-only is acceptable for closed beta; Polish i18n can land before M5 public launch if testers are bilingual, or in M3 if Polish friends need it.)* |
| **M4.5 · Make It Yours** | **DEFER UNTIL POST-M3** | Ship after M3 closed beta proves strangers stay past Day 3. Keep scope small: 4 hair/outfit presets, 3 dog coats, car colour, wardrobe card. |
| **M5 · Sea Pier / v2.0 Public Google Play** | **NO-GO UNTIL M3 + PAID ARC COMPLETE** | Must close the story (`S1–S5`, `E1`) so paying $3.99 never hits `"Coming soon"`; full Polish i18n if targeting Poland; Play Billing for $3.99 Road Trip unlock; shareable Catch Polaroid / Stick Review card; full accessibility pass (`prefers-reduced-motion`). |
