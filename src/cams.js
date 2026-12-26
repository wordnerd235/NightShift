// Fixed review cameras: ?cam=1 .. 6 around the reactor, others for the wider unit
export const CAMS = {
  1: { p: [-6.6, 1.68, 8.3], t: [-0.4, 2.7, 0], name: 'approach' },
  2: { p: [-2.35, 1.6, 4.55], t: [-3.35, 1.32, 2.6], name: 'valve station' },
  3: { p: [3.7, 1.55, -2.6], t: [-2.2, 4.3, -7.0], name: 'under the deck' },
  4: { p: [-3.9, 6.25, 3.3], t: [1.6, 6.3, -2.6], name: 'reactor deck' },
  5: { p: [3.4, 0.42, 9.3], t: [-0.9, 2.3, 0], name: 'puddles' },
  6: { p: [7.6, 2.3, 13.6], t: [-1.2, 4.6, -2.5], name: 'wide' },
  7: { p: [12.75, 1.62, 6.4], t: [12.5, 1.5, 1.5], name: 'pumps' },
  8: { p: [13.6, 1.75, 12.2], t: [2, 2.6, 0], name: 'shelter start' },
  9: { p: [18.4, 1.9, 7.4], t: [22.5, 2.6, -4], name: 'flare drum' },
  10: { p: [-38, 1.7, 21.5], t: [0, 5, 0], name: 'muster' },
  11: { p: [-9.5, 1.2, 12.6], t: [30, 27, -80], fov: 62, name: 'flare from the road' },
  12: { p: [-52, 15, 40], t: [22, 24, -60], fov: 50, name: 'flare wide' },
  14: { p: [27.5, 0.62, 19.2], t: [37, 2.4, -20], fov: 77, name: 'flare in the puddles' },
  13: { p: [-30, 3.2, 66], t: [4, 14, 0], fov: 52, name: 'loss from a distance' },
};
// Ending sequences. d: seconds, p to p2: camera path, t to t2: target path, fin and fout: fades
export const SHOTS = {
  shutdown: [
    { p: [27.5, 0.62, 19.2], p2: [26.6, 0.8, 18.6], t: [37, 2.4, -20], fov: 77, d: 8.5, linear: true },
    { p: [-52, 15, 40], p2: [-47, 17, 37], t: [22, 24, -60], fov: 48, d: 11, linear: true, at: 0.36, strikeAt: { dist: 2300, az: -1.5, bolt: true } },
    { p: [-14.5, 10.2, 7.4], p2: [-13.9, 10.9, 6.6], t: [29, 27, -70], t2: [30, 31, -70], fov: 52, d: 10, linear: true, fout: 2.4 },
  ],
  restored: [
    { p: [-6.8, 1.6, 9.2], p2: [-5.9, 1.7, 8.6], t: [0, 3.2, 0], fov: 60, d: 7.5, fin: 1.6 },
    { p: [7.6, 1.7, 14.4], p2: [6.2, 2.8, 14.8], t: [-1, 4.6, -2.5], t2: [2, 5.2, -4], fov: 58, d: 8.5, linear: true },
    { p: [-44, 15, 44], p2: [-40, 18, 43], t: [18, 12, -20], fov: 48, d: 10, linear: true, fout: 2.4 },
  ],
  loss: [
    { p: [-30, 3.2, 66], p2: [-29, 3.3, 64.5], t: [4, 12, 0], t2: [4, 20, 0], fov: 52, d: 10.5, boom: true, fin: 0.05, linear: true },
    { p: [-74, 9, 70], p2: [-71, 10, 70], t: [4, 20, 0], fov: 38, d: 8, linear: true, fout: 2.4 },
  ],
};
