// NIGHT SHIFT - every tunable constant in one place.
// Sections: GFX (rendering), LIGHT (lamps and weather look). Process, safety and game sections follow below.

// ---------------------------------------------------------------- rendering
export const GFX = {
  fov: 68,            // vertical field of view, degrees
  zoomFov: 26,        // while leaning in to read a gauge (right mouse)
  exposure: 1.12,     // global exposure before the film curve
  bloom: 0.055,       // restrained on purpose
  saturation: 1.0,
  grain: 0.028,
  targetFps: 60,
  minScale: 0.6,      // adaptive resolution never goes below this
  quality: {
    // capH: internal render height; tex: material texture size; shadowTile: one lamp tile in the 4x6 atlas
    low:    { capH: 720,  msaa: 2, tex: 512,  aniso: 2, shadowTile: 512,  sun: 1024, rainMap: 1024, refl: 0.35, ao: 6,  fogSteps: 3, lamps: 9,  shadowTaps: 1, flashShadow: false, rain: 5000,  splash: 700,  flareSteps: 32, skySteps: 1 },
    medium: { capH: 1080, msaa: 4, tex: 1024, aniso: 4, shadowTile: 512,  sun: 2048, rainMap: 2048, refl: 0.5,  ao: 10, fogSteps: 5, lamps: 13, shadowTaps: 1, flashShadow: true,  rain: 11000, splash: 1500, flareSteps: 60, skySteps: 2 },
    high:   { capH: 1080, msaa: 4, tex: 1024, aniso: 8, shadowTile: 1024, sun: 2048, rainMap: 2048, refl: 0.5,  ao: 14, fogSteps: 7, lamps: 16, shadowTaps: 2, flashShadow: true,  rain: 18000, splash: 2600, flareSteps: 96, skySteps: 2 },
  },
};

// ---------------------------------------------------------------- light and weather look
export const LIGHT = {
  sodium: [1.0, 0.47, 0.115],      // high-pressure sodium, about 2000 K, linear RGB
  sodiumOld: [1.0, 0.40, 0.075],   // an ageing lamp
  fluo: [0.80, 1.0, 0.82],         // shelter tube, slightly green
  halide: [0.50, 0.78, 1.0],       // metal-halide area floods: the cold back light
  led: [0.86, 0.95, 1.0],
  power: 1.55,                     // master multiplier for all lamps
  ambientUp: [0.020, 0.034, 0.047],   // storm sky fill
  ambientDown: [0.012, 0.013, 0.013], // light bounced off wet ground
  fogColor: [0.0062, 0.0080, 0.0098],
  fogDensity: 0.0050,              // extinction per metre
  fogScatter: 0.037,               // brightness of light shafts
};

// ---------------------------------------------------------------- tags used on signs, radio and report
export const TAGS = { reactor: 'R-201', valve: 'TV-201', bypass: 'HV-206', pumpA: 'P-205A', pumpB: 'P-205B' };

// flare tip position in world metres, used by the light, the flame and the sky
export const FLARE = {
  base: [58, 0, -112], tip: 58,
  // An ESD trip also opens the unit blowdown valves, so the flare sees far more than the reactor alone.
  blowdown: 26,        // kg/s from the rest of Unit 200 at the start of a trip
  blowdownTau: 420,    // process s
  lhv: 40000,          // kJ/kg
  headerDelay: 2.6,    // real s for gas to run down the flare header to the tip
  pilot: 0.05,         // kg/s, always burning
  wind: [0.52, 0.20],  // flame lean per metre of height
  light: [8.6, 3.9, 1.32], // light on the unit at the reference flame length
  refLength: 36,       // m
};
// visible flame length from heat release, the usual API-style power law (m from kJ/s)
export const flameLength = (kgs) => kgs <= 0 ? 0 : 0.3048 * 0.00326 * Math.pow(kgs * FLARE.lhv * 3412.14, 0.478);

// ================================================================ PROCESS (fictional chemistry, realistic magnitudes)
// Units: seconds of PROCESS time, kg, kJ, kW, deg C, bar. Gauge pressures are named barg.
export const PROC = {
  timeScale: 6,            // process seconds per real second. All plant clocks run on process time
  dt: 0.5,                 // integration step, s
  clockStart: [2, 0],      // shift clock when the player takes control

  heatCapacity: 26500,     // kJ/K, 10.5 t of contents plus vessel steel
  agitatorKW: 12,

  // desired reaction, reagent B fed into the batch. First order in unreacted B
  feedRate: 0.22,          // kg/s of B, the reduced rate agreed for the override
  feedTotal: 2600,         // kg of B still to be added at the start
  feedTemp: 25, feedCp: 2.0,
  dHr: 900,                // kJ per kg of B
  k1_82: 0.00062,          // 1/s at 82 C. Low enough that about 350 kg of B is always waiting unreacted
  E1: 75000,               // J/mol
  // secondary decomposition: the reason a runaway no longer needs the feed
  Qd_118: 470,             // kW at 118 C with nothing consumed yet
  E2: 138000,              // J/mol
  dEnergy: 5.6e6,          // kJ available in total

  // jacket: UA is wall resistance in series with a water film that depends on flow^0.8
  uaWall: 7.4, uaFilm: 21, // kW/K at design flow
  cwTemp: 28, cwFlowDesign: 90, // C, m3/h
  cwResidual: 0.35,        // m3/h that thermosiphons through a stopped or shut system
  jacketTau: 40,           // s, lag of the jacket return temperature

  // vapour space
  pvap_82: 1.55, hvapMolar: 37500, hvap: 350, // bara, J/mol, kJ/kg
  padBar: 1.0,             // nitrogen pad partial pressure at 82 C, bar
  gasPerKJ: 2.3e-6,        // bar of non-condensable gas per kJ of decomposition
  ventK: 0.36,             // kg/s per bara through XV-250 to flare, wide open
  psvK: 0.46,              // kg/s per bara through PSV-204, wide open, vapour only
  twoPhase: { startKW: 1500, fullKW: 4500, factor: 0.28 }, // swell cuts relief capacity in a fast runaway
  backPressure: 1.15,      // bara in the flare header
};

// ---------------------------------------------------------------- control, protection and mechanical limits
export const SAFETY = {
  tSet: 82,                // TIC-201 set point, C
  tHigh: 92,               // TAH-201, BPCS high alarm
  tFeedStop: 100,          // board stops the reagent feed when TI-201 reaches this
  tshh: 110,               // TSHH-202, SIS high-high temperature. In approved override tonight
  tshhBypassed: true,
  pHigh: 4.5,              // PAH-203
  pshh: 8.3,               // PSHH-203, SIS high-high pressure, barg. In service
  sisVoteDelay: 4,         // s, 2oo3 voting and scan
  psvSet: 10.0, psvFull: 11.0, // barg. MAWP is 10.0
  ruptureBarg: 21.0,       // manway gasket fails
  xvStroke: 18,            // s to stroke a shutdown valve (3 s for the player)
  tic: { kc: 3.0, ti: 420, outMin: 6 }, // controller gain %/K, integral s, minimum output %
};

// ---------------------------------------------------------------- cooling water hydraulics
export const CW = {
  pumpHead: 6.2,           // bar at zero flow
  headDroop: 0.00016,      // bar per (m3/h)^2
  kFixed: 52, kvValve: 74, kvBypass: 58, // flow coefficients, m3/h per sqrt(bar)
  rangeability: 45,        // equal-percentage trim of TV-201
  valveStroke: 14,         // s for full travel of TV-201
  suction: 0.35,           // barg at the pump suction
  restartTrip: 45,         // s that P-205A survives a restart before it trips on overload again
  bypassTurns: 9,          // handwheel turns from shut to open
};

// ---------------------------------------------------------------- causes. preT is where the reactor already is at 02:00
export const CAUSES = {
  valve:       { title: 'TV-201 seized', preT: 84.5, stuckAt: 0.05 },
  pump:        { title: 'P-205A tripped', preT: 84.0 },
  transmitter: { title: 'TT-201 reading falsely low', preT: 87.0, wStart: 0.03, wEnd: 0.50, wTime: 2600 }, // w: share of the signal shunted to head temperature by water
};

// ---------------------------------------------------------------- when a run counts as settled
export const OUTCOME = {
  settleDrop: 1.5,         // C below the peak, with cooling proven, before ending 1
  settleHold: 60,          // s of falling temperature
  confirmWait: 75,         // real s the board waits for a last local reading before closing the event itself
  shutdownTemp: 88, shutdownBarg: 2.2, // depressured and cooling: ending 2 complete
  forecast: 5400,          // s that the point-of-no-return forecast looks ahead
};

// ================================================================ WEATHER
LIGHT.dawnSun = [1.75, 0.98, 0.52];          // low sun under the cloud deck, linear RGB
LIGHT.dawnAmbient = [0.24, 0.31, 0.43];
export const STORM = {
  interval: [9, 26],       // seconds between strikes
  soundSpeed: 343,         // m/s: thunder arrives this late
  flash: [2.9, 4.1, 6.4],  // cold key light at full strength
  reducedAmp: 0.22,        // reduced-flash option: one slow, dim swell instead of flicker
};

// ================================================================ GAME
export const GAME = {
  start: [12.3, 0.1, 11.7], startYaw: 0.72, // in the shelter, facing the reactor
  eye: 1.68, walk: 2.7, run: 5.3, bob: 0.028,
  fov: 68, zoomFov: 24,
  reach: 2.5,              // m
  flashlight: 46,
  valveSpin: 0.105,        // share of full travel per second while holding E on a handwheel
  esdHold: 0.9,            // s to lift the cover and push
  endingSpeed: 4,          // process speed-up while an ending plays
};
