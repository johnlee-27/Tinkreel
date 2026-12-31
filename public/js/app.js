// Tinkreel: moving between pages, every click, and start-up.
const view = $('view'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let v3 = null, dirty = false, booted = false;
// The community is only loaded when someone opens it.
const social = (r, id) => { if (S.crewReady) return Crew.show(r, id); part('community').then(() => part('profile')).then(() => { S.crewReady = true; render(true); }).catch(() => { S.noCrew = true; render(true); }); return `<div class="card empty big">${bot(S.noCrew ? 'sad' : 'busy')}<div><h3>${S.noCrew ? 'The community needs a connection' : 'Opening the community'}</h3><p class="soft">${S.noCrew ? 'Try again when you are online.' : 'One moment.'}</p></div></div>`; };
const PAGES = { dash: ['Home', dashView], projects: ['Projects', projectsView], community: ['Community', () => social('community')], profile: ['Profile', () => social('profile')], roadmap: ['Roadmap', roadmapView], shopping: ['Shopping', shoppingView], built: ['Built', builtView], kit: ['My kit', kitView], settings: ['Settings', settingsView] };
const GATES = ['login', 'signup', 'forgot'];
const route = () => { const h = location.hash.slice(1); if (h.startsWith('idea-')) return ['idea', h.slice(5)]; if (/^(post|share|u)-/.test(h)) return [h.split('-')[0], h.slice(h.indexOf('-') + 1)]; if (h === 'share') return ['share', '']; if (h.startsWith('setup-')) { S.code = h.slice(6); return ['gate', 'signup']; } if (h.startsWith('join-')) return ['gate', 'signup']; if (GATES.includes(h)) return ['gate', h]; return [PAGES[h] ? h : 'home']; };
const go = h => { if (location.hash === '#' + h) render(true); else Back.go('#' + h); };
const typing = () => { const e = document.activeElement; return e && view.contains(e) && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/checkbox|range|search/.test(e.type); };

// What only a project page needs: the checks, the 3D view, other versions, files and boards. It comes along just after the
// first page is drawn, so logging in or signing up on a slow phone does not wait for it.
let kitP = null; const KIT = ['check', 'viewer', 'share3d', 'tinker', 'made', 'proof'];
const kit = () => kitP ||= (typeof Proof === 'undefined' ? Promise.all(KIT.map(n => part(n, true))) : Promise.resolve()).then(() => { for (const [k, f] of Object.entries({ ...Made.acts, ...Proof.acts })) if (!Object.hasOwn(acts, k)) acts[k] = f; S.kit = true; S.noKit = false; if (route()[0] === 'idea') render(true); }, () => { setTimeout(() => { kitP = null; if (S.noKit && navigator.onLine && route()[0] === 'idea') kit(); }, 5000); S.noKit = true; if (route()[0] === 'idea') render(true); });
// The same for adding a finished project from a file.
let pastP = null; const pastKit = () => pastP ||= Promise.all([typeof Tinker === 'undefined' && part('tinker'), part('past')]).then(() => { Object.assign(acts, Past.acts); S.noPast = false; }, () => { S.noPast = true; setTimeout(() => { pastP = null; if (navigator.onLine && route()[0] === 'built') pastKit(); }, 5000); }).then(() => { if (route()[0] === 'built') render(true); });

// ---------- drawing the page ----------
// Only what changed is touched, so pictures don't flicker and nothing loses its place.
const own = n => n._own, keyOf = n => n.nodeType === 1 ? n.id || n.dataset.id || n.getAttribute('href') || '' : '';
function morph(a, b) {
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.isEqualNode(b) && !/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { if (!a.querySelector('input,select,textarea')) return; }
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value);
  let i = 0; const live = () => [...a.childNodes].filter(n => !own(n));
  for (const n of [...b.childNodes]) {
    const L = live(), k = keyOf(n), same = m => m && m.nodeName === n.nodeName && keyOf(m) === k; let m = L[i]; if (!same(m) && k) { const f = L.slice(i + 1).find(same); if (f) { a.insertBefore(f, m); m = f; } }
    if (same(m)) morph(m, n); else a.insertBefore(n, m || null); i++;
  }
  live().slice(i).forEach(n => n.remove());
  const f = document.activeElement === a; if (a.tagName === 'INPUT') { if (/checkbox|radio/.test(a.type)) a.checked = b.hasAttribute('checked'); else if (!f && a.type !== 'file' && a.hasAttribute('value')) a.value = b.getAttribute('value'); } else if (a.tagName === 'SELECT' && !f) { const o = [...a.options].findIndex(x => x.hasAttribute('selected')); a.selectedIndex = Math.max(0, o); } else if (a.tagName === 'TEXTAREA' && !f && a.id !== 'ask' && a.id !== 'cap2') a.value = b.textContent;
}
let where = '', gateAt = '', asked = 0, askForce = false;
// Several changes in one moment are drawn once.
function render(force) { askForce ||= !!force; if (!asked) asked = requestAnimationFrame(() => { asked = 0; const f = askForce; askForce = false; draw(f); }); }
function draw(force) {
  let [r, id] = route(); const me = Net.me; if (!booted) return;
  if (me && (r === 'gate' && !S.recovery && !S.start)) { history.replaceState(null, '', '#dash'); r = 'dash'; } if (!me && r !== 'home' && r !== 'gate') { S.next = location.hash; const up = S.code || (r === 'post' && S.hello && S.hello.join === 'open'); if (r === 'post') taste(id); history.replaceState(null, '', up ? '#signup' : '#login'); r = 'gate'; id = up ? 'signup' : 'login'; } if (S.recovery || S.start) r = 'gate';
  if (r !== 'gate' && gateAt) { gateAt = ''; $('gate').innerHTML = ''; } // once someone is in, what they typed is gone from the page
  document.documentElement.classList.remove('front'); $('home').hidden = r !== 'home'; $('login').hidden = r !== 'gate'; $('app').hidden = r === 'home' || r === 'gate';
  if (r === 'home') { closeIdea(); if (!S.demo) { S.demo = 1; demo('verdict'); $('demoChip').innerHTML = chipFig({ now: 2, sel: 2, count: { 2: 2, 4: 3, 6: 1 }, still: true }); $('demoPost').innerHTML = demoPost(); } $('navIn').textContent = me ? 'Open my bench' : 'Log in'; document.querySelectorAll('[data-in]').forEach(a => a.textContent = me ? 'Open my bench' : 'Get started'); where = 'home'; return Film.start(); }
  Film.stop();
  if (r === 'gate') { closeIdea(); S.gate = id; const k = ['gate', id, !!S.recovery, !!S.start, !!(S.hello && S.hello.join === 'closed'), S.peek ? S.peek.id : ''].join(); if (where !== k) { // the form may be drawn again while someone is typing in it, and nothing they typed may be lost
    const G = $('gate'), now = [id, !!S.recovery, !!S.start].join(), same = gateAt === now, had = same || $('gMail') ? [...G.querySelectorAll('input[id],select[id]')].filter(x => same || x.id === 'gMail') : [], at = same && G.contains(document.activeElement) ? document.activeElement.id : ''; where = k; gateAt = now; G.innerHTML = gateView();
    for (const x of had) { const y = $(x.id); if (y && y.type === x.type) x.type === 'checkbox' ? y.checked = x.checked : y.value = x.value; } const f = at ? $(at) : G.querySelector('input'); if (f && (at || matchMedia('(hover:hover)').matches)) f.focus(); } return; }
  if (!force && typing()) { dirty = true; return; } dirty = false; document.body.dataset.page = r; frame(r);
  const early = r === 'idea' && !S.kit; if (me && !S.kit) early ? kit() : setTimeout(kit, 400);
  if (r === 'idea') openIdea(id); else closeIdea(); if (r === 'built') pastKit(); if (r === 'settings') { loadConf(); loadShare(); loadCopy(); if (typeof Alerts === 'undefined') part('alerts').then(() => render(true), () => {}); }
  const html = early ? `<div class="card empty big">${bot(S.noKit ? 'sad' : 'busy')}<div><h3>${S.noKit ? 'Projects need a connection the first time' : 'Opening the project'}</h3><p class="soft">${S.noKit ? 'Try again when you are online.' : 'One moment.'}</p></div></div>` : r === 'idea' ? ideaView(id) : /^(post|share|u)$/.test(r) ? social(r, id) : PAGES[r][1](), key = r + (id || '') + (early ? '.' : ''); const m3 = r === 'idea' && !early ? Made.stage() : null, want3 = m3 && S.stage !== 'page' && (S.stage === '3d' || S.tab === 'model' || S.tab === 'pcb'); if (v3 && (!want3 || v3.model !== m3)) drop3d();
  if (where !== key) { where = key; view.innerHTML = html; } else { const t = document.createElement('main'); t.innerHTML = html; t.id = 'view'; morph(view, t); }
  if (typeof Safety !== 'undefined' && Safety.on) Safety.draw(); if (r === 'idea' && !early) ownPic(id);
  const slot = $('slot3d'); if (slot && want3 && !v3) show3d(slot); else if (v3 && slot && v3.el.parentNode !== slot) slot.append(v3.el);
}
// Files that are only needed once a button is pressed.
const parts1 = {}, part = (n, queue) => parts1[n] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = `js/${n}.js`; if (queue) s.async = false; s.onload = ok; s.onerror = () => { s.remove(); delete parts1[n]; no(new Error('net')); }; document.head.append(s); });
// ---------- the picture ----------
const sendPic = (id, image, by) => Net.call('thumb', { id, image, ...(by ? { by } : {}), rev: Net.rev }).then(Net.merge);
const tried = new Set(); // no picture could be found or made: the project's own 3D model stands in for it
function ownPic(id) { const it = S.ideas.get(id), m = S.pack.model; if (!it || !it.a || !m || it.thumb || it.cover || tried.has(id) || working(it) || !num(it.thumbTry) || !navigator.onLine) return; tried.add(id); setTimeout(() => need3().then(() => sendPic(id, Solid.still(m, 880, 660), 'model')).then(() => render()).catch(() => {}), 1200); }
async function photo(f) { const m = await createImageBitmap(f, { imageOrientation: 'from-image' }), W = 880, H = 660, k = Math.max(W / m.width, H / m.height), c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(m, (W - m.width * k) / 2, (H - m.height * k) / 2, m.width * k, m.height * k); m.close(); return c.toDataURL('image/jpeg', .86); }
function picBox(id) {
  const it = S.ideas.get(id), b = it ? null : S.built.get(id), d = Object.assign(document.createElement('dialog'), { id: 'picBox' }), send = (fn, ok) => { d.close(); return tryIt(async () => { await fn(); if (ok) say(ok); }, 'pic'); }, model = it && openId === id && S.pack.model; if (!it && !b) return;
  d.innerHTML = `<h2>Change the picture</h2><p class="soft">${esc(it ? nameOf(it) : b.title)}</p><div class="pickby"><label class="btn dark pickf">Use my own photo<input type="file" accept="image/*"></label>${it && it.url ? '<button class="line" data-p="reel">Take it from the post</button>' : ''}<button class="line" data-p="made">Make one with AI</button>${model ? '<button class="line" data-p="model">Use its 3D model</button>' : ''}</div><div class="acts"><button class="link" data-p="">Cancel</button></div>`;
  d.addEventListener('close', () => d.remove()); d.addEventListener('change', e => { const f = e.target.files[0]; if (f) send(async () => { let u; try { u = await photo(f); } catch { throw new Error('That photo could not be opened. Try a JPEG or PNG.'); } await sendPic(id, u); }, 'New picture saved.'); });
  d.addEventListener('click', e => { if (e.target === d) return d.close(); const k = e.target.dataset.p; if (k === '') return d.close(); if (k === 'model') send(async () => { await need3(); await sendPic(id, Solid.still(model, 880, 660)); }, 'New picture saved.'); else if (k) send(async () => Net.merge(await Net.call('thumb', { id, kind: k, rev: Net.rev })), 'Making the new picture. It takes about a minute.'); }); document.body.append(d); openBox(d);
}
const small3 = () => { if (S.big3) acts.big3(); }, fullShut = () => v3 && v3.api && v3.api.small();
// The 3D library is big, so it only loads when a model is about to be shown, and then stays on the phone.
let lib3 = null, lost3 = 0; const need3 = () => lib3 ||= window.THREE ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/three.min.js'; s.onload = () => ok(); s.onerror = () => { s.remove(); lib3 = null; no(new Error('three')); }; document.head.append(s); });
function show3d(slot) {
  const el = document.createElement('div'); el._own = true; el.className = 'v3'; el.innerHTML = '<output>Getting the model ready</output>'; slot.append(el); const mine = v3 = { el, model: Made.stage() };
  need3().then(() => { if (v3 !== mine) return; mine.api = Solid.view(el, mine.model, { ...Made.look(), onFull: on => on ? Back.open(fullShut) : Back.done(fullShut), onLost() { if (v3 === mine && lost3++ < 3) { drop3d(); render(true); } }, onPick: i => view.querySelectorAll('[data-act=pick]').forEach((b, k) => b.setAttribute('aria-pressed', k === i)) }); const b = Made.opened(); if (b) mine.api.open(b); if (S.pick3 !== undefined) { mine.api.pick(S.pick3); delete S.pick3; } })
    .catch(e => { if (v3 === mine) el.innerHTML = `<div class="ph">${bot('sad')}<p>${e.message === 'three' ? 'The 3D view needs a connection the first time.' : 'This browser could not start 3D graphics.'}</p></div>`; });
}
function drop3d() { if (v3) { if (v3.api) v3.api.stop(); v3.el.remove(); v3 = null; } }

// The edge connector, the bell and the updates list around every page.
function frame(r) {
  const now = semOf(), n = unread(), cur = r === 'idea' ? ((S.ideas.get(route()[1]) || {}).status === 'done' ? 'built' : 'projects') : r === 'u' ? route()[1] === (Net.me || {}).id ? 'profile' : 'community' : r === 'post' || r === 'share' ? 'community' : r, L = all(), ts = day(S.me.termStart), te = day(S.me.termEnd), t = today(), cnt = { projects: L.length, community: [...S.pings.values()].filter(p => p.kind === 'crew' && !p.read).length, shopping: shopList(building(L).map(x => x.id)).rows.length };
  const link = (k, short) => `<a href="#${k}"${k === cur ? ' aria-current="page"' : ''}>${ic(k)}<span>${short || PAGES[k][0]}</span>${cnt[k] ? `<em>${cnt[k]}</em>` : ''}</a>`, out = c => `<button data-act="logout" class="${c}">${ic('out')}<span>Log out</span></button>`;
  $('menu').innerHTML = Object.keys(PAGES).map(k => link(k)).join('') + out('quiet'); const more = ['profile', 'shopping', 'roadmap', 'built', 'kit', 'settings'];
  $('edge').innerHTML = link('dash') + link('projects') + `<button data-act="add" class="plus">${ic('plus')}<span>Add a project</span></button>` + link('community') + `<button data-act="more"${more.includes(cur) ? ' aria-current="page"' : ''}>${ic('settings')}<span>More</span></button>`;
  $('moreNav').innerHTML = more.map(k => link(k)).join('') + out('quiet');
  const days = te && ts ? Math.max(1, (te - ts) / 864e5) : 1, gone = ts ? Math.max(0, (t - ts) / 864e5) : 0, weeks = te ? Math.max(0, Math.ceil((te - t) / 6048e5)) : 0; const myAv = av({ id: (Net.me || {}).id || 'me', look: (S.me.prof || {}).look }); $('mePic').innerHTML = myAv; $('who').innerHTML = `<a class="whoa" href="#profile">${myAv}<span><b>${esc(S.me.name || 'Your bench')}</b><span>Semester ${now} of 8</span></span></a>${ts && te ? `${bar(gone, days)}<small>${t < ts ? `Starts in ${plural(Math.round((ts - t) / 864e5), 'day')}` : t <= te ? `${plural(weeks, 'week')} left` : 'Semester over'}</small>` : ''}`;
  $('bell').innerHTML = ic('bell') + (n ? `<em>${n}</em>` : ''); $('bell').setAttribute('aria-label', n ? plural(n, 'new update') : 'Updates');
  $('pop').innerHTML = `<header><h3>Updates</h3>${n ? '<button class="link" data-act="readAll">Mark all read</button>' : ''}</header>${pingList(12) || '<p class="soft">Nothing new. When a saved project comes within reach, it shows up here.</p>'}`;
}
const shut = () => { $('pop').hidden = true; $('bell').setAttribute('aria-expanded', false); };

// ---------- one project's plan ----------
const packs = new Map(); let packKey = '';
const stampOf = it => it ? [num(it.packed), it.work && it.work.k === 'pack' ? arr(it.work.left).join() : ''].join('/') : '';
function openIdea(id) {
  const it = S.ideas.get(id), key = id + '/' + stampOf(it); if (openId !== id) { closeIdea(); openId = id; const c = packs.get(id); S.pack = c ? c.pack : {}; S.chat = c ? c.chat : []; packKey = ''; } if (!it || !it.a || key === packKey) return; packKey = key;
  if (!it.packed && !it.packs && !(it.work && it.work.k === 'pack') && !S.ideas.get(id).prog && !it.talked) return; // nothing was ever made for it
  Net.call('pack?id=' + encodeURIComponent(id)).then(v => { const old = packs.get(id), p = v.pack || {}; if (old && JSON.stringify(old.pack.model) === JSON.stringify(p.model)) p.model = old.pack.model; const q = tickQ[id]; if (q) Object.assign(p, q); packs.set(id, { pack: p, chat: arr(v.chat) }); if (openId !== id) return; S.pack = p; if (p.model && !lib3 && !document.getElementById('pre3')) document.head.append(Object.assign(document.createElement('link'), { id: 'pre3', rel: 'prefetch', as: 'script', href: 'vendor/three.min.js' })); if (!busy.has('ask')) S.chat = arr(v.chat); render(); }).catch(() => { packKey = ''; });
}
function closeIdea() { if (openId) { drop3d(); openId = null; packKey = ''; S.pack = {}; S.chat = []; S.finishing = S.more = S.big3 = false; document.documentElement.classList.remove('v3lock'); S.cap2 = ''; S.stage = S.view3 = S.side = ''; S.boxed = S.fullPcb = false; S.edit = ''; S.zoom = 1; S.sure = null; S.tk = TK0(); } }
// ticks go up a moment after the last tap, and again later if there was no signal
let tickQ = {}, tickT = 0; try { tickQ = JSON.parse(localStorage.getItem('ticks') || '{}'); } catch {}
const keepTicks = () => { try { localStorage.setItem('ticks', JSON.stringify(tickQ)); } catch {} };
async function sendTicks() { for (const [id, t] of Object.entries(tickQ)) try { await Net.call('ticks', { id, ...t }); if (tickQ[id] === t) delete tickQ[id]; } catch (e) { if (e.status && e.status < 500) delete tickQ[id]; } keepTicks(); }
function flipTick(k, i, on) { const s = new Set(arr(S.pack[k])); on ? s.add(i) : s.delete(i); S.pack[k] = [...s]; tickQ[openId] = { ...tickQ[openId], [k]: S.pack[k] }; keepTicks(); clearTimeout(tickT); tickT = setTimeout(sendTicks, 700); saveIdea(openId, { prog: progOf(S.pack), touched: Date.now() }); }
addEventListener('online', sendTicks);

// ---------- saving something new ----------
const links = t => [...new Set(String(t || '').match(/https?:\/\/[^\s,<>"']+/g) || [])];
const shrink = async f => { // a big photo becomes a small one before it is sent
  if (f.size < 9e5 && /jpeg|png|webp/.test(f.type)) return f; try { const m = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); m.close(); return await new Promise(r => c.toBlob(b => r(b || f), 'image/jpeg', .84)); } catch { return f; }
};
async function frames(file, max) { // a video too big to send becomes pictures taken along it, two to a sheet
  const v = document.createElement('video'), url = URL.createObjectURL(file), out = []; v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  const wait = (ev, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error(ev)), ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(t); no(new Error('video')); }, { once: true }); });
  try {
    await wait('loadeddata', 20000); const len = v.duration || 10, n = Math.min(max * 2, Math.max(4, Math.ceil(len / 2))), h = Math.min(900, v.videoHeight), w = Math.round(v.videoWidth * h / v.videoHeight);
    for (let i = 0; i < n; i += 2) { const c = document.createElement('canvas'); c.width = w * 2 + 8; c.height = h; const x = c.getContext('2d'); for (let j = 0; j < 2 && i + j < n; j++) { v.currentTime = len * (i + j + .5) / n; await wait('seeked', 8000); x.drawImage(v, j * (w + 8), 0, w, h); x.fillStyle = '#000'; x.fillRect(j * (w + 8), 0, 84, 30); x.fillStyle = '#fff'; x.font = '20px sans-serif'; const s = Math.round(v.currentTime); x.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, j * (w + 8) + 10, 22); } out.push(await new Promise(r => c.toBlob(r, 'image/jpeg', .76))); }
  } finally { URL.revokeObjectURL(url); } return out;
}
async function ready4(files) { // everything has to fit in one request of about 4 MB
  const pics = files.filter(f => f.type.startsWith('image/')).slice(0, 8), vid = files.find(f => f.type.startsWith('video/')), out = []; for (const f of pics) out.push(await shrink(f)); const used = out.reduce((s, f) => s + f.size, 0);
  if (vid) { if (vid.size + used < 41e5) out.push(vid); else { say('Getting the video ready.', false, 'busy'); try { out.push(...await frames(vid, 10 - out.length)); } catch { throw new Error('That video could not be opened here. A screen recording or a few screenshots will work.'); } } }
  let size = 0; return out.filter(f => (size += f.size) < 42e5);
}
async function submit(raw, text, files) {
  const urls = links(raw), typed = [urls.length ? '' : raw, text].filter(Boolean).join('\n').trim(); if (!urls.length && /^[\w-]+(\.[\w-]+)+\/\S+$/.test(raw)) return submit('https://' + raw, text, files);
  if (!urls.length && !typed && !files.length) { say('Paste a link first, or add a line about it or a screenshot.', true); return false; }
  try {
    if (urls.length > 1) { for (const u of urls.slice(0, 12)) await Net.add({ url: u }); say(`Saved ${Math.min(12, urls.length)} links. They are read one by one.`, false, 'busy'); go('projects'); return true; }
    const v = await Net.add({ url: urls[0] || '', text: typed, files: await ready4(files) }); S.tab = 'overview';
    if (v.parked) { say('You are offline. It is saved on this phone and goes up when you have signal.', false, 'sleep'); go('projects'); } else { if (v.dup) say('You already saved this one.'); go('idea-' + v.id); } return true;
  } catch (e) { say(e.message, true); return false; }
}
const toTabs = () => requestAnimationFrame(() => requestAnimationFrame(() => { const t = view.querySelector('.tabs'); if (t) t.scrollIntoView({ block: 'start' }); }));
async function loadVers() { const id = openId, it = S.ideas.get(id); if (!it || !num(it.ver)) return; try { const r = await Net.call('version?id=' + encodeURIComponent(id)); if (openId === id) { S.tk.vers = r.vers; render(); } } catch {} }
function readBack(text) { // works out what an AI's answer holds, and says plainly what is wrong with it
  const t = S.tk, it = S.ideas.get(openId), miss = (m, ask) => { t.err = m; t.ask = ask || ''; render(true); }; t.err = t.ask = ''; if (!String(text).trim()) return miss('Paste the answer first, or add the file your AI gave you.');
  if (/^\s*<(!doctype|html)/i.test(text)) return miss('That is a web page, not a project. You can add a 3D page under 3D and print.'); const r = Tinker.read(text), bad = Object.keys(r.trouble);
  if (bad.length) return miss(`The ${and(bad.map(k => Tinker.NAME[k] || 'answer'))} ${bad.length > 1 || /s$/.test(Tinker.NAME[bad[0]] || '') ? 'are' : 'is'} ${Object.values(r.trouble).includes('cut') ? 'cut off' : Object.values(r.trouble).includes('short') ? 'not complete' : 'not readable'}. Ask your AI to send ${bad.length > 1 ? 'those parts' : 'that part'} again, then paste both answers here, one after the other.`, Tinker.again(it.a.title, r.trouble));
  if (!r.some) return miss('There is no project in that answer. Send your AI the word EXPORT and paste everything it answers.', Tinker.reminder(it.a.title)); t.got = r.got; say(''); render(true); toTabs();
}
const clip = async () => { try { return (await navigator.clipboard.readText()).trim(); } catch { return null; } };
const copy = async (t, box) => { try { await navigator.clipboard.writeText(t); say('Copied.'); } catch { if (box) { box.focus(); box.select(); try { if (document.execCommand('copy')) return say('Copied.'); } catch {} } say('Copying was blocked. Select the text and copy it by hand.', true); } };
const save = (name, data, type) => { if (window.DRAFT) return DRAFT.save(name, data); const u = URL.createObjectURL(new Blob([data], { type })), a = Object.assign(document.createElement('a'), { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); };
const looks = () => document.querySelectorAll('[data-look]').forEach(b => { b.innerHTML = ic(Look.dark ? 'sun' : 'moon'); b.setAttribute('aria-label', Look.dark ? 'Switch to light' : 'Switch to dark'); });
document.addEventListener('click', e => { if (e.target.closest('[data-look]')) { Look.set(Look.dark ? 'light' : 'dark'); looks(); if (Net.me) render(); } }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => setTimeout(looks)); looks();
const openSheet = () => { if ($('link').value.trim()) $('link2').value = $('link').value; openBox($('sheet')); };
const addFrom = (s, a, how) => submit('', `${s.title}. ${how}`, []);
const tryIt = async (fn, k) => { if (k && busy.has(k)) return; if (k) { busy.set(k, 1); render(true); } try { return await fn(); } catch (e) { say(e.message, true); } finally { if (k) { busy.delete(k); render(true); } } };
async function makePack(id, want, how, flow) { await tryIt(async () => { Net.merge(await Net.call('pack', { id, want, ...(how ? { how } : {}), ...(flow ? { flow } : {}), rev: Net.rev })); render(true); }); }
const moveTo = (id, k) => { const it = S.ideas.get(id), v = verdict({ ...it, tier: null }, id), t = k === '' || k === null || +k === v.auto ? null : +k; saveIdea(id, { tier: t }); say(t === null ? `Back to auto, in ${TIERS[v.auto].name}.` : `Moved to ${TIERS[t].name}.`); render(true); };
async function loadShare() { if (!Net.me || Net.me.owner || S.share || S.sharing) return; S.sharing = true; try { S.share = await Net.call('share'); } catch {} S.sharing = false; render(); }
// Someone opened a link to a post before logging in: show them what it is about.
async function taste(id) { if (S.peek && S.peek.id === id) return; try { S.peek = await Net.call('peek?id=' + encodeURIComponent(id)); where = ''; render(true); } catch {} }
async function loadCopy() { if (!Net.me || S.copy) return; S.copy = {}; try { S.copy = await Net.call('lastcopy'); render(); } catch { S.copy = null; } }
async function loadConf() { if (!Net.me || !Net.me.owner || S.conf || S.confing) return; S.confing = true; try { S.conf = await Net.call('settings'); } catch {} S.confing = false; render(); }

const goneWith = id => ['ideas/' + id, ...[...S.pings].filter(([, p]) => p.idea === id).map(([k]) => 'pings/' + k)];
const acts = {
  add: openSheet, more(b) { if (b.closest('#edge')) return openBox($('more')); S.more = !S.more; render(true); }, paste() { if (innerWidth < 760) return openSheet(); scrollTo({ top: 0 }); $('link').focus({ preventScroll: true }); },
  pin(b) { S.pin = +b.dataset.n; render(true); }, ping(b) { const id = b.dataset.id, p = S.pings.get(id); if (!p) return; Net.push([{ path: 'pings/' + id, op: 'update', data: { read: true } }]); shut(); go(p.idea ? 'idea-' + p.idea : p.post ? 'post-' + p.post : p.person ? 'u-' + p.person : p.go || 'dash'); }, readAll() { Net.push([...S.pings].filter(([, p]) => !p.read).map(([id]) => ({ path: 'pings/' + id, op: 'update', data: { read: true } }))); render(true); },
  only(b) { S.only = b.dataset.k; render(true); }, tier(b) { moveTo(openId, b.dataset.k); }, flip() { S.stage = S.stage === '3d' ? '' : '3d'; render(true); }, tinker() { acts.tab({ dataset: { tab: 'tinker' } }); requestAnimationFrame(() => requestAnimationFrame(() => { const t = view.querySelector('.tabs'); if (t) t.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); })); }, tab(b) { S.tab = b.dataset.tab; if (S.tab === 'tinker') loadVers(); if (S.stage === 'page') S.stage = ''; render(true); requestAnimationFrame(() => requestAnimationFrame(() => { const t = view.querySelector('.tabs'); if (t && t.getBoundingClientRect().top < 70) t.scrollIntoView({ block: 'start' }); const on = t && t.querySelector('[aria-selected=true]'); if (on) t.scrollTo({ left: on.offsetLeft - 40 }); })); },
  start() { const it = S.ideas.get(openId); saveIdea(openId, { status: 'building', touched: Date.now() }); if (!it.packed && missing().length && !working(it)) { makePack(openId, missing(), '', true); say('On your bench. The plan is being made and checked.', false, 'busy'); } else say('On your bench. Tick off parts, wires and steps as you go.'); render(true); }, pause() { saveIdea(openId, { status: 'idea' }); render(true); }, finish() { S.finishing = !S.finishing; render(true); setTimeout(() => $('finishForm') && $('finishForm').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }), 60); },
  learnt(b) { saveMe({ known: [...new Set([...arr(S.me.known), b.dataset.t])] }); lookForAlerts(); say('Good. Every project is sorted again with that in mind.'); render(true); }, know(b) { const t = b.dataset.t.toLowerCase(), l = arr(S.me.known).map(x => x.toLowerCase()); if (l.includes(t)) saveMe({ known: l.filter(x => x !== t) }); else if (known().has(t)) return say('That one comes from a project you built.'); else saveMe({ known: [...l, t] }); lookForAlerts(); render(true); },
  pack() { makePack(openId, missing(), '', !S.pack.wiring); }, redo(b) { const k = b.dataset.what; makePack(openId, k === 'wiring' ? ['wiring', 'code', 'steps'] : [k]); if (k === 'wiring') say('Making the wiring again, with new code and steps to match its pins.', false, 'busy'); },
  addUp(b) { const a = S.ideas.get(b.dataset.id).a, s = a.steps_up[+b.dataset.i]; addFrom(s, a, `${s.why} A smaller project to build before "${a.title}".`); }, addSimple() { const a = S.ideas.get(openId).a; addFrom(a.simpler, a, `${a.simpler.how} A cut-down version of "${a.title}": ${a.what}`); },
  picture(b) { picBox(b.dataset.id || openId); },
  delIdea() { const id = openId; if (S.sure !== id) { S.sure = id; return render(true); } const it = S.ideas.get(id) || {}; Net.push([...goneWith(id), ...(it.past ? [...S.built].filter(([, p]) => p.idea === id).map(([k]) => 'projects/' + k) : [])].map(path => ({ path, op: 'del' }))); say('Deleted.'); go(it.status === 'done' ? 'built' : 'projects'); }, delBuilt(b) { const id = b.dataset.id; if (S.sure !== id) { S.sure = id; return render(true); } S.sure = null; const k = (S.built.get(id) || {}).idea, it = S.ideas.get(k); // its page goes with it if it came from a file, and otherwise it is an idea again
    Net.push([{ path: 'projects/' + id, op: 'del' }, ...(!it ? [] : it.past ? goneWith(k).map(path => ({ path, op: 'del' })) : [{ path: 'ideas/' + k, op: 'update', data: { status: 'idea' } }])]); if (it && !it.past) say('Taken off this list. The project is back under Projects.'); render(true); },
  shop() { const id = openId; tryIt(async () => Net.merge(await Net.call('shop', { id, rev: Net.rev })), 'shop'); }, shopAll() { tryIt(async () => { for (const id of shopIds()) Net.merge(await Net.call('shop', { id, rev: Net.rev })); }, 'shop'); }, shopFor(b) { const l = shopIds(), id = b.dataset.id; S.shopIds = l.includes(id) ? l.filter(x => x !== id) : [...l, id]; render(true); },
  copyShop() { const L = shopList(shopIds()); copy(L.rows.map(r => `- ${r.qty} x ${r.p.ask || r.p.name}, about ${inr(r.cost)}`).join('\n') + `\nTotal about ${inr(L.total)}`); }, copyParts() { const it = S.ideas.get(openId), a = it.a; copy(`${a.title}\n` + buyList(a).map(p => `- ${Math.max(1, num(p.qty, 1))} x ${p.ask || p.name}, about ${inr(lineCost(it, p))}`).join('\n')); }, copyCode() { copy(S.pack.code); },
  box(b) { const k = b.dataset.key; if (S.box[k]) delete S.box[k]; else S.box[k] = b.dataset.name; saveBox(); render(true); }, tool(b) { const t = b.dataset.name, l = arr(S.me.tools); saveMe({ tools: l.includes(t) ? l.filter(x => x !== t) : [...l, t] }); render(true); },
  pick(b) { if (S.stage === 'page') { S.stage = ''; S.pick3 = +b.dataset.i; render(true); } if (v3 && v3.api) v3.api.pick(+b.dataset.i); { $('slot3d').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } },
  svg() { const cs = getComputedStyle($('dg')), s = $('dg').innerHTML.replace(/var\((--[a-z0-9]+)\)/g, (_, n) => cs.getPropertyValue(n).trim()); save(slug(S.ideas.get(openId).a.title) + '-wiring.svg', s, 'image/svg+xml'); },
  page3d() { const a = S.ideas.get(openId).a, m = S.pack.model; tryIt(async () => { if (await save(slug(a.title) + '-3d.html', await Share3D.page(a, m), 'text/html') !== false) say('Saved to your downloads. Open it in any browser.'); }, 'page3d'); }, kind3(b) { S.kind3 = b.dataset.k; render(true); const t = $('prompt3'); if (t) t.scrollTop = 0; }, copy3() { copy($('prompt3').value, $('prompt3')); },
  big3() { S.big3 = !S.big3; document.documentElement.classList.toggle('v3lock', S.big3); S.big3 ? Back.open(small3) : Back.done(small3); render(true); },
  mine3() { S.stage = S.stage === 'page' ? '' : 'page'; render(true); $('slot3d').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }, drop3() { tryIt(async () => { Net.merge(await Net.call('page', { id: openId, html: '', rev: Net.rev })); S.stage = ''; say('Removed.'); }, 'up3'); },
  tkJob(b) { S.tk.job = b.dataset.k; render(true); }, async tkGet() { const it = S.ideas.get(openId); if (await save(`${slug(it.a.title)}-tinkreel-v${num(it.ver, 1)}.txt`, takeOut(it, S.tk.job, S.tk.want, S.tk.me), 'text/plain') !== false) say('Saved to your downloads. Upload it to your AI and press send.'); }, tkCopy() { const it = S.ideas.get(openId); copy(takeOut(it, S.tk.job, S.tk.want, S.tk.me)); },
  tkRemind() { copy(Tinker.reminder(S.ideas.get(openId).a.title)); }, tkAgain() { copy(S.tk.ask); }, tkRead() { readBack(S.tk.paste); }, tkNo() { S.tk.got = null; S.tk.open = new Set(); render(true); toTabs(); },
  tkYes() { const id = openId, inc = S.tk.got; tryIt(async () => { const r = await Net.call('version', { id, inc, rev: Net.rev }); packKey = ''; Net.merge(r); if (openId !== id) return; S.tk = { ...TK0(), vers: r.vers }; drop3d(); say(`Version ${r.vers.cur} is in use. You can go back whenever you like.`); toTabs(); if (inc.project && inc.project.parts && !window.DRAFT) acts.shop(); }, 'tk'); },
  tkBack(b) { const id = openId; tryIt(async () => { const r = await Net.call('version', { id, use: +b.dataset.v, rev: Net.rev }); packKey = ''; Net.merge(r); if (openId !== id) return; S.tk.vers = r.vers; drop3d(); say(`Back on version ${r.vers.cur}.`); }, 'tk'); }, async tkSample() { S.tk.paste = await (await fetch('sample.txt')).text(); render(true); say('This is what an AI could send back. Press See what changes.'); },
  join(b) { const k = b.dataset.k; tryIt(async () => { S.conf = await Net.call('settings', { join: k }); say(k === 'open' ? 'New people can make an account.' : 'Nobody new can make an account now.'); render(true); }); },
  crPeople0() { tryIt(async () => { await part('community'); await part('profile'); S.crewReady = true; acts.crPeople(); }); },
  alertTry() { Alerts.attempt(); }, alertShow(b) { Alerts.show(b.dataset.k); }, tryNote(b) { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); inApp(b.dataset.k === 'i' ? 'iPhone Instagram' : 'Android Instagram', true); }, look(b) { Look.set(b.dataset.k); looks(); render(true); }, closing() { S.closing = !S.closing; render(true); }, goBack() { if (S.sure !== 'back') { S.sure = 'back'; return render(true); } S.sure = null; tryIt(async () => { await Net.settle(); Net.merge(await Net.call('back', { rev: Net.rev })); packs.clear(); say('Your projects are back as they were in the last copy.'); render(true); }); }, async install() { const p = S.install; if (!p) return; p.prompt(); await p.userChoice; S.install = null; render(true); },
  async logout() { if (Net.waiting && !confirm('Some changes have not gone up yet. Log out anyway?')) return; let e; if (alertsHere()) try { await part('alerts'); e = await Alerts.address(); } catch {} try { await Net.call('logout', e ? { e } : {}); } catch { return say('Connect to the internet to log out.', true); } await leave(); }
};
const alertsHere = () => { try { return !!localStorage.getItem('alerts'); } catch { return false; } }, wakeAlerts = again => { if (Net.me && alertsHere()) part('alerts').then(() => Alerts.sync(again), () => {}); };
// Whoever logs in next on this device must not find anything of the person before.
async function empty() { Back.clear(); packs.clear(); tickQ = {}; keepTicks(); if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage('forget'); S.ideas.clear(); S.built.clear(); S.pings.clear(); S.me = { ...ME0 }; S.box = {}; S.conf = S.share = S.people = S.newCode = S.peek = S.start = S.copy = S.past = null; if (S.crewReady) Crew.forget(); where = ''; }
async function leave() { if (alertsHere()) try { await part('alerts'); await Alerts.off(true); } catch {} await Net.wipe(); await empty(); S.next = ''; go('login'); }
$('app').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && acts[b.dataset.act]) acts[b.dataset.act](b); }); $('more').addEventListener('click', e => { const b = e.target.closest('[data-act]'); $('more').close(); if (b && acts[b.dataset.act]) acts[b.dataset.act](b); });
view.addEventListener('keydown', e => { const p = e.target.closest && e.target.closest('g.pin'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); acts.pin(p); } });
$('bell').onclick = () => { const p = $('pop'); p.hidden = !p.hidden; $('bell').setAttribute('aria-expanded', !p.hidden); };
document.addEventListener('click', e => { if (!$('pop').hidden && !e.target.closest('#pop,#bell') && document.contains(e.target)) shut(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('pop').hidden) { shut(); $('bell').focus(); } });

view.addEventListener('input', e => { const t = e.target; if (t.dataset.past) Past.put(t.dataset.past, t.value); if (t.id === 'q') { S.q = t.value; $('board').innerHTML = board(); } if (t.id === 'ask') drafts.ask = t.value; if (t.id === 'cap2') S.cap2 = t.value; if (t.id === 'tkWant') S.tk.want = t.value; if (t.id === 'tkPaste') { S.tk.paste = t.value; S.tk.err = ''; } }); view.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.df; if (k) S.tk.open[e.target.open ? 'add' : 'delete'](k); }, true);
view.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.me) { saveMe({ [d.me]: /date|text/.test(t.type) || d.me === 'branch' ? t.value.trim() : num(t.value, ME0[d.me]) }); S.pin = 0; lookForAlerts(); render(/semester|branch/.test(d.me)); }
  if (d.skill) { const s = { ...S.me.skills }; if (t.value === '') delete s[d.skill]; else s[d.skill] = +t.value; saveMe({ skills: s }); render(true); }
  if (d.idea) { saveIdea(openId, { [d.idea]: d.idea === 'spent' ? num(t.value) : t.value }); if (d.idea === 'deadline') render(true); }
  if (d.tier !== undefined) moveTo(d.tier, t.value); if (t.id === 'area') { S.area = t.value; render(true); }
  if (d.own) { const p = S.ideas.get(openId).a.parts[+d.own]; if (t.checked) S.box[p.key] = p.name; else delete S.box[p.key]; saveBox(); if (S.ideas.get(openId).status === 'building') saveIdea(openId, { touched: Date.now() }); render(true); }
  if (d.got && t.checked) { S.box[d.got] = d.name; saveBox(); say(`${d.name} is in your kit.`); render(true); }
  if (d.wire) { flipTick('wires', +d.wire, t.checked); render(true); } if (d.step) { flipTick('ticks', +d.step, t.checked); render(true); }
  if (t.id === 'page3' && t.files[0]) { const f = t.files[0], id = openId; if (f.size > 4e6) say('That page is over 4 MB. Ask the tool for a smaller one without pictures inside.', true); else tryIt(async () => { const html = await f.text(); if (!/<(html|script|canvas|body)/i.test(html)) return say('That file is not a web page. Look for one that ends in .html.', true); Net.merge(await Net.call('page', { id, html, rev: Net.rev })); if (openId === id) S.stage = 'page'; say('Added. It shows in the big frame above.'); }, 'up3'); t.value = ''; }
  if (t.id === 'tkMe') { S.tk.me = t.checked; render(true); } if (t.id === 'tkFile' && t.files[0]) { const f = t.files[0]; t.value = ''; if (f.size > 2e6) say('That file is too big to be a project. It should be under 2 MB.', true); else f.text().then(readBack); }
  if (/^past(File|Pic)$/.test(t.id) && t.files[0]) { const f = t.files[0]; t.value = ''; t.id === 'pastPic' ? Past.pic(f) : Past.open(f); }
  if (t.id === 'alertsOn') return Alerts.flip(t.checked);
  if (t.id === 'autoPlan') { saveMe({ auto: t.checked }); say(t.checked ? 'New projects get their full plan straight away.' : 'New projects are only read and sorted. Press Prepare the build when you want the plan.'); }
});
view.addEventListener('focusout', () => setTimeout(() => { if (dirty && !typing()) render(); }, 60));
// Drag a card to another group.
let held = ''; view.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.pj[draggable=true]'); if (!c) return; held = c.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', held); requestAnimationFrame(() => { c.classList.add('held'); view.classList.add('dragging'); }); });
view.addEventListener('dragover', e => { const l = held && e.target.closest('[data-drop]'); if (!l) return; e.preventDefault(); if (!l.classList.contains('over')) { view.querySelectorAll('.over').forEach(x => x.classList.remove('over')); l.classList.add('over'); } });
view.addEventListener('drop', e => { const l = held && e.target.closest('[data-drop]'); if (!l) return; e.preventDefault(); const it = S.ideas.get(held); if (it && verdict(it, held).tier !== +l.dataset.drop) moveTo(held, l.dataset.drop); }); view.addEventListener('dragend', () => { held = ''; view.classList.remove('dragging'); view.querySelectorAll('.over,.held').forEach(x => x.classList.remove('over', 'held')); });

const val = i => $(i) ? $(i).value.trim() : '';
view.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, id = f.id;
  if (id === 'addPart') { const n = val('partName'); if (n) { S.box[slug(n)] = n; $('partName').value = ''; saveBox(); render(true); } }
  if (id === 'moreForm') { const files = [...$('files2').files], text = val('cap2'), url = links(val('url2'))[0]; if (!files.length && !text && !url && !S.ideas.get(openId).url) return say('Add a line, a link or a picture first.', true); const b = f.querySelector('.dark'); b.disabled = true; try { await Net.add({ id: openId, url, text, files: await ready4(files) }); S.more = false; S.cap2 = ''; render(true); } catch (x) { say(x.message, true); } b.disabled = false; }
  if (id === 'finishForm') { const it = S.ideas.get(openId), own = num(val('fOwn'), 1); Net.push([{ path: 'projects/p' + uid(), op: 'set', data: { title: it.a.title, notes: val('fNotes') || it.a.one_line, semester: num(S.me.semester, 1), when: iso(new Date()), hours: num(val('fHours')), estHours: num(it.a.hours), cost: num(val('fCost')), ...earned(it.a, own), idea: openId } }, { path: 'ideas/' + openId, op: 'update', data: { status: 'done' } }]); S.finishing = false; say(`${it.a.title} is built. Everything you saved is sorted again.`); go('built'); lookForAlerts(); }
  if (id === 'addBuilt') { const p = { title: val('bTitle'), notes: val('bNotes'), semester: num(val('bSem'), 1), hours: num(val('bHours')), cost: num(val('bCost')), when: iso(new Date()), skills: {} }; f.reset(); document.activeElement.blur(); await tryIt(async () => { try { Object.assign(p, await Net.call('rate', { title: p.title, notes: p.notes })); } catch { say('Saved, but its skills were not rated. You can set levels under My kit.', true); } Net.push([{ path: 'projects/p' + uid(), op: 'set', data: p }]); lookForAlerts(); }, 'built'); }
  if (id === 'pastForm') return Past.add();
  if (id === 'partForm') return Proof.submit(e.target);
  if (id === 'askForm') { const q = val('ask'), iid = openId; if (!q || busy.has('ask')) return; S.chat = [...S.chat, { role: 'user', content: q }]; drafts.ask = ''; $('ask').value = ''; busy.set('ask', 1); render(true); let text = ''; try { const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: iid, q }) }); if (!r.ok) throw new Error(((await r.json().catch(() => null)) || {}).error || 'That did not work. Try again.'); const rd = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); if (done) break; text += dec.decode(value, { stream: true }); if (text.includes('\u0000')) throw new Error(text.split('\u0000')[1]); if (openId === iid && $('ans')) $('ans').textContent = text; } if (openId === iid) S.chat = [...S.chat, { role: 'assistant', content: text }]; const c = packs.get(iid); packs.set(iid, { pack: c ? c.pack : S.pack, chat: S.chat }); if (!S.ideas.get(iid).talked) saveIdea(iid, { talked: true }); } catch (x) { if (openId === iid) { S.chat = S.chat.slice(0, -1); drafts.ask = q; if ($('ask')) $('ask').value = q; } say(x.message === 'Failed to fetch' ? 'You are offline.' : x.message, true); } busy.delete('ask'); render(true); }
  if (id === 'pwForm') tryIt(async () => { await Net.call('password', { old: $('pwOld').value, password: $('pwNew').value }); f.reset(); say('Password changed. Other devices are logged out.'); wakeAlerts(true); });
  if (id === 'closeForm') tryIt(async () => { await Net.call('close', { password: $('clPw').value }); S.closing = false; await leave(); say('Your account is deleted.'); });
  if (f.classList.contains('key')) { const i = f.querySelector('input'), b = f.querySelector('button'); b.disabled = true; await tryIt(async () => { const v = i ? i.value.trim() : ''; if (f.dataset.key === 'mine') S.share = await Net.call('share', { key: v }); else S.conf = await Net.call('settings', { [f.dataset.key]: v }); say(i ? 'Key saved. It is stored locked on the server.' : 'Key removed.'); }); b.disabled = false; where = ''; render(true); }
});
// The paste bar: one tap pastes and saves when the box is empty.
const goText = () => { $('go').textContent = $('link').value.trim() ? 'Check it' : 'Paste'; };
$('link').addEventListener('input', goText); $('link').addEventListener('paste', () => setTimeout(() => { goText(); if (links($('link').value).length) $('bar').requestSubmit(); }));
let sending = false; async function send(raw, text, files, btn, done) { if (sending) return; sending = true; const was = btn.textContent; btn.textContent = 'Saving'; btn.disabled = true; const ok = await submit(raw, text, files); sending = false; btn.disabled = false; btn.textContent = was; if (ok) done(); goText(); }
$('bar').addEventListener('submit', async e => { e.preventDefault(); let v = $('link').value.trim(); if (!v) { const c = await clip(); if (c === null) { $('link').focus(); return say('Hold the box and tap Paste.', false, 'open'); } if (!links(c).length) return say('Copy a reel\'s link first, then tap Paste.', true); $('link').value = v = c; } send(v, '', [], $('go'), () => { $('link').value = ''; $('link').blur(); }); });
$('slot').addEventListener('submit', e => { e.preventDefault(); send(val('link2'), val('cap'), [...$('files').files], $('slot').querySelector('.dark'), () => { $('slot').reset(); $('link').value = ''; $('sheet').close(); }); }); $('paste2').onclick = async () => { const c = await clip(); if (c === null) { $('link2').focus(); return say('Hold the box and tap Paste.', false, 'open'); } $('link2').value = c; if (links(c).length) $('slot').requestSubmit(); };
$('shX').onclick = () => $('sheet').close(); $('moreBtn').innerHTML = ic('pic'); $('moreBtn').onclick = openSheet; for (const d of [$('sheet'), $('more')]) d.addEventListener('click', e => { if (e.target === d) d.close(); });
addEventListener('hashchange', () => { shut(); Back.clear(); S.sure = null; const [r, id] = route(); if (r !== 'idea' || id !== openId) S.tab = 'overview'; scrollTo(0, 0); render(true); });

// ---------- logging in ----------
$('gate').addEventListener('click', e => { const b = e.target.closest('[data-gate]'); if (!b) return; if (b.dataset.gate === 'copyrec') return copy(S.recovery); if (b.dataset.gate === 'kept' && S.isNew) { S.recovery = ''; S.isNew = false; S.start = {}; where = ''; scrollTo(0, 0); return render(true); } S.recovery = S.code = ''; S.start = null; inside(); });
$('gate').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('.dark'), was = b.textContent; if (b.disabled) return;
  if (f.id === 'gStart') { saveMe({ branch: val('stB'), semester: num(val('stS'), 2), hoursTerm: num(val('stH'), 5), budget: num(val('stM'), 1500), known: [...f.querySelectorAll('[name=stK]:checked')].map(x => x.value) }); S.start = null; S.code = ''; return inside(); } b.disabled = true; b.textContent = 'One moment'; $('lerr').textContent = '';
  try { const v = f.id === 'gLogin' ? await Net.call('login', { email: val('gMail'), password: $('gPw').value }) : f.id === 'gForgot' ? await Net.call('recover', { email: val('gMail'), recovery: val('gCode'), password: $('gPw').value }) : await Net.call('signup', { name: val('gName'), email: val('gMail'), password: $('gPw').value, code: S.code || '', age: !!($('gAge') && $('gAge').checked) }); await Net.enter(v.me); if (v.recovery) { S.recovery = v.recovery; S.isNew = f.id === 'gSignup'; where = ''; render(true); } else inside(); }
  catch (x) { $('lerr').textContent = x.message; b.disabled = false; b.textContent = was; }
});
function inside() { const n = S.next || '#dash'; S.next = ''; where = ''; history.replaceState(null, '', /^#(login|signup|forgot|setup|join)/.test(n) ? '#dash' : n); scrollTo(0, 0); render(true); lookForAlerts(); shared(); wakeAlerts(true); }
// Something sent here from the phone's Share list.
function shared() { let q = ''; try { q = sessionStorage.getItem('share') || ''; } catch {} if (!q || !Net.me) return; try { sessionStorage.removeItem('share'); } catch {} say('Saving it.', false, 'busy'); submit(q, '', []); }

// Projects saved before pictures existed get one, once, in the background.
async function pictures() {
  if (!Net.me || !Net.fresh || !navigator.onLine || ![...[...S.ideas.values()].filter(i => i.a && !i.work), ...[...S.built.values()].filter(p => !p.idea)].some(i => !i.thumb && num(i.thumbTry) < 2)) return; let last = 0; try { last = num(localStorage.getItem('pics')); } catch {} if (Date.now() - last < 6e5) return; try { localStorage.setItem('pics', Date.now()); } catch {}
  const v = await Net.call('thumbs', {}).catch(() => null); if (v && v.ids.length) for (const s of [15, 15, 20, 25, 30, 40, 60]) { await new Promise(r => setTimeout(r, s * 1000)); await Net.pull(true); if (!v.ids.some(i => { const x = S.ideas.get(i) || S.built.get(i); return x && !x.thumb && !num(x.thumbTry); })) break; }
}

// A plan the server was stopped in the middle of carries on by itself the next time the app is opened.
async function carryOn() { if (!Net.me || !Net.fresh || !navigator.onLine) return; for (const [id, i] of [...S.ideas]) if (i.work && !working(i)) try { Net.merge(await Net.call('resume', { id, rev: Net.rev })); render(); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(carryOn, 2500); });

// ---------- opened inside another app ----------
// Instagram and others open links in a small browser of their own. A login there is not kept, and the app can't be installed from it.
const inside1 = (u = navigator.userAgent) => { const a = [[/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB/, 'Facebook'], [/LinkedInApp/, 'LinkedIn'], [/Snapchat/, 'Snapchat']].find(([re]) => re.test(u)); return a ? a[1] : /; wv\)/.test(u) ? 'another app' : ''; };
function inApp(u = navigator.userAgent, again) {
  const el = $('inapp'), name = inside1(u), apple = /iPhone|iPad|iPod/.test(u); let shut0 = again === undefined; if (shut0) try { shut0 = !!localStorage.getItem('inapp'); } catch { shut0 = false; }
  if (!name || (again === undefined && (window.DRAFT || shut0))) { el.hidden = true; return; } const by = (k, t) => `<button class="link" data-k="${k}">${t}</button>`, hand = `tap the three dots at the top, then Open in browser. ${by('copy', 'Copy the link')}`;
  el.innerHTML = `<p>You are inside ${name}. ${apple ? `Open in Safari to stay logged in and install the app: ${hand}` : `${by('go', 'Open in Chrome')} to stay logged in and install the app.<span hidden> If nothing opened, ${hand}</span>`}</p><button class="x" data-k="shut" aria-label="Close this note">${ic('x')}</button>`; el.hidden = false;
  el.onclick = e => {
    const b = e.target.closest('button'), here = `${location.origin}/${S.next || location.hash}`; if (!b) return; if (b.dataset.k === 'shut') { el.hidden = true; try { localStorage.setItem('inapp', '1'); } catch {} return; }
    if (b.dataset.k === 'copy') return copy(window.DRAFT ? 'https://tinkreel.netlify.app/' : here);
    // Some apps don't let the button through. If nothing has opened a moment later, it says how to do it by hand.
    const stuck = () => { if (!document.hidden) el.querySelector('span').hidden = false; }; if (window.DRAFT) { say('On the real site this opens Chrome. If the app blocks that, the note adds this.'); return stuck(); }
    location.href = `intent://${here.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`; setTimeout(stuck, 1800);
  };
}

// ---------- start ----------
(async () => {
  Back.settle(); inApp();
  document.querySelectorAll('.logo').forEach(a => a.insertAdjacentHTML('afterbegin', bot('happy')));
  const q = new URLSearchParams(location.search); if (q.has('url') || q.has('text') || q.has('title')) { const t = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join('\n'), u = links(t); try { sessionStorage.setItem('share', (u.length ? u : [t]).join(' ')); } catch {} history.replaceState(null, '', '/#dash'); }
  Net.on(() => { lookForAlerts(); render(); }, () => { empty(); S.next = location.hash; render(true); }, (tmp, v) => { if (v.dup) say('One of the links you saved offline was already here.'); });
  const kept = await Net.wake(); if (kept && !location.hash) history.replaceState(null, '', '#dash'); if (kept || /^(#(home|login|signup|forgot|join-.+))?$/.test(location.hash)) { booted = true; render(true); if (kept) shared(); }
  // Someone quick may have logged in before this answer came. Then it is about the moment before, and must not undo that.
  const was = Net.me; try { S.hello = await Net.call('hello'); if (Net.me !== was) {} else if (S.hello.me) { await Net.enter(S.hello.me); if (!location.hash) history.replaceState(null, '', '#dash'); } else if (Net.me) await Net.wipe(); } catch { S.hello = S.hello || {}; }
  const first = !booted; booted = true; render(true); if (Net.me && Net.fresh) lookForAlerts(); if (first || !kept) shared(); sendTicks(); pictures(); carryOn(); wakeAlerts();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}), navigator.serviceWorker.addEventListener('message', e => { const to = e.data && e.data.go; if (/^#[\w-]{1,60}$/.test(to)) go(to.slice(1)); });
})();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.install = e; if (route()[0] === 'settings') render(); });
