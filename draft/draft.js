// Stands in for the server, so this copy of the site can be tried without touching the live one.
window.DRAFT = (() => {
  const mem = {}, get = k => { try { return localStorage.getItem('draft-' + k); } catch { return mem[k] ?? null; } }, put = (k, v) => { try { localStorage.setItem('draft-' + k, v); } catch { mem[k] = v; } };
  const tone = 'sea'; let db = null;
  const PICS = { imy1un0slaecfm: 'hovercraft', imy1urlnxr35mi: 'camera', imy1uumkgeu0et: 'drone' };
  const me = { name: 'Swarit', email: 'draft@example.com', owner: true }, live = 'This part needs the live site. The draft is for the look and the layout.';
  const load = () => db ||= fetch('data.json').then(r => r.json()).then(([d]) => { let own = null; try { own = JSON.parse(get('docs')); } catch {} const x = d.example, docs = own || d.docs; if (x && (!own || get('example') !== '1')) docs['ideas/' + x.id] = x.idea; return { ...d, docs, rev: (+get('rev') || 1) + 1 }; });
  const keep = d => { put('docs', JSON.stringify(d.docs)); put('rev', d.rev); put('example', '1'); };
  const no = (m = live, s = 400) => { throw { s, m }; };
  async function answer(path, body) {
    const d = await load(), [p, q] = path.split('?'), rev = +(new URLSearchParams(q).get('rev') ?? (body && body.rev) ?? 0), same = { rev: d.rev, docs: {}, gone: [] };
    if (p === 'hello') return { me: get('in') ? me : null, open: false, ready: true };
    if (p === 'login') { put('in', '1'); return { me }; } if (p === 'logout') { try { localStorage.removeItem('draft-in'); } catch { delete mem.in; } return {}; }
    if (p === 'state') {
      if (!body) return rev === d.rev ? same : { rev: d.rev, docs: d.docs, gone: [] };
      for (const o of body.ops) { if (o.op === 'del') delete d.docs[o.path]; else { const v = o.op === 'set' ? o.data : { ...(d.docs[o.path] || {}), ...o.data }; for (const k in v) if (v[k] === null) delete v[k]; d.docs[o.path] = v; } }
      d.rev++; keep(d); return { rev: d.rev, docs: {}, gone: [] };
    }
    // The same steps the server takes: keep the version in use, put the new one on top.
    if (p === 'version') {
      const id = body ? body.id : new URLSearchParams(q).get('id'), k = 'ideas/' + id, it = d.docs[k]; let rec = JSON.parse(get('vers-' + id) || 'null'); if (!body) return { vers: Tinker.meta(rec) };
      const pack = (await answer('pack?id=' + id)).pack, now = Tinker.live(it, pack); rec = Tinker.bank(rec, now); let next;
      if (body.use) { next = rec.list.find(x => x.v === body.use); if (!next) no('That version is not here any more.'); rec.cur = next.v; } else { const inc = Tinker.clean(body.inc); next = Tinker.apply(now, inc); rec = Tinker.add(rec, next, 'you', inc.note && inc.note.name, inc.note ? inc.note.changed : []); }
      put('vers-' + id, JSON.stringify(rec)); put('pack-' + id, JSON.stringify(next.p)); put('ticks-' + id, JSON.stringify(next.t)); const m = rec.list.find(x => x.v === rec.cur); d.docs[k] = { ...it, a: next.a, shop: Tinker.shopFor(it.shop, it.a, next.a), packed: Date.now(), ver: rec.cur, verName: m.name }; d.rev++; keep(d); return { rev: d.rev, docs: { [k]: d.docs[k] }, gone: [], vers: Tinker.meta(rec) };
    }
    if (p === 'pack' && !body) { const id = new URLSearchParams(q).get('id'), t = JSON.parse(get('ticks-' + id) || '{}'); const own = get('pack-' + id); return { pack: own ? { ...JSON.parse(own), ...t } : id === d.packOf ? { ...d.pack, ...t } : d.example && id === d.example.id ? { ...d.example.pack, ...t } : {} }; }
    // The example has a corrected plan ready, so the button can be tried without an AI.
    if (p === 'pack' && d.example && body.id === d.example.id && body.mend) { await new Promise(r => setTimeout(r, 1600)); const { id, fixed } = d.example, k = 'ideas/' + id; put('pack-' + id, JSON.stringify(fixed.pack)); d.docs[k] = { ...d.docs[k], a: fixed.a, packed: Date.now() }; d.rev++; keep(d); setTimeout(() => say('Fixed. On the live site the AI writes this. In the draft it is a ready-made answer.'), 60); return { rev: d.rev, docs: { [k]: d.docs[k] }, gone: [] }; }
    if (p === 'pack') no(body.mend ? 'The AI is on the live site only. Try this button on the Robot arm example.' : 'Full plans are made on the live site. Open ESP32-CAM Security Camera here to see one.');
    if (p === 'ticks') { const { id, ...t } = body; put('ticks-' + id, JSON.stringify({ ...JSON.parse(get('ticks-' + id) || '{}'), ...t })); return {}; }
    if (p === 'page') { put('page', body.html); const k = 'ideas/' + body.id, v = { ...d.docs[k] }; if (body.html) v.page = Date.now(); else delete v.page; d.docs[k] = v; d.rev++; keep(d); return { rev: d.rev, docs: { [k]: v }, gone: [] }; }
    if (p === 'thumbs') return { ids: [] }; if (p === 'settings') return { gemini: false, apify: false, open: false, used: 0.1, max: 0.85 }; if (p === 'signup' || p === 'recover') no('Accounts live on the real site. Go back and press Log in.');
    no();
  }
  // The scroll story: its first picture on its own, the rest in one file per colour set.
  const reels = {}, frame = async i => {
    if (!i) return real(`story-${tone}.webp`); const L = await (reels[tone] ||= real(`story-${tone}.json`).then(r => r.json())), s = atob(L[i / 2]), b = new Uint8Array(s.length); for (let k = 0; k < b.length; k++) b[k] = s.charCodeAt(k); return new Response(new Blob([b], { type: 'image/webp' }));
  };
  const real = window.fetch.bind(window);
  // Downloads inside an artifact go through Claude, which asks first.
  const save = async (filename, data) => { const d = window.claude && await Promise.race([claude.use('downloads').catch(() => null), new Promise(r => setTimeout(r, 6000, null))]); if (!d) { say('This view can\'t download files. Press Copy it.', true); return false; } try { await d.save({ filename, data }); return true; } catch (e) { if (e.code !== 'declined') say('The file could not be saved here. Press Copy it.', true); return false; } };
  window.fetch = async (u, o = {}) => {
    if (typeof u !== 'string' || !u.startsWith('/api/')) return real(u, o); let body; if (o.method === 'POST') { try { body = JSON.parse(o.body); } catch { body = {}; } }
    try { return new Response(JSON.stringify(await answer(u.slice(5), body)), { status: 200 }); } catch (e) { return new Response(JSON.stringify({ error: e.m || String(e) }), { status: e.s || 500 }); }
  };
  addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => { const f = document.getElementById('gLogin'); if (f && !f.noValidate) { f.noValidate = true; f.insertAdjacentHTML('afterbegin', '<p>In the draft you don\'t need a password. Just press Log in.</p>'); } }).observe(document.getElementById('gate'), { childList: true, subtree: true });
  });
  return { save, sampleFor: 'imy1urlnxr35mi', get page() { return get('page') || ''; }, pic: id => PICS[id] ? `pics/${PICS[id]}.jpg` : 'pics/' + id, frame };
})();
