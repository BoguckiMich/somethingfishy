# 01 — Mobile UI/UX Review

**Reviewer:** Senior Mobile UI/UX Designer  
**Audit Method:** Live 360×640 headless Edge playtest (fresh save + 12 late-game dev states, 22 screenshots visually inspected) + full audit of `src/ui/*`, `src/scenes/*`, `src/art/hitBoxes.ts`, `src/font.ts`, and `src/core/tips.ts`.

---

## 1. First 60 Seconds vs. 30th Session

### First 60 seconds (no tutorial)
1. **Cold open (`src/ui/nameOverlay.ts:63`)**: The game drops a stranger into three text inputs (`You`, `Your fishing buddy`, `The dog`) pre-filled with `Alex`, `Pajkel`, `Bestia` and a button `"Let's fish!"`. No premise, no hook, no art preview of who these people are.
2. **First frame on Quiet Lake**: Good atmosphere, weak affordances. Three name tags flash for 2.4 s (`LakeScene.ts:3130–3134`), then `"Hold to charge, release to cast"` pins at the bottom. Because `tips.ts:93–99` blocks *every* other tip until `castCount >= 3`, a new player has no idea what the brown crate on the brown dock planks is, what the shore sign holds, or why the car has a map pin.
3. **Spoiled progression**: The bottom bar immediately reads **`Log 0/38`** (`BottomBar.ts:126`), leaking species counts for two locked locations before cast #1.
4. **First Line fight (default mode, `fight.ts:15`)**: The player sees `"Hold to reel · let go when it pulls"` (`LakeScene.ts:3741`) — which touches both left and right edges of a 360 px screen with zero padding — plus an unexplained speedometer dial (`LineFightView.ts:19–298`). Nothing explains what the yellow band does, why a star sits above the dial (or why it cracks grey), what the two 3 px bars under `10 m` measure, or what directional arrows on the water mean.
5. **First Shop trip is broken by keepers (live playtest repro)**: In our fresh-save playtest, after 8 normal Day-1 catches (`crucian`, `bleak`, 4× `rudd`, `roach`, `bleak`), **all 8 fish** were tagged `"Fits the checklist!"` or `"Keep: gold"`. Opening the Shop showed **`Sell all (Only keepers left)`** disabled. Why? `src/core/keepers.ts:19` marks *every* fish matching an open checklist slot as a keeper, even when the player holds 4 rudds for a 1-rudd slot. A brand-new player who wants to sell spare fish has to tap `Sell` one by one eight times.

### 30th session (all camp, trophies, kitchen, spinning, Old Quarry)
The quiet portrait scene turns into a junk drawer.
- **Shore clutter**: Fifteen interactive and decorative objects pack into a 360×190 px bottom strip (`y: 358–596`): dock, Alex, Pajkel, Bestia, bed, crate, trophy board, notice board, car, bowl, stones, campfire, tent, 2 light poles, string lights, windsock, grill, smoker, lantern, deck chair.
- **Visual collisions observed in 360×640 screenshots**:
  - **Stones hover in campfire smoke**: At Quiet Lake and River Bend, `stones` (`y: 460`) sit directly above `campfire` (`y: 481–497`), so campfire smoke rises straight behind the grey rock cluster, making it read like a floating stone cloud.
  - **Quarry trophy board straddles the shelf edge**: At Old Quarry (`spots.trophy = 252, 454`), the wooden board's left leg stands on the stone shelf while its right leg hangs over the gravel/water corner.
  - **Lucky stone badge overflows**: In the top-left HUD (`BottomBar.ts:104–112`), `LUCKY_PIP.w = 30` places the digit at `bx + 22` center-aligned; the `"3"` visibly spills off the right edge of the brown box.
- **Panel chrome eats the viewport**: With all 4 Log tabs + 3 place sub-tabs open (`logPanel.ts:313–355`), header + two tab rows + progress row consume ~235 px (**37% of the 640 px screen**) before the first tile begins.

---

## 2. System Discoverability Audit

| System | How It Is Taught Today | Verdict & Evidence |
|---|---|---|
| **Cast / Hook / Line fight** | Cast hint for 3 casts (`tips.ts:93`); Line hint for 3 fights (`LakeScene.ts:3741`). | **Partial.** Dial zones, cracked perfect star, snap/slip bars, and cut arrows are never explained. Classic mode is buried in Settings (`settingsPanel.ts:227`). |
| **Notice Board & Weekly Quest** | Sign glints (`tips.ts:8`); notes glow when a daily quest finishes (`LakeScene.ts:3880`). | **Weak.** No bottom-bar entry. Weekly quest does *not* make the sign glow (`GAME_DESIGN.md:912`). Rumours (`questPanel.ts:202–208`) sit below the fold under expanded daily quests. |
| **Recipe Book & Kitchen** | Grill/Smoker buried at bottom of Shop → Buy → `Camp` (`bagShop.ts:759–776`). | **Broken.** Tapping Grill/Smoker on shore does **nothing** (0×0 hitbox). Cooking only starts from `Bag`. Recipe Book silently appears as Log tab #4 (`logPanel.ts:321`) with zero badge/toast. `camp.ts:23` falsely says Smoker holds 3 fish (`kitchen.ts:60` = 2). |
| **Lucky Stone (5-skip)** | Stones glint (`tips.ts:8`). Toast fires *after* a 5-skip (`luckyStoneDev.ts:5`). | **Unreachable.** Tapping stones always skips 2–3 times (`skipping.ts:11,68–70`). Nothing teaches **swiping** (`>= 1.43 px/ms`) or that 5 skips grants a 5-fight buff. The HUD pebble pip is non-tappable. |
| **Stick Museum & Feeding** | `Sticks` tab visible in Log; bowl glints (`tips.ts:8`). | **Broken.** `camp.ts:17` still says Bestia's bed is `"by the car"` (moved to dock in slice 31). Empty Sticks tab never mentions tapping sticks on the grass. Feeding's daily `cozy` bonus (guaranteed stick next fetch, `feeding.ts:59`) is never explained. |
| **Fossils Tab** | Appears in Log after visiting Quarry (`fossils.ts:42`). | **Silent.** No toast or badge on Log when it unlocks. |
| **Spinning Rod & Lures** | Pajkel says `EN.spinLine` once (`LakeScene.ts:3061`); W.'s note on River board; 3 cast hints (`SpinView.ts:223`). | **Missing link.** Nothing tells the player to tap the **bottom-bar worm chip** (`baitPicker.ts:23–40`) to switch from Float to Spin after buying the rod! |
| **Clear Water Shadows & Aim** | Pajkel says `"See that shadow? Cast near it. Not ON it."` once at 9 s (`LakeScene.ts:4615`). | **Weak.** After two locations where horizontal tap position did nothing, nothing says touch-X now aims the cast. |
| **Keepers / "Sell all"** | `"Keepers stay. Sell them one by one."` in Shop (`bagShop.ts:495`) + row tags. | **Confusing.** Never explains why gold fish stay locked after `Shiny Ones` is finished, or why keepers have no `Cook` button in Bag. |
| **Trophy Board** | First trophy catch says `"Mounted on the trophy board!"` (`rare.ts:160`). | **Hidden tap.** Not in `GLINTS` (`tips.ts:8`); nothing signals it is tappable. |
| **Car / Map / Naps** | Car has bobbing gold pin (`LakeScene.ts:3903`) + fallback tip (`tips.ts:99`). | **Naps hidden.** Nothing on the clock, HUD, or 01:00 warning tells players that time-skipping Naps live inside Car → Road Map → `"Nap in the car..."`. |
| **Tap Pajkel to Chat** | None. | **Actively anti-discoverable.** Not in `GLINTS`, and the **very first tap ever** only pops his name tag without speaking (`LakeScene.ts:2912–2916`), training players never to tap him again. |

---

## 3. Panel Overload Inventory

This "simple cozy fishing game" currently ships **24 player-facing DOM surfaces**, **10 top-level tabs + 3 nested sub-tabs**, and **10 Phaser canvas UI layers**:

- **DOM modals/cards (24)**: Name Overlay, Bag, Cook Card (stacks over Bag), Shop (`Sell` / `Buy`), Log (`Fish` [sub-tabs: `Lake` / `River` / `Quarry`] / `Sticks` / `Fossils` / `Recipes`, plus detail & locked sub-views), Rig Picker (`Float` / `Spin`), Notice Board (`Quests` / `Story`), Checklist (6 accordions), Road Fixed, Road Map, Nap Card, Road Driving Card, Settings (+ Save Code + Confirm), Bag Full (catch), Bag Full (pre-cast), Daily Bait Box (2-stage), Bottle Note, Story Chapter Card, Legendary Card, Fossil Card, Trophy Board Card, PWA Update Toast, Boot Error Card, WebGL Recovery Overlay.
- **Notice Board overload (`questPanel.ts:156–217`)**: One tab stacks **five unrelated systems** vertically — Weekly Quest, Checklist button, Fish of the Day, Foldable Daily Quests (3 cards), and Rumours (+ W.'s River note). On 360×640, even the first Daily Quest's `Claim` button clips off the bottom edge (verified in screenshot `15-quests-weekly-rumours.png`).
- **Shop Buy bloat (`bagShop.ts:515–776`)**: Up to **24+ vertical cards** across 7 sections (`For Bestia`, `Bait`, `Spices`, `Your tackle` [up to 10 rows], `Upgrades`, `Bags`, `Camp` [8 items]) = ~3,500 px scroll with zero section jump links.
- **Panel title mismatch (`logPanel.ts:297`)**: Opening `Recipes 0/52` or `Sticks 10/10` still keeps `"38/38 species"` as the panel title (verified in screenshot `17-log-recipes-tab.png`).

---

## 4. Tap Targets, Hitbox Collisions & Thumb Reach (360×640)

### Targets below the 44×44 px mobile minimum
| Target | Source | Size (logical px) | Problem |
|---|---|---:|---|
| **Bestia's bed** | `hitBoxes.ts:27` | **28 × 21** | Undersized AND **100% occluded** by `dogDock` (`LakeScene.ts:2886–2903`) — completely untappable while Bestia is on the dock. |
| **Map pins** | `mapPanel.ts:19,120` | **32 × 32** | Pin labels have `pointer-events: none` (`:106`). *(Known in ROADMAP M3 — ranked too low; hurts M2/M4 today.)* |
| **Bestia's bowl** | `hitBoxes.ts:29` | **56 × 33** | Height 33 px. |
| **Skipping stones** | `hitBoxes.ts:24` | **37 × 38** | Both axes < 44 px. |
| **Settings gear** | `BottomBar.ts:19,28` | **38 × 44** | Narrow, jammed at right edge (`x: 320–358`). |
| **Log place sub-tabs** | `logPanel.ts:287` | **~99 × 38** | Height 38 px (verified in playtest DOM metrics). |
| **Pajkel** | `CompanionView.ts:232` | **40 × 48 / 32 × 52** | Width < 44 px. |
| **Moments & story taps** | `moments.ts:74` | **40 × 40** | `minTapPx = 40`. |
| **Grill / Smoker** | `LakeScene.ts:3311` | **0 × 0** | Non-interactive camp props. |

### Measured shore hitbox collisions
`src/art/hitBoxes.test.ts:12` only tests `bed` and `bowl` against `shoreHitBoxes` — it misses every collision below:
- **Old Quarry `trophy` ↔ `crate`**: 12×32 px overlap (`crate` wins, `LakeScene.ts:2862`).
- **Old Quarry `trophy` ↔ `sign`**: 32×18 px overlap (`trophy` wins, `LakeScene.ts:2863`).
- **Lake & River `stones` ↔ `trophy`**: 5×38 px overlap (`trophy` wins).
- **All places `bed` ↔ `dogDock`**: 28×21 px (**100% buried**; petting Bestia always steals the tap).
- **All places `crate` ↔ `dogDock`**: 8×16 px overlap; **`pajSit` ↔ `dogDock`**: 14×16 px overlap.
- **Crate camouflage (live playtest)**: Brown 16×12 px crate sits on brown dock planks; our automated tap at `PLAYTEST_HARNESS.md`'s own documented coordinate `(214, 446)` missed and triggered `"Hold to charge, release to cast"`.

### Unreachable top-zone actions
- Modal `X` buttons (`panel.ts:168–178`) sit at `y ≈ 26–70, x ≈ 300–344` (worst corner for right-hand thumb). Backdrop dismiss helps, except `max-width: 340px` leaves only a **10 px** left/right strip on 360 px screens.
- Shooting stars (`y: 60–112`, `2.6 s` life) and Quarry fossil glints (`y: 104–138`) force two-handed reach to the top sixth of the screen.

---

## 5. Pixel Font Readability & WCAG Contrast

### Typography defects (`src/font.ts:22`, `index.html:28`)
- **Zero body hierarchy**: `FS.small = 25` and `FS.body = 25` are identical (`font.ts:22`); `FS.title = 50` is unused. Everything in panels competes at one size.
- **Off-grid tab shrinking & clipping**: With 4 Log tabs, `logPanel.ts:330` forces **`18 px`** (`1.44 px` strokes on VT323's 12.5 px grid, producing uneven pixel thickness) and wraps 2 lines (`41.4 px` + `5 px` borders = `46.4 px`) inside `height: 44px; overflow: hidden` (`bagShop.ts:390`) — clipping descenders/borders.
- **Broken italic/bold**: `index.html:28` sets `font-synthesis: none` globally, silently cancelling `font-style: italic` in `checklistPanel.ts:155` and `font-weight: bold` in `bottleCard.ts:54`.

### Measured WCAG 2.1 contrast failures
VT323 at 25 px has a cap height of only **14 px** (`0.56 em`, `font.ts:27`) — optically normal body text, requiring **4.5:1** AA contrast:

| Pair | Where Used | Contrast | Verdict |
|---|---|---:|---|
| `#8a7660` @ `0.55` on `#3a2318` | Claimed quest `Done` (`questPanel.ts:68,75`) | **1.96:1** | **Fail (unreadable)** |
| `#8a7660` @ `0.80` on `#3a2318` | Locked shop gear (`bagShop.ts:211–216`) | **2.66:1** | **Fail** |
| `#8a7660` on `#4a3426` | Disabled `woodButton` (`panel.ts:55`) | **2.67:1** | **Fail** |
| `#8a7660` on `#3a2318` | Helper text across Settings, Quests, Map, Log (`panel.ts:112`) | **3.38:1** | **Fail AA** |
| `#8a7660` on `#2a1a12` | Locked Recipes/Fossils/Sticks (`logPanel.ts:103,243`) | **3.86:1** | **Fail AA** |
| `#fff8e8` on `#3a2318` | Primary modal text | **13.84:1** | Pass AAA (protect) |

*(ROADMAP M3 lists dim text contrast as a later item — **ranked too low**; Settings and Recipes are visibly muddy today in screenshots `17` and `21`.)*

---

## 6. Feedback (Sound-Off), Catch Screen, Shop/Bag Flow & Accessibility

### Sound-off gaps (especially iOS, where `navigator.vibrate` does not exist)
- **Float bites**: Good (`biteFx.ts` droplets, gold/white splash, flashing tip, night halo).
- **Line fight warn**: `warn` fires a splash on the water + `nibble` SFX (`LakeScene.ts:3765`), but the **dial itself gives zero warning cue**. Eyes on the dial (`x: 106, y: 312`) miss a `0.35 s` telegraph on the far water (`y: 192`).
- **Spinning strike (`SpinView.ts:146–157`)**: **Severe gap.** Only a `380 ms` white splash on a 5 px lure + bottom hint change during a `600 ms` hook window — **no `'!'` alert mark over the lure**.
- **Kitchen grill done (`LakeScene.ts:1304–1306`)**: Plays `'dinner'` SFX and only queues a speech bubble when Pajkel is awake — no toast and no Shop/Bag badge.

### Catch screen (`LakeScene.ts:3624–3690`, `showOffGuard.ts`)
- **Fake `"Tap to continue"`**: Shown at `t = 0 ms` while input is locked for `400 ms` (normal) or **`1200 ms`** (special catches, `showOffGuard.ts:5,17–19`). Players think taps were dropped.
- **Stack overflow & HUD collision**: Screenshot `12-catch-gold-medal-fotd.png` stacks **7 lines** over the lake, and with a 3-line fact (`CATCH_NOTE_Y = 274`) the auto-lift (`:3641–3654`) pushes `trophyArt` into `y: 20–60`, colliding directly with the Clock/Coins HUD.
- **Medal icon defect**: In screenshot `12`, the medal sprite next to `103 cm · 8.7 kg` renders with an opaque dark charcoal box behind it instead of transparency.

### Shop, Bag, Cooking & Keepers flow
- **Keeper-destroying `bagFullCard` swap (Blocker UX bug)**: `LakeScene.ts:2239` calls `cheapestIndex(this.player.bag)` (`inventory.ts:270–276`), which ignores keepers entirely. Tapping the primary gold `Swap` button silently sacrifices a cheap checklist fish (e.g., a 3-coin bleak needed for `Duck Tax`) with zero warning.
- **Duplicate-keeper lock**: `keepers.ts:19` locks *all* copies of a species matching a 1-fish slot (e.g., 4 rudds all locked on Day 1), disabling `"Sell all"` and hiding `"Cook"` on all 4.
- **9–10 taps across 3 panels to cook with a new spice**: Shop → Buy → scroll 600 px → buy spice → close → Bag → Cook → pick spice → Start → close (with zero UI telling you which place sells which spice!).
- **Ephemeral spice hints**: Pajkel's taste-family hint (`cooking.ts:238–241`) appears once in a bubble and is **never recorded** in the Cook card or Recipe Book (`logPanel.ts:232–256`).
- **Frozen kitchen timer + DOM wipe (`bagShop.ts:380`)**: Opening Bag with 0 jobs and starting a cook leaves the countdown frozen; when active, `panel.refresh()` wipes and rebuilds the entire Bag DOM every 1 s, even behind the open Cook card.

### Accessibility
- **Colour-blindness**: `LineFightView.ts` has good arc geometry (dotted slack, thick gold, toothed red), **but** the two 3 px snap/slip bars (`:280–292`) rely almost entirely on red vs grey with 1 px ticks, and `CatchBarView.ts:127` uses an unlabeled 4 px red slip bar.
- **`prefers-reduced-motion` is effectively unimplemented**: Only **1 check in the entire codebase** (`bagShop.ts:130`, purchase bounce). Rapid **`~7.1 Hz`** white/red gauge flashing (`LineFightView.ts:233`), **`~11 Hz`** bite tip flashing (`biteFx.ts:76`), dial shake, rain streaks, and 176 animated water glints/sparkles ignore reduced-motion completely.

---

## 7. What to Protect vs. Cut / Fix First

- **Protect**: Wooden 9-slice panel frame (`frameArt.ts`), dynamic top/bottom scroll-fade gradients (`panel.ts:141–155`), crisp `13.84:1` primary text contrast, and `biteFx.ts` sound-off float bite cues.
- **Disagreement with Engineering & CEO (noted for Verdict)**: I argue **Classic Catch Bar should be cut from the public build** (keep only as a hidden legacy toggle or drop after M3) — maintaining two fight UIs splits tutorial design, colour-blind fixes, and balance. I also argue **Bag should be merged into Shop ("Creel & Shop")** with a direct shore tap on the Grill/Smoker opening Pajkel's Kitchen, cutting 3 panels down to 2.
