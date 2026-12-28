// What a newcomer should do next, worked out only from what the player has seen or been told.
// It never gives away the cause: it points at the next thing worth looking at. No DOM, so it can be tested.
// Returns { text, at }: at is the id of the thing to walk to, or null.
export function objective(s) {
  const p = s.p, r = s.read, tg = r['TG-201'];
  if (s.evac) return { text: 'Leave the unit. Go west along the road to the green MUSTER GATE sign.', at: 'muster' };
  if (p.esd) return { text: s.esdSaves ? 'The unit is shutting down. Look up at the flare.' : 'Shutdown came late. Listen to the control room.', at: null };
  if (s.holding) return { text: 'Listen to the control room. The P&ID, a map of the unit, is on the desk behind you.', at: 'pid' };
  if (s.outcome) return { text: 'The reactor is under control.', at: null };
  if (s.said.has('pnr') || (s.said.has('110') && !p.coolingProven) || (tg && tg.v >= 110 && !p.coolingProven)) return { text: 'Shut the unit down: lift the cover on a red EMERGENCY SHUTDOWN button and push it.', at: 'HS-200B' };
  if (s.acted && p.coolingProven) return { text: 'Water is flowing again. Read TG-201 until you see the temperature falling.', at: 'TG-201' };
  if (s.found === 'valve') return { text: 'The cooling valve is stuck. Send water around it: hold E on HV-206, the bypass valve.', at: 'HV-206' };
  if (s.found === 'pump') return p.pumpB.discharge < 0.95 ? { text: 'The cooling pump has stopped. Get the spare ready: hold E on HV-205B, the valve above pump P-205B.', at: 'HV-205B' } : { text: 'Now start the spare pump: turn the P-205B switch from OFF to HAND.', at: 'LCS-B' };
  if (s.found === 'transmitter') return { text: 'The control room is opening the cooling valve. Check that the flow rises on FG-205.', at: 'FG-205' };
  if (!tg) return { text: 'Read TG-201, the temperature gauge on the side of the reactor.', at: 'TG-201' };
  if (!s.told) return { text: 'Radio the control room (R) and tell them what TG-201 says.', at: null };
  if (!r['FG-205']) return { text: 'Read FG-205, the cooling water flow, in the green pipes beside the reactor.', at: 'FG-205' };
  if (s.close) {
    if (tg.t > s.toldAt) return { text: 'Radio the control room (R) with the new TG-201 reading. Do they still agree?', at: null };
    if (!r['PG-203'] || r['PG-203'].t < s.toldAt) return { text: 'Read PG-203, the reactor pressure. The hotter it is inside, the higher the pressure.', at: 'PG-203' };
    return { text: 'Read TG-201 again. Is the reactor still at the temperature the control room sees?', at: 'TG-201' };
  }
  if (!r['TV-201']) return { text: 'Hardly any water is moving. Look at TV-201, the cooling valve: how far open is it?', at: 'TV-201' };
  if (!s.toldTV) return { text: 'Radio the TV-201 position to the control room. Is that what they are asking for?', at: null };
  if (!r['PG-205A']) return { text: 'Read PG-205A at the pumps. Is the cooling pump making pressure?', at: 'PG-205A' };
  return { text: 'Radio the PG-205A pressure to the control room.', at: null };
}
