// NIGHT SHIFT - every tunable constant in one place.
// Sections: GFX (rendering), LIGHT (lamps and weather look). Process, safety and game sections follow below.

// ---------------------------------------------------------------- rendering
export const GFX = {
  fov: 68,            // vertical field of view, degrees
  zoomFov: 26,        // while leaning in to read a gauge (right mouse)
  exposure: 1.0,      // global exposure before the film curve
  bloom: 0.055,       // restrained on purpose
  saturation: 1.0,
  grain: 0.028,
  targetFps: 60,
  minScale: 0.6,      // adaptive resolution never goes below this
  quality: {
    // capH: internal render height; tex: material texture size; shadowTile: one lamp tile in the 4x6 atlas
    low:    { capH: 720,  msaa: 2, tex: 512,  aniso: 2, shadowTile: 512,  sun: 1024, rainMap: 1024, refl: 0.35, ao: 6,  fogSteps: 3, lamps: 9,  shadowTaps: 1, flashShadow: false, rain: 5000,  splash: 700,  flareSteps: 28, skySteps: 1 },
    medium: { capH: 1080, msaa: 4, tex: 1024, aniso: 4, shadowTile: 512,  sun: 2048, rainMap: 2048, refl: 0.5,  ao: 10, fogSteps: 5, lamps: 13, shadowTaps: 1, flashShadow: true,  rain: 11000, splash: 1500, flareSteps: 44, skySteps: 2 },
    high:   { capH: 1080, msaa: 4, tex: 1024, aniso: 8, shadowTile: 1024, sun: 2048, rainMap: 2048, refl: 0.5,  ao: 14, fogSteps: 7, lamps: 16, shadowTaps: 2, flashShadow: true,  rain: 18000, splash: 2600, flareSteps: 64, skySteps: 2 },
  },
};

// ---------------------------------------------------------------- light and weather look
export const LIGHT = {
  sodium: [1.0, 0.47, 0.115],      // high-pressure sodium, about 2000 K, linear RGB
  sodiumOld: [1.0, 0.40, 0.075],   // an ageing lamp
  fluo: [0.80, 1.0, 0.82],         // shelter tube, slightly green
  led: [0.86, 0.95, 1.0],
  ambientUp: [0.0100, 0.0150, 0.0200],   // storm sky fill
  ambientDown: [0.0120, 0.0090, 0.0060], // light bounced off wet ground
  fogColor: [0.0060, 0.0062, 0.0066],
  fogDensity: 0.0065,              // extinction per metre
  fogScatter: 0.13,                // brightness of light shafts
};

// ---------------------------------------------------------------- tags used on signs, radio and report
export const TAGS = { reactor: 'R-201', valve: 'TV-201', bypass: 'HV-206', pumpA: 'P-205A', pumpB: 'P-205B' };

// flare tip position in world metres, used by the light, the flame and the sky
export const FLARE = { base: [58, 0, -112], tip: 58 };
