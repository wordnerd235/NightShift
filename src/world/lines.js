// The pipe rack as a list of services. Every header has one name, one colour and one place, and every branch in the unit
// comes off the header that carries that service, so a line can be followed from one end to the other.
// tier: rack level, z: distance north, r: radius, y: centre height
import { M } from './kit.js';

const TIER = [4.9, 6.5, 8.1], GREEN = '#1c6b3c', AMBER = '#c8901c', GREY = '#5a5f63', RED = '#a81510', BLUE = '#1b4680', PALE = '#b8b2a2';
const L = (id, name, tier, z, r, mat, bg, fg) => ({ id, name, tier, z, r, mat, bg, fg, y: TIER[tier] + r });
export const RACK = [
  L('steam', 'LP STEAM', 0, -8.62, 0.11, M.clad, PALE, '#17181a'), L('cond', 'CONDENSATE', 0, -8.94, 0.057, M.cladOld, PALE, '#17181a'), L('n2', 'NITROGEN', 0, -9.22, 0.05, M.pipeGrey, GREY),
  L('air', 'INSTRUMENT AIR', 0, -9.48, 0.05, M.pipeBlue, BLUE), L('water', 'PLANT WATER', 0, -9.78, 0.084, M.pipeBlue, BLUE), L('prod', 'PRODUCT', 0, -10.14, 0.084, M.ss, AMBER, '#15161a'),
  L('solv', 'SOLVENT', 0, -10.50, 0.084, M.ss, AMBER, '#15161a'), L('ra', 'REAGENT A', 0, -10.82, 0.057, M.ss, AMBER, '#15161a'), L('fuel', 'FUEL GAS', 0, -11.12, 0.057, M.pipeYellow, AMBER, '#15161a'), L('waste', 'WASTE WATER', 0, -11.55, 0.13, M.pipeBrown, GREY), L('fire', 'FIRE WATER', 0, -12.02, 0.15, M.red, RED),
  L('cws', 'COOLING WATER SUPPLY', 1, -8.80, 0.18, M.pipeGreen, GREEN), L('cwr', 'COOLING WATER RETURN', 1, -9.38, 0.18, M.pipeGreen, GREEN), L('hps', 'HP STEAM', 1, -9.94, 0.15, M.clad, PALE, '#17181a'), L('cond2', 'CONDENSATE', 1, -10.36, 0.084, M.cladOld, PALE, '#17181a'), L('sw', 'SOLVENT RETURN', 1, -10.76, 0.084, M.ss, AMBER, '#15161a'), L('caus', 'CAUSTIC', 1, -11.14, 0.057, M.ss, AMBER, '#15161a'), L('raw', 'RAW WATER', 1, -11.66, 0.16, M.pipeGreen, GREEN),
  L('flare', 'FLARE HEADER', 2, -8.85, 0.205, M.pipeGrey, RED), L('vent', 'VENT TO SCRUBBER', 2, -9.46, 0.11, M.pipeGrey, GREY), L('main', 'LP STEAM', 2, -10.40, 0.205, M.clad, PALE, '#17181a'), L('spare', 'NITROGEN', 2, -11.00, 0.084, M.pipeGrey, GREY),
];
export const line = (id) => RACK.find((q) => q.id === id);
const FRONT = -7.65; // branches come over the front of the rack and turn here
// Branch off the top of a header, over the front of the rack, then along pts. Returns nothing; pts continue from [x, y, FRONT].
export function tap({ k, e }, id, x, r, mat, pts, { valve } = {}) {
  const h = line(id), yt = TIER[h.tier] + 0.55; k.mat(h.mat); k.cyl([x, h.y + h.r * 0.7, h.z], [x, h.y + h.r + 0.05, h.z], r * 1.35 + 0.006, 14);
  k.mat(mat); k.pipe([[x, h.y, h.z], [x, yt, h.z], [x, yt, FRONT], ...pts.map(([a, b, c]) => [a ?? x, b, c ?? FRONT])], r, { seg: r > 0.07 ? 16 : 11 });
  if (valve !== undefined) e.valve([x, valve, FRONT], [0, 1, 0], r, { stem: [0, 0, 1], mat: M.cast });
}
