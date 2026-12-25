// Fixed review cameras: ?cam=1 .. 6 around the reactor, others for the wider unit
export const CAMS = {
  1: { p: [-6.6, 1.68, 8.3], t: [-0.4, 2.7, 0], name: 'approach' },
  2: { p: [-2.35, 1.6, 4.55], t: [-3.35, 1.32, 2.6], name: 'valve station' },
  3: { p: [3.7, 1.55, -2.6], t: [-2.2, 4.3, -7.0], name: 'under the deck' },
  4: { p: [-3.9, 6.25, 3.3], t: [1.6, 6.3, -2.6], name: 'reactor deck' },
  5: { p: [3.4, 0.42, 9.3], t: [-0.9, 2.3, 0], name: 'puddles' },
  6: { p: [14.5, 2.6, 13.5], t: [-1, 4.4, -2.5], name: 'wide' },
};
