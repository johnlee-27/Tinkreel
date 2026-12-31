// Stands in for the server, so this copy of the site can be tried without touching the live one.
window.DRAFT = (() => {
  const mem = {}, get = k => { try { return localStorage.getItem('draft-' + k); } catch { return mem[k] ?? null; } }, put = (k, v) => { try { localStorage.setItem('draft-' + k, v); } catch { mem[k] = v; } };
  const tone = 'sea'; let base = null; const dbs = {}; // one bench for the owner, and one for whoever signs up here
  const PICS = { imy1un0slaecfm: 'hovercraft', imy1urlnxr35mi: 'camera', imy1uumkgeu0et: 'drone', imy1vbrya7hadc: 'pool', nitelite: 'nite', 'rust-in-peace': 'rust' };
  const live = 'This part needs the live site. The draft is for the look and the layout.', mode = () => get('join') === 'closed' ? 'closed' : 'open', OWNER = { name: 'Swarit', email: 'draft@example.com', owner: true };
  const acct = () => { const v = get('in'); if (!v) return null; const own = { ...OWNER, id: window.CrewRules ? CrewRules.pid('s-me') : '' }; if (v === '1') return own; try { return JSON.parse(v); } catch { return own; } }, which = m => m && !m.owner ? 'new' : 'me', K = (w, k) => w === 'new' ? 'n-' + k : k;
  async function load(w = which(acct())) {
    base ||= Promise.all(['data.json', 'people.json'].map(f => fetch(f).then(r => r.json()))).then(([[d], P]) => ({ ...d, P })); const d = await base; if (dbs[w]) return dbs[w];
    let own = null; try { own = JSON.parse(get(K(w, 'docs'))); } catch {} const docs = own || (w === 'new' ? {} : d.docs); if (w === 'me' && own && get('example') !== '3') { delete docs['ideas/example-arm']; for (const k in docs) if (PICS[k.split('/')[1]]) docs[k].thumb = 1; }
    return dbs[w] = { ...d, w, docs, rev: (+get(K(w, 'rev')) || 1) + 1 };
  }
  const keep = d => { put(K(d.w, 'docs'), JSON.stringify(d.docs)); put(K(d.w, 'rev'), d.rev); if (d.w === 'me') put('example', '3'); };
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
  // ---------- the community, with the same rules the server uses, and made-up people who answer ----------
  const UID = { me: 's-me', new: 's-new' }, about = (m, d) => { const b = d.docs['bench/me'] || {}; return { uid: UID[d.w], name: b.name || m.name, branch: Levels.branch(b.branch), sem: b.semester || 2, look: b.prof && b.prof.look, owner: !!m.owner }; };
  const wall = async () => {
    let v = null; try { v = JSON.parse(get('posts2')); } catch {} if (v) return v; const { P } = await load(), now = Date.now(); let old = []; try { old = JSON.parse(get('posts')) || []; } catch {}
    return [...old.filter(p => p.by && (p.by.uid === UID.me || p.by.uid === UID.new)).map(p => ({ ...p, ev: p.ev || { k: 'fun' }, invs: p.invs || [], team: p.team.map(m => ({ branch: (P.faces[m.uid] || {}).branch || '', look: (P.faces[m.uid] || {}).look, ...m })) })), ...P.posts.map(p => ({ ...p, at: now - p.ago * 36e5, asks: p.asks.map(a => ({ ...a, at: now - 36e5 })) }))];
  }, pin = v => put('posts2', JSON.stringify(v));
  // Profiles: the made-up people have theirs ready, yours is worked out from your bench like on the server.
  const faceU = async uid => { const { P } = await load(); if (P.faces[uid]) return P.faces[uid]; const w = Object.keys(UID).find(k => UID[k] === uid); if (!w) return null; const f = ProfRules.faceOf(uid, (await load(w)).docs); for (const t of f.top || []) srcs[f.id + t.id] = t.src; return f; }, srcs = {}, allFaces = async () => { const { P } = await load(), nw = JSON.parse(get('n-docs') || '{}')['bench/me']; return (await Promise.all([...Object.keys(P.faces), UID.me, ...(nw ? [UID.new] : [])].map(faceU))).filter(Boolean); };
  const reachOf = async uid => { const { P } = await load(); if (P.contacts[uid]) return P.contacts[uid]; const w = Object.keys(UID).find(k => UID[k] === uid), c = w && ((await load(w)).docs['bench/me'] || {}).contact; return c && c.v ? c : null; };
  const tellAll = async (l, id) => { for (const t of l) { const w = Object.keys(UID).find(k => UID[k] === t.to); if (!w) continue; const d = await load(w); d.docs['pings/' + t.id] = { kind: 'crew', post: id, title: t.title, text: t.text, at: Date.now(), read: false }; d.rev++; keep(d); } };
  const see = async (p, uid) => { const c = {}; for (const m of [p.by, ...p.team]) c[m.uid] = await reachOf(m.uid); const { P } = await load(), pj = P.projects[p.id] || JSON.parse(get('pp-' + p.id) || '{}'), F = {}; if (p.by.uid === uid) for (const q of [...p.reqs, ...(p.invs || [])]) { const f = await faceU(q.uid); if (f) F[f.id] = ProfRules.mini(f); } return { post: CrewRules.view(p, uid, c), faces: F, proj: { a: pj.a, url: pj.url } }; };
  // What the made-up people do a few seconds later: ask to join, say yes, say hello, answer.
  async function crowd() {
    if (!window.CrewRules) return; const L = await wall(), { P } = await load(), W = Object.values(P.who), now = Date.now(), real = u => u === UID.me || u === UID.new; let any = false;
    for (let [i, p] of L.entries()) {
      const go = async (uid, b) => { let r; try { r = CrewRules.act(p, W.find(w => w.uid === uid), b, now) } catch { return; }; p = L[i] = { ...r.post, sim: p.sim, simT: p.simT }; await tellAll(r.tell, p.id); any = true; }, mark = k => { p = L[i] = { ...p, sim: { ...p.sim, [k]: now } }; any = true; }, S = p.sim || {}, mates = p.team.filter(m => !real(m.uid));
      if (real(p.by.uid)) {
        const r = p.kind === 'team' && p.open && p.roles.find(x => x.n > x.got.length); if (r && !S.ask && now - p.at > 9000) { const w = [P.who.zoya, P.who.farhan, P.who.rohan].find(x => !(p.invs || []).some(v => v.uid === x.uid) && !p.team.some(m => m.uid === x.uid)); if (w) try { await go(w.uid, { do: 'ask', role: r.k, lv: 3, note: 'I saw this and it looks fun. I am free after four on most days.' }); } catch {} mark('ask'); }
        if (mates.length && !S.hi) mark('hi'); else if (mates.length && !S.said && now - S.hi > 6000) { await go(mates[0].uid, { do: 'say', text: 'Thanks for adding me! Which part should I start with?' }); mark('said'); }
        for (const v of p.invs || []) if (!real(v.uid) && now - v.at > 7000) { await go(v.uid, { do: 'join' }); break; }
      } else {
        for (const w of ['me', 'new']) { const f = p.id === 'p-weather' && !S['inv' + w] && !p.reqs.some(q => real(q.uid)) && !p.team.some(m => real(m.uid)) && (get('in') === '1') === (w === 'me') && get('in') && await faceU(UID[w]); if (!f || !f.set || f.now !== 'join') continue; const at = +get('want-' + w) || (put('want-' + w, now), now); if (now - at < 9000) continue; const r = p.roles.find(x => x.n > x.got.length && f.roles.includes(x.k)) || p.roles.find(x => x.n > x.got.length); if (r) await go(p.by.uid, { do: 'invite', to: f, role: r.k }); mark('inv' + w); }
        for (const q of p.reqs) if (q.st === 'new' && real(q.uid) && now - q.at > 7000) { await go(p.by.uid, { do: 'yes', req: q.id }); mark('hi'); break; }
        const me1 = p.team.find(m => real(m.uid)); if (me1 && S.hi && !S.said && now - S.hi > 5000) { const t = p.tasks.find(x => !x.who && !x.done); await go(p.by.uid, { do: 'say', text: `Hi ${me1.name.split(' ')[0]}, welcome! ${t ? 'I gave you the first thing on the list. Tell me if you want another one.' : 'Tell me what you want to start with.'}` }); if (t) await go(p.by.uid, { do: 'task', task: t.id, who: CrewRules.pid(me1.uid) }); mark('said'); }
        const q = p.asks.find(a => real(a.uid) && !a.re && now - a.at > 6000); if (q) await go(p.by.uid, { do: 'a', ask: q.id, text: 'Good question. Yes, that works. I will show you a photo of it.' });
      }
    }
    if (any) pin(L);
  }
  async function social(p, q, b, d, me) {
    if (!window.CrewRules) return null; const C = CrewRules, L = ['posts', 'post', 'crew', 'copy', 'peek', 'people', 'folk', 'person', 'profile'].includes(p) ? await wall() : null; if (!L) return null; const id = b ? b.id : q.get('id'), at = L.findIndex(x => x.id === id), I = me && about(me, d), need = () => at < 0 && no('That post is not here any more.', 404), blocked = JSON.parse(get(K(d.w, 'block')) || '[]');
    if (p === 'peek') { need(); return C.peek(L[at]); } if (p === 'posts') return { posts: L.filter(x => !x.hidden && !blocked.includes(x.by.uid)).sort((x, y) => y.at - x.at).map(x => ({ ...C.card(x), mine: x.by.uid === I.uid, in: C.inTeam(x, I.uid) && x.by.uid !== I.uid, asked: x.reqs.some(r => r.uid === I.uid && r.st === 'new'), inv: (x.invs || []).some(r => r.uid === I.uid) })) };
    if (p === 'folk') return { list: (await allFaces()).filter(f => f.uid !== I.uid && f.set && f.now !== 'no' && !blocked.includes(f.uid)).map(ProfRules.mini) };
    if (p === 'person' && !b) { const u = q.get('u') || C.pid(I.uid), f = (await allFaces()).find(x => x.id === u); if (!f) no('That profile is not here any more.', 404); const T = L.filter(x => !x.hidden && C.inTeam(x, f.uid)), both = f.uid !== I.uid && T.some(x => C.inTeam(x, I.uid)); return { person: { ...ProfRules.full(f), mine: f.uid === I.uid, blocked: blocked.includes(f.uid), contact: both ? await reachOf(f.uid) : null }, posts: T.map(x => ({ ...C.card(x), boss: x.by.uid === f.uid })) }; }
    if (p === 'person') { const f = (await allFaces()).find(x => x.id === b.who); if (!f) no('That profile is not here any more.', 404); if (b.do === 'report') { put('flag', JSON.stringify([{ id: f.id, name: f.name, n: 1, why: b.why ? [b.why] : [] }])); return { ok: true }; } put(K(d.w, 'block'), JSON.stringify(b.do === 'block' ? [...blocked, f.uid] : blocked.filter(x => x !== f.uid))); return { blocked: b.do === 'block' }; }
    if (p === 'profile') { const prof = ProfRules.tidy(b.prof, d.docs); d.docs['bench/me'] = { ...d.docs['bench/me'], prof }; d.rev++; keep(d); if (prof.now === 'join') put('want-' + d.w, Date.now()); return { rev: d.rev, docs: { 'bench/me': d.docs['bench/me'] }, gone: [] }; }
    if (p === 'post' && !b) { need(); return see(L[at], I.uid); }
    if (p === 'post') {
      const it = d.docs['ideas/' + b.from], own = d.docs['projects/' + b.from]; if (!it && !own) no('That project is not here any more.', 404); const a = it ? it.a : { title: own.title, what: own.notes, one_line: '', parts: [], needs: own.skills || {}, level: own.level || 2, hours: own.hours || 1 }, pk = it ? (await answer('pack?id=' + b.from)).pack : {}, n = 'p' + Date.now().toString(36);
      const v = C.make(n, I, { title: a.title, line: a.one_line, area: a.area, level: a.level, plan: !!pk.wiring, pic: 1, steps: (pk.steps || []).map(s => s.title) }, b, Date.now()); put('pp-' + n, JSON.stringify({ a, url: it ? it.url : '', pack: { model: pk.model, wiring: pk.wiring, code: pk.code, steps: pk.steps, review: pk.review } })); put('ppic-' + n, DRAFT.pic(b.from)); pin([v, ...L]); return { id: n, ...await see(v, I.uid) };
    }
    if (p === 'crew') {
      need(); if (b.do === 'delete') { if (L[at].by.uid !== I.uid && !I.owner) no('Only the person who posted this can do that.', 403); pin(L.filter(x => x.id !== id)); return { gone: id }; }
      if (b.do === 'block') { const w = [L[at].by, ...L[at].team, ...L[at].reqs].find(x => C.pid(x.uid) === b.who); if (!w) no('That person is not here.', 404); put(K(d.w, 'block'), JSON.stringify([...blocked, w.uid])); const r = L[at].reqs.find(x => x.uid === w.uid && x.st === 'new'); if (!r) return { blocked: true }; b = { do: 'no', req: r.id }; }
      delete b.to; if (b.do === 'invite') { b.to = (await allFaces()).find(x => x.id === b.who); if (!b.to || b.to.now === 'no') no('They are not looking for a team right now.', 409); } if (b.do === 'ask') b.lv = Levels.fit(b.role, Levels.skills(d.docs['bench/me'], Object.entries(d.docs).filter(([k]) => k.startsWith('projects/')).map(([, v]) => v)));
      const r = C.act(L[at], I, b, Date.now()); L[at] = { ...r.post, sim: L[at].sim }; pin(L); await tellAll(r.tell, id); return see(L[at], I.uid);
    }
    if (p === 'copy') {
      need(); const x = L[at], had = Object.entries(d.docs).find(([k, v]) => k.startsWith('ideas/') && v.from && v.from.post === id); if (had) return { id: had[0].slice(6), dup: true, rev: d.rev, docs: {}, gone: [] }; if (!x.copy && !C.inTeam(x, I.uid)) no('The person who posted this kept the plan for the team.', 403); const v = d.P.projects[id] || JSON.parse(get('pp-' + id)), n = 'copy' + Date.now().toString(36), full = !!(v.pack && v.pack.wiring), now = Date.now();
      put('pic-' + n, DRAFT.post(id)); if (full) { put('pack-' + n, JSON.stringify({ ...v.pack, ticks: [], wires: [] })); put('ticks-' + n, '{}'); } d.docs['ideas/' + n] = { url: v.url || '', typed: '', added: now, state: 'ready', status: 'idea', a: v.a, how: 'copy', thumb: 1, from: { post: id, name: x.by.name.split(' ')[0] }, ...(full ? { packed: now } : {}) }; d.rev++; keep(d); return { id: n, rev: d.rev, docs: { ['ideas/' + n]: d.docs['ideas/' + n] }, gone: [] };
    }
    if (!I.owner) no('Only the owner can see this.', 403); if (b) { if (b.do === 'fine') { put('flag', '[]'); return { ok: true }; } if (b.do === 'code') return { code: 'R4TN-8KWQ-2HJP-6XVD' }; put('off', b.do === 'off' ? '1' : ''); return { off: b.do === 'off' }; }
    const nw = JSON.parse(get('n-docs') || '{}')['bench/me']; return { people: [{ id: 'a', name: 'Swarit', email: 'your email', at: Date.now() - 2.6e9, owner: true }, ...(nw ? [{ id: 'b', name: nw.name, email: 'the account you made here', at: Date.now(), off: !!get('off') }] : []), ...Object.values(d.P.who).map((w, i) => ({ id: w.uid, name: w.name, email: `${w.name.toLowerCase()}@example.com`, at: Date.now() - (i + 2) * 1.7e8 }))], reported: L.filter(x => x.reports.length).map(x => ({ id: x.id, title: x.title, by: x.by.name, n: x.reports.length, why: x.reports.map(r => r.why).filter(Boolean), hidden: !!x.hidden })), flagged: JSON.parse(get('flag') || '[]') };
  }
  async function answer(path, body) {
    if (['hello', 'peek', 'signup'].every(x => !path.startsWith(x))) await crowd(); const d = await load(), me = acct(), [p, q] = path.split('?'), rev = +(new URLSearchParams(q).get('rev') ?? (body && body.rev) ?? 0), same = { rev: d.rev, docs: {}, gone: [] };
    if (p === 'hello') return { me, join: mode(), ready: true };
    if (p === 'login') { put('in', '1'); return { me: { ...OWNER, id: CrewRules.pid('s-me') } }; } if (p === 'logout' || p === 'close') { if (p === 'close') { if (me.owner) no('This is your own bench, so the draft keeps it.'); put('n-docs', '{}'); delete dbs.new; } try { localStorage.removeItem('draft-in'); } catch {} delete mem.in; return {}; }
    if (p === 'signup') { const j = mode(); if (j === 'closed') no('New accounts are closed right now.', 403); if (!body.age) no('Tick the box about your age first.'); const m = { id: CrewRules.pid('s-new'), name: (body.name || 'Friend').slice(0, 30), email: body.email || 'friend@example.com', owner: false }; put('in', JSON.stringify(m)); put('n-docs', JSON.stringify({ 'bench/me': { name: m.name } })); put('n-rev', '1'); delete dbs.new; return { me: m, recovery: 'K7QP-M2XD-9HTR-4WLB' }; }
    const soc = await social(p, new URLSearchParams(q), body, d, me); if (soc) return soc;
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
    // A finished project from a file. The server cleans it with more care, but what comes out looks the same.
    if (p === 'past') {
      const { entry: e, into } = body, old = into && d.docs['projects/' + into]; if (into && !old) no('That project is not here any more.', 404); if (old && d.docs['ideas/' + old.idea]) no('That project already has its details.', 409); const inc = Tinker.clean(body.inc), w = inc.past || {}, now = Date.now(), id = 'past' + now.toString(36), pid = into || 'p' + now.toString(36), g = inc.project || {}, k = ['ideas/' + id, 'projects/' + pid];
      const a = { needs: e.skills, level: e.level, tools: [], ...g, title: e.title, one_line: g.one_line || e.notes, what: g.what || e.notes, hours: g.hours || e.hours || 8, parts: (g.parts || []).map(x => ({ ...x, from: 'you' })), ...(w.unsure && w.unsure.length ? { check: w.unsure } : {}) }, P = Object.fromEntries(['wiring', 'code', 'steps', 'model'].filter(x => inc[x]).map(x => [x, inc[x]])), t = { ticks: (P.steps || []).map((_, i) => i), wires: (P.wiring ? P.wiring.nets : []).map((_, i) => i) }, at = e.when ? Math.min(now, Date.parse(e.when)) : now;
      put('pack-' + id, JSON.stringify(P)); put('ticks-' + id, JSON.stringify(t)); put('vers-' + id, JSON.stringify(Tinker.begin(a, P, t))); if (old) put('pic-' + id, DRAFT.pic(into));
      d.docs[k[0]] = { url: '', typed: '', added: now, state: 'ready', status: 'done', a, how: 'file', ver: 1, verName: 'As you built it', ...(Object.keys(P).length ? { packed: now } : {}), ...(old ? { thumb: now } : {}), past: { at: now, worked: w.worked, result: w.result || '', problems: w.problems || [] }, ...(w.worked === 'yes' && P.wiring ? { proof: { bench: { at, s: Check.wsig(P.wiring) + Check.sig(P.code || '') }, ...(P.code ? { code: { at, s: Check.sig(P.code) } } : {}) } } : {}) };
      d.docs[k[1]] = { ...(old || {}), ...e, idea: id }; d.rev++; keep(d); return { id, rev: d.rev, docs: Object.fromEntries(k.map(x => [x, d.docs[x]])), gone: [] };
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
    if (p === 'thumbs') return { ids: [] }; if (p === 'resume') return same; if (p === 'settings') { if (body) { if (body.join) put('join', body.join); else no('Keys are added on the live site only.'); } return { gemini: false, apify: false, join: mode(), used: 0.1, max: 0.85 }; }
    if (p === 'share') { if (body) no('Keys are added on the live site only.'); return { key: false, left: 100, plans: true }; } if (p === 'lastcopy') return { at: Date.now() - 6e7 }; if (p === 'back') no('Copies are made on the real site. Nothing was changed here.'); if (p === 'recover' || p === 'password') no('Passwords live on the real site. Go back and press Log in.');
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
    try { return new Response(JSON.stringify(await answer(u.slice(5), body)), { status: 200 }); } catch (e) { return new Response(JSON.stringify({ error: e.m || e.message || String(e) }), { status: e.s || e.status || 500 }); }
  };
  addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => { const f = document.getElementById('gLogin'); if (f && !f.noValidate) { f.noValidate = true; f.insertAdjacentHTML('afterbegin', '<p>In the draft you don\'t need a password. Just press Log in.</p>'); } const g = document.getElementById('gSignup'); if (g && !g.noValidate) { g.noValidate = true; g.insertAdjacentHTML('afterbegin', '<p>This makes a second, empty bench, the way a friend sees it after opening your VIT link. Nothing is sent anywhere. Log out and press Log in to get back to yours.</p>'); } }).observe(document.getElementById('gate'), { childList: true, subtree: true });
  });
  return { save, post: id => get('ppic-' + id) || `pics/${id}.jpg`, face: (u, id) => id.startsWith('s-') ? `pics/p-${id.slice(2)}.jpg` : DRAFT.pic(srcs[u + id] || id), sampleFor: 'imy1urlnxr35mi', get page() { return get('page') || ''; }, pic: id => get('pic-' + id) || `pics/${PICS[id] || 'arm'}.jpg`, frame };
})();
