// The safety check you can run whenever you like. Everything it shows really ran just now, and the list at the
// bottom is for your own hands, because no program can see a loose wire.
const Safety = (() => {
  let on = '', timer = 0, seen = 0; const el = () => $('safeBox'), TICK = '<svg viewBox="0 0 22 22"><path d="M6.500 11.300l3 3 6-6.300"/></svg>', BANG = '<svg viewBox="0 0 22 22"><path d="M11 6v6M11 15.700v.1"/></svg>', when = at => { const d = new Date(at), t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); return Date.now() - at < 6e4 ? 'just now' : d.toDateString() === new Date().toDateString() ? `today at ${t}` : `on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`; };
  const things = (a, w) => [...arr(a.parts).map(p => ({ n: p.name, f: Check.facts(p.name, p.spec || '') })), ...arr(w && w.parts).map(p => ({ n: p.name, f: Check.facts(p.name || '', p.value || ''), ref: p.ref, kind: p.kind }))], is = (T, ...k) => T.filter(x => x.f && k.includes(x.f.t));
  // What was checked, in the words a person would use.
  function groups(it, p) {
    const w = p.wiring, r = Proof.of(it, p), T = things(it.a, w), all = [...r.L.stop, ...r.L.care, ...(r.W ? [...r.W.stop, ...r.W.care] : [])], amp = v => v >= 1000 ? `${Math.round(v / 100) / 10} A` : `${Math.round(v / 5) * 5} mA`, rail = r.W && r.W.rails.filter(x => x.max).sort((x, y) => y.use / y.max - x.use / x.max)[0];
    const row = (t, ids, fine, need) => { const F = all.filter(f => ids.includes(f.id)), s = F.filter(f => f.lvl === 'stop'), one = (s[0] || F[0]); return F.length ? { s: s.length ? 'bad' : 'warn', t, d: `${one.t}.${F.length > 1 ? ` And ${F.length - 1} more.` : ''}` } : need && !w ? { s: '', t, d: 'Checked once the build is prepared.' } : { s: 'ok', t, d: fine }; };
    const gap = r.M && !r.M.ok, code = r.code.length;
    return [row('Battery and charging', ['charger'], is(T, 'cell', 'holder', 'charger').length ? 'The charger fits the battery.' : 'No rechargeable battery in this project.'),
      row('Enough power', ['budget', 'nopower', 'board', 'cap'], rail ? `The busiest supply gives ${amp(rail.use)} of its ${amp(rail.max)}.` : 'Every part has power and ground.', true),
      row('Right voltage on every pin', ['over', 'under', 'level', 'uart'], 'No pin gets more than it can take.', true),
      row('No short circuits', ['short', 'ground', 'twice', 'ghost', 'unwired', 'loose'], 'Power never meets ground, and all grounds join.', true),
      row('Everything the right way round', ['flip'], 'Batteries, LEDs and capacitors are drawn with plus to plus.', true),
      row('Motors, relays and lights', ['direct', 'driver', 'flyback', 'base', 'gate', 'led'], is(T, 'dc', 'motor', 'servo', 'stepper', 'bldc', 'relay', 'pump', 'solenoid').length || T.some(x => /motor|servo|pump|relay/i.test(x.n)) ? w ? 'Each one has its driver, and nothing big hangs on a pin.' : 'The list has something to drive them.' : 'No motor or relay in this project.', false),
      row('Board pins', ['pin', 'boot', 'button', 'i2c', 'spi', 'pull'], 'Every wire is on a pin that can do its job.', true),
      row('Mains power', ['mains'], 'None. Everything is low voltage.'),
      !w ? { s: '', t: 'Parts, wiring and code agree', d: 'Checked once the build is prepared.' } : gap || code ? { s: 'warn', t: 'Parts, wiring and code agree', d: code ? r.code[0].t + '.' : 'The parts list and the wiring differ.' } : { s: 'ok', t: 'Parts, wiring and code agree', d: 'Same parts, same pins.' }];
  }
  // Things only a person at the bench can check, made from this project's own wiring.
  function hands(a, w) {
    if (!w) return []; const out = [], T = things(a, w).filter(x => x.ref), nets = arr(w.nets), G = nets.filter(n => n.kind === 'ground'), V = nets.filter(n => n.kind === 'power'), add = (id, t, d) => out.push({ id, t, d }), of = ref => nets.filter(n => arr(n.pins).some(p => String(p).split('.')[0] === ref)), name = p => { const [r, q] = split(p), x = arr(w.parts).find(y => y.ref === r); return `${x ? x.name : w.board && w.board.ref === r ? w.board.name : r} ${q}`; };
    if (V.length && G.length) add('beep', 'Look for shorts with a multimeter', `Power off, set it to beep. Touch ${and(V.slice(0, 3).map(n => esc(n.name)))}, each against ${esc(G[0].name)}. It must stay silent.`);
    const buck = T.find(x => x.f && x.f.t === 'reg' && /lm2596|buck|step|mt3608|boost|xl\d/i.test(x.n)); if (buck) add('set', `Set the ${esc(buck.n)} first`, 'Turn its screw until the meter shows the right voltage, before the board is connected to it.');
    const cell = T.filter(x => x.f && ['cell', 'supply'].includes(x.f.t))[0]; if (cell) { const plus = of(cell.ref).find(n => n.kind !== 'ground'), to = plus && plus.pins.find(p => split(p)[0] !== cell.ref); add('plus', `Follow the + wire of the ${esc(cell.n)}`, to ? `It has to end at ${esc(name(to))}. Swapped wires can kill the board at once.` : 'Plus to plus and minus to minus. Swapped wires can kill the board at once.'); }
    const pol = T.filter(x => (x.f && x.f.t === 'led') || /electrolytic|\d{2,}\s*uf/i.test(x.n + ' ' + (arr(w.parts).find(p => p.ref === x.ref) || {}).value) || /1n4|1n5|diode/i.test(x.n)); if (pol.length) add('way', 'Check the parts that only work one way round', and([...new Set(pol.map(x => /led/i.test(x.n) ? 'the long leg of an LED is plus' : /diode|1n/i.test(x.n) ? 'the stripe on a diode points to plus' : 'the stripe on a capacitor goes to ground'))]).replace(/^./, c => c.toUpperCase()) + '.');
    if (T.some(x => /motor|servo|prop|pump|fan/i.test(x.n))) add('free', 'Let it move freely', `${T.some(x => /prop|bldc|brushless|8520/i.test(x.n)) || arr(a.parts).some(p => /propeller/i.test(p.name)) ? 'Take the propellers off' : 'Lift it off the table'} for the first test, and keep fingers and hair away.`);
    if (w.board && w.board.ref) add('usb', 'Start with the board alone', 'Power it from USB with nothing else connected, then add one part at a time.');
    if (T.some(x => /li-?po|li-?ion|18650|lithium/i.test(x.n))) add('cell', 'Charge it where you can see it', 'On a hard surface that does not burn, never overnight, and never a swollen cell.');
    add('feel', 'First power-on: five seconds', 'Switch it on, then off. Nothing should be hot, smell or crackle. Only then leave it on.'); return out;
  }
  const mark = (s, i) => `<i class="mk ${s}${i === undefined ? '' : i < seen ? '' : ' wait'}">${{ ok: TICK, bad: BANG, warn: BANG }[s] || ''}</i>`;
  function body(it) {
    const p = S.pack, w = p.wiring, r = Proof.of(it), g = groups(it, p), H = hands(it.a, w), n = r.stops.length, watch = g.filter(x => x.s === 'warn').length, ready = seen >= g.length, N = r.N, busyNow = working(it) && it.work.k === 'pack', did = it.hand && it.hand.s === Check.wsig(w) ? arr(it.hand.d) : [], fixed = N ? arr(N.faults).filter(f => f.state === 'fixed') : [], left = r.eyes;
    const head = !ready ? ['', 'Checking', 'Going through the parts, the wiring and the code.'] : n ? ['bad', n === 1 ? 'One thing to fix first' : `${n} things to fix first`, w ? 'Don\'t power it on yet.' : 'Don\'t buy the parts yet.'] : !w ? ['ok', 'Nothing wrong in the parts list', 'The rest is checked once the build is prepared.'] : ['ok', 'Nothing found that needs fixing', watch ? `${watch === 1 ? 'One thing' : `${watch} things`} to keep an eye on.` : 'Everything below passed.'];
    const eyes = !w ? '' : `<section><h3>A second look by the AI</h3>${busyNow ? `<div class="busyline"><i class="scan"></i><span>${esc(it.work.stage)}</span></div>` : N && r.fresh ? `<p class="soft">${N.looks ? `It read the whole project as an engineer who did not make it, ${when(N.at)}.` : esc(N.off || 'Only the fixed rules ran.')}${N.looks && !left.length ? ' It found nothing left to fix.' : ''}</p>${fixed.length ? `<h4>Already fixed</h4>${Proof.done(fixed)}` : ''}${left.length ? `<h4>Still to fix</h4>${Proof.fx(left)}` : ''}${arr(N.fine).length ? `<h4>What it worked out and found right</h4><ul class="oks">${N.fine.map(x => `<li>${TICK}<span>${esc(x)}</span></li>`).join('')}</ul>` : ''}` : `<p class="soft">${N ? 'The project changed since the last look.' : 'Not done for this project yet.'} It reads everything again as an engineer who did not make it.</p>`}${busyNow ? '' : `<div class="acts"><button class="line" data-safe="look">${N && r.fresh && N.looks ? 'Look again' : 'Ask for a second look'}</button></div>`}</section>`;
    return `<header><div><h2 id="safeT">Safety check</h2><p class="soft">${esc(it.a.title)}</p></div><button class="x" data-safe="shut" aria-label="Close">${ic('x')}</button></header>
    <div class="verd ${head[0]}">${mark(head[0])}<div><b>${head[1]}</b><p>${head[2]}</p></div></div>
    <ul class="sgrp">${g.map((x, i) => `<li>${mark(x.s, i)}<span><b>${x.t}</b><small>${i < seen ? esc(x.d) : ''}</small></span></li>`).join('')}</ul>
    ${ready && n ? `<div class="acts"><button class="dark" data-safe="mend" ${busyNow ? 'disabled' : ''}>Fix it with AI</button><button class="line" data-safe="see">Show me</button></div>` : ''}
    ${eyes}${H.length ? `<section><h3>Do these by hand before the first power-on</h3><ul class="byhand">${H.map(h => `<li><label><input type="checkbox" data-hand="${h.id}" ${did.includes(h.id) ? 'checked' : ''}><span><b>${h.t}</b><small>${h.d}</small></span></label></li>`).join('')}</ul></section>` : ''}
    <p class="soft sm">Rules and AI can still miss something. If a part gets hot, smells or swells, pull the plug first.</p>`;
  }
  function draw() { const d = el(), it = S.ideas.get(on); if (!d || !d.open) return; if (!it || openId !== on) return d.close(); const t = document.createElement('div'); t.innerHTML = body(it); morph(d.firstElementChild, t); }
  function open(id) {
    let d = el(); if (!d) {
      d = document.createElement('dialog'); d.id = 'safeBox'; d.innerHTML = '<div></div>'; d.setAttribute('aria-labelledby', 'safeT'); document.body.append(d); d.addEventListener('close', () => { clearInterval(timer); on = ''; }); addEventListener('hashchange', () => d.open && d.close());
      d.addEventListener('click', e => { if (e.target === d) return d.close(); const b = e.target.closest('[data-safe]'); if (!b) return; const k = b.dataset.safe; if (k === 'shut') d.close(); if (k === 'see') { d.close(); Proof.acts.seeFaults(); } if (k === 'mend') { Proof.acts.mend(); draw(); } if (k === 'look') makePack(on, [], 'look').then(draw); });
      d.addEventListener('change', e => { const k = e.target.dataset.hand, it = S.ideas.get(on); if (!k || !it) return; const s = Check.wsig(S.pack.wiring), l = it.hand && it.hand.s === s ? arr(it.hand.d) : []; saveIdea(on, { hand: { s, d: e.target.checked ? [...l, k] : l.filter(x => x !== k) } }); });
    }
    on = id; seen = calm ? 99 : 0; d.showModal(); draw(); d.scrollTop = 0; clearInterval(timer); if (!calm) timer = setInterval(() => { seen++; draw(); if (seen > 8) clearInterval(timer); }, 90);
  }
  return { open, draw, groups, hands, get on() { return on; } };
})();
