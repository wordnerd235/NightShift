# Progress

## Done
- [x] 1. Design and progress documents
- [x] 2. Area around the reactor at final visual quality
- [x] 3. Process model, 24 tests, complete playable run
- [x] 4. Flare ending
- [x] 5. Rest of unit, three causes, three endings, sound, incident report
- [x] 6. Polish: review passes, benchmark mode, static build in `docs/`

## Checked, and how
| What | How | Result |
|---|---|---|
| Every cause and every ending | `npm test`, headless model | 24 pass |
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

## Not checked
- **No GPU was available.** Every screenshot came from software rendering. The picture should match, but
  **no frame rate has been measured on real hardware**, and driver-specific faults cannot be ruled out.
  Press **Test this computer** in the menu on the target laptop first.
- **Nobody has listened to the sound.** Levels were measured, character was not judged.
- Firefox and Safari were not tried.

## Known limits
- A player who already knows the unit can finish in three to seven minutes. An untouched run takes about ten to eleven.
- The control room speaks in captions with a synthesised radio murmur, not real words.
- Flame edges use a dither pattern that changes every frame. It shows as dots in a still image.
- The process model is lumped and tuned for a playable, credible story. It is not for design use.

## Next, if work continues
1. Read the benchmark from the RTX 4060 and tune the High preset (fog steps, lamps, flare steps).
2. Listen on speakers and headphones, then rebalance.

## Windows startup crash (reported by the player)

The page said "This game needs WebGL 2" and could not be reloaded. Likely cause: shader compiling at startup blocked Chrome's graphics process until it was killed. See DESIGN.md, "Starting up without hanging the browser".

- Measured with the real Direct3D shader compiler (Windows ANGLE under Wine): 42 of 42 programs link on Low and High.
- `node tools/start.mjs` tests background compiling, a lost context, no WebGL, an unfinished start and blocked storage.
- Not checked: the fix on a real Windows computer with a real GPU.
