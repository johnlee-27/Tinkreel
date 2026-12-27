// Tinkreel: talking to the server. Everything is kept on the phone too, so it opens instantly and
// works in a tunnel: changes and new links wait in a queue and go up when there is signal again.
const Net = (() => {
  let base = { me: null, rev: 0, docs: {}, out: [], adds: [] }, live = false, flushT = 0, pollT = 0, sending = false, pulled = 0, onChange = () => {}, onOut = () => {}, onAdded = () => {};
  // ---------- the copy kept on this device ----------
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open('reel-to-bench', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kv = async (mode, fn) => { try { const d = await idb(); return await new Promise((ok, no) => { const t = d.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(r && r.result); }; t.onerror = () => { d.close(); no(t.error); }; }); } catch { return undefined; } };
  let keepT = 0; const keep = now => { clearTimeout(keepT); const go = () => kv('readwrite', s => s.put({ me: base.me, rev: base.rev, docs: base.docs, out: base.out, adds: base.adds }, 'state')); if (now) return go(); keepT = setTimeout(go, 250); };
  const mark = on => { try { on ? localStorage.setItem('in', '1') : localStorage.removeItem('in'); } catch {} };
  const wipe = () => { mark(false); base = { me: null, rev: 0, docs: {}, out: [], adds: [] }; live = false; return kv('readwrite', s => s.clear()); };

  class Oops extends Error { constructor(m, status, code) { super(m); this.status = status; this.code = code; } }
  async function call(path, body, form) {
    let r; try { r = await fetch('/api/' + path, body === undefined && !form ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: form ? { 'x-rtb': '1' } : { 'content-type': 'application/json' }, body: form || JSON.stringify(body) }); } catch { throw new Oops('You are offline.', 0); }
    const v = await r.json().catch(() => null); if (r.ok && v) return v; if (r.status === 401 && base.me && !/^(login|recover|password|close)/.test(path)) { await wipe(); onOut(); }
    throw new Oops((v && v.error) || (r.status >= 500 ? 'The server did not answer. Try again in a moment.' : 'That did not work. Try again.'), r.status, v && v.code);
  }
  // ---------- keeping the app's lists in step ----------
  const put = (path, d) => { const [c, id] = path.split('/'); if (c === 'bench') { if (id === 'me') S.me = { ...ME0, ...d }; if (id === 'parts') S.box = { ...(d.items || {}) }; } else ({ ideas: S.ideas, projects: S.built, pings: S.pings })[c]?.set(id, d); };
  const drop = path => { const [c, id] = path.split('/'); ({ ideas: S.ideas, projects: S.built, pings: S.pings })[c]?.delete(id); };
  const local = o => { if (o.op === 'del') { delete base.docs[o.path]; return drop(o.path); } const d = o.op === 'set' ? o.data : { ...(base.docs[o.path] || {}), ...o.data }; for (const k in d) if (d[k] === null) delete d[k]; base.docs[o.path] = d; put(o.path, d); };
  function merge(v) {
    if (!v || v.rev === undefined) return false; const n = Object.keys(v.docs).length + v.gone.length; base.rev = Math.max(v.rev, 0);
    for (const [p, d] of Object.entries(v.docs)) { base.docs[p] = d; put(p, d); } for (const p of v.gone) { delete base.docs[p]; drop(p); }
    for (const o of base.out) local(o); keep(); poll(); return n > 0;
  }
  function push(ops) { for (const o of ops) { local(o); base.out.push(JSON.parse(JSON.stringify(o))); } keep(); clearTimeout(flushT); flushT = setTimeout(flush, 500); onChange(); }
  async function flush() {
    if (sending || !base.me || !navigator.onLine) return; if (!base.out.length && !base.adds.length) return; sending = true;
    try {
      if (base.out.length) { const n = base.out.length, v = await call('state', { rev: base.rev, ops: base.out.slice(0, n) }); base.out.splice(0, n); live = true; if (merge(v)) onChange(); }
      while (base.adds.length) { const a = base.adds[0]; let v; try { v = await call('add', null, form(a)); } catch (e) { if (!e.status || e.status >= 500) throw e; base.adds.shift(); keep(); say(e.message, true); onChange(); continue; } base.adds.shift(); merge(v); onAdded(a.tmp, v); onChange(); }
    } catch (e) { if (e.status && e.status < 500) { base.out = []; keep(); say(e.message, true); pull(true); } else { clearTimeout(flushT); flushT = setTimeout(() => { sending = false; flush(); }, 9000); } } finally { sending = false; }
  }
  const form = a => { const f = new FormData(); f.set('rev', base.rev); if (a.id) f.set('id', a.id); if (a.url) f.set('url', a.url); if (a.text) f.set('text', a.text); for (const [i, x] of (a.files || []).entries()) f.append('file', x, 'f' + i); return f; };
  // Save a link. Offline it is parked on the phone and sent later.
  async function add(a) {
    if (navigator.onLine) try { const v = await call('add', null, form(a)); live = true; merge(v); onChange(); return v; } catch (e) { if (e.status) throw e; }
    a.tmp = a.id || 'q' + uid(); base.adds.push(a); keep(); clearTimeout(flushT); flushT = setTimeout(flush, 9000); onChange(); return { id: a.tmp, parked: true };
  }
  const parked = () => base.adds.filter(a => !a.id);
  async function pull(force) { if (!base.me || !navigator.onLine || (!force && Date.now() - pulled < 15000)) return; pulled = Date.now(); try { const v = await call('state?rev=' + base.rev); const first = !live; live = true; if (merge(v) || first) onChange(); } catch {} }
  // While the server is working on something, look again every few seconds. Otherwise stay quiet.
  function poll() { clearTimeout(pollT); const on = [...S.ideas.values()].some(i => i.work && Date.now() - num(i.work.at) < 9e5); if (on) pollT = setTimeout(() => document.hidden ? poll() : pull(true).then(poll), 2600); }
  addEventListener('online', () => { flush(); pull(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (base.out.length) { clearTimeout(flushT); flush(); } } else { pull(); flush(); poll(); } });
  // Waits until what was just changed here has reached the server.
  const settle = async () => { for (let i = 0; i < 20 && base.out.length; i++) { await flush(); if (base.out.length) await new Promise(r => setTimeout(r, 150)); } };
  return {
    call, add, push, pull, flush, settle, wipe, merge, parked, get rev() { return base.rev; }, get me() { return base.me; }, get fresh() { return live || !navigator.onLine; }, get waiting() { return base.out.length + base.adds.length; },
    on(a, b, c) { onChange = a; onOut = b; onAdded = c; },
    async wake() { const v = await kv('readonly', s => s.get('state')); if (v && v.me) { base = { ...base, ...v }; for (const [p, d] of Object.entries(base.docs)) put(p, d); return true; } return false; },
    async enter(me) { if (base.me && base.me.email !== me.email) await wipe(); base.me = me; mark(true); S.ideas.clear(); S.built.clear(); S.pings.clear(); for (const [p, d] of Object.entries(base.docs)) put(p, d); await keep(true); await pull(true); flush(); }
  };
})();
const saveIdea = (id, data) => Net.push([{ path: 'ideas/' + id, op: 'update', data }]);
const saveMe = p => { S.me = { ...S.me, ...p }; Net.push([{ path: 'bench/me', op: 'set', data: S.me }]); };
const saveBox = () => Net.push([{ path: 'bench/parts', op: 'set', data: { items: S.box } }]);
