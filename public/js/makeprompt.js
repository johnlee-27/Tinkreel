// The two prompts that go beside the files: one for the printed parts, one for the circuit board.
// They carry everything the app knows, so any AI tool or a friend can make a better version.
const MakePrompt = (() => {
  const arr = v => Array.isArray(v) ? v : [], n1 = v => String(Math.round(v * 10) / 10), line = s => String(s ?? '').replace(/\s+/g, ' ').trim(), WALL = { '0-1': 'left wall', '01': 'right wall', '1-1': 'bottom', '11': 'top', '2-1': 'back wall', '21': 'front wall' };
  const dir = o => WALL[`${o.i}${o.k}`] || 'wall', head = a => `PROJECT\n${line(a.title)}. ${line(a.one_line)}${a.what ? `\n${line(a.what)}` : ''}`;
  function cad(a, pack, R) {
    const m = Solid.clean(pack.model || {}), say = p => `- ${line(p.name)}: ${Solid.say(p)}, centre at x ${n1(p.pos ? p.pos[0] : 0)}, y ${n1(p.pos ? p.pos[1] : 0)}, z ${n1(p.pos ? p.pos[2] : 0)}${p.rot && p.rot.some(Number) ? `, turned ${p.rot.map(n1).join('/')} degrees` : ''}`, inn = m.parts.filter(p => p.print !== true && p.shape !== 'cable'), own = m.parts.filter(p => p.print === true), S = R && R.shell;
    return `You design parts for home 3D printers. Design the printed parts of the project below so they fit the real electronics, print without trouble and look like a finished product.

WHAT I WANT BACK
1. One complete OpenSCAD file. Put every size at the top as a named variable, make each printed piece its own module, and add a variable that shows either the whole assembly or one piece laid flat for printing. If I name another tool, such as Fusion 360, FreeCAD, Onshape or CadQuery, use that instead.
2. If you can make files, also give me an STL of each piece and one STEP file.
3. A short note for each piece: which side goes on the bed, if it needs supports, and what holds it to the others.
Before you start, ask me at most three questions, and only about sizes I should measure on my real parts.

${head(a)}

HOW THE SPACE WORKS
Millimetres. Y is up, the front faces +Z, and the whole thing stands on y = 0. Positions are the centre of each part.

WHAT HAS TO FIT INSIDE OR ON IT
${inn.map(say).join('\n') || '- Nothing is listed. Ask me what goes in.'}

THE PRINTED PARTS AS THEY ARE DRAWN NOW
${own.map(say).join('\n') || '- None yet. Design a case or a frame that suits the project.'}
${R && R.pieces.length ? `\nTHE PIECES I ALREADY HAVE (made automatically, so improve on them)\n${R.pieces.map(p => `- ${line(p.name)}${p.count > 1 ? ` x ${p.count}` : ''}: ${p.size.map(n1).join(' x ')} mm when laid flat.${p.glue ? ' ' + p.glue : ''}`).join('\n')}${S ? `\nThe case is ${S.size.map(n1).join(' x ')} mm outside with ${n1(S.t)} mm walls. ${S.lid ? (S.screw ? 'The lid is held by four M3 screws.' : 'The lid pushes on with a lip.') : 'It has no lid.'}` : ''}${S && S.open.length ? `\nIt has openings for: ${S.open.map(o => `${line(o.name)}${o.i === undefined ? ' (lid)' : ` (${dir(o)})`}`).join(', ')}.` : ''}\n` : ''}${R && R.notes.length ? `\nPROBLEMS TO SOLVE\n${R.notes.map(x => '- ' + line(x)).join('\n')}\n` : ''}
RULES
- Printer bed 220 x 220 mm, 0.4 mm nozzle, PLA, 0.2 mm layers. Split anything bigger.
- Walls 2 to 3 mm. Nothing thinner than 1.2 mm.
- Leave 0.3 mm around every board and part that has to slide in, and 0.2 mm between a lid and its case.
- M3 screws: 3.4 mm holes to pass through, 2.6 mm holes to bite into plastic. Posts at least 6.5 mm wide.
- Every board needs something to sit on, with at least 3 mm under it for solder and pins, and something that stops it sliding.
- Openings for every USB port, switch, lens, light, screen and sensor. A USB plug needs about 12 x 8 mm of free space outside the wall, and nothing may block it.
- Give a Wi-Fi board a few slots for air. Keep metal and thick plastic away from its antenna.
- Avoid supports: no overhang steeper than 45 degrees, no bridge longer than 30 mm, flat side on the bed.
- Round the outside corners by about 3 mm.
- It must be possible to put together: no part may be trapped, and I must be able to reach the USB port and the reset button.

CHECK BEFORE YOU ANSWER
Go through the list of parts one by one. For each, say where it sits, what holds it, and that nothing overlaps it. Then list the sizes you assumed, so I can measure them.`;
  }
  const PLACE = p => p.mod ? (p.mod.shield ? 'the board plugs into the Uno from above, with long-legged male headers' : 'plugs into female headers, so it can be taken out') : /^Header/.test(p.fp) ? 'off the board, joined by wires or plugged into a pin header' : /^Screw/.test(p.fp) ? 'wires go into a screw terminal' : 'soldered on the board, through-hole';
  function holes(M) { const nm = n => /^\d+$/.test(n) ? 'IO' + n : n === '3V3O' ? 'VCC (3.3 V output)' : n; return M.pins ? `Standard Arduino Uno R3 header positions, board ${M.w} x ${M.h} mm.` : `Two rows of ${M.left.length} pins, 2.54 mm apart, rows ${M.gap} mm apart${M.alt ? ` (some versions are ${M.alt} mm, so give the right row double holes)` : ''}. Board outline ${M.w} x ${M.h} mm, first pin ${M.y0} mm from the top edge.\n  Seen from above, left row top to bottom: ${M.left.map(nm).join(', ')}.\n  Right row top to bottom: ${M.right.map(nm).join(', ')}.`; }
  function pcb(a, pack, B) {
    const w = pack.wiring || {}, ok = B && !B.why, nets = arr(w.nets).filter(n => arr(n.pins).length > 1), parts = [...(w.board && w.board.ref ? [{ ref: w.board.ref, name: w.board.name, pins: [...new Set(nets.flatMap(n => n.pins).filter(p => String(p).startsWith(w.board.ref + '.')).map(p => p.slice(w.board.ref.length + 1)))] }] : []), ...arr(w.parts)], by = r => ok && B.parts.find(p => p.ref === r);
    return `You design circuit boards for students. Design a two-layer PCB for the project below that I can order from a cheap PCB maker and solder by hand.

WHAT I WANT BACK
1. If you can make files: a KiCad project (.kicad_sch and .kicad_pcb), and a zip with the Gerber and drill files.
2. If you can't make files: a Python script for the KiCad 8 scripting console that builds the board, with the outline, every footprint in place, every net on the right pads, and the mounting holes. After that, tell me how to route it. If I name EasyEDA, Flux or another tool, give me the steps for that instead.
3. A table of parts: reference, value, exact KiCad footprint name, and what to ask for in the shop.
4. A list of checks to do before I order.
Before you start, ask me at most three questions, and only about parts whose pin order or size you can't be sure of.

${head(a)}

PARTS
${parts.map(p => { const b = by(p.ref); return `- ${line(p.ref)}: ${line(p.name)}${p.value ? `, ${line(p.value)}` : ''}. Pins: ${arr(p.pins).map(line).join(', ')}.${b ? ` ${PLACE(b)[0].toUpperCase() + PLACE(b).slice(1)}.` : ''}`; }).join('\n')}
${ok && B.M ? `\nHOLES FOR THE MAIN BOARD (${B.M.say})\n  ${holes(B.M)}\n` : ''}
CONNECTIONS (every pin in a line is joined together, nothing else is connected)
${nets.map(n => `- ${line(n.name)}${n.kind ? ` (${line(n.kind)}${n.volts ? `, ${n.volts} V` : ''})` : ''}: ${n.pins.map(line).join(', ')}`).join('\n')}
${arr(w.notes).length ? `\nNOTES ABOUT THE CIRCUIT\n${w.notes.map(x => '- ' + line(x)).join('\n')}\n` : ''}${ok ? `\nTHE BOARD I ALREADY HAVE (made automatically, so improve on it)\n${B.w} x ${B.h} mm, ${B.parts.length} parts, ${B.via.length} vias.${B.say.concat(B.drop).length ? '\n' + B.say.concat(B.drop).map(x => '- ' + line(x)).join('\n') : ''}\n` : B && B.why ? `\nMy app could not make this board: ${line(B.why)}\n` : ''}
RULES
- Two layers, 1.6 mm FR4, 1 oz copper, smaller than 100 x 100 mm so it stays cheap.
- Through-hole parts only, unless there is no other way. I solder by hand.
- Main boards and sensor modules go in female headers, never soldered straight on.
- Tracks: 0.4 mm for signals, 1 mm for power and ground, 2 mm or more for motors. Keep 0.25 mm between them.
- Fill both sides with ground, except under and around the Wi-Fi antenna. Nothing metal within 5 mm of it.
- Put a 100 nF capacitor next to the power pins of each module, and a 470 uF one where the 5 V comes in, if the circuit doesn't have them yet. Tell me if you add anything.
- Connectors and the USB port at the edges, so cables can get in.
- Four 3.2 mm mounting holes in the corners, 3.8 mm from the edges.
- Print on the board: the name of every part, the name of every connector pin, plus and minus, which way round the main board goes, and the project name.
- Nothing with mains voltage on this board. If the project switches mains, use a ready-made relay module kept apart from it.

CHECK BEFORE YOU ANSWER
1. Read your own netlist back against the list of connections above, pin by pin.
2. Check that no pin gets more than it can take: 3.3 V on the inputs of an ESP32 or ESP8266, and the right voltage on every module.
3. Check the hole pattern of the main board against its drawing, seen from the correct side. A mirrored board is the most common mistake.
4. Run the rule check (DRC) in your head or in KiCad, and list anything you are not sure of.`;
  }
  return { cad, pcb };
})();
globalThis.MakePrompt = MakePrompt;
