// How far a project has really been checked. Only what ran, or what you say you saw yourself, ever shows as done.
const checkWiring = (w, code) => { const r = Check.wiring(w, code) || { stop: [], care: [] }; return { bad: r.stop.map(Check.line), care: r.care.map(Check.line) }; };
const Proof = (() => {
  const when = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), many = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`, built = p => Check.wsig(p.wiring) + Check.sig(p.code || '');
  let last = null; function of(it, p = S.pack) {
    const c = last; if (c && c.a === it.a && c.w === p.wiring && c.k === p.code && c.pr === it.proof && c.n === p.review && c.st === p.steps) return c.r; const w = p.wiring, k = p.code, pr = it.proof || {}, L = Check.list(it.a), W = w ? Check.wiring(w, k) : null, M = w ? Check.match(it.a, w) : null, code = W ? [...W.stop, ...W.care].filter(f => f.id === 'code') : [];
    // what the last look found counts only while nothing has changed since
    const N = p.review, fresh = !!N && N.sig === Check.whole(it.a, p), hard = [...(W ? W.stop : []), ...L.stop.filter(f => !W || !W.stop.some(x => x.id === f.id))], eyes = fresh ? arr(N.faults).filter(f => f.state === 'left' && f.by === 'look') : [];
    const r = { L, W, M, code, N, fresh, eyes, stops: [...hard, ...eyes], compiled: k && pr.code && pr.code.s === Check.sig(k) ? pr.code.at : 0, bench: w && pr.bench && pr.bench.s === built(p) ? pr.bench.at : 0 }; last = { a: it.a, w, k, pr: it.proof, n: p.review, st: p.steps, r }; return r;
  }
  const fx = l => l.length ? `<ul class="finds">${l.map(f => `<li class="${f.lvl}"><i></i><div><b>${esc(f.t)}</b><p class="soft">${esc(f.why)}</p><p>${esc(f.fix)}</p></div></li>`).join('')}</ul>` : '';
  const mend = it => `<div class="acts"><button class="dark" data-act="mend" ${working(it) ? 'disabled' : ''}>Fix it with AI</button><button class="line" data-act="copyFaults">Copy the problems</button></div>`;

  const TICK = '<svg viewBox="0 0 22 22"><path d="M6.500 11.300l3 3 6-6.300"/></svg>', BANG = '<svg viewBox="0 0 22 22"><path d="M11 6v6M11 15.700v.1"/></svg>';
  // one quiet line under the title
  function line(it) {
    if (!it.a || (working(it) && it.work.k === 'pack')) return ''; const r = of(it), n = r.stops.length; if (n) return `<p class="soft sm vline ckl"><span class="no">${many(n, 'problem')} to fix before you ${r.W ? 'power this on' : 'buy the parts'}.</span> <button class="link" data-act="safety">${n === 1 ? 'See it' : 'See them'}</button></p>`;
    if (!r.W) return ''; return `<p class="soft sm vline ckl">Passed ${many(r.W.ran.length, 'wiring rule')}${r.fresh && r.N.looks ? ' and a second look' : ''}. ${r.bench ? `You had it working on ${when(r.bench)}.` : r.compiled ? 'The code compiles. Not tried on the bench yet.' : S.pack.code ? 'Not compiled or tried on the bench yet.' : 'Not tried on the bench yet.'} <button class="link" data-act="safety">Safety check</button></p>`;
  }
  const done = l => `<ul class="oks">${l.map(f => `<li>${TICK}<span><b>${esc(f.t)}</b><small>${esc(f.fix)}</small></span></li>`).join('')}</ul>`;
  // what the app's own review came to, in a few words
  function looked(r) {
    const N = r.N; if (!N) return ['', r.W ? 'Not done yet.' : '']; if (!r.fresh) return ['', `Done on ${when(N.at)}, but the project changed since.`]; if (!N.looks) return ['warn', 'Only the fixed rules ran.']; const f = arr(N.faults).filter(x => x.state === 'fixed').length, l = r.eyes.length;
    return l ? ['bad', `Found ${many(l, 'thing')} still to fix.`] : ['ok', f ? `Found ${many(f, 'problem')} on ${when(N.at)} and fixed ${f === 1 ? 'it' : 'them'}.` : `Nothing to fix, on ${when(N.at)}.`];
  }
  // the card on the overview
  function card(it) {
    if (working(it) && it.work.k === 'pack') return '';
    const r = of(it), W = r.W, k = S.pack.code, row = (s, t, d, b = '') => `<li class="${s}"><i>${{ ok: TICK, you: TICK, bad: BANG, warn: BANG }[s] || ''}</i><span><b>${t}</b><small>${d}</small></span>${b}</li>`, btn = (act, t, x = '') => `<button class="line" data-act="${act}"${x}>${t}</button>`, tab = (n, t = 'See') => btn('tab', t, ` data-tab="${n}"`), none = 'Nothing to check until the build is prepared.';
    const gap = r.M ? [r.M.need.length ? `${many(r.M.need.length, 'part')} missing from the list` : '', r.M.spare.length ? `${many(r.M.spare.length, 'part')} not wired` : '', r.M.other ? 'a different board' : ''].filter(Boolean) : [];
    return `<section class="card proof"><h3>How far this is checked</h3><ul>
    ${row(r.L.stop.length ? 'bad' : r.L.care.length ? 'warn' : 'ok', 'Parts that work together', r.L.stop.length ? esc(r.L.stop[0].t) + '.' : r.L.care.length ? esc(r.L.care[0].t) + '.' : 'No clash found in the list.', r.L.stop.length || r.L.care.length ? tab('parts') : '')}
    ${row(!W ? '' : W.stop.length ? 'bad' : W.care.length ? 'warn' : 'ok', 'Wiring', !W ? none : W.stop.length ? `${many(W.stop.length, 'thing')} to fix.` : `Passed ${many(W.ran.length, 'rule')}${W.care.length ? `, ${many(W.care.length, 'thing')} to watch` : ''}.`, W ? tab('wiring') : '')}
    ${row(!r.M ? '' : gap.length ? 'warn' : 'ok', 'Parts list and wiring agree', !r.M ? none : gap.length ? cap(and(gap)) + '.' : 'Every wired part is in the list.', gap.length ? tab('parts') : '')}
    ${(([s, d]) => row(s, 'Second look, like an engineer', d || none, W ? btn('safety', 'See') : ''))(looked(r))}
    ${k || !W || hasBoard(S.pack.wiring) ? row(r.compiled ? 'you' : '', 'The code compiles', r.compiled ? `You said so on ${when(r.compiled)}.` : k ? 'Not tested.' : none, k && !r.compiled ? tab('code', 'Test it') : '') : ''}
    ${row(r.bench ? 'you' : '', 'It works on the bench', r.bench ? `You said so on ${when(r.bench)}.` : 'Not tested.', W && !r.bench ? btn('worked', 'It works') : '')}</ul>
    <div class="acts"><button class="dark" data-act="safety">Run a safety check</button></div><p class="soft sm">The app does the first four by itself for every project. Only you can do the last two, and they go back to not tested when the code or wiring changes.</p></section>`;
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);

  // ---------- wiring ----------
  function wiring(it) {
    const { W } = of(it), n = W.stop.length, m = W.care.length, R0 = W.rails.filter(r => r.max);
    const amp = v => v >= 1000 ? `${Math.round(v / 100) / 10} A` : `${Math.round(v / 5) * 5} mA`;
    const top = working(it) && it.work.k === 'pack' ? '' : `<section class="card chk"><h3>${n ? `Fix ${n === 1 ? 'this' : `these ${n}`} before you power it on` : `Passed ${many(W.ran.length, 'rule')}${m ? `, ${many(m, 'thing')} to watch` : ''}`}</h3><p class="soft">${n ? 'These can damage a part, or stop it from working.' : 'No rule was broken. This is not a simulation, so still add and test one part at a time.'}</p>${fx(W.stop)}${n ? mend(it) : ''}${n && m ? '<h4>Also watch these</h4>' : ''}${fx(W.care)}${W.ask.length ? `<h4>Not checked</h4>${fx(W.ask)}` : ''}<details data-ran><summary>What was checked</summary><ul>${list(W.ran)}</ul></details></section>`;
    return { top, bad: top && n, power: R0.length ? `<section class="card power"><h3>Power</h3><p class="soft">What each supply has to give, against what it can.</p><div class="pws">${R0.map(r => { const over = r.use > r.max, near = !over && r.top > r.max; return `<div class="pw${over ? ' over' : near ? ' near' : ''}"><p><b>${esc(r.who)}</b><span>${amp(r.use)} of ${amp(r.max)}</span></p><div class="pwb" role="img" aria-label="${amp(r.use)} of ${amp(r.max)} in use"><i style="width:${Math.min(100, r.use / r.max * 100).toFixed(1)}%"></i></div><small>${esc(and(tally(r.load)))}${r.top > r.use * 1.2 ? `. Up to ${amp(r.top)} for a moment` : ''}</small></div>`; }).join('')}</div><p class="soft sm">Usual figures from datasheets. Real parts vary.</p></section>` : '' };
  }
  const tally = l => { const m = new Map(); for (const [n] of l) m.set(n, (m.get(n) || 0) + 1); return [...m].map(([n, k]) => k > 1 ? `${k} × ${n}` : n); };

  // ---------- code and bench ----------
  function code(it) {
    const r = of(it), B = Check.boardOf(S.pack.wiring && S.pack.wiring.board); return `${r.code.length ? `<section class="card chk">${fx(r.code)}</section>` : ''}<section class="card comp"><h3>${r.compiled ? 'It compiles' : 'Does it compile?'}</h3><p class="soft">${r.compiled ? `You said so on ${when(r.compiled)}. If the code changes, this goes back to not tested.` : `Not tested. Only the Arduino IDE can tell. Open the file, pick your ${B ? esc(B.say) : 'board'} under Tools, Board, and press Verify.`}</p><div class="acts">${r.compiled ? '<button class="line" data-act="compiled" data-off="1">It doesn\'t any more</button>' : '<button class="dark" data-act="ino">Download for Arduino IDE</button><button class="line" data-act="compiled">It compiled</button><button class="line" data-act="broke">It shows an error</button>'}</div></section>`;
  }
  const bench = it => { const r = of(it); return `<section class="card comp"><h3>${r.bench ? 'It works' : 'Does it work?'}</h3><p class="soft">${r.bench ? `You had it working on ${when(r.bench)}.` : 'Tell the app when your build does what it should. That is the only real test.'}</p><div class="acts">${r.bench ? '<button class="line" data-act="worked" data-off="1">Undo</button>' : '<button class="dark" data-act="worked">It works</button>'}</div></section>`; };

  // ---------- parts ----------
  const FROM = { post: 'Shown in the post', swap: 'Swapped for Mumbai', guess: 'The app\'s guess', you: 'Your choice' }, from = (it, p) => (it.sure || {})[p.key] ? 'you' : Check.origin(it.a, p);
  function partsTop(it) {
    const r = of(it), M = r.M, fits = M && !M.ok ? `<section class="card pcheck"><h3>The wiring needs something else</h3>${M.other ? `<p class="soft">The list has ${esc(M.other[0])}, and the wiring is for ${esc(M.other[1])}.</p>` : ''}${M.need.length ? `<p class="soft">Wired, but not in this list:</p><ul class="adds wide">${M.need.map(p => `<li><span><b>${esc(p.name)}${p.qty > 1 ? ` × ${p.qty}` : ''}</b></span></li>`).join('')}</ul>` : ''}${M.spare.length ? `<p class="soft">In this list, but not wired: ${esc(and(M.spare))}.</p>` : ''}<div class="acts">${M.need.length ? `<button class="dark" data-act="addNeed">Add ${M.need.length === 1 ? 'it' : 'them'} to the list</button>` : ''}${M.other || M.spare.length ? '<button class="line" data-act="redo" data-what="wiring">Make the wiring again</button>' : ''}</div></section>` : '';
    return `${r.L.stop.length || r.L.care.length ? `<section class="card chk"><h3>${r.L.stop.length ? 'Fix this before you buy' : 'Before you buy'}</h3>${fx([...r.L.stop, ...r.L.care])}${r.L.stop.length ? mend(it) : ''}</section>` : ''}${fits}`;
  }
  const partsSum = it => { if (it.past) return ''; const n = { post: 0, swap: 0, guess: 0, you: 0 }; for (const p of arr(it.a.parts)) n[from(it, p)]++; return `<p class="soft sm">${cap(and([n.post ? `${n.post} shown in the post` : '', n.swap ? `${n.swap} swapped for Mumbai` : '', n.you ? `${n.you} chosen by you` : '', n.guess ? `${n.guess} guessed by the app` : ''].filter(Boolean)))}.${n.guess ? ' Check the guesses.' : ''}</p>`; };
  const partFrom = (it, p) => { const f = from(it, p), at = f === 'post' ? Check.seenAt(it.a, p) : ''; return `<small class="fr">${f === 'guess' ? '<b>The app\'s guess</b>' : f === 'you' && it.past ? 'From your file' : FROM[f]}${at ? ` at ${esc(at)}` : ''}${it.work ? '' : `<span>${f === 'guess' ? `<button class="link" data-act="sure" data-key="${esc(p.key)}">That's right</button>` : ''}<button class="link" data-act="editPart" data-key="${esc(p.key)}">Change</button></span>`}</small>`; };
  const partForm = p => `<form class="pe" id="partForm" data-key="${esc(p.key)}"><label>Part<input id="peName" type="text" maxlength="90" value="${esc(p.name)}" required></label><label>Exact type<input id="peSpec" type="text" maxlength="160" value="${esc(p.spec || '')}" placeholder="Voltage, value or version"></label><label>How many<input id="peQty" type="number" min="1" max="200" inputmode="numeric" value="${Math.max(1, num(p.qty, 1))}"></label><label>₹ for one<input id="peInr" type="number" min="0" inputmode="numeric" value="${p.key === '+' ? '' : num(p.inr)}"></label><div class="acts"><button class="dark">Save</button><button type="button" class="line" data-act="editPart" data-key="">Cancel</button>${p.key === '+' ? '' : `<button type="button" class="link" data-act="dropPart" data-key="${esc(p.key)}">Remove it</button>`}</div></form>`;
  const partAdd = it => it.work ? '' : S.edit === '+' ? `<div class="pt"><span></span>${partForm({ key: '+', name: '', qty: 1 })}</div>` : '<div class="acts"><button class="line" data-act="editPart" data-key="+">Add a part</button></div>';

  // ---------- what the buttons do ----------
  const faults = it => { const r = of(it); return [...r.stops, ...(r.W ? r.W.care.filter(f => ['level', 'budget', 'board', 'code'].includes(f.id)) : [])].map(Check.line); };
  const put = (it, p) => saveIdea(openId, { proof: { ...(it.proof || {}), ...p } });
  // A changed list is a new version, so the old one is always there to go back to.
  const newList = (parts, name) => { const id = openId; return tryIt(async () => { const r = await Net.call('version', { id, inc: { note: { name, changed: [] }, project: { parts } }, rev: Net.rev }); packKey = ''; Net.merge(r); S.edit = ''; if (openId === id) S.tk.vers = r.vers; render(true); say(`${name}. The old list is kept under Tinker.`); if (!window.DRAFT) acts.shop(); }, 'tk'); };
  function submit(f) { const it = S.ideas.get(openId), k = f.dataset.key, P = arr(it.a.parts), name = val('peName'), spec = val('peSpec'), qty = Math.max(1, num(val('peQty'), 1)), cost = num(val('peInr')); if (!name) return;
    if (k === '+') return newList([...P, { key: `${slug(name).slice(0, 40)}-${P.length + 1}`, name, spec, qty, inr: cost, optional: false, find: name, ask: spec ? `${name}, ${spec}` : name, from: 'you' }], `Added ${name}`);
    const p = P.find(x => x.key === k); if (!p) return; const same = name === p.name; if (same && spec === (p.spec || '') && qty === num(p.qty, 1) && cost === num(p.inr)) { S.edit = ''; return render(true); } newList(P.map(x => x.key === k ? { ...x, name, spec, qty, inr: cost, from: 'you', at: '', ...(same ? { find: x.find, ask: spec && spec !== p.spec ? `${name}, ${spec}` : x.ask } : { find: name, ask: spec ? `${name}, ${spec}` : name }) } : x), same ? `Changed ${name}` : `${p.name} became ${name}`); }
  const mine = {
    async safety() { try { await part('safety'); } catch { return say('Connect to the internet once, then try again.', true); } if (openId) Safety.open(openId); },
    seeFaults() { const r = of(S.ideas.get(openId)); acts.tab({ dataset: { tab: r.W && r.W.stop.length ? 'wiring' : 'parts' } }); toTabs(); },
    copyFaults() { copy(faults(S.ideas.get(openId)).map(x => '- ' + x).join('\n')); },
    mend() { makePack(openId, [], 'mend'); say('Sending the problems to the AI. The fixed plan takes a minute or two.', false, 'busy'); },
    compiled(b) { const it = S.ideas.get(openId); put(it, { code: b.dataset.off ? null : { at: Date.now(), s: Check.sig(S.pack.code) } }); say(b.dataset.off ? 'Back to not tested.' : 'Good. That is one real test done.'); render(true); },
    worked(b) { const it = S.ideas.get(openId); put(it, { bench: b.dataset.off ? null : { at: Date.now(), s: built(S.pack) }, ...(!b.dataset.off && S.pack.code ? { code: { at: Date.now(), s: Check.sig(S.pack.code) } } : {}) }); say(b.dataset.off ? 'Back to not tested.' : 'Well done. It works on a real bench now.', false, b.dataset.off ? '' : 'happy'); render(true); },
    broke() { drafts.ask = 'The Arduino IDE shows this error when I press Verify:\n'; acts.tab({ dataset: { tab: 'ask' } }); requestAnimationFrame(() => requestAnimationFrame(() => { const t = $('ask'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } })); },
    async ino() { const it = S.ideas.get(openId), n = slug(it.a.title).slice(0, 40).replace(/^-+|-+$/g, '') || 'project', B = S.pack.wiring && S.pack.wiring.board, text = [`Open ${n}.ino in the Arduino IDE. Extract the zip first, and keep the file inside its folder.`, B ? `Tools, Board: pick the one for ${B.name}.` : '', 'The comment at the top of the file lists the libraries. Install them with Tools, Manage Libraries.', 'Then press Verify. That only shows that the code compiles. Test one part at a time after that.'].filter(Boolean).join('\r\n\r\n'); try { await Made.need(); } catch { return say('Connect to the internet once, then try again.', true); } if (await save(n + '-arduino.zip', await Files.zip([[`${n}/${n}.ino`, S.pack.code], ['read-me-first.txt', text]]), 'application/zip') !== false) say('Saved to your downloads. Extract it, open the .ino file and press Verify.'); },
    sure(b) { const it = S.ideas.get(openId); saveIdea(openId, { sure: { ...(it.sure || {}), [b.dataset.key]: 1 } }); render(true); },
    editPart(b) { S.edit = b.dataset.key; render(true); if (S.edit) setTimeout(() => $('peName') && $('peName').focus({ preventScroll: true }), 40); },
    dropPart(b) { const P = arr(S.ideas.get(openId).a.parts), p = P.find(x => x.key === b.dataset.key); if (p && P.length > 1) newList(P.filter(x => x !== p), `Removed ${p.name}`); },
    addNeed() { const it = S.ideas.get(openId), P = arr(it.a.parts), M = of(it).M; const next = P.map(p => { const m = M.need.find(n => n.more === p.key); return m ? { ...p, qty: Math.max(1, num(p.qty, 1)) + m.qty } : p; }); newList([...next, ...M.need.filter(n => !n.more).map(({ more, ...p }) => ({ ...p, from: 'guess' }))], M.need.length === 1 ? `Added ${M.need[0].name}` : `Added ${M.need.length} parts the wiring needs`); }
  };
  return { of, line, card, wiring, code, bench, fx, done, partsTop, partsSum, partFrom, partForm, partAdd, submit, acts: mine };
})();
