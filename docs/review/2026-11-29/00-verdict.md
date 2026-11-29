# 00 — Review Panel Verdict: Something Fishy (Rybki)

**Date:** 2026-11-29  
**Panel:** CEO / Studio Head (synthesizing Mobile UI/UX, Senior Engineering, Story/Narrative, and Marketing/Growth)  
**Build Audited:** `main` (`npx tsc --noEmit` clean; `npm test` 122 passed / 4 skipped, 1,864 tests passing; Vite prod build `2,012 kB` / `571 kB` gzip; live 360×640 headless Edge playtest across fresh save + 12 late-game states, 22 screenshots inspected).

---

## Overall Verdict: **FEATURE FREEZE — FIX & SHIP M3 CLOSED TEST BEFORE M5**

*Something Fishy* has grown fast since the 2026-11-25 review — adding River Bend, Spinning, Old Quarry, Clear Water Shadows, Weekly Quests, Bag Tiers, and Pajkel's Kitchen. As a gift for Alex, it is rich and full of love. **As a Google Play product for strangers, it is NOT ready.** The project skipped **M3 ("Ready for strangers")** to build M4 and Slice 40, leaving `LakeScene.ts` at **4,972 lines**, **24 DOM surfaces**, zero onboarding, broken Day-1 `"Sell all"`, a silent spinning-gear bug, severe idle Android GPU/audio battery drain, and an abrupt `"Coming soon"` story cliffhanger.

**Stop adding locations and mechanics.** Spend the next 2–3 weeks fixing the P0 bugs, building 60-second onboarding + Capacitor Android packaging, and getting 12+ strangers into the M3 Play closed test.

---

## Top 10 Issues Ranked by Impact

| # | Issue | Severity | Owner | Evidence |
|---:|---|---|---|---|
| **1** | **Zero onboarding + broken Day-1 `"Sell all"` + hidden core systems** | **Blocker** | UI/UX | Cold open drops strangers into a 3-name form (`nameOverlay.ts:63`) with no premise; Line fight dial/star/bars unexplained (`LineFightView.ts:19–298`, hint clips 360 px edges); `keepers.ts:19` locks *all* 4 rudds on Day 1 disabling `"Sell all"` and hiding `"Cook"`; `bagFullCard` (`LakeScene.ts:2239`, `inventory.ts:270`) silently swaps away keepers; Grill/Smoker have 0×0 shore hitboxes; Lucky Stone unreachable by tap (`skipping.ts:11`); first Pajkel tap doesn't speak (`LakeScene.ts:2912`). |
| **2** | **Spinning rod fights silently overwrite spin gear with float rod + free Corn calm** | **Blocker** | Eng | `fishingSession.ts:165` begins lure fights with `spinBarGear(ctx.barGear)`, but every fight tick (`fishingSession.ts:306`) passes `fightGear(ctx.barGear, ctx.baitId?.())`, overwriting `goldLo/goldHi` and `flexS` (`lineFight.ts:288–293`) and applying Corn's `calm: 0.5` without consuming Corn. `LakeScene.ts:3616,3619` also renders with float `barGear`. |
| **3** | **Android battery & GPU burn: 360/s idle Canvas2D redraws + 50 always-on audio nodes** | **Blocker (M3)** | Eng | `LakeScene.ts:3745` + `BottomBar.ts:129` call Phaser 4's unguarded `TextStyle.setColor()` every frame on 6 `K=3` texts (`360 texImage2D/sec` while idle); `src/audio/ambient.ts:55–68` runs **50 continuous audio sources** (12 looping buffers + 38 oscillators) permanently even at `0%` Ambience; `ShadowView`/`QuarryView`/night camp push **800–1,200 `fillRect`/frame**; 384 textures baked synchronously on boot. |
| **4** | **No Capacitor Android packaging (Back button, safe areas, SW poison, save durability)** | **Blocker (M3)** | Eng / CEO | Zero `backButton`/`Escape` handlers (Back exits app); `index.html:5` uses `viewport-fit=cover` but Clock/BottomBar/panels ignore `env(safe-area-inset-*)`; Workbox SW (`updateToast.ts:59`) will cache stale bundles inside Capacitor APK unless disabled on native; `localStorage`-only saves risk WebView eviction. |
| **5** | **Shore hitbox overlaps & buried Bestia's bed + visual clutter** | **Major** | UI/UX | `bed` (`28×21 px`, `hitBoxes.ts:27`) is **100% occluded** by `dogDock` (`LakeScene.ts:2886–2903`); Old Quarry `trophy` overlaps both `crate` (12×32 px) and `sign` (32×18 px); `stones` hover in campfire smoke (`18`/`22` screenshots); Lucky Stone pip overflows right border (`BottomBar.ts:104–112`); crate camouflaged on brown planks. |
| **6** | **Kitchen rollback safeguard is dead code + 3 Bag/Shop kitchen UI bugs** | **Major** | Eng / UI | `LakeScene.ts:1291` checks `if (r.events.length > 0)` instead of `if (r.player !== this.player)`, discarding `collectDone`'s clock-rollback clamp every 400 ms and locking slots forever; `bagShop.ts:380` leaves timer frozen if started from empty kitchen; `L350` title count stale; `L568` plays coin SFX on silent `'jarFull'` fail; `camp.ts:23` lies ("three fish" vs `slots: 2`). |
| **7** | **Accessibility & readability failures: WCAG dim text, off-grid 18 px tabs, 7–11 Hz flash** | **Major** | UI/UX | `COLORS.dim` (`#8a7660`) fails WCAG AA everywhere (`1.96:1` claimed quests, `2.66:1` locked gear, `3.38:1` Settings/Log); 4 Log tabs shrink to off-grid `18 px` and clip vertically inside `44 px` (`logPanel.ts:330`); only **1** `prefers-reduced-motion` check in repo (`bagShop.ts:130`) while `LineFightView` flashes at ~7.1 Hz and `biteFx` at ~11 Hz; muted iOS players miss Spin strikes (`600 ms` window, no `'!'`) and Line telegraphs. |
| **8** | **God-class sprawl (`LakeScene.ts` 4,972 L) & 0% UI / Audio / View test coverage** | **Major** | Eng | `LakeScene.ts` grew +1,652 lines in 4 days (135 imports, 237 fields, 163 methods); `behaviour.ts` is 2,545 L; **0 tests across 26 `src/ui/` files and 5 `src/audio/` files** — directly letting Slice 35/40 UI, `AudioEngine` double-`resume()` dropout, and `stowCatch` clock-drift bugs ship. |
| **9** | **Personal-name leaks, Quarry narrative bugs & abrupt `O7` cliffhanger** | **Major** | Story / Mktg | 6 strings hardcode `Pajkel`/`Bestia` ignoring custom profiles (crash card `bootError.ts:25` tells strangers *"send it to Pajkel"*); `"The DS4"` trademark in `checklist.ts:72`; Quarry chat falls back to `'lake'` (`LakeScene.ts:2928`); Quarry `Sticks 0/0` wastes `cozy` feeding bonus; `O3` fossil mismatch; `O7` brick-walls into `"Coming soon"` Sea Pier; tiny 2–3 line Pajkel pools repeat fast. |
| **10** | **Fragmented retention systems (4 clocks, pennies for dailies) & ~1% i18n readiness** | **Major** | CEO / Eng | `"today"` means 20 min in Kitchen vs 24 h in Quests; free naps bypass kitchen daily cap; Daily quests pay 20–60 coins vs 3,000-coin gear and duplicate Weekly; **~2,535 hardcoded English strings** bypass `src/i18n/en.ts` (30 keys) and fixed-width BottomBar/tabs will break Polish translation. |

---

## Top 5 Things to Protect

1. **Pure, deterministic `src/core/` architecture & bot sims** — 91 pure core files, 1,864 passing tests, seeded economy/fight/spinning/clear-water simulations. Never let Phaser/DOM leak in.
2. **The trio on the dock & W.'s voice** — Alex, Pajkel sleeping through every shimmer, Bestia's "no take, only throw" Stick Museum, and the emotional pivot in `O6` (*"It isn't hungry or angry. It's lonely."*). This warmth is your entire market moat.
3. **Zero-ad, offline, portrait-first cozy integrity** — No banners, no energy timers, no loot boxes, no pay-to-skip. Protect this ruthlessly; it is why strangers will recommend the game.
4. **Procedural pixel art & atmospheric day/night lighting** — Quiet Lake at night, River Bend's current, and Old Quarry's turquoise drop-off look genuinely inviting at 360×640.
5. **Tactile wooden 9-slice UI (`13.84:1` primary text) & sound-off float bites** — `frameArt.ts`, scroll fades, and `biteFx.ts` feel handcrafted.

---

## Key Panel Disagreements & CEO Rulings

1. **Default Names (`Alex / Pajkel / Bestia`)** — *Marketing* wanted neutral public defaults (`Alex / Sam / Maple`); *Storyteller* wanted canonical named protagonists. **Ruling:** Keep `Alex / Pajkel / Bestia` as canonical defaults behind a warm 2-choice launch screen (*"Play as Alex, Pajkel & Bestia"* vs *"Name your own crew"*), fix all 6 hardcoded name leaks immediately, and scrub `"The DS4"` → `"The car"`.
2. **Classic Catch Bar** — *UI/UX* wanted to delete it; *Engineering* noted it's isolated (63 lines) and acts as a fallback. **Ruling:** Keep Classic buried in Settings as an opt-in alternate style; put 100% of onboarding and tuning into **Line**.
3. **Online Features for Daily Engagement** — *Marketing* wanted online leaderboards/bottles early; *Engineering* warned of backend ops & client-side cheating. **Ruling:** Ship the **6 `S`-sized offline daily hooks first** (`06-daily-engagement-ideas.md`); hold friend-only Cloudflare Worker pods / async preset bottles until v2.1 after v2.0 proves retention.
4. **Monetisation** — **Ruling:** Approve Marketing's **Free Quiet Lake (zero ads, offline) + $3.99 One-Time "Full Road Trip" Unlock** (+ optional $1.99 supporter tip), wired **only at M5 v2.0** once Sea Pier finishes the story. Keep M3 closed beta 100% free.

---

## Milestone Go / No-Go Summary

| Milestone | Verdict | Exit Condition |
|---|---|---|
| **M2 · River Bend** | **CONDITIONAL GO** | Fix P0 spinning-gear bug, retune Line difficulty on Ferryman/trophies, complete phone speaker sound pass. |
| **M4 · Old Quarry** | **TRIAGE ONLY (NO NEW CONTENT)** | Fix Quarry `trophy` hitbox overlaps, `Sticks 0/0` + `cozy` bug, Quarry Pajkel chat fallback, `O3` fossil mismatch, `ShadowView` wrap. |
| **M3 · Ready for Strangers** | **NO-GO TODAY → TOP PRIORITY** | Fix Top 10 Blockers/Majors (#1–#7, #9), add 60-second onboarding, ship Capacitor Android build + Privacy Policy, run 14-day closed test with 12+ testers. |
| **M4.5 · Make It Yours** | **DEFER POST-M3** | Small appearance/wardrobe picker + Shareable Catch Polaroid / Glovebox album once M3 retention validates strangers stick past Day 3. |
| **M5 · Sea Pier / v2.0 Public** | **NO-GO UNTIL M3 + FINALE** | Finish `S1–S5`/`E1` story finale, Polish i18n, Play Billing ($3.99 Road Trip unlock), full `prefers-reduced-motion` pass. |

---

## The 5 Things to Do Next Week (In Exact Order)

1. **Patch the P0/P1 gameplay & battery bugs (1 day):**
   - Fix `fishingSession.ts:306` + `LakeScene.ts:3616,3619` (spinning fights use `spinBarGear`, no free Corn calm).
   - Fix `keepers.ts:19` (deduplicate checklist keepers per open slot) and `LakeScene.ts:2239` (`bagFullCard` swaps cheapest *ordinary* fish first).
   - Fix `LakeScene.ts:1291` (persist `collectDone` rollback clamp) and `LakeScene.ts:2115/2203` (snapshot catch minute for `stowCatch`).
   - Guard `setColor()` in `LakeScene.ts:3745` and `BottomBar.ts:129` (eliminates 360/s idle texture uploads) and add `paused` re-entrancy guards to `AudioEngine.ts:101,118`.
2. **Fix the worst M3/Quarry UX & copy papercuts (1 day):**
   - Lighten `COLORS.dim` (`#8a7660` → `#b59f84` for ≥4.5:1 AA); fix `BottomBar` lucky-pip width; fix `bed` / Quarry `trophy` hitbox overlaps; make Grill/Smoker tappable on shore; fix `bagShop.ts:380` timer + `camp.ts:23` smoker copy ("two fish").
   - Fix all 6 hardcoded `Pajkel`/`Bestia` leaks (especially `bootError.ts:25`), change `"The DS4"` → `"The car"`, add Quarry Pajkel chat + 5 Quarry sticks, fix `O3` fossil mismatch & permanent Story dot (`24 > 23`).
3. **Add minimal 60-second onboarding & fix Line/Spin clarity (1.5 days):**
   - Replace cold 3-input launch form with a cozy title card + crew choice; add a 3-beat interactive first-cast/first-Line-fight guide (explain yellow band + surge let-go); add `'!'` mark on Spin strikes; delay `"Tap to continue"` text until `showOffGuard` unlocks; fix first tap on Pajkel so he speaks immediately.
4. **Do the real phone audio & Line-difficulty pass + mute silent Web Audio layers (1 day):**
   - Listen to every layer on a real phone speaker via `?debug=sounds`; disconnect/suspend silent ambient layers in `ambient.ts` (fixes 50-node battery drain); retune Line Ferryman/trophies once Alex plays.
5. **Start Capacitor Android M3 wrapper (1.5 days):**
   - Scaffold `@capacitor/core` + `@capacitor/android` + `@capacitor/app` + `@capacitor/preferences`, disable SW on native (`Capacitor.isNativePlatform()`), wire hardware Back button to close panels, and apply `env(safe-area-inset-*)` to `#game` and `panel.ts`.
