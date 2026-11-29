# 05 — Marketing, Positioning & Monetisation Review

**Reviewer:** Marketing / Growth Lead  
**Context:** Positioning *Something Fishy* for Google Play strangers while protecting the personal-gift soul.

---

## 1. Hook & Positioning

Mobile fishing is split into two extremes: aggressive ad/gacha cash-grabs (*Fishing Clash*, *Ace Fishing*) and ultra-passive idle clickers (*Cats & Soup*, *Tap Tap Fish*). Cozy PC hits (*Stardew Valley*, *Dredge*, *Webfishing*, *Cast n Chill*) proved huge demand for relaxed fishing with charm and a quiet mystery — yet almost none are built natively for **one-handed portrait play on a phone, 100% offline, with zero ads**.

**Positioning statement:**
> *Stardew's dock meets Dredge's gentle mystery — one-handed portrait pixel fishing with your partner, your stubborn dog, and something old sleeping under the water. Offline. No ads.*

**Real differentiation (lean into these — do NOT sell "38 fish species"):**
1. **The trio on the dock**: You aren't fishing alone. Your partner sits in a camp chair grilling fish and missing every supernatural moment; your dog plays "no take, only throw" and rates sticks. No other mobile fishing game has this warmth.
2. **Cozy-weird road trip**: Quiet Lake → River Bend → Old Quarry (→ Sea Pier) tied together by W.'s bottle letters and an ancient lonely Sleeper.
3. **Respects the player**: Offline, portrait one-thumb play, zero energy timers, zero banners, zero loot boxes.

**Weakness to fix before marketing:** Today the store pitch would fall apart in minute 1 because strangers open to a blank 3-name form (`nameOverlay.ts:63`) and zero visual onboarding. You cannot market a game whose first 60 seconds feel like a private prototype.

---

## 2. Google Play Store Listing Blueprint

- **App Title (30 chars max):** `Something Fishy: Cozy Fishing` (29 chars)
- **One-line pitch / Short description (80 chars max):**  
  `One-handed cozy pixel fishing. A dog, a mystery in bottles, zero ads, offline.` (78 chars)
- **What Screenshot #1 MUST be (vertical 9:16 phone frame):**  
  **Quiet Lake at twilight/night** — lantern glowing on the dock, fireflies drifting, Pajkel sipping in his camp chair with a funny speech bubble (`"Did I miss something? Again?"`), Bestia curled in her dock bed, and a taut fishing line hooked onto a splashing fish — **NOT** the midday rain screenshot with a raw UI panel or `Bag 0/10` clutter. Caption at top: **"COZY PIXEL FISHING. ONE THUMB. ZERO ADS."**
- **Screenshots #2–#5:**
  2. **The Fight**: River Bend sunset mid-Line-fight with surge chevrons (`"FEEL THE LINE — HOLD TO REEL, EASE WHEN IT PULLS"`).
  3. **The Road Trip**: Old Quarry turquoise clear water with visible fish shadows (`"3 WATERS TO EXPLORE — STILL LAKE, CURRENT, CLEAR QUARRY"`).
  4. **Camp & Kitchen**: Pajkel at the glowing grill + Bestia watching + Recipe Book card (`"GRILL, SMOKE & 52 SPICE RECIPES"`).
  5. **The Mystery & Dog**: W.'s sealed bottle + Bestia's Stick Museum review (`"BOTTLE LETTERS, TROPHIES & A DOG WHO WON'T GIVE BACK STICKS"`).

---

## 3. Shareability & Organic Word of Mouth

Right now the game has **zero shareable artifacts** — if a player catches the Ironjaw or completes Bestia's Stick Museum, they can only take a raw phone screenshot covered in `Bag 0/10` HUD chrome (`12-catch-gold-medal-fotd.png` has 7 colliding text lines!).

**High-leverage shareable moments to build (pure canvas-to-PNG via `navigator.share` / Capacitor Share, zero server needed):**
1. **Catch Polaroid Card**: Clean 9:16 pixel frame with Alex holding the fish, weight/medal stamp, place, date, and Pajkel's reaction quote — **no HUD chrome**, subtle `"Something Fishy"` wood stamp at bottom.
2. **Trophy Board Postcard**: Export the completed 4-slot wooden Trophy Board for a location with species names, sizes, and medals.
3. **Bestia's Stick Review Card**: A 1:1 square share card of a newly discovered stick + Bestia's deadpan rating (`"10/10. Will not give back."`). *Note: This is pure TikTok/Reddit cozy-gaming catnip — people share funny dog lines far more than fish stats.*
4. **Weekly Recap Slip**: Every Monday morning, Pajkel hands you a tiny paper receipt summarizing your week (biggest catch, species found, sticks stolen, favourite weather) — one tap to share.

---

## 4. Personal-Content Audit for Public Launch

Evidence from `src/` audit (`03-story.md §3`):

| Personal Touch | Location in `src/` | Recommendation for Public Build |
|---|---|---|
| **Hardcoded `"send it to Pajkel"` crash screen** | `src/ui/bootError.ts:25` | **CUT / FIX immediately.** Replace with generic support email / GitHub / Play Store feedback text. |
| **Hardcoded `Pajkel` & `Bestia` bypassing custom names** | `bagShop.ts:306`, `logPanel.ts:241,252`, `LakeScene.ts:1312`, `mapPanel.ts:64`, `checklist.ts:154` | **FIX immediately.** Route through `tr()` `{companion}`/`{dog}`. |
| **`"The DS4 won't drive on vibes."`** | `src/core/data/checklist.ts:72` | **CHANGE to `"The car won't drive on vibes."`** Avoids naming a real trademarked car model (`Citroën DS4`) in Play Store content. Car sprite itself (`carArt.ts`) reads generically as a white hatchback — keep it. |
| **`RYBKI1-` export save code prefix** | `src/core/saveCode.ts:8` | **KEEP decoder backwards-compatible, switch new exports to `FISHY1-`** so English players aren't puzzled by a Polish working title. |
| **Default names `Alex / Pajkel / Bestia`** | `src/core/profile.ts:14`, `nameOverlay.ts:24` | **MAKE OPTIONAL / SOFT-REBRAND FOR PUBLIC.** *Marketing position:* `"Pajkel"` reads as a typo to English strangers and `"Bestia"` reads strangely next to a cute ginger dog. I recommend neutral cozy defaults (`Alex`, `Sam`, `Maple` or `Scout`) for public installs while letting Alex keep her save (or pick a "Gift preset"). *(Note: Storyteller disagrees — CEO to rule.)* |
| **Metal band tee, dino jokes, 1931/Lovecraft nods** | `characters.ts:79`, `fossils.ts:19`, `story.ts:153` | **KEEP.** Zero trademarks (`Trivium` and `In Waves` do not appear in `src/`), and dino/mild-eldritch jokes are huge assets with the Stardew/Dredge crowd. |
| **Real-person likenesses** | Character sprites (`characters.ts`) | **Add M4.5 appearance picker** (3–4 hair/outfit/dog-coat palettes) before public v2.0 so strangers see *themselves*, while Alex's look stays Default #1. |

---

## 5. Monetisation Proposal (for CEO Decision)

### What cozy players accept vs. what poisons the game
- **Poisons the cozy feel (hard no):** Banner ads, forced interstitials, energy timers, loot boxes, consumable coin packs, pay-to-skip cooking/bedtime timers, or FOMO battle passes. One forced ad destroys your 4.8★ cozy-indie positioning.
- **Cozy players happily accept:** Free trial + single fair unlock, upfront indie price ($2.99–$4.99), optional cosmetic/supporter packs ("Buy the dev a coffee + get a dino hoodie & 3 bobbers").

### Model comparison (Year-1 solo-dev estimates, assuming 2,000–5,000 installs from organic Reddit/TikTok/cozy-blog pushes — *explicitly a rough market estimate, not measured data*)

| Model | Conversion / ARPU Est. | Year-1 Gross / Net (after 15% Play fee & ~20% tax) | Pros & Cons |
|---|---:|---:|---|
| **A. Premium upfront ($2.99)** | ~300–800 paid installs | $900–$2,400 gross / **$600–$1,600 net** | Cleanest ethos, zero IAP code. **Fatal flaw on Android:** unknown solo-dev paid apps get ~90% fewer installs than free apps; hard to even get 12+ testers or word-of-mouth virality. |
| **B. Free Quiet Lake + One-Time "Full Road Trip" Unlock ($3.99)** *(Recommended)* | 3–6% of 3,000–8,000 free installs = 120–480 unlocks | $480–$1,920 gross / **$320–$1,300 net** | **Best fit for this exact game.** Quiet Lake (~4–5 h, Q1–Q8, full fishing, camp, trophies, kitchen preview) is a generous, zero-ad free experience. Finishing Quiet Lake's checklist opens the road map — unlocking River Bend + Old Quarry + Sea Pier + Wardrobe forever for **$3.99**. Zero pay-to-win, zero ads, huge install funnel, authentic reviews. |
| **C. Free + Optional Supporter Pack ($2.99–$4.99)** | 1–2.5% of installs | $150–$600 gross / **$100–$400 net** | Highest goodwill, lowest revenue. Works much better *stacked on top of Model B* (e.g., $1.99 "Treats for the Dog / Dino Hoodie" tip jar). |
| **D. Cosmetic microtransactions / Season Pass** | High ops cost | Negative ROI for solo dev | Requires live-ops treadmill, store UI bloat, and kills the gift tone. **Reject.** |
| **E. Rewarded Video Ads (optional)** | ~$0.01–$0.03 / install | <$150/yr at indie scale | Requires AdMob SDK, GDPR/UMP consent walls, privacy policy changes, and breaks offline purity for pennies. **Reject.** |

### Marketing's formal recommendation to CEO
**Ship Model B + Optional Tip**: **Quiet Lake completely free (zero ads, offline)** → **$3.99 one-time "Road Trip Pass"** unlocks River Bend, Old Quarry, Sea Pier, and M4.5 wardrobe forever (plus an optional **$1.99 "Buy Bestia a Stick" supporter tip**). Gift build / promo codes give Alex and friends free unlocks via Play Console promo codes.
