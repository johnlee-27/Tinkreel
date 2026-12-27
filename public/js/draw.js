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
