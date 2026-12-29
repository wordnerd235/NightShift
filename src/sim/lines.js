// Every line spoken on the radio, in one place. The game shows these as captions and plays the recording with the
// same text; tools/voice.mjs reads the same list to make the recordings, so words and voice cannot drift apart.
//
// A plain string is recorded in one take. A line with a live number in it is built from whole sentences,
// and num() lists every value that sentence can hold, so no number is ever glued together from pieces.
const num = (lo, hi, step, d, fn) => Object.assign((x) => fn(Math.max(0, +x).toFixed(d)), { all: () => { const n = Math.round((hi - lo) / step); return Array.from({ length: n + 1 }, (_, i) => fn((lo + i * step).toFixed(d))); } });

// the control room operator
export const C = {
  brief: {
    hello: 'Control to field operator. Good, you\u2019re in the shelter. Here\u2019s where we stand.',
    reactor: 'The big steel tank across from you is the reactor, R-201. What\u2019s inside makes its own heat. Cooling water, in the green pipes, carries that heat away.',
    valve: 'It has started to warm up. I\u2019m asking for more cooling water and it isn\u2019t helping. I can\u2019t see why from here.',
    pump: 'Lightning dipped the power at four minutes to two, and the reactor has been warming up since. My screen can\u2019t tell me why.',
    transmitter: 'My screen says the temperature is steady. But the pressure is a touch higher than it should be, so I\u2019m not sure I trust my screen. I need your eyes on it.',
    runaway: 'If it gets too hot, the reaction runs away. It heats itself faster than any water can cool it. That is what we have to prevent.',
    trip: 'Normally a safety system shuts the unit down by itself at 110 degrees. One of its cards failed tonight, so that trip is switched off until the spare arrives. My own button is on the same card. You\u2019re standing in for both.',
    jobs: 'So, two jobs. Find out what\u2019s wrong with the cooling and fix it. And if the reactor reaches 110 with no water moving, lift the cover on a red emergency shutdown button and push it. Don\u2019t wait for me.',
    pid: 'There\u2019s a P&ID on the desk behind you. That\u2019s a map of the pipes, valves and gauges. Take a look at it if you don\u2019t know the unit.',
    start: 'Start with TG-201, the temperature gauge on the side of the reactor. Read it, then tell me what it says.',
    again: 'Control to field operator. Same job as before.',
    againStart: 'The automatic trip at 110 is still switched off, so that one is yours. Start with TG-201.',
  },
  pnr: 'It\u2019s speeding up. Water won\u2019t catch it now. Push the emergency shutdown.',
  retrip: 'Did it stop again? That motor is finished for tonight. Use the spare, P-205B.',
  tripP: 'The high-pressure trip just shut us down! Feed is closed and the reactor is venting to the flare.',
  tripT: 'High-temperature trip. The unit is shutting down.',
  evacVent: 'The vent is wide open and the pressure is still climbing. We\u2019ve lost it. Evacuate, evacuate. West along the road to the muster gate, green sign. Leave everything.',
  evacPsv: 'Evacuate, evacuate. West along the road to the muster gate.',
  evacLate: 'It\u2019s not holding. Evacuate, evacuate. West along the road to the muster gate, green sign.',
  psv: 'The relief valve is lifting! Get clear of the unit!',
  feedStop: 'My screen says one hundred. I\u2019m stopping the feed. What\u2019s already in there still has to react, so don\u2019t relax.',
  highT: num(90, 110, 1, 0, (v) => `High temperature alarm, ${v} degrees.`),
  valveOpening: 'I\u2019m telling the cooling valve to open all the way. How much water do you see on FG-205?',
  howMuch: 'How much water do you see on FG-205?',
  oddP: num(3, 4.5, 0.1, 1, (v) => `Something\u2019s odd. Pressure is ${v} bar and climbing.`),
  oddT: num(60, 112, 1, 0, (v) => `But my temperature says ${v}.`),
  oddAsk: 'It can\u2019t make that much pressure at that temperature. What does the gauge on the reactor say?',
  highP: num(4.4, 6, 0.1, 1, (v) => `High pressure alarm on the reactor, ${v} bar.`),
  stillT: num(60, 112, 1, 0, (v) => `And I still read ${v} degrees.`),
  oneWrong: 'One of those is wrong.',
  at110: 'That\u2019s 110 degrees. If you don\u2019t have water moving right now, push the red button.',
  turning: 'The flow is good and it\u2019s starting to cool. Read TG-201 once more so I know it\u2019s really falling.',
  bypassStuck: 'I see water moving again. Good call, sending it around the valve. TV-201 must be stuck.',
  bypassOk: 'I see water moving again. Whatever you did, leave it like that.',
  spareOk: 'That did it, water is moving again. My screen still says P-205A is running. It must have frozen when the power dipped. I should have caught that.',
  esdOk: 'Shutdown confirmed. Feed is closed and the reactor is venting to the flare. Look up, it\u2019s going to get bright.',
  esdLate: 'Shutdown confirmed, the vent is open... but the pressure isn\u2019t dropping. We\u2019re too late.',
  safe: 'I have you at the gate. Stay there. Heads down.',
  good: 'It\u2019s falling on my side too. That\u2019s it, you caught it. Good work out there.',
  // answers
  temp: num(60, 160, 1, 0, (v) => `Reactor temperature, ${v} degrees.`),
  press: num(0, 11, 0.1, 1, (v) => `Pressure, ${v} bar.`),
  valveAsk: num(0, 100, 1, 0, (v) => `I\u2019m telling the cooling valve to open to ${v} percent.`),
  aRuns: 'Pump P-205A shows running.',
  aRunsStale: 'Pump P-205A shows running, though that hasn\u2019t updated since 01:56.',
  sayAgain: num(60, 160, 1, 0, (v) => `Say again, ${v}?`),
  copy: num(0, 160, 1, 0, (v) => `Copy ${v}.`),
  iHave: num(60, 112, 1, 0, (v) => `I have ${v}.`),
  sensorLow: 'The pressure agrees with you. So my sensor, TT-201, is reading low, and the controller has been closing the water because it thinks the reactor is cold.',
  byHand: 'I\u2019m taking over by hand. Cooling valve going to one hundred percent, feed stopped. Watch FG-205 for me.',
  apart: 'A few degrees apart, so one of us is off. Check the pressure gauge, PG-203, then read me the temperature again in a minute.',
  closeEnough: 'Close enough for now. Look at the cooling flow, then read it to me again.',
  matches: 'That matches my screen. So it really is heating up. Find out what\u2019s wrong with the cooling water. Start with the flow, FG-205.',
  pumpZero: 'Zero? My screen says it\u2019s running. It must have frozen when the power dipped. Use the spare, P-205B. Open its valve first, then turn its switch to HAND. I can\u2019t start it from here.',
  pumpHigh: 'That\u2019s high. The pump is fine, but it\u2019s pushing against something shut.',
  pumpFine: 'The pump\u2019s fine, then.',
  asking: num(0, 100, 1, 0, (v) => `I\u2019m asking for ${v} percent.`),
  ifOnly: num(0, 100, 5, 0, (v) => `If it\u2019s only ${v}, the valve is stuck.`),
  bypass: 'There\u2019s a bypass around it, HV-206, right beside it. Open that.',
  obeys: 'So the valve is doing what it\u2019s told.',
  whyDry: 'Then why is there no water? Check the pump.',
  feedOff: 'Feed is off. That buys you some time, but it doesn\u2019t cool anything.',
  job: 'Read the gauges on the unit and tell me what you see. Find out why the reactor isn\u2019t being cooled, and fix it. If it reaches 110 degrees with no water moving, push a red emergency shutdown button. One is on the column by the reactor, one is up on the deck.',
  ruinBatch: num(60, 112, 1, 0, (v) => `At ${v} degrees? That would ruin the batch.`),
  reason: 'Give me a reason. What does the gauge on the reactor say?',
  isOpen: 'It\u2019s already fully open.',
  goLook: 'Go and look at the cooling valve, TV-201. Tell me how far open it really is.',
};

// the player, the field operator
export const F = {
  board: 'What does your screen show?',
  tg: num(60, 160, 1, 0, (v) => `The reactor gauge, TG-201, says ${v} degrees.`),
  pump: num(0, 7, 0.1, 1, (v) => `The gauge on pump P-205A says ${v} bar.`),
  tv: num(0, 100, 5, 0, (v) => `The cooling valve, TV-201, is ${v} percent open.`),
  feed: 'Stop feeding the reactor.',
  open: 'Open the cooling valve all the way.',
  job: 'Go over the job again.',
};

// every sentence that needs a recording: [who, text]
export function allLines() {
  const out = new Map(); const walk = (who, o) => { for (const v of Object.values(o)) for (const t of typeof v === 'string' ? [v] : v.all ? v.all() : (walk(who, v), [])) out.set(`${who}|${t}`, [who, t]); };
  walk('control', C); walk('field', F); return [...out.values()];
}
