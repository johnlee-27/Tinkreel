// Tinkreel: a project that is already finished, added from one file that the person's own AI writes.
const Past = (() => {
  const P0 = () => ({ show: false, box: false, text: '', err: '', ask: '', part: null, got: null, hid: 0, f: {}, pic: '', into: '' }), st = () => S.past ||= P0();
  const COPY = '<button class="line" data-act="paCopy">Copy the prompt</button>', mine = () => { const p = st(), b = p.into && S.built.get(p.into); if (p.into && !b) p.into = ''; return b; };

  // ---------- opening the file ----------
  // A Word file is a zip with the text inside it.
  async function word(buf) {
    const v = new DataView(buf), n = buf.byteLength; let e = n - 22; while (e >= 0 && e > n - 66000 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0 || v.getUint32(e, true) !== 0x06054b50) return '';
    for (let k = v.getUint16(e + 10, true), at = v.getUint32(e + 16, true); k-- && at + 46 <= n && v.getUint32(at, true) === 0x02014b50;) {
      const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), L = v.getUint16(at + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, at + 46, L)), from = v.getUint32(at + 42, true); at += 46 + L + v.getUint16(at + 30, true) + v.getUint16(at + 32, true); if (name !== 'word/document.xml') continue;
      const s = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true); let b = new Blob([new Uint8Array(buf, s, size)]).stream(); if (how === 8) b = b.pipeThrough(new DecompressionStream('deflate-raw')); const r = b.getReader(), dec = new TextDecoder(); let x = '';
      for (;;) { const { done, value } = await r.read(); if (done) break; x += dec.decode(value, { stream: true }); if (x.length > 12e6) { r.cancel(); throw new Error('That file is too big to be a project.'); } }
      const E = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }; return x.replace(/<w:(instrText|delText)\b[^>]*>[^<]*<\/w:\1>/g, '').replace(/<w:tab\b[^>]*>/g, '\t').replace(/<w:(?:br|cr)\b[^>]*>|<w:p(?:\s[^>]*)?\/>|<\/w:p>/g, '\n').replace(/<[^>]*>/g, '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (a, d, h, w) => d || h ? String.fromCodePoint(Math.min(0x10ffff, d ? +d : parseInt(h, 16))) : E[w] || a);
    } return '';
  }
  async function open(f) {
    const b = new Uint8Array(await f.slice(0, 5).arrayBuffer()), is = t => [...t].every((c, i) => b[i] === c.charCodeAt(0)); if (is('%PDF')) return miss('That is a PDF, and the text in those comes out broken. Ask your AI for the same thing as a .txt file, or paste its answer here.');
    if (/^(image|video|audio)\//.test(f.type)) return miss('That is not the project file. Look for the text file your AI made. You can add a photo in the next step.'); if (f.size > 8e6) return miss('That file is too big to be a project. It should be under 8 MB.');
    if (is('PK')) { let t = ''; try { t = await word(await f.arrayBuffer()); } catch (e) { return miss(/too big/.test(e.message) ? e.message : 'That file could not be opened. Ask your AI for a .txt file, or paste its answer here.'); } return t ? read(t) : miss('That is a zip or another kind of document. Ask your AI for a .txt file, or paste its answer here.'); }
    if (f.size > 2e6) return miss('That file is too big to be a project. It should be under 2 MB.'); read(await f.text());
  }

  // ---------- reading it ----------
  function miss(m, ask = '', part = null) { Object.assign(st(), { err: m, ask, part }); render(true); }
  function read(text) {
    text = String(text); if (!text.trim()) return miss('Add the file your AI gave you, or paste its whole answer.'); if (text.trim().startsWith(Tinker.PAST.slice(0, 60)) && !/^\[\[tinkreel:project\]\]$/m.test(text)) return miss('That is the prompt itself. Send it to your AI, and bring back what it answers.');
    if (/^\s*<(!doctype|html)/i.test(text)) return miss('That is a web page, not a project file. Ask your AI for a .txt file, or paste its answer here.'); const { got, trouble, some } = Tinker.read(text), bad = Object.keys(trouble), n = bad.map(k => Tinker.NAME[k]), what = some || got.past ? got : null;
    if (bad.length) return miss(`The ${and(n)} ${n.length > 1 || /s$/.test(n[0]) ? 'are' : 'is'} ${Object.values(trouble).includes('cut') ? 'cut off' : 'not complete'}. Ask your AI for ${n.length > 1 ? 'those parts' : 'that part'} again and paste both answers here, one after the other.`, Tinker.again(got.project && got.project.title || 'the project', trouble), what);
    if (!what) return miss('That is not in the form Tinkreel reads. Give it to your AI together with the prompt from step 1, and add what comes back.', Tinker.PAST); take(what);
  }
  function take(got) {
    const p = st(), b = mine() || {}, w = got.past || {}, a = got.project || {}, hid = got.code ? Tinker.hide(got.code) : { n: 0 }; if (hid.n) got = { ...got, code: hid.code };
    Object.assign(p, { got, hid: hid.n, err: '', ask: '', part: null, box: false, text: '', f: { title: b.title || a.title || '', notes: b.notes || w.mine || a.one_line || '', semester: num(b.semester) || w.semester || num(S.me.semester, 1), when: w.when || b.when || '', hours: num(b.hours) || w.hours || '', cost: num(b.cost) || w.cost || '', own: { shared: 2, small: 3 }[w.share] || (w.share ? 1 : num(w.team) > 1 ? 2 : 1), worked: w.worked || '' } });
    say(''); render(true); requestAnimationFrame(() => requestAnimationFrame(() => { const e = $('pastTop'); if (e) e.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }));
  }

  // ---------- what it looks like ----------
  const file = (id, name, more) => `<label class="btn line pickf">${name}<input type="file" id="${id}" ${more}></label>`;
  function card() {
    const p = st(), b = mine();
    return `<section class="card" id="pastTop"><h3>${b ? `Add the details of ${esc(b.title)}` : 'From your AI chat'}</h3><p class="soft">${b ? 'What you already wrote stays. The file adds the parts, wiring, code and steps. <button class="link" data-act="paInto">Add a new project instead</button>' : 'Did ChatGPT, Claude or Gemini help you make it? That chat already knows the parts, the wiring and the code. Let it write them down, so you don\'t have to type anything.'}</p>
    <ol class="how3"><li><h4>Copy the prompt</h4><p class="soft">It tells your AI what goes in the file and what stays out.</p><div class="acts"><button class="dark" data-act="paCopy">Copy the prompt</button><button class="link" data-act="paShow" aria-expanded="${p.show}">${p.show ? 'Hide it' : 'Read it first'}</button></div>${p.show ? `<textarea id="pastPrompt" readonly spellcheck="false" aria-label="The prompt">${esc(Tinker.PAST)}</textarea>` : ''}</li>
    <li><h4>Send it in the chat where you made the project</h4><p class="soft">It may ask a few things first, like how long it took and what went wrong. If that chat is gone, start a new one and add your code, photos or report.</p></li>
    <li><h4>Add the file it gives you</h4><p class="soft">No file? Copy its whole answer and paste that.</p><div class="acts">${file('pastFile', 'Add the file', 'accept=".txt,.md,.json,.docx,text/plain,text/markdown,application/json"')}<button class="line" data-act="paPaste">Paste the answer</button></div>
    ${p.box ? `<label class="fl">The AI's answer<textarea data-past="text" id="pastText" rows="6" spellcheck="false">${esc(p.text)}</textarea></label><div class="acts"><button class="dark" data-act="paRead">Read it</button></div>` : ''}${p.err ? `<div class="note stop" role="alert"><p>${esc(p.err)}</p>${p.ask || p.part ? `<div class="acts">${p.ask === Tinker.PAST ? COPY : p.ask ? '<button class="line" data-act="paAgain">Copy what to tell your AI</button>' : ''}${p.part ? '<button class="line" data-act="paGo">Go on without it</button>' : ''}</div>` : ''}</div>` : ''}
    ${window.DRAFT ? '<p class="soft sm drf">Only in this draft: <button class="link" data-act="paSample">try it with a made-up file</button>.</p>' : ''}</li></ol></section>`;
  }
  const HAVE = [['project', g => plural(arr(g.project && g.project.parts).length, 'part'), 'parts'], ['wiring', g => plural(g.wiring.nets.length, 'wire'), 'wiring'], ['code', g => plural(g.code.trim().split('\n').length, 'line') + ' of code', 'code'], ['steps', g => plural(g.steps.length, 'step'), 'steps'], ['model', () => 'A 3D model', '3D model']];
  const has = (g, k) => k === 'project' ? arr(g.project && g.project.parts).length > 0 : !!g[k], opts = (L, on) => L.map(([k, t]) => `<option value="${k}"${String(k) === String(on) ? ' selected' : ''}>${t}</option>`).join('');
  // What it says about the person. Skills that were already counted for this project are never taken away.
  const gain = (a, b) => { const e = earned(a, num(st().f.own, 1)); if (b) { for (const k of KEYS) if (num((b.skills || {})[k]) > num(e.skills[k])) e.skills[k] = num(b.skills[k]); e.level = Math.max(e.level, num(b.level)); e.tech = [...new Set([...arr(b.tech), ...e.tech])]; } return e; };
  function review() {
    const { got: g, f, pic, hid } = st(), b = mine(), yes = HAVE.filter(([k]) => has(g, k)), no = HAVE.filter(([k]) => !has(g, k) && !(k === 'code' && g.wiring && !g.wiring.board)), e = gain({ ...g.project, title: f.title }, b), sk = KEYS.filter(k => e.skills[k]), unsure = arr(g.past && g.past.unsure), old = b && (b.thumb || b.cover), it = b && S.ideas.get(b.idea);
    return `<section class="card pastok" id="pastTop"><header><h3>Check it, then add it</h3><button class="link" data-act="paNo">Start over</button></header>
    <div class="pcols"><div class="pside"><label class="shot pickf">${pic ? `<img class="cov" src="${pic}" alt="Your photo">` : old && !it ? cover(st().into, b) : `<span class="np">${bot('open')}<b>Add a photo of it</b></span>`}<input type="file" id="pastPic" accept="image/*" aria-label="${pic || old ? 'Change the photo' : 'Add a photo of it'}"></label><p class="soft sm">${pic || (old && !it) ? 'Tap the photo to change it.' : g.model ? 'Without a photo, the picture is taken from its 3D model.' : 'A real photo looks best. Without one, the app draws a picture.'}</p>
    <h4>In the file</h4><div class="got">${yes.map(([, n]) => `<span>${n(g)}</span>`).join('') || '<span>Only how it went</span>'}</div>${no.length ? `<p class="soft sm">Not in it: ${esc(and(no.map(x => x[2])))}. The app can make ${no.length > 1 ? 'them' : 'it'} later, from what is there.</p>` : ''}
    ${hid ? `<p class="soft sm">${hid === 1 ? 'A password, key or number was' : `${hid} passwords, keys or names were`} left in the code. ${hid === 1 ? 'It is' : 'They are'} taken out, so nobody sees ${hid === 1 ? 'it' : 'them'} if you share this.</p>` : ''}
    ${unsure.length ? `<h4>Your AI was not sure about</h4><ul class="sm">${list(unsure.slice(0, 6))}</ul>` : ''}</div>
    <form class="f" id="pastForm"><label class="wide">Name<input data-past="title" id="pTitle" required maxlength="80" value="${esc(f.title)}"></label><label class="wide">What you made, and which parts you did yourself<textarea data-past="notes" id="pNotes" rows="4" required maxlength="1500">${esc(f.notes)}</textarea></label>
    <label>How much was your work?<select data-past="own" id="pOwn">${opts([[1, 'Most of it'], [2, 'Shared'], [3, 'A small part']], f.own)}</select></label><label>Did it work in the end?<select data-past="worked" id="pWorked" required>${opts([['', 'Choose'], ['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No']], f.worked)}</select></label>
    <label>Semester<select data-past="semester" id="pSem">${opts([1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, n]), f.semester)}</select></label><label>Finished on<input data-past="when" id="pWhen" type="date" max="${iso(new Date())}" value="${esc(f.when)}"></label><label>Hours it took<input data-past="hours" id="pHours" type="number" min="0" inputmode="numeric" value="${esc(f.hours)}"></label><label>Money spent, ₹<input data-past="cost" id="pCost" type="number" min="0" inputmode="numeric" value="${esc(f.cost)}"></label>
    ${sk.length ? `<div class="wide"><h4>What it adds to your skills</h4><div class="got">${sk.map(k => `<span>${esc(SK[k])} <b>${e.skills[k]}</b></span>`).join('')}</div></div>` : ''}
    <button class="dark" ${busy.has('past') ? 'disabled' : ''}>${busy.has('past') ? 'Adding it' : 'Add to Built'}</button></form></div></section>`;
  }

  async function add() {
    const p = st(), g = p.got, f = p.f, a = { ...g.project, title: f.title }, into = p.into; await tryIt(async () => {
      let e = gain(a, mine()); if (!Object.keys(e.skills).length) try { const r = await Net.call('rate', { title: f.title, notes: [f.notes, a.what, arr(a.parts).map(x => x.name).join(', ')].filter(Boolean).join('\n') }); e = { ...r, tech: [...new Set([...e.tech, ...arr(r.tech)])] }; } catch {}
      const r = await Net.call('past', { inc: { ...g, project: a, past: { ...g.past, worked: f.worked } }, entry: { title: f.title, notes: f.notes, semester: num(f.semester), when: f.when, hours: num(f.hours), cost: num(f.cost), ...e }, ...(into ? { into } : {}), rev: Net.rev }), id = r.id, had = into && S.built.get(into), old = had && had.thumb; S.past = null; Net.merge(r);
      try { if (p.pic) await sendPic(id, p.pic); else if (g.model && !old) { await kit(); await need3(); await sendPic(id, Solid.still(g.model, 880, 660), 'model'); } else if (!old) pictures(); } catch { if (p.pic) say('It is added, but the photo did not go up. Use Change the picture to try again.', true); }
      lookForAlerts(); S.tab = 'overview'; go('idea-' + id); say(`${f.title} is in your builds, with everything from the file.`, false, 'happy');
    }, 'past');
  }
  return {
    view: () => st().got ? '' : card(), review: () => st().got ? review() : '', open, add, put(k, v) { const p = st(); if (k === 'text') { p.text = v; return; } p.f[k] = v; if (k === 'own') render(true); },
    async pic(f) { try { st().pic = await photo(f); } catch { return say('That photo could not be opened. Try a JPEG or PNG.', true); } render(true); },
    acts: {
      paCopy() { copy(Tinker.PAST, $('pastPrompt')); }, paShow() { const p = st(); p.show = !p.show; render(true); }, paAgain() { copy(st().ask); }, paGo() { take(st().part); }, paRead() { read(st().text); },
      async paPaste() { const p = st(), t = await clip(); if (t) return read(t); p.box = true; p.err = ''; render(true); requestAnimationFrame(() => requestAnimationFrame(() => { const e = $('pastText'); if (e) e.focus(); })); },
      paNo() { const { into, pic } = st(); S.past = { ...P0(), into, pic }; render(true); }, paInto() { st().into = ''; render(true); },
      // A project that was only typed in gets its parts, wiring and code from a file later.
      paFor(b) { S.past = { ...P0(), into: b.dataset.id }; render(true); requestAnimationFrame(() => requestAnimationFrame(() => { const e = $('pastTop'); if (e) e.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); })); },
      async paSample() { read(await (await fetch('past.txt')).text()); }
    }
  };
})();
