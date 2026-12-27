// Stands in for the server, so this copy of the site can be tried without touching the live one.
window.DRAFT = (() => {
  const mem = {}, get = k => { try { return localStorage.getItem('draft-' + k); } catch { return mem[k] ?? null; } }, put = (k, v) => { try { localStorage.setItem('draft-' + k, v); } catch { mem[k] = v; } };
  const tone = 'sea'; let db = null;
  const PICS = { imy1un0slaecfm: 'hovercraft', imy1urlnxr35mi: 'camera', imy1uumkgeu0et: 'drone', imy1vbrya7hadc: 'pool', nitelite: 'nite', 'rust-in-peace': 'rust' };
  const me = { name: 'Swarit', email: 'draft@example.com', owner: true }, live = 'This part needs the live site. The draft is for the look and the layout.';
  const load = () => db ||= fetch('data.json').then(r => r.json()).then(([d]) => { let own = null; try { own = JSON.parse(get('docs')); } catch {} const docs = own || d.docs; if (own && get('example') !== '3') { delete docs['ideas/example-arm']; for (const k in docs) if (PICS[k.split('/')[1]]) docs[k].thumb = 1; } return { ...d, docs, rev: (+get('rev') || 1) + 1 }; });
  const keep = d => { put('docs', JSON.stringify(d.docs)); put('rev', d.rev); put('example', '3'); };
  const no = (m = live, s = 400) => { throw { s, m }; };
  // Where each new project is by now. The real thing takes a few minutes, here it takes about 25 seconds.
  function walk(d) {
    const X = d.example, out = [], E = { wiring: 'the wiring', code: 'the code', steps: 'the steps', model: 'the 3D model' }, all = [...Object.keys(E), 'review'];
    for (const [k, v] of Object.entries(d.docs)) if (v.demo && v.work) {
      const id = k.slice(6), t = (Date.now() - v.demo) / 1000, at = (stage, left) => ({ k: left ? 'pack' : 'read', stage, at: Date.now(), ...(left ? { left, flow: 1 } : {}) }), pack = p => { put('pack-' + id, JSON.stringify(p)); put('ticks-' + id, '{}'); }, base = { ...X.idea, url: v.url, typed: v.typed, added: v.added, demo: v.demo, thumb: 1, packed: 0 }; let n;
      if (t < 2.4) continue; else if (t < 5) n = { ...v, work: at('Watching 28 seconds of video') }; else if (t < 7.8) n = { ...v, work: at('Checking the parts list') };
      else if (t < 12) n = { ...base, work: at('Making the wiring, code, steps, 3D model', all) }; else if (t < 16) { pack(X.pack); n = { ...base, packed: 1, work: at('Checking all of it like an engineer', ['review']) }; }
      else if (t < 20) n = { ...base, packed: 1, work: at(`Fixing ${X.fixed.pack.review.faults.filter(f => f.state === 'fixed').length} things it found`, ['review']) }; else if (t < 23.5) n = { ...base, packed: 1, work: at('Checking it once more', ['review']) };
      else { const now = Date.now(); pack({ ...X.fixed.pack, review: { ...X.fixed.pack.review, at: now } }); n = { ...base, a: X.fixed.a, packed: now }; delete n.demo; n.sample = 1; const pk = 'pings/made-' + id; d.docs[pk] = { kind: 'ready', idea: id, title: X.idea.a.title, text: made(X.fixed.pack.review), at: now, read: false }; out.push(pk); }
      if (n.work && v.work.stage === n.work.stage) continue; d.docs[k] = n; out.push(k);
    }
    return out;
  }
  const made = N => { const f = N.faults.filter(x => x.state === 'fixed').length; return `The plan is made and checked.${f ? ` The app found ${f} problems and fixed them.` : ''}`; };
  async function answer(path, body) {
    const d = await load(), [p, q] = path.split('?'), rev = +(new URLSearchParams(q).get('rev') ?? (body && body.rev) ?? 0), same = { rev: d.rev, docs: {}, gone: [] };
    if (p === 'hello') return { me: get('in') ? me : null, open: false, ready: true };
    if (p === 'login') { put('in', '1'); return { me }; } if (p === 'logout') { try { localStorage.removeItem('draft-in'); } catch { delete mem.in; } return {}; }
    // Any link becomes the same made-up project, and goes through the steps a real one does.
    if (p === 'add') {
      const url = body.url || '', had = url && Object.entries(d.docs).find(([k, v]) => k.startsWith('ideas/') && v.url === url); if (had) return { id: had[0].slice(6), dup: true, ...same };
      const id = 'demo' + Date.now().toString(36), k = 'ideas/' + id; d.docs[k] = { url, typed: body.text || '', added: Date.now(), state: 'new', status: 'idea', demo: Date.now(), work: { k: 'read', stage: 'Opening the post', at: Date.now() } }; d.rev++; keep(d); return { id, rev: d.rev, docs: { [k]: d.docs[k] }, gone: [] };
    }
    if (p === 'state') {
      const moved = body ? [] : walk(d); if (moved.length) { d.rev++; keep(d); return { rev: d.rev, docs: Object.fromEntries(moved.map(k => [k, d.docs[k]])), gone: [] }; }
      if (!body) return rev === d.rev ? same : { rev: d.rev, docs: d.docs, gone: ['ideas/example-arm'] };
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
    if (p === 'pack' && !body) { const id = new URLSearchParams(q).get('id'), t = JSON.parse(get('ticks-' + id) || '{}'); const own = get('pack-' + id); return { pack: own ? { ...JSON.parse(own), ...t } : id === d.packOf ? { ...d.pack, ...t } : {} }; }
    if (p === 'pack') {
      const { id, how } = body, k = 'ideas/' + id, it = d.docs[k], ready = t => { d.rev++; keep(d); if (t) setTimeout(() => say(t), 60); return { rev: d.rev, docs: { [k]: d.docs[k] }, gone: [] }; }; if (!it) no();
      if (how === 'look' && it.sample) { await new Promise(r => setTimeout(r, 2600)); const v = JSON.parse(get('pack-' + id)), now = Date.now(); v.review = { ...d.example.fixed.pack.review, at: now, by: 'you', faults: [], sig: Check.whole(it.a, v) }; put('pack-' + id, JSON.stringify(v)); d.docs[k] = { ...d.docs[k], packed: now }; return ready('Looked again. In the draft this answer is ready-made.'); }
      const bad = Check.list(it.a).stop.some(f => f.id === 'charger'); if (how === 'mend' && bad) { await new Promise(r => setTimeout(r, 1600)); d.docs[k] = { ...d.docs[k], a: { ...it.a, parts: it.a.parts.map(x => /tp4056/i.test(x.name) ? { key: 'charger-2s', name: '8.4 V charger for two cells', spec: '1 A, with a barrel plug', qty: 1, inr: 220, optional: false, find: '8.4V charger', ask: '8.4 V 1 A charger for a two-cell lithium pack', from: 'guess' } : x) }, packed: Date.now() }; return ready('Fixed. On the live site the AI writes this. In the draft it is a ready-made answer.'); }
      no('The AI is on the live site only. Paste any link here to see a sample project being made and checked.');
    }
    if (p === 'thumb') { if (!body.image) no('The AI makes pictures on the live site only. Here you can use your own photo.'); const k = ['ideas/', 'projects/'].map(x => x + body.id).find(x => d.docs[x]); put('pic-' + body.id, body.image); d.docs[k] = { ...d.docs[k], thumb: Date.now() }; d.rev++; keep(d); return { rev: d.rev, docs: { [k]: d.docs[k] }, gone: [] }; }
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
    if (typeof u !== 'string' || !u.startsWith('/api/')) return real(u, o); let body; if (o.method === 'POST') { try { body = o.body instanceof FormData ? Object.fromEntries(o.body) : JSON.parse(o.body); } catch { body = {}; } }
    try { return new Response(JSON.stringify(await answer(u.slice(5), body)), { status: 200 }); } catch (e) { return new Response(JSON.stringify({ error: e.m || String(e) }), { status: e.s || 500 }); }
  };
  addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => { const f = document.getElementById('gLogin'); if (f && !f.noValidate) { f.noValidate = true; f.insertAdjacentHTML('afterbegin', '<p>In the draft you don\'t need a password. Just press Log in.</p>'); } }).observe(document.getElementById('gate'), { childList: true, subtree: true });
  });
  return { save, sampleFor: 'imy1urlnxr35mi', get page() { return get('page') || ''; }, pic: id => get('pic-' + id) || `pics/${PICS[id] || 'arm'}.jpg`, frame };
})();
