# NIGHT SHIFT - design decisions

First-person browser game. You are the field operator on a batch reactor unit at 2 a.m. in a
thunderstorm. Cooling to the reactor jacket is failing. Read the real gauges, work out why the
board disagrees with the field (or why it does not), then restore cooling or shut the unit down.

The plant is fictional. Chemicals are unnamed on purpose ("reagent B", "the solvent").

## 1. Hardware target

| Item | Decision | Why |
|---|---|---|
| Reference machine | RTX 4060 Laptop 8 GB, i9 24-core, 32 GB, 16" 2560x1600 240 Hz | The user's laptop |
| Budget | 60 fps at 1920x1080 on **High** | Stated target |
| Render scale | Internal height is capped (1080 lines on High) and upscaled; "Native" is a separate choice | 2560x1600 is 2x the pixels of 1080p |
| Adaptive scale | If frame time stays above budget, internal resolution steps down, never below 60 % | Development was done without the target GPU, so the game has to protect itself |
| Hybrid graphics | Ask for the high-performance GPU, read back the renderer name, warn if it is Intel or software | Windows often hands a browser the integrated GPU |
| API | WebGL2 through ANGLE/D3D11, max 16 fragment samplers | Works on GitHub Pages in every browser; WebGPU is not needed for this look |

## 2. Fiction and safety logic

**Unit 200, batch reactor R-201.** Semi-batch: solvent and reagent A are in the vessel, reagent B
is fed slowly. The reaction is exothermic. A jacket on the vessel removes heat with cooling water.

### Tag list (single source of truth: `src/config.js`)

| Tag | What | Fails to |
|---|---|---|
| R-201 / M-201 | Batch reactor / agitator | - |
| TT-201, TIC-201, TV-201 | **BPCS** reactor temperature loop. TV-201 throttles cooling water to the jacket | TV-201 fails **open** (air to close) |
| TG-201 | Local dial thermometer in its **own** thermowell | - |
| TT-202 A/B/C, TSHH-202 | **SIS** high-high temperature trip, 2oo3, 110 C | De-energize to trip |
| PT-203 A/B/C, PSHH-203 | **SIS** high-high pressure trip, 2oo3, 8.3 barg | De-energize to trip |
| PG-203 | Local pressure gauge on the reactor | - |
| PSV-204 | Relief valve, set 10.0 barg (MAWP), to flare header | - |
| P-205 A/B, PG-205 A/B | Jacket cooling water pumps, local discharge gauges | - |
| FG-205 | Local cooling water flow indicator | - |
| HV-206 | Manual globe bypass around TV-201 | - |
| TG-207 | Jacket return temperature | - |
| V-210, P-210, FV-211 | Reagent B feed drum, feed pump, BPCS feed valve | FV-211 fails **closed** |
| XV-210 | SIS feed isolation valve | Fails **closed** |
| XV-250 | SIS depressuring valve to flare | Fails **open** |
| V-250 / FL-250 | Flare knock-out drum / elevated flare | - |
| HS-200 A/B/C | Emergency shutdown buttons: control room / grade / reactor deck | - |

BPCS and SIS share no transmitters, no logic solver and no final elements. The one common item is
cooling water itself, a utility.

### Why has the automatic trip not acted?

Two independent reasons, both ordinary:

1. **TSHH-202 is in an approved, time-limited override.** At 21:40 one SIS input card failed its
   diagnostics. TT-202 A/B/C and the control-room button HS-200A land on that card. A failed input
   normally trips the unit. With a partly reacted batch in the vessel, the shift followed the bypass
   procedure instead: duty process safety engineer consulted, 8-hour permit, reduced feed rate, and a
   **compensating measure**: a field operator in attendance who reads TG-201 and can press
   HS-200B/C, which are hard-wired to the trip relays and do not use the failed card. The spare card
   is on its way. *You are the high-temperature trip tonight.* That is the premise of the game.
2. **PSHH-203 is healthy and will act, but pressure lags temperature.** It was sized for a blocked
   outlet, not for a runaway. If nobody acts, it trips the unit exactly as designed, after the
   reaction is already past what the vent can remove. It acts correctly, too late.

PSV-204 was sized for the fire case and for a runaway *caught at TSHH-202*. Past that, relief flow is
two-phase and the valve cannot keep up. The incident report says so.

### Causes (random each run)

| Cause | Board sees | Field sees | Best fix |
|---|---|---|---|
| **TV-201 seized** nearly closed | TI-201 rising, controller output 100 % | Stem indicator near closed, discharge pressure high, flow low | Open bypass HV-206 |
| **P-205A tripped** | TI-201 rising, output 100 %, run status stale (lost with the same power dip) | Pump silent, PG-205A at zero, valve wide open | Start P-205B (selector was left in OFF after a seal job), open its discharge valve |
| **TT-201 reads low** | TI-201 normal and flat, controller has *closed in* the cooling valve | TG-201 20 C higher than the board and climbing; stem matches the output | Report the local reading; board goes to manual and opens TV-201. Bypass also works |

Traps that follow from the physics, not from scripts: P-205A restarts and trips again on overload;
opening the bypass with no pump running does nothing; opening the valve by air failure does not free
a seized stem.

## 3. Process model

`src/sim/process.js`, pure JavaScript, no DOM, fixed step. Lumped energy balance:

    M cp dT/dt = Q_rxn + Q_decomp + Q_agitator - UA(F_cw) (T - T_jacket) - Q_feed - Q_vent

- `Q_rxn` and `Q_decomp` are Arrhenius: exponential in T. `Q_decomp` is the secondary reaction that
  makes the runaway independent of the feed.
- `UA` depends on cooling flow through a film coefficient in series with the wall (flow^0.8).
- Pressure is solvent vapour pressure (Clausius-Clapeyron) plus nitrogen pad plus decomposition gas.
- Venting removes heat by boiling solvent. This is why depressuring works when the jacket no longer can.
- **Point of no return** is computed, not declared: the model copies its own state, applies full
  cooling (or ESD) and integrates forward. If the copy still runs away, that option is gone.
  There are two: one for cooling and a later one for the ESD.
- Process time runs 6x faster than the player's clock, so vessel size, duty and UA are realistic
  values and a run still takes about ten minutes. All clocks in the game show plant time.

An ESD also opens the blowdown valves of the rest of Unit 200, because one batch reactor would not make a
flare that lights a storm. Flame length follows heat release to the power 0.478, the correlation used in flare design
practice, so the light grows and fades with the real flow. The flare arrives a few seconds after the button:
the gas has to run down the header.

Ending 1 needs falling temperature, restored flow and a last look at TG-201 (or a wait), so the player confirms
it in the field. Endings are outcomes of the state, never of a timer.

## 4. Rendering

Forward HDR renderer on `THREE.WebGLRenderer`, with one hand-written PBR "uber" shader.

| Choice | Why |
|---|---|
| Forward + 4x MSAA, not deferred | Scene is thin pipes, grating and handrail. Aliasing would ruin it |
| Own light loop, 16+ lamps with early-out | three.js binds one sampler per shadow map; D3D11 allows 16 in total |
| Static shadow atlas | Lamps do not move and nothing they light moves, so shadows are drawn once. Only the flashlight and lightning redraw |
| One texture array for all materials | Everything static merges into a few draw calls per area |
| Textures generated on the GPU at load | No downloads. Each material has its own generator (spangle, trowel, orange peel, dents, spall...) so nothing shares a noise look |
| Top-down rain depth map | One map drives wetness, puddles, rain culling, splash height and sky occlusion, so "under cover" is consistent everywhere |
| Planar reflection for grade | Puddles carry this look. Screen-space reflection loses the lamps as soon as they leave the frame |
| Half-res ray-marched fog using the lamp shadow atlas | Real light shafts through grating and pipe rack |
| Filmic curve with split-tone grade | Sodium stays orange, shadows stay cold, blacks stay readable |

**Palette rule:** sodium (about 2000 K) is the key, storm sky is a very dark blue-green fill, lightning
is the only truly cold bright source, flare is the only source that lights everything. Greenish
fluorescent is allowed in the shelter only.

Lamp shadows skip anything within 0.55 m of the bulb. A real lamp is not a point, so near objects cast no hard
shadow. A depth-only pass runs first, so the heavy surface shader runs about once per pixel.

## 5. Interface

HUD is a dot, an interaction prompt and radio captions. Values are read from dials in the world (hold
right mouse to lean in). Tab opens a paper round sheet with readings the player chose to write down,
next to what the board said, because comparing the two is the puzzle.

### Help for people who do not know chemical plants

- **Briefing.** The control room explains the reactor, the hazard, the switched-off trip and the player's two jobs. The process is on hold until it ends, so listening costs nothing. After the first time it is two sentences.
- **Task line** (`src/sim/guide.js`). It uses only what the player has read or been told, and the first steps are the same for every cause, so it does not give the answer away. It sends the player to the shutdown button at 110 C if no water is moving. It can be turned off.
- **P&ID** (`src/game/pid.js`). On the desk and on key P. Every symbol has a note: what it is, what is normal, where it stands, how to use it. The process waits while it is open.
- **Voices.** Recorded, not synthesised in the browser, so everyone hears the same thing. The radio band, the grit and the key clicks are added live, and the plant noise ducks while someone talks. Answering cuts the other voice off.
- **Words.** On the radio, in the readings and in the report a tag number comes with what the thing is.

### Boundary

`src/game/zone.js` keeps the player on the unit. The rest is scenery. The road to the muster gate opens when the evacuation is called.

## 6. Structure

    src/config.js        every constant, commented
    src/sim/             process model, causes, board operator logic (runs headless)
    src/render/          renderer, shaders, textures, shadows, sky, rain, steam, flare
    src/world/           geometry kit and plant layout
    src/game/            player, interaction, radio, audio, report
    test/                node --test: every cause, every ending
    tools/               screenshot and play-through scripts
    docs/                built static site (GitHub Pages: branch, /docs)

Built output is committed in `docs/`, so GitHub Pages can serve it with no CI setup.

## Direct3D: starting up and staying up on Windows

On Windows the browser translates every shader to Direct3D 11. Three things follow from that.

- **Shadow lookups use `SHTEX` (`textureGrad` with zero gradients), never `textureLod`.** ANGLE turns `textureLod` on a shadow sampler into `SampleCmp`, a gradient instruction. In vertex shaders it doesn't compile, so rain, splashes and steam failed and were recompiled every frame. In pixel shaders it forces every loop to unroll, which took the slowest shader to 14 s and left surfaces black. The program still reports that it linked, so the only sign is a console warning. `test/shaders.test.mjs` guards against it. The picture on Linux is identical either way.
- **Compile first, draw later.** `gfx.compileAll` starts every shader in the background and waits without blocking. `gfx.settle` waits for the graphics card between heavy steps.
- **Every failure has a way out** (`src/game/start.js`): a page blocked by the browser, no 3D, a lost graphics context or an error each show what to do, a Try again button, and where the last crash happened. After a crash or an unfinished start, the next start uses one quality level lower.
