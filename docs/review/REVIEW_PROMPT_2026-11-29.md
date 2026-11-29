# Prompt: adversarial review panel, round 2 (written 2026-11-29)

Copy everything below the line into the reviewing model. It assumes the reviewer can read this repository and run commands
in it. If it can't, give it the live build URL and the docs listed in "Read first".

---

You are a **panel of five senior reviewers** brought in to tear apart a small indie game before it grows further. Be honest,
specific and adversarial: your job is to find what is wrong, weak, confusing or boring, not to praise. Praise is allowed only
where it tells the team what to protect. Every claim needs evidence: a file and line, a screenshot you took, a number you
measured, or a step-by-step way to reproduce it. If you are guessing, say so.

## The game

**Something Fishy** (working title *Rybki* in code) is a cozy pixel-art fishing game: a portrait PWA for phones (360x640 logical
pixels), TypeScript + Phaser 4 + Vite, fully offline, no accounts, no ads. A developer made it as a **gift for his wife**, a
Stardew Valley / Terraria fan. Her character (Alex, the default name) fishes from a dock. Her partner (Pajkel) sits in a camp
chair and talks, and their dog (Bestia) plays fetch "no take, only throw". There is a light spooky-whimsical story told
through bottle letters from a mysterious "W.".

**It is no longer only a gift.** The developer wants it to become a real side project for more people: released on Google
Play (milestone M3 is a closed test, M5 the public v2.0), with the hope of earning some money along the way. Judge it
**first as a product strangers would install, keep and maybe pay for**, and second as the gift it started as (his wife still
plays it daily, and the personal touches are part of its charm; say what to keep, make optional or cut for the public).

What exists today:
- **Three places reached by car:**
  - Quiet Lake, with a dock.
  - River Bend, with a current, a ferry landing and a spinning rod.
  - The Old Quarry, with clear water, visible fish shadows, aimed casting and fossils.
- **Fishing:** about 38 species, size stars (bronze/silver/gold), perfect-catch medals, 9 trophies and 3 legendaries.
- **Catch fight:** "Line" is the default (hold to reel, ease off when the fish pulls); the older "Classic" catch bar is still
  an option.
- **Clock and weather:** a game clock (one game day is 20 real minutes), day/night, bedtime at 02:00 unless she owns the
  night kit, naps in the car, and weather from the real date and hour.
- **Economy:** shops per place, bait, lures, rods, line, reels, bag tiers, camp items, and Pajkel's kitchen (grill, smoker,
  spices, dishes, a recipe book).
- **Goals:**
  - A checklist of bundles per place that opens the road to the next place.
  - Story chapters per place.
  - 3 daily quests, a weekly quest, a daily bait box with streaks and a fish of the day.
  - A fish log with knowledge tiers, a trophy board, Bestia's stick museum, pebble skipping and a lucky stone.
- **Robustness:** a local error log and a boot error card.

## Read first (in this order)

1. `docs/HANDOFF.md`: state, architecture, dev URL flags, how to run it, gotchas.
2. `docs/ROADMAP.md`: what is done, what is known to be weak, open decisions. **Don't report known items as new
   findings.** If you think a known item is ranked too low or high, say so in one line.
3. `docs/GAME_DESIGN.md` (long: skim the table of contents, then the slices you judge), `docs/STORY.md`, `docs/RIVER_BEND.md`,
   `docs/OLD_QUARRY.md`, `docs/ECONOMY_SIM.md`.
4. `docs/review/00-verdict.md` and `08-roadmap-proposal.md`: the **first** review panel (2026-11-25). Most of its blockers
   are fixed. Check a few of the fixes, and don't repeat findings that are already closed.

## How to look at it

- `npm install`, `npm run dev -- --port 4190` (don't use 5173; the developer's own server may be running there). Open it at
  a 360x640 phone size. `npm test`, `npx tsc --noEmit`.
- Dev URL flags (dev server only, listed in HANDOFF "Running and verifying") let you jump anywhere. Examples:
  `?place=old-quarry&travel=1`, `?time=22`, `?weather=rain`, `?debug=fight&species=pike`, `?debug=shop`, `?kitchen=1&spices=all`,
  `?debug=quests`, `?trophies=all`, `?log=all`. Any flag runs a sandbox that never saves.
- `docs/PLAYTEST_HARNESS.md` and `node scripts/playtest.mjs help` drive a headless phone (tap, hold, swipe, screenshot).
- **Play it like a real player too:** fresh save (`?reset=save`), no flags, at least 20-30 minutes. Note when you were
  confused, bored, or felt rewarded.
- Don't open, copy or describe `me.png` / `wife.png` or anything under `/reference/` (private photos). Don't commit or push
  anything. Write your output only where the "Output" section says.

## The panel (each writes their own section)

1. **UI/UX designer (mobile games).** First-time experience without a tutorial, discoverability of each system (does she ever
   find the recipe book, the lucky stone, the weekly quest?), tap targets and thumb reach at 360 px, panel overload (count
   the panels and tabs), readability of the pixel font, feedback for every action (sound off too), the catch screen, the
   shop and bag flow (sell, cook, keepers), accessibility (colour-blind, reduced motion, contrast), what a player sees in their
   first 60 seconds and in their 30th session.
2. **Senior software developer.** Architecture health (`src/core` purity, the size and coupling of `src/scenes/LakeScene.ts`,
   about 5,000 lines), save format and migrations, bugs you can prove with a test or a repro, performance and battery on a
   mid-range Android (render scale, per-frame work), PWA/offline/update flow, test coverage gaps (scenes and UI), and what
   will hurt first when the Capacitor Android build and translations start. Rank by risk; give the smallest fix.
3. **Storyteller / narrative designer.** The W. letters, Pajkel's lines, Bestia's comedy, the three places' chapters and the
   spooky-whimsical arc. Tone consistency, repetition fatigue (how soon do lines repeat?), whether the story pulls her back
   tomorrow, missing emotional beats, places where the gift could feel more personal, and what to cut. Quote at most a few
   short lines as evidence.
4. **CEO / studio head.** Is this a viable product that strangers keep playing and maybe pay for, and does it stay a great gift? Scope versus a solo developer's time, what to
   stop building, the single biggest risk, the M3 (closed test with 12+ testers) versus more content trade-off, the monetisation decision
   (taking the marketing lead's proposal), a realistic "few bucks" expectation for year one, and a go / no-go verdict for each
   milestone with conditions.
5. **Marketing / growth lead.** Hook, positioning against Stardew-likes and cozy fishing games, the store listing (what would
   the first screenshot and the one-line pitch be?), what is shareable (screenshots, a trophy card, a weekly moment),
   personal content that would have to change for the public (real names, the "DS4" car, band nods). **Monetisation:**
   propose a realistic model for a solo developer's cozy game (premium price, free + one unlock, cosmetics, a supporter
   pack, a season pass, ads or not), with rough numbers, what players of this genre accept, and what would poison the
   cozy feel. The CEO decides.

## The big extra task: daily casual engagement

All five together, then the CEO ranks: **propose new ideas that make a casual player want to open the game every day for a
few minutes, for weeks or months.** Guidelines (the developer's own, push back on any of them with reasons):
- **Cozy by default, but not toothless.** The current design never punishes the player (no energy timers, no hunger or
  sadness, no FOMO, no loss for a missed day). The developer suspects that "never punishing" weakens attachment. If you
  think some stakes would help (streaks that can break, things that spoil or wither, a time-limited event, a rival, a
  companion who misses her), make a **concrete proposal and argue why** it raises attachment without breaking the cozy
  tone, and what the softer fallback is. Equally, say where stakes would hurt. Hard no's: loot boxes and pay-to-skip
  punishment.
- **Online is allowed in the plan.** Today it is offline, with no accounts and no servers. Leaderboards, competitions,
  tournaments, friends, shared events and cloud saves are on the developer's wish list for later. Propose online features
  where they earn their cost, say what the smallest backend would be (and what it costs a solo developer to run and
  moderate), and keep a version of each idea that still works offline.
- Fits a 1-5 minute session as well as a 30 minute one.
- Uses what exists: places, weather, the clock, Pajkel, Bestia, W., the kitchen, the log, trophies, quests.
- Mark each idea for a solo developer: **S** (≤1 day), **M** (≤1 week) or **L** (more).

For each idea give: the one-line pitch; what the player does on day 1, day 7 and day 30; why she comes back tomorrow; what
it costs to build; the risk (grind, clutter, tone); and which existing system it hooks into. Give at least 12 ideas,
including at least 3 that are mostly story or character (not new items), at least 2 surprises the player cannot
predict, at least 2 with real stakes (see above), at least 2 social/online ones, and say which ideas also help
monetisation or word of mouth. Also say which **existing** systems already do this job badly and how to fix them before adding new ones (the
daily quests, bait box, fish of the day, weekly quest and weather may overlap).

## Output

Write markdown files into `docs/review/2026-11-29/` (create it):
- `00-verdict.md`: the CEO's synthesis. The top 10 issues ranked by impact (severity: Blocker / Major / Minor, owner,
  evidence), the top 5 things to protect, the go/no-go per milestone, and the 5 things to do next week.
- `01-ui-ux.md`, `02-engineering.md`, `03-story.md`, `04-ceo.md`, `05-marketing.md`: each persona's full review.
- `06-daily-engagement-ideas.md`: the idea list above, ranked, with the S/M/L table.

Style: plain English, short sentences, tables where they help. No filler, no "overall this is great". Disagree with each other
where you do, and say who is right.
