# Progress

## Done
- [x] 1. Design and progress documents
- [x] 2. Area around the reactor at final visual quality
- [x] 3. Process model, headless tests, complete playable run
- [x] 4. Flare ending
- [x] 5. Rest of unit, three causes, three endings, sound, incident report
- [x] 6. Polish: review passes, benchmark mode, static build in `docs/`

## Checked, and how
| What | How | Result |
|---|---|---|
| Every cause and every ending | `npm test`, headless model | 35 pass, including the help line, the drawing and the boundary |
| Full shifts with real key and mouse input | `tools/play.mjs`: valve, pump, transmitter, shutdown from grade, shutdown from the deck, loss | See the table below |
| Static build under a sub-path, menu, HUD, pause and resume | `tools/ui.mjs` against `docs/` | Pass |
| Report prints on one A4 page | PDF from each ending | 1 page each |
| Sound present and not clipping | `tools/audio.mjs`, rendered offline | 15 situations, none silent, peak 0.96 or less |
| Look | Fixed cameras, four passes at milestone 4 and four at milestone 6 | Software rendering only |

### Playthroughs
| Plan | Ending |
|---|---|
| valve, pump, transmitter | Cooling restored |
| esd (HS-200B at grade), deck (HS-200C on the reactor deck) | Shutdown |
| loss (run to the muster gate) | Loss of containment |
| novice (hears the briefing, opens the P&ID, then only follows the task line) | Cooling restored |
| edge (runs at each side of the unit) | Stopped with a message |

## Round 2: player feedback
- See-through walls, floating parts and loose pipe ends: `node tools/audit.mjs --step 3` walks the playable area and lists them. It went from 18, 51 and 143 to none. The substation was missing a wall.
- Lamp shadows were read from the wrong part of the shadow map since milestone 2, which drew dark bands and odd shapes on walls and columns. Fixed and tested.
- The player stays inside the unit until the evacuation. Chain barriers show where it ends.
- Briefing, task line with marker, interactive P&ID, plain-language radio, readings and report.

## Round 3: player feedback
- The steel plate round the reactor had no floor. It has one now, and `test/footing.test.js` walks the deck to keep it that way.
- P-205A/B and P-210 are rebuilt as closed machines: scroll casing, bearing housing, full coupling guard, finned motor. A hand's width of shaft still shows, so a running pump can be told from a stopped one.
- `node tools/fit.mjs` replaces the old 5 cm contact test with an exact one (4 mm, triangle to triangle). It also lists ends that stop short, parts that run through each other, and places where the ground you see is not the ground you stand on. Loose groups went from 133 to none, falls from 16 to none.
- `node tools/look-over.mjs` takes evenly lit inspection photos. That is how the overlaps were found.

## Round 4: real radio voices
- Every radio line is spoken: the control room (Charon) and the player (Aoede), both Google Chirp 3 HD, the voices chosen for Playnes.
- All lines live in `src/sim/lines.js`. `node tools/voice.mjs` records what is missing. `test/lines.test.js` plays 240 random shifts and fails if anything said has no recording.
- Lines with live numbers are whole recorded sentences, one per value. A value outside the recorded range, or a voice file that did not load, falls back to the old murmur with the caption.
- Checked by transcribing the clips with an offline speech recogniser. Nobody has judged how they sound.

## Round 5: first real frame rates, and the flare

- Measured by the player on the target laptop (RTX 4060 Laptop, Edge, High, 2116x1080): 91 to 136 fps, worst 1 % at
  79 to 118 fps. Slowest view: flare from the road, 91 fps, 10.7 ms. Edge needed `edge://flags/#force-high-performance-gpu`.
- The flame slid up and down. Its scroll was running time times a rate that depended on flame length, and the length
  wobbled, so the error grew with time played. The rise is now added up frame by frame. `node tools/flame-motion.mjs 8`
  films it after 8 minutes: before, sliding down in 20 of 47 frames; now 0.
- The fire is carried along the wind and billows form at the tip and ride up. More samples through the flame on every
  quality level (High 64 to 96). That cost has not been measured on the RTX 4060 yet.

## Not checked
- **No GPU was available.** Every screenshot came from software rendering. The picture should match, but
  **no frame rate has been measured on real hardware**, and driver-specific faults cannot be ruled out.
  Press **Test this computer** in the menu on the target laptop first.
- **Nobody has listened to the sound.** Levels were measured, character was not judged.
- Firefox and Safari were not tried.

## Known limits
- A player who already knows the unit, or follows the task line quickly, can finish in three to seven minutes. An untouched run takes about ten to eleven.
- Flame edges use a dither pattern that changes every frame. It shows as dots in a still image.
- The process model is lumped and tuned for a playable, credible story. It is not for design use.

## Next, if work continues
1. Read the benchmark from the RTX 4060 and tune the High preset (fog steps, lamps, flare steps).
2. Listen on speakers and headphones, then rebalance.

## Windows crash (reported by the player, Edge, "Web page caused context loss and was blocked")

Cause found by running the game in Windows Chrome 140 (Direct3D 11) under Wine: see DESIGN.md, "Direct3D". A first fix, background compiling alone, was not enough.

- Earlier builds in that setup, High: nearly black picture, Direct3D errors every frame, 79 to 98 s of stalls. The context loss itself did not happen there.
- Current build: menu in about 9 s, no graphics errors, no compiling after the menu. Checked in play and in the shutdown and loss endings.
- `node tools/start.mjs` tests background compiling, a lost context, a blocked page, an unfinished start and blocked storage.
- Not checked: a real Windows computer with a real GPU, and Edge itself.
