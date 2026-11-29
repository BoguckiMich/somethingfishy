# 02 — Engineering & Architecture Review

**Reviewer:** Senior Software Developer  
**Build Audited:** `main` (`npx tsc --noEmit` clean; `npm test` 122 passed / 4 skipped, 1,864 passed tests; production Vite build `2,012.12 kB` JS / `571.02 kB` gzip).  
**Note on Prior Review (`docs/review/00-verdict.md`):** We verified the 2026-11-25 fixes directly. Vite 8 **does** rewrite `/fonts/*.woff2` to relative `fonts/*.woff2` in `dist/index.html` (confirmed via production build); `textures.ts` cache guards, `renderScale.ts` `K <= 3`, and trophy medal saves are in place. Remaining cracks are listed in §5 below.

---

## 1. Architecture Health

### `src/core/` purity (91 source / 73 test files) — **Strong, protect it**
Zero production imports of `phaser`, `window`, `document`, `localStorage`, `navigator`, or `Date.now`. Three minor boundary cracks to patch:
1. `src/core/skipping.ts:66`: `throwFor(..., rng: Rng = Math.random)` defaults to ambient `Math.random`.
2. `src/core/quests/quests.ts:12`: imports `article` from `../../i18n/en` (a module holding mutable global `current: TextContext` at `src/i18n/en.ts:28`).
3. `src/core/errorLog.ts:53,79`: `normalizeErrorLog` omits JS `Date` range clamping (`±8.64e15`), letting `new Date(e.t).toISOString()` throw `RangeError`.
*(Test-only smell: 7 core tests import `src/art/*`, and `src/core/place.test.ts:4` imports `PLAY_AREA` from `src/scenes/companions/behaviour.ts`.)*

### God-class debt — **Worse than ROADMAP claims**
`ROADMAP.md:107` lists `LakeScene.ts` at 4,283 lines (it was 3,320 on 2026-11-25). After slices 33–40 it hit **4,972 lines**:

| File | Lines | Imports | Coupling Snapshot |
|---|---:|---:|---|
| `src/scenes/LakeScene.ts` | **4,972** | **135** | **237 fields**, **163 methods**, **21 own `Graphics`** (+12 in child views = **33 total**). Owns save/sandbox, 40+ URL dev flags (`L745–991`), fishing FSM glue, weather/eerie/noon/ferryman windows, bedtime/naps, travel/remount, kitchen polling, pebbles, moments, story, quests, hit-testing, DOM orchestration, and ~1,400 lines of procedural `Graphics`. |
| `src/scenes/companions/behaviour.ts` | **2,545** | 6 | 7 interleaved FSMs (bedtime/naps, hooks, walk, tick, fetch, feeding/lure-return, grill). |
| `src/scenes/MomentsView.ts` | **1,154** | 11 | 17 ambient moment renderers in one class. |
| `src/scenes/StoryView.ts` | **748** | 11 | 9 story cutscene renderers in one class. |

*(ROADMAP item 16 ranks `LakeScene` extraction as opportunistic "strangler-fig" debt — **ranked too low**. At 4,972 lines, slices 32–40 leaked at least 5 cross-system bugs directly from this file's coupling.)*

---

## 2. Provable Bugs Ranked by Risk (with Smallest Fixes)

| Risk | Bug & Evidence | Repro | Smallest Fix |
|---|---|---|---|
| **P0 (High)** | **Spinning fights overwrite Spin gear with Float gear + free Corn calm.** `fishingSession.ts:165` starts a lure fight with `spinBarGear(ctx.barGear)`, but every tick at **`fishingSession.ts:306`** passes `fightGear(ctx.barGear, ctx.baitId?.())`. `lineFight.ts:288–293` immediately overwrites `goldLo/goldHi` and `flexS`; `LakeScene.ts:3616,3619` also renders with float `barGear`. | Equip Bamboo rod + select Corn (`calm: 0.5`), switch to Spin rod + Spinner, hook a predator. Tick 1 reverts flex/gold to Bamboo and grants Corn's calm without spending Corn. | In `fishingSession.ts:306`, pass `state.lure ? spinBarGear(ctx.barGear) : fightGear(ctx.barGear, ctx.baitId?.())` (and mirror in `LakeScene.ts:3616,3619`). Add a regression test in `spinning.test.ts`. |
| **P0 (High)** | **Keepers destroyed by Bag Full Swap + duplicate copies lock `"Sell all"` & `"Cook"`.** (1) `LakeScene.ts:2239` uses `cheapestIndex()` (`inventory.ts:270–276`) ignoring keepers. (2) `keepers.ts:19` marks *every* matching fish as a keeper independently — 4 rudds on Day 1 all lock for a 1-rudd slot (reproduced in live playtest). | (1) Fill bag with a 3-coin bleak (fits `Duck Tax`) + pricier fish, catch a fish, tap gold `Swap` → bleak is discarded. (2) Catch 4 rudds on Day 1 → `"Sell all"` disabled (`Only keepers left`) and `"Cook"` hidden on all 4. | (1) Add `cheapestOrdinaryIndex()` falling back to `cheapestIndex()` with a keeper warning. (2) Deduplicate checklist keepers per open slot (keep only the cheapest/best `N` needed per slot) in `keepers.ts`. |
| **P1 (High)** | **Kitchen rollback safeguard is dead code — dish slot locked forever.** `cooking.ts:220` clamps a `CookJob` whose `startAt > now + minutes` back to `now` and returns `{ player: updated, events: [] }`. **`LakeScene.ts:1291`** checks `if (r.events.length > 0)` instead of `if (r.player !== this.player)`, throwing away the clamp every 400 ms. | Load a save with a `CookJob` whose `startAt` is ahead of `clock`. `collectDone` resets it every 400 ms, `LakeScene` discards `r.player`, job never finishes. | Change `LakeScene.ts:1291` to `if (r.player !== this.player) this.setPlayer(r.player);` before iterating `r.events`. |
| **P1 (Med)** | **Show-off clock drift breaks `"Fits the checklist!"` & deep-night prices.** `LakeScene.ts:2115` evaluates `catchFits` at catch time, but `stowCatch` (`L2203`) calls `addCatch(..., this.clock.minute, ...)` 4–7 s later (~7 in-game min). | Catch a river fish at `19:59` (dusk). Show-off says `"Fits the checklist!"`. Wait 2 s to `20:01`, dismiss → `dusk: true` omitted; fish does not fit the checklist. | Snapshot `catchMinute = this.clock.minute` in `noteCatch` and pass it to `stowCatch`. |
| **P1 (Med)** | **O3 Quarry fossil mismatch.** Because random fossil glints can fire before `O3` (`glintMomentLocked` at `story.ts:219` is unused dead code), tapping a random glint grants `FOSSILS[0]` (`Third-eye fish`). Later `O3` (`LakeScene.ts:1654,1694`) awards `FOSSILS[1]` (`Ammonite`) while Pajkel yells `"Dino-fish!"` and the journal logs the third-eye fish. | At Old Quarry, tap a random cliff glint before O3, then trigger O3. | Award `eyeFish` specifically by ID in `O3` (or re-enable `glintMomentLocked` until O3 is seen). |
| **P2 (Med)** | **Corrupted error-log timestamp crashes `"Copy diagnostic log"`.** `errorLog.ts:53` does not clamp `e.t` to `±8.64e15`; `formatErrorLog` (`L79`) throws `RangeError: Invalid time value`. | Set `localStorage['rybki.errors.v1'] = '[{"t":1e20,"kind":"error","msg":"x"}]'`, tap Copy diagnostic log. | Clamp `e.t` to `[0, 8.64e15]` in `normalizeErrorLog` (matching `save.ts:252`). |
| **P2 (Med)** | **Three Slice 40 Bag/Shop UI bugs (`src/ui/bagShop.ts`).** (a) `L380`: 1 s refresh interval only starts if jobs exist when Bag opens (starting a cook from empty kitchen freezes timer). (b) `L350`: Bag title count `Bag (N/M)` never updates after cooking. (c) `L568–580`: At `>= 95` spice uses, `Buy` plays `'coin'` SFX (`L202`), fails with `'jarFull'`, and silently swallows it via `as unknown as Outcome` (`L576`). | (a/b) Open empty-kitchen Bag → Cook → Start → timer frozen & title stale. (c) Hold 95 salt uses → tap Buy → coin sound plays, nothing bought. | Start interval inside `openBagPanel` whenever `onChange` adds a job (and only patch timer text, don't rebuild DOM); update title on refresh; disable spice `Buy` at `>= SPICE_MAX - SPICE_JAR_USES + 1`. |
| **P2 (Med)** | **Permanent unread dot on Story tab at 100% completion.** `story.ts:375` clamps `looked` to `ALL.length + 3` (**23**), but `journalEntries()` (`L397–418`) returns **24** entries (20 chapters + `Q8` + 3 legendaries). | Complete all chapters + Q8 + 3 legendaries, read Story tab, reload → dot returns forever (`24 > 23`). | Clamp `looked` to `ALL.length + 4` (or `journalEntries` max length). |
| **P2 (Med)** | **Hardcoded personal names in Slice 40, Checklist, Map & Boot Error.** `bootError.ts:25` (`"send it to Pajkel"`), `bagShop.ts:306`, `logPanel.ts:241,252`, `LakeScene.ts:1312`, `mapPanel.ts:64`, `checklist.ts:154` bypass `tr()`/`{companion}`/`{dog}`. | Rename buddy/dog in Settings → cook, check Quarry checklist, or trigger `?debug=booterror`. | Route all 6 through `tr()` (and replace `bootError.ts:25` with `"send it to support"` for public builds). |
| **P2 (Med)** | **Old Quarry `Sticks 0/0` + wasted daily `cozy` feeding bonus + wrong Pajkel place chat.** `sticks.ts:13` has 0 quarry sticks (`sticks.ts:54–58` calls `spendCozy` before `nextStick` returns `null`); `LakeScene.ts:2928` maps Quarry chat to `'lake'`. | Visit Quarry, feed Bestia, tap Pajkel, open Log → Sticks. | Add 3–5 quarry sticks, only call `spendCozy` if `nextStick` exists, and add `'quarry'` chat lines. |
| **P3 (Low)** | **`freeWormsIfStuck` (`inventory.ts:574`) ignores dishes/cooking/spin lures** (infinite 5 free worms when coins < 10 and bag empty). **ShadowView negative-X pixel wrap** (`ShadowView.ts:26,44`: `key % 4096` breaks when `x < 0`). **Lured shadow edge desync** (`shadows.ts:305`: drops to `'cruise'` while `waiting.sight` stays active). **`pebbleDigits` blurry at 1x** (`LakeScene.ts:2802` created after `sharpenTexts`). **Name tags frame-rate dependent** (`LakeScene.ts:4949`: `t.age += 16`). | See file:lines. | Small 1–5 line guards per site. |

---

## 3. Save Format & Migrations (`src/core/save.ts`, `saveCode.ts`)
- **Strengths**: Clean normalization (`normalizeSave` never throws), backup/broken key isolation (`rybki.save.backup`, `rybki.save.broken`), `SAVE_LIMITS` bounds (`save.ts:70`), compact optional-key JSON.
- **Gaps**:
  1. **`MIGRATIONS` is completely untested in production reality**: `CURRENT_VERSION = 1` and `MIGRATIONS = {}` (`save.ts:48`). Every new feature (slices 12–40) piled optional keys onto `v1` without a schema migration test. When M3/M4.5 renames or restructures fields (e.g., character appearance, place-keyed state, online sync IDs), the first real `v1 → v2` migration will be virgin territory.
  2. **Save-code size cap missing (`saveCode.ts`)**: No input byte-length limit before base64 decode / `JSON.parse` on user-pasted codes (trivial DoS on bad paste).
  3. **`localStorage`-only persistence**: Fine for desktop/PWA, dangerous on Android WebView / iOS Safari (7-day ITP eviction if not added to Home Screen; WebView cache clear wipes localStorage). Needs `@capacitor/preferences` or filesystem mirror in M3.

---

## 4. Performance & Battery on Mid-Range Android

1. **[SEVERE] 360 Canvas2D redraws + WebGL `texImage2D` uploads/second while completely idle.**  
   Phaser 4's `TextStyle.setColor()` (`node_modules/phaser/dist/phaser.js:95879`) **unconditionally calls `this.update(false)`** (no equality check!). `LakeScene.ts:3745` (`this.hint.setColor(...)`) and `BottomBar.ts:129` (`label.setColor(...)` × 5 buttons) call it every single frame on `K=3` high-DPI textures. Fix: cache last color string per text (5 lines) — immediate GPU/CPU win.
2. **[HIGH] 50 always-running Web Audio nodes burning battery even at 0% Ambience (`src/audio/ambient.ts:55–68`).**  
   On audio unlock, `ambient.ts` spawns **12 looping `AudioBufferSourceNode`s + 38 `OscillatorNode`s + 14 `BiquadFilterNode`s + ~68 `GainNode`s** running 100% of the time at 48 kHz — including Quarry hum at the Lake, River current at the Quarry, Rain in sunshine, and **everything when Ambience is muted (`0%`)**. Fix: stop/disconnect silent layers once gain hits 0, or gate `AudioEngine` when both volumes are 0.
3. **[HIGH] 800–1,200+ `Graphics.fillRect` calls & per-frame GC churn.**  
   - `ShadowView.ts:20–70`: up to **300–600 `fillRect` calls** + `new Map()` + tuple allocations per frame.
   - `QuarryView.ts:21–33`: **133 `fillRect` calls** + `Array.from().sort()` every frame for the *static* noon stone ring (should be 1 baked texture with `.setAlpha()`).
   - Night camp + rain (`LakeScene.ts:3988–4507`): lantern (~180) + fire (~150) + kitchen halos (~120) + tent (~90) + rain (140) + sparkles/glints/rope = **800–1,200 rects/frame**, plus `Array.filter` allocations on 5 particle arrays every frame and `[...row]` char splitting in `drawCarCue` (`L3920`).
4. **[MEDIUM] 384 synchronous boot textures + 2.01 MB JS bundle.**  
   `createTextures()` bakes **384 `CanvasTexture`s synchronously at startup** (161 fish, 45 Pajkel, 31 dog, 29 Alex, 26 moments), growing to 417+ after visiting River (+22) and Quarry (+11) with zero unloading on travel. Noticeable cold-start jank on a Moto G / Galaxy A14. Vite bundle is **2,012 kB** minified (mostly full Phaser 4).

---

## 5. Verification of Prior 2026-11-25 Fixes & PWA Flow

- **`textures.ts` cache guard**: **Clean** (`addRaster` checks `exists()` first), minus redundant `new Uint8ClampedArray` copy (`L168`).
- **`AudioEngine.ts` running check + limiter + pause fade**: **Partial — 2 re-entrancy bugs.** `pause()` (`L101`) lacks `if (this.paused) return` and `resume()` (`L118`) lacks `if (!this.paused) return`. On Android, paired `visibilitychange` + `pagehide`/`pageshow` fires `resume()` twice, slamming `master.gain` to `0` for a 400 ms audible dropout!
- **`renderScale.ts` cap at 3**: **Clean**, except lazily created `pebbleDigits` (`LakeScene.ts:2802`) miss `sharpenTexts()`.
- **`remount()` / `loadGame` / `startNewGame`**: **Partial.** `remount()` (`L1592`) uses an unguarded `setTimeout(..., 0)` (double-trigger risk) and does **not** close `this.panel` or untracked overlays (`openCookCard`, `showNameOverlay`, plus `openBagPanel`'s `setInterval`).
- **PWA / Update flow**: Vite properly rewrites font URLs in `dist/index.html`. Cracks: `updateToast.ts:68` does not disable the button on tap (double-tap spawns duplicate reloads) and `L73` leaks a `window` `resize` listener on repeat `onNeedRefresh`; `package.json:19–22` still lists 4 unused `@fontsource/*` devDependencies.

---

## 6. Test Coverage Gaps

| Layer | Src Files | Test Files | Blind Spot |
|---|---:|---:|---|
| `src/core/` | 91 | 73 (+4 sim) | Strong. |
| `src/art/` | 40 | 27 | `characters.ts`, `fishSprites.ts`, `carArt.ts`, `mapArt.ts` untested. |
| `src/scenes/` | 20 | 20 | **14 of 20 tests cover only `behaviour.ts`.** **0 tests** for `LakeScene.ts` (4,972 L), `MomentsView`, `StoryView`, `SpinView`, `LineFightView`, `CatchBarView`, `BottomBar`, `QuarryView`, `ShadowView`. |
| `src/ui/` | **26** | **0** | **0% test coverage.** Directly shipped the 3 Slice 40 Bag/Shop bugs and hardcoded `Pajkel` strings. |
| `src/audio/` | **5** | **0** | **0% test coverage.** Allowed the double-`resume()` dropout bug and 50-node idle drain. |
| Root `src/*.ts` | 10 | 1 | `main.ts`, `errorLog.ts`, `webglRecovery.ts`, `font.ts` untested. |

---

## 7. What Hurts First: Capacitor Android & Polish i18n

### Capacitor Android (M3 blockers, in breakage order)
1. **Hardware Back button**: Zero `backButton` / `Escape` listeners — Back immediately exits the app while a modal is open.
2. **Android 15/16 Edge-to-Edge Safe Areas**: `index.html:5` sets `viewport-fit=cover`, but only `updateToast.ts` reads `env(safe-area-inset-*)`. Status bar/notch overlaps Clock/Coins (`y=8`) and gesture nav bar overlaps `BottomBar` (`y=600–640`).
3. **Service Worker poisoning APK updates**: `updateToast.ts:59` registers Workbox SW in all `PROD` builds; Capacitor's `https://localhost` will cache stale JS across Google Play updates unless explicitly disabled via `Capacitor.isNativePlatform()`.
4. **`localStorage` eviction + audio `setTimeout` throttling + WebView clipboard**: Needs `@capacitor/preferences` save mirror, `@capacitor/app` `appStateChange` immediate suspend (no 20 ms `setTimeout`), and `@capacitor/clipboard` for export/diagnostics.

### Polish Localization (~1% ready today)
- `src/i18n/en.ts` has only **30 keys**. Only **11 files** import it; **~2,535 hardcoded English strings** remain across `src/ui` (~588), `src/scenes` (~1,271), and `src/core/data` (~676).
- English-only grammar builders (`en.ts:41` `article()`, `cooking.ts:108` `dishName()`, `quests.ts`, `weekly.ts`) cannot handle Polish grammatical cases (`Złap 1 płotkę / 2 płotki / 5 płotek`, `Wędzony węgorz z jałowcem`).
- `BottomBar.ts:19` hardcodes exact pixel widths (`[98, 52, 98, 54, 34]`) and `logPanel.ts:330` already shrinks 4 English tabs to `18 px` — longer Polish words (`Sklep`, `Torba`, `Przepisy`, `Skamieniałości`) will clip immediately.
