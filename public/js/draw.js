// Drawing and checking: wiring diagram, pin checks, 3D viewer, STL export.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const WIRE = ['#e0a100', '#2f7de1', '#e2691c', '#8a4bd0', '#1b9a59', '#d2408f', '#0aa3a8', '#8b5a2b', '#6d7f7c', '#b3261e'];
const arr = v => Array.isArray(v) ? v : [];
const split = p => { const s = String(p), i = s.indexOf('.'); return i < 0 ? [s, ''] : [s.slice(0, i).trim(), s.slice(i + 1).trim()]; };

function powerColour(net) {
  if (net.kind === 'ground') return 'var(--ink)';
  const v = Number(net.volts);
  return v && v < 4 ? '#d9691b' : '#c22a2f';
}

// Tidy Claude's wiring JSON into something safe to draw.
function cleanWiring(w) {
  const board = w && w.board && w.board.ref ? { ref: String(w.board.ref), name: String(w.board.name || 'Board'), type: String(w.board.type || 'other').toLowerCase() } : null;
  const parts = arr(w && w.parts).filter(p => p && p.ref && (!board || p.ref !== board.ref)).map(p => ({ ref: String(p.ref), name: String(p.name || p.ref), value: String(p.value || ''), kind: String(p.kind || ''), pins: arr(p.pins).map(String) }));
  const nets = arr(w && w.nets).filter(n => n && arr(n.pins).length).map((n, i) => ({ name: String(n.name || 'Net ' + (i + 1)), kind: ['power', 'ground'].includes(n.kind) ? n.kind : 'signal', volts: n.volts, pins: [...new Set(arr(n.pins).map(p => split(p).join('.')))] }));
  let c = 0;
  nets.forEach(n => n.colour = n.kind === 'signal' ? WIRE[c++ % WIRE.length] : powerColour(n));
  // a pin used in a net but missing from its part's list still gets drawn
  for (const n of nets) for (const p of n.pins) { const [r, q] = split(p), part = parts.find(x => x.ref === r); if (part && !part.pins.includes(q)) part.pins.push(q); }
  return { board, parts, nets, wifi: !!(w && w.wifi), boardPins: arr(w && w.boardPins).map(b => ({ pin: String(b.pin || ''), use: String(b.use || '').toLowerCase() })), notes: arr(w && w.notes).map(String) };
}

function drawWiring(raw) {
  const w = cleanWiring(raw), { board, parts, nets } = w;
  if (!parts.length) return '<p class="small">Nothing to draw yet.</p>';
  const R = 26, HEAD = 52, PW = 176, BW = 150, TAG = 60, LANE = 14;
  const sig = nets.filter(n => n.kind === 'signal'), pow = nets.filter(n => n.kind !== 'signal');
  const netOf = (ref, pin) => nets.find(n => n.pins.includes(ref + '.' + pin));
  const height = p => Math.ceil((HEAD + p.pins.length * R) / R) * R + R;
  const sides = [{ parts: [], h: 0 }, { parts: [], h: 0 }];
  if (board) {
    // parts that share a signal wire stay on the same side of the board
    const group = new Map(parts.map(p => [p.ref, p.ref])), find = a => group.get(a) === a ? a : find(group.get(a));
    for (const n of sig) { const rs = [...new Set(n.pins.map(p => split(p)[0]))].filter(r => group.has(r)); rs.slice(1).forEach(r => group.set(find(r), find(rs[0]))); }
    const cl = {}; parts.forEach(p => (cl[find(p.ref)] ||= []).push(p));
    Object.values(cl).map(g => [g, g.reduce((a, p) => a + height(p), 0)]).sort((a, b) => b[1] - a[1]).forEach(([g, h]) => { const s = sides[0].h <= sides[1].h ? sides[0] : sides[1]; s.parts.push(...g); s.h += h; });
  } else parts.forEach(p => { const s = sides[0].h <= sides[1].h ? sides[0] : sides[1]; s.parts.push(p); s.h += height(p); });

  const y = {}; // "ref.pin" -> y
  sides.forEach((s, i) => { let t = R + (!board && i ? R / 2 : 0); s.parts.forEach(p => { p.top = t; p.h = HEAD + p.pins.length * R - 8; p.pins.forEach((q, k) => y[p.ref + '.' + q] = t + HEAD + k * R); t += height(p); }); s.end = t; });

  let bBottom = 0; const bp = [[], []];
  if (board) {
    sides.forEach((s, i) => {
      s.nets = sig.filter(n => n.pins.some(p => s.parts.some(q => q.ref === split(p)[0])));
      const rows = [];
      for (const n of s.nets) { const ys = n.pins.map(p => y[p]).filter(v => v != null), mean = ys.reduce((a, b) => a + b, 0) / ys.length; n.pins.filter(p => split(p)[0] === board.ref).forEach(p => rows.push({ p, n, mean })); }
      rows.sort((a, b) => a.mean - b.mean);
      let last = R * 2.5;
      rows.forEach(r => { r.y = Math.max(last + R, Math.round((r.mean - R / 2) / R) * R + R / 2); last = r.y; bp[i].push(r); });
      s.last = last;
    });
    const pp = pow.flatMap(n => n.pins.filter(p => split(p)[0] === board.ref).map(p => ({ p, n, tag: true })));
    sig.filter(n => !sides.some(s => s.nets.includes(n))).forEach(n => n.pins.filter(p => split(p)[0] === board.ref).forEach(p => pp.push({ p, n, tag: false })));
    pp.forEach(r => { const i = sides[0].last <= sides[1].last ? 0 : 1; r.y = sides[i].last += R; bp[i].push(r); });
    bBottom = Math.max(sides[0].last, sides[1].last) + R;
  } else sides[0].nets = sig;

  const lanes = sides.map(s => arr(s.nets).length);
  const chan = n => TAG + 16 + n * LANE + 12;
  const x0 = 12, lEdge = x0 + PW, bx = lEdge + chan(lanes[0]), bEnd = board ? bx + BW : 0;
  const rEdge = board ? bEnd + chan(lanes[1]) : lEdge + chan(lanes[0]) + TAG;
  const W = rEdge + PW + 12, H = Math.max(sides[0].end, sides[1].end, bBottom + R) + 4;
  let out = '';
  const txt = (x, yy, t, o = '') => `<text x="${x}" y="${yy}" ${o}>${esc(t)}</text>`;
  const cut = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;

  sides.forEach((s, i) => {
    if (!s.nets) return;
    const left = i === 0;
    s.nets.map(n => { const ys = n.pins.map(p => y[p] ?? bp[i].find(r => r.p === p)?.y).filter(v => v != null); return { n, m: ys.reduce((a, b) => a + b, 0) / ys.length }; }).sort((a, b) => a.m - b.m).forEach(({ n }, k) => {
      const lx = left ? lEdge + TAG + 16 + k * LANE : rEdge - TAG - 16 - k * LANE;
      const ends = [];
      for (const p of n.pins) {
        if (y[p] != null) { const onLeft = sides[0].parts.some(q => q.ref === split(p)[0]); ends.push([onLeft ? lEdge : rEdge, y[p]]); }
        else { const r = bp[i].find(r => r.p === p); if (r) ends.push([left ? bx : bEnd, r.y]); }
      }
      if (ends.length < 2) return;
      const ys = ends.map(e => e[1]), d = ends.map(e => `M${e[0]} ${e[1]}H${lx}`).join('') + `M${lx} ${Math.min(...ys)}V${Math.max(...ys)}`;
      out += `<g class="net"><title>${esc(n.name)}</title><path d="${d}" stroke="var(--card)" stroke-width="8"/><path d="${d}" stroke="${n.colour}" stroke-width="3.5" stroke-linecap="round"/>` + (ends.length > 2 ? ends.map(e => `<circle cx="${lx}" cy="${e[1]}" r="4.5" fill="${n.colour}"/>`).join('') : '') + '</g>';
    });
  });

  sides.forEach((s, i) => s.parts.forEach(p => {
    const left = i === 0, x = left ? x0 : rEdge, edge = left ? lEdge : rEdge;
    out += `<rect x="${x}" y="${p.top}" width="${PW}" height="${p.h}" rx="14" fill="var(--page)" stroke="var(--line)" stroke-width="1.5"/>` + txt(x + 10, p.top + 19, cut(p.name, 19), 'font-weight="600"') + txt(x + 10, p.top + 35, cut([p.ref, p.value].filter(Boolean).join(', '), 23), 'font-size="12" fill="var(--soft)"');
    p.pins.forEach(q => {
      const yy = y[p.ref + '.' + q], n = netOf(p.ref, q);
      out += txt(left ? edge - 12 : edge + 12, yy + 4, cut(q, 18), `font-size="13" text-anchor="${left ? 'end' : 'start'}"${n ? '' : ' fill="var(--soft)"'}`);
      if (n && n.kind !== 'signal') { const tx = left ? edge + 10 : edge - 10 - 46; out += `<path d="M${edge} ${yy}h${left ? 10 : -10}" stroke="${n.colour}" stroke-width="3"/><rect x="${tx}" y="${yy - 10}" width="46" height="20" rx="4" fill="${n.colour}"/>` + txt(tx + 23, yy + 4, cut(n.name, 6), `font-size="12" font-weight="600" text-anchor="middle" fill="${n.kind === 'ground' ? 'var(--card)' : '#fff'}"`); }
      out += `<circle cx="${edge}" cy="${yy}" r="4" fill="${n ? n.colour : 'var(--card)'}" stroke="var(--line)"/>`;
    });
  }));
  if (board) {
    out += `<rect x="${bx}" y="${R}" width="${BW}" height="${bBottom - R}" rx="18" fill="var(--board)"/>` + txt(bx + BW / 2, R + 22, cut(board.name, 16), 'text-anchor="middle" font-weight="600" fill="#fff"') + txt(bx + BW / 2, R + 38, board.ref, 'text-anchor="middle" font-size="12" fill="#d3bfb0"');
    bp.forEach((rows, i) => rows.forEach(r => {
      const left = i === 0, x = left ? bx : bEnd, pin = split(r.p)[1];
      out += `<circle cx="${x}" cy="${r.y}" r="5" fill="#f0a87d"/>`;
      if (r.tag) { const tx = left ? x + 10 : x - 10 - 50; out += `<rect x="${tx}" y="${r.y - 10}" width="50" height="20" rx="4" fill="${r.n.kind === 'ground' ? '#6b5548' : r.n.colour}"/>` + txt(tx + 25, r.y + 4, cut(pin, 7), 'font-size="12" font-weight="600" text-anchor="middle" fill="#fff"'); }
      else out += txt(left ? x + 12 : x - 12, r.y + 4, cut(pin, 9), `font-size="13" fill="#fff" text-anchor="${left ? 'start' : 'end'}"`);
    }));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wiring diagram" font-family="Figtree,system-ui,sans-serif" font-size="14" fill="var(--ink)"><g fill="none">${out.replace(/<text /g, '<text fill="var(--ink)" ').replace(/fill="var\(--ink\)" ([^>]*?)fill="/g, '$1fill="')}</g></svg>`;
}

// Rule checks for common beginner mistakes. Not a simulation.
function checkWiring(raw, code) {
  const w = cleanWiring(raw), bad = [], care = [], b = w.board, t = b ? b.type : 'none';
  const gnd = w.nets.filter(n => n.kind === 'ground');
  if (!gnd.length) bad.push('No common ground is shown. Every part needs its GND joined to the same ground.');
  const known = new Set([...(b ? [b.ref] : []), ...w.parts.map(p => p.ref)]);
  w.nets.forEach(n => n.pins.forEach(p => { if (!known.has(split(p)[0])) bad.push(`${n.name} connects to ${p}, which is not in the parts.`); }));
  w.nets.forEach(n => { if (n.pins.length < 2) care.push(`${n.name} has only one end (${n.pins[0]}).`); });
  const netsOf = ref => w.nets.filter(n => n.pins.some(p => split(p)[0] === ref));
  w.parts.forEach(p => {
    const ns = netsOf(p.ref);
    if (!ns.length) bad.push(`${p.name} (${p.ref}) is not connected to anything.`);
    if (/^led$/i.test(p.kind) && !/strip|ws28|neopixel|module|resistor/i.test(p.name + p.value) && !ns.some(n => n.kind === 'signal' && n.pins.some(q => /^R\d/i.test(split(q)[0])))) bad.push(`${p.name} (${p.ref}) has no series resistor. Add 220 to 330 ohm or it can burn out.`);
    if (/motor|relay|solenoid|pump/i.test(p.kind + ' ' + p.name) && !/driver|module|shield|servo|esc/i.test(p.name) && b && ns.some(n => n.kind === 'signal' && n.pins.some(q => split(q)[0] === b.ref))) bad.push(`${p.name} (${p.ref}) is driven straight from a board pin. Use a driver or transistor with a flyback diode.`);
  });
  const isE = /^esp32(-?wroom|-?devkit.*|-?wrover)?$/.test(t), isU = /uno|nano/.test(t);
  if (b) for (const { pin, use } of w.boardPins) {
    const m = pin.match(/(\d+)\s*$/), g = m ? +m[1] : null, out = /out|pwm|i2c|onewire|1-wire|servo|tx/.test(use);
    if (g == null) continue;
    if (isE && !/vin|3v3|5v|gnd|^en$/i.test(pin)) {
      if (g >= 6 && g <= 11) bad.push(`GPIO${g} runs the ESP32's flash memory. Using it crashes the board.`);
      if ([34, 35, 36, 39].includes(g) && out) bad.push(`GPIO${g} is input only and has no pull-up, but it is used as ${use}.`);
      if (g === 12) care.push('GPIO12 sets the flash voltage at start-up. If it is held high while booting, the ESP32 will not start. Move it if you can.');
      if ([0, 2, 5, 15].includes(g)) care.push(`GPIO${g} affects how the ESP32 boots. Unplug that wire if uploading fails.`);
      if ([1, 3].includes(g)) care.push(`GPIO${g} is the USB serial line. Uploads and Serial Monitor may fail.`);
      if (w.wifi && /adc|analog/.test(use) && [0, 2, 4, 12, 13, 14, 15, 25, 26, 27].includes(g)) bad.push(`GPIO${g} can't read analog values while Wi-Fi is on. Use GPIO32 to 39.`);
    }
    if (isU) {
      const an = /^\s*A\d/i.test(pin);
      if (!an && g < 2) care.push(`D${g} is the USB serial line. Uploads may fail while something is wired to it.`);
      if (!an && /pwm/.test(use) && ![3, 5, 6, 9, 10, 11].includes(g)) bad.push(`D${g} has no PWM. Use D3, D5, D6, D9, D10 or D11.`);
      if (!an && /adc|analog in/.test(use)) bad.push(`D${g} can't read analog values. Use A0 to A5.`);
    }
  }
  if (isE) w.nets.filter(n => n.kind === 'power' && Number(n.volts) >= 4.5).forEach(n => n.pins.forEach(p => { const [r, q] = split(p); if (r === b.ref && !/vin|5v|vbus|usb/i.test(q)) bad.push(`${n.name} goes into ${q}. ESP32 pins are 3.3 V only and 5 V will damage them.`); }));
  if (code && b) for (const { pin } of w.boardPins) { const m = pin.match(/(A?)(\d+)\s*$/i); if (m && !new RegExp(`(^|[^0-9A-Za-z])${m[1] ? 'A' : '(?:D|GPIO_NUM_|GPIO)?'}${m[2]}(?![0-9A-Za-z])`).test(code) && !/i2c|spi|uart/.test((w.boardPins.find(x => x.pin === pin) || {}).use || '')) care.push(`${pin} is wired but the code never mentions it. Check the pin numbers match.`); }
  return { bad: [...new Set(bad)], care: [...new Set(care)] };
}
