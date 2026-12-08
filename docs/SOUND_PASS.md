# Sound pass (slice 52, 2026-12-08)

Engineering pass only: nothing here was heard on a real phone. The numbers come from an offline render in headless Edge.

## 1. Inventory: which event makes which sound

Effects (`src/audio/sfx.ts`, played through `sound.play(name)`; volume and mute apply): cast, plop, nibble, bite, hook, reel (clicks while holding), slack (escape, slip), catch / fanfare / trophy / medal (the catch jingles via `catchJingle`), coin (sell, buy, claim, bundle done, glasshouse sales), tap (every button, via `woodButton`), boof / sleepyBoof / howl / drum (Bestia, the weather dance), quack / chirp / sparkle / clink / bubbles / plop (lake moments, story), thunk (car door, Bestia's door), creak (ferry rope, spinning), sizzle / dinner (kitchen), hoe / water / harvest / buzz / bubble (glasshouse).
Ambient layers (`src/audio/ambient.ts`): water, birds, frogs, crickets, drone (Pale One), rain, wind, fire, current (river), drip (quarry), hum (Ironjaw noon).

Events that had NO sound and now have one (8 new effects):

| event | new sound | where |
|---|---|---|
| car drives off (map, "Drive there") | `drive` after a `thunk` door (was a dog `boof`); `thunk` again on arrival | `LakeScene.startTravel`, arrival handoff |
| Line fight: a surge is telegraphed (the splash) | `splash` (soft) | `LakeScene.updateSound` |
| the line snaps | `snap` (was `slack`) | `fishLost` with `snapped` |
| a story chapter / bottle note / story card opens | `page` | `ui/bottleCard.ts` |
| glasshouse: sowing seeds | `plant` (was `tap`) | `GlasshouseScene.effects` |
| the weather dance turns the weather | `gust` | `LakeScene.applyDanceWeather` |
| "Quest done!" banner | `quest` | quest cue in `LakeScene` |
| fossil found | `dig`, then the old `trophy` / `coin` 0.42 s later | `openFossilCard` |

Checked and already covered: coin sell and shop buy (`coin`), quest and weekly claim (`coin`), bundle complete (`coin`, and `fanfare` for the road), glasshouse hoe / water / harvest / buy / tank / fly box, dance drum and howl, Christmas door (`sparkle` + `clink`). There is no chest or treasure in the game. Quarry drip: a scheduled call on the `drip` layer, gated on that layer's gain (0.75 sunny, 1 rain), so it does play; I could not listen to it. Still silent by design: nap and sleep fades, the day change.

## 2. Loudness balance

Tool: `node scripts/measure-sfx.mjs http://127.0.0.1:4190` (add `trim` to measure with the trims on) while `npx vite --port 4190` runs. It opens `dev/sfx-loudness.html` in headless Edge, renders every effect 5 times in an `OfflineAudioContext` (44.1 kHz, bus gain 1, so before the bus volume, master 0.8 and the limiter) and takes the median. "Loudest 100 ms" is the RMS of the loudest 100 ms window (what a click and a jingle are compared by); RMS is over the audible stretch (above -60 dBFS). Pure maths in `src/core/loudness.ts` (tested), plan and trims in `src/core/data/sfxMix.ts`.

Families and targets (relative to the reference, the median loudest-100 ms of the event, creature and world sounds): ui -4 dB, event / creature / world 0, detail (small background flavour: quack, chirp, buzz, creak) -6, jingle +3. An effect more than 2 dB from its target gets a trim that lands it on the target, kept to -8..+6 dB. The trim is a gain in front of the sfx bus (`playSfx`), so the Sounds volume and mute still rule.

Before / after (trims applied):

Reference before: -24.6 dBFS, after: -24.6 dBFS

| sound | family | length ms | peak before | RMS before | loudest 100 ms before | delta to family target before | trim dB | peak after | RMS after | loudest 100 ms after | delta after |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cast | event | 334 | -18.0 | -35.2 | -32.5 | -7.9 | 6 | -11.4 | -29.7 | -26.9 | -2.2 |
| plop | event | 116 | -7.2 | -20.8 | -20.1 | +4.5 | -4.5 | -11.8 | -25.0 | -24.7 | -0.1 |
| nibble | ui | 35 | -16.5 | -29.7 | -29.7 | -1.1 | 0 | -16.5 | -29.7 | -29.7 | -1.0 |
| bite | event | 236 | -7.9 | -24.0 | -21.8 | +2.8 | -3 | -10.9 | -26.8 | -24.8 | -0.2 |
| hook | event | 109 | -3.6 | -19.8 | -19.4 | +5.2 | -5 | -8.3 | -24.4 | -24.4 | +0.3 |
| reel | ui | 20 | -21.7 | -34.5 | -34.5 | -5.8 | 6 | -13.9 | -29.1 | -29.1 | -0.4 |
| slack | event | 358 | -11.6 | -26.3 | -21.0 | +3.7 | -3.5 | -15.3 | -29.5 | -24.5 | +0.1 |
| catch | jingle | 621 | -9.1 | -25.1 | -20.1 | +1.5 | 0 | -9.1 | -25.1 | -20.1 | +1.5 |
| fanfare | jingle | 1365 | -5.8 | -25.5 | -18.0 | +3.7 | -3.5 | -9.3 | -28.9 | -21.5 | +0.2 |
| coin | jingle | 323 | -11.2 | -25.8 | -21.0 | +0.6 | 0 | -11.2 | -25.8 | -21.0 | +0.6 |
| tap | ui | 49 | -13.5 | -27.3 | -27.3 | +1.3 | 0 | -13.4 | -27.3 | -27.3 | +1.3 |
| boof | creature | 123 | -8.4 | -22.5 | -21.6 | +3.0 | -3 | -11.7 | -25.5 | -24.7 | -0.1 |
| quack | detail | 251 | -20.3 | -37.4 | -35.5 | -4.9 | 5 | -15.5 | -32.6 | -30.5 | +0.1 |
| chirp | detail | 174 | -23.2 | -36.7 | -37.3 | -6.7 | 6 | -17.2 | -30.8 | -31.3 | -0.6 |
| sparkle | jingle | 605 | -15.8 | -29.1 | -24.9 | -3.3 | 3.5 | -12.3 | -25.8 | -21.4 | +0.2 |
| clink | jingle | 254 | -14.0 | -31.2 | -28.0 | -6.4 | 6 | -8.2 | -25.5 | -22.0 | -0.4 |
| bubbles | event | 456 | -14.0 | -29.7 | -26.8 | -2.2 | 2 | -12.0 | -27.7 | -24.8 | -0.2 |
| thunk | world | 119 | -8.1 | -20.9 | -20.1 | +4.5 | -4.5 | -12.2 | -24.7 | -24.4 | +0.3 |
| sleepyBoof | creature | 222 | -16.1 | -29.6 | -26.2 | -1.6 | 0 | -16.1 | -29.5 | -26.2 | -1.6 |
| trophy | jingle | 2055 | -2.0 | -23.8 | -13.7 | +8.0 | -8 | -10.0 | -31.4 | -21.7 | -0.0 |
| medal | jingle | 995 | -9.0 | -25.0 | -17.6 | +4.0 | -4 | -12.7 | -28.7 | -21.6 | +0.0 |
| creak | detail | 1395 | -23.4 | -37.5 | -30.7 | -0.1 | 0 | -23.2 | -37.5 | -30.7 | -0.1 |
| sizzle | world | 838 | -16.8 | -35.6 | -28.3 | -3.7 | 3.5 | -12.7 | -32.1 | -24.5 | +0.1 |
| dinner | jingle | 512 | -10.6 | -27.2 | -21.6 | +0.0 | 0 | -10.6 | -27.2 | -21.6 | +0.0 |
| howl | creature | 1042 | -14.0 | -28.5 | -21.9 | +2.7 | -2.5 | -16.5 | -30.9 | -24.4 | +0.2 |
| drum | world | 143 | -10.2 | -22.6 | -21.1 | +3.5 | -3.5 | -13.4 | -25.7 | -24.6 | +0.1 |
| hoe | world | 123 | -12.5 | -25.5 | -24.6 | +0.0 | 0 | -12.5 | -25.6 | -24.6 | +0.0 |
| water | world | 546 | -20.9 | -36.9 | -32.7 | -8.1 | 6 | -15.1 | -30.9 | -26.6 | -2.0 |
| harvest | jingle | 534 | -12.8 | -28.4 | -23.5 | -1.9 | 0 | -12.8 | -28.4 | -23.5 | -1.9 |
| buzz | detail | 410 | -24.9 | -40.1 | -38.1 | -7.5 | 6 | -19.1 | -34.2 | -32.2 | -1.5 |
| bubble | ui | 311 | -20.1 | -34.6 | -32.7 | -4.1 | 4 | -16.0 | -30.6 | -28.7 | -0.1 |
| drive | world | 1114 | -19.9 | -35.3 | -27.9 | -3.3 | 3.5 | -16.7 | -32.3 | -24.9 | -0.3 |
| page | ui | 179 | -18.3 | -36.5 | -34.5 | -5.9 | 6 | -12.8 | -31.2 | -28.9 | -0.2 |
| plant | ui | 164 | -14.1 | -30.1 | -27.9 | +0.7 | 0 | -14.1 | -30.1 | -27.9 | +0.7 |
| snap | event | 219 | -9.6 | -27.6 | -24.2 | +0.4 | 0 | -9.4 | -27.5 | -24.1 | +0.5 |
| splash | event | 170 | -14.6 | -30.5 | -28.1 | -3.5 | 3.5 | -11.1 | -27.3 | -24.5 | +0.1 |
| gust | world | 1194 | -19.8 | -35.1 | -29.6 | -5.0 | 5 | -14.9 | -30.3 | -24.6 | +0.0 |
| quest | jingle | 572 | -11.1 | -26.9 | -21.6 | +0.0 | 0 | -11.1 | -26.9 | -21.6 | +0.0 |
| dig | world | 680 | -18.9 | -37.5 | -31.3 | -6.7 | 6 | -12.9 | -31.8 | -25.3 | -0.7 |
| ambient | level sum | undefined | peak dBFS | RMS dBFS |  | undefined | undefined | peak dBFS | RMS dBFS |  | undefined |
| water alone (gain 1) | 0.28 | undefined | -19.7 | -33.3 |  | undefined | undefined | -19.6 | -33.2 |  | undefined |
| crickets alone (gain 1) | 0.05 | undefined | -26.2 | -40.2 |  | undefined | undefined | -26.2 | -40.2 |  | undefined |
| drone alone (gain 1) | 0.50 | undefined | -1.7 | -13.2 |  | undefined | undefined | -1.9 | -13.2 |  | undefined |
| rain alone (gain 1) | 0.40 | undefined | -9.5 | -21.9 |  | undefined | undefined | -8.7 | -21.8 |  | undefined |
| wind alone (gain 1) | 0.36 | undefined | -22.0 | -35.2 |  | undefined | undefined | -22.5 | -35.3 |  | undefined |
| fire alone (gain 1) | 0.42 | undefined | -25.2 | -39.1 |  | undefined | undefined | -25.6 | -39.2 |  | undefined |
| current alone (gain 1) | 0.40 | undefined | -18.7 | -31.9 |  | undefined | undefined | -19.2 | -31.9 |  | undefined |
| hum alone (gain 1) | 0.14 | undefined | -12.6 | -22.6 |  | undefined | undefined | -12.6 | -22.6 |  | undefined |
| worst real mix: rain, 20:30, river, fire (uncapped) | 1.65 | undefined | -7.1 | -19.7 |  | undefined | undefined | -8.0 | -19.7 |  | undefined |
| every layer at gain 1, no cap | 4.02 | undefined | 1.1 | -11.6 |  | undefined | undefined | 1.1 | -11.6 |  | undefined |
| every layer at gain 1, through the cap | 1.70 | undefined | -6.4 | -19.1 |  | undefined | undefined | -6.3 | -19.1 |  | undefined |
| worst real mix while driving (ducked) | 0.49 | undefined | -18.2 | -30.0 |  | undefined | undefined | -17.7 | -30.1 |  | undefined |

Result: every sound is within 2 dB of its family target after the trims, except `cast` (-2.2, held by the +6 dB limit; it is a soft whoosh, louder on a full charge, and the meter uses charge 0.6). Peaks: `trophy` was at -2 dBFS and is now -10; `hook` -3 to -8. Trims (dB): cast +6, plop -4.5, bite -3, hook -5, slack -3.5, bubbles +2, splash +3.5, reel +6, bubble +4, page +5.5, boof -3, howl -2.5, quack +5, chirp +6, buzz +6, thunk -4.5, sizzle +3.5, drum -3.5, water +6, drive +3, gust +5, dig +6, fanfare -3.5, trophy -8, medal -4, sparkle +3.5, clink +6. RMS is only a proxy for loudness: thin high sounds (chirp, clink, buzz) are boosted by it but may still read quiet or sharp by ear; that needs listening.

## 3. Ambient headroom, ducking, hidden tab

The bed's target gains moved from `Sound.mix` into pure `src/core/ambientBed.ts` (`bedGains`, `finishBed`) so they can be swept: `ambientBed.test.ts` runs every clock minute (10-minute steps) x weather x place x fire x eerie level x noon window x uncanny moment.

- The worst real mix (rain, 20:30, river, campfire) sums `gain x level` to 1.65 and measures about -7 dBFS peak offline: no clipping. All layers at gain 1 (the board's solo of everything) sums 4.2 and peaks at +2 dBFS (clips). New `AMBIENT_SUM_CAP` 1.7 leaves every real mix untouched and scales a solo-everything mix to about -9.6 dBFS.
- Measured per layer alone at gain 1 (continuous layers only, before the ambience bus):

  | ambient | level sum | peak dBFS | RMS dBFS |
  |---|---|---|---|
  | water alone (gain 1) | 0.28 | -19.6 | -33.2 |
  | crickets alone (gain 1) | 0.05 | -26.2 | -40.2 |
  | drone alone (gain 1) | 0.50 | -1.9 | -13.2 |
  | rain alone (gain 1) | 0.40 | -8.7 | -21.8 |
  | wind alone (gain 1) | 0.36 | -22.5 | -35.3 |
  | fire alone (gain 1) | 0.42 | -25.6 | -39.2 |
  | current alone (gain 1) | 0.40 | -19.2 | -31.9 |
  | hum alone (gain 1) | 0.14 | -12.6 | -22.6 |

- Outlier layers: `hum` (Ironjaw noon, "levels are a guess") was RMS -14.9 dBFS, louder than everything else; level 0.34 to 0.14 (now -22.6, like the rain). `drone` (the Pale One's dread) is RMS -13.2 / peak -1.9 at gain 1, about 12 dB above the effects' loudest windows (-25); it was heard by its author, so I left it, but it is the first thing to turn down if the Pale One's night feels loud (`AMBIENT_LEVEL.drone`).
- Travel: the ambience used to carry on at full level while the screen went dark. Now `sound.setTravel(true)` when the car drives off ducks the whole bed to 0.3 (the usual 1.2 s crossfade); the new scene's start ends it. The sound board has a "Travel" switch.
- Hidden tab (already existed, checked): `AudioEngine` ramps the master to 0 in 15 ms, suspends the context, resumes with a 0.4 s fade-in; sfx are dropped (not queued) while paused and the scheduled bird/frog calls only fire while the context runs. No gap found.

## 4. Sound board (`?debug=sounds`)

Lists every name in `SFX_NAMES`, so the 8 new effects are on it automatically; added a Travel section (drive-duck switch, "car: door + drive" button).

## 5. Weak spots

Nothing was heard on a phone or speakers. The new sounds are synthesised guesses in the existing style. The trims flatten RMS, not perceived loudness. The scheduled ambient calls (birds, frogs, drops, crackle, drip) are not in the ambient measurement. Only the surge `splash` plays; the sideways-cut telegraph has no sound.
