# NIGHT SHIFT

A first-person browser game. It is 2 a.m. on Unit 200, there is a thunderstorm overhead, and the
cooling water to batch reactor R-201 is failing. You are the field operator. Read the real gauges,
compare them with what the control room sees, find the cause, then restore cooling or shut the unit
down. The cause changes from run to run and an untouched run lasts about ten minutes.

Everything you see is generated in code, and so is every sound except the radio voices. Those are recorded with Google Cloud Text-to-Speech (Chirp 3 HD) and included, so playing needs no key and contacts no other service.
The plant is fictional and the chemicals are unnamed on purpose.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm run dev        open the address it prints
    npm test           process model, causes and endings, headless
    npm run build      writes the static site to docs/

Use Chrome or Edge with hardware acceleration on. On a laptop with two graphics chips, check the line
in the menu that names the graphics chip: it shows what the browser is using. If it says Intel, open
`edge://flags/#force-high-performance-gpu` (or `chrome://flags/...`), choose Enabled and press Restart. The other way
is Windows Settings, System, Display, Graphics, your browser, High performance, then `edge://restart`. The NVIDIA
Control Panel alone does not do it: Windows overrides its choice.

## Put it on GitHub Pages

The built site is committed in `docs/`. In the repository: Settings, Pages, Deploy from a branch,
choose the branch and the `/docs` folder. After changing the code, run `npm run build` and commit `docs/`.

## Controls

| Key | Action |
|---|---|
| W A S D, mouse | Walk and look |
| Shift | Run |
| E | Use, or read a gauge. Hold for valves and the shutdown button |
| P | P&ID, the map of the unit. Also on the desk where you start. The clock stops while it is open |
| Space | Skip the opening briefing |
| Right mouse | Look closer |
| R, then a number | Radio |
| F | Flashlight |
| Tab | Your readings |
| Esc | Pause |

## New to chemical plants?

The control room explains the job when a shift starts, and the clock does not run while it talks. A line at the top
left says what to do next and a marker shows where. Turn both off with **Show what to do next** in the menu for a harder run.

## Check the frame rate

Press **Test this computer** in the menu (or open `?bench=1`). It measures nine fixed views and prints a table you can copy.
**The game was built on a machine without a graphics card, so no frame rate has been measured on real
hardware yet.** If it runs slowly, resolution drops by itself down to 60 %. After that, choose Medium or Low.

## URL parameters

| Parameter | Effect |
|---|---|
| `q=low\|medium\|high` | Quality |
| `res=1080` | Internal render height |
| `fps=1`, `fixedres=1` | Show frame rate, turn off adaptive resolution |
| `bench=1` | Benchmark |
| `cam=1`..`14` | Fixed camera. With `fl=38` (flare length, m), `flash=1`, `dawn=1`, `rain=0..1`, `light=1` |
| `cam=1&p=x,y,z&t=x,y,z&fov=60` | Free camera: position and target |
| `cause=valve\|pump\|transmitter` | Choose the cause |
| `state=esd\|flare\|psv\|loss\|dawn` | Jump to that process state |
| `T=115` | Start at a reactor temperature |
| `speed=3` | Process speed |
| `autostart=1` | Skip the menu |
| `nobrief=1` | Start without the briefing |

Example: `?state=flare` goes straight to the shutdown ending.

## Test tools

These need Playwright with Chromium.

| Script | What it does |
|---|---|
| `tools/shots.mjs` | Screenshots from fixed cameras |
| `tools/cine.mjs` | Frames from the ending sequences |
| `tools/play.mjs` | Plays full shifts with real key and mouse events and checks ending, report and console |
| `tools/ui.mjs` | Serves `docs/` under a sub-path like GitHub Pages and checks menu, HUD, pause and benchmark |
| `tools/start.mjs` | Startup and crash recovery checks |
| `tools/voice.mjs` | Records the radio voices. Only needed after changing a line in `src/sim/lines.js` (needs a Google key and ffmpeg) |
| `tools/voice-check.mjs` | Checks that every radio line has a recording, plays, and stands clear of the noise |
| `tools/audio.mjs` | Renders the sound offline and measures level and clipping |

Design decisions and the safety logic are in [DESIGN.md](DESIGN.md). Status is in [PROGRESS.md](PROGRESS.md).

## If the browser pauses 3D for the page

After a graphics crash the browser can refuse 3D to the page. Type `edge://restart` (Edge) or `chrome://restart` (Chrome) in the address bar. Closing the window may not be enough, because the browser can keep running in the background.
