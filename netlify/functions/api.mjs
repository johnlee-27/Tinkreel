// Everything the app asks the server for.
import { randomUUID } from 'node:crypto';
import { EMPTY, apply, change, data, files, readJSON, since, writeJSON } from '../lib/store.mjs';
import { cleanCode, cookie, eid, guard, hashIt, matches, newRecovery, oops, seal, session, sha, sign, who } from '../lib/auth.mjs';
import { MONTH_USD, ask, conf, hasShare, leftFor, testKey, usage } from '../lib/ai.mjs';
import { chat, KEYS, rate } from '../lib/prompts.mjs';
import { keyOf, place } from '../lib/read.mjs';
import { forget, tidy } from '../lib/jobs.mjs';
import { bring, goTo, listOf } from '../lib/versions.mjs';
import { prices } from '../lib/shop.mjs';
import { put } from '../lib/thumb.mjs';
import { leaveAll, newInvite, refresh, social } from '../lib/social.mjs';
import { pid } from '../lib/crew.mjs';

const SETUP = '2b42c978c90decff1ab24afb3f3967a9a3c3eed2fa38bb32cd1d48e2b540fc99'; // hash of the one-time link that makes the first, owner account
const json = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const arr = v => Array.isArray(v) ? v : [], str = (v, n) => String(v ?? '').slice(0, n), ID = /^[\w-]{4,48}$/;
const CDN = 'https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com', PAGE = `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${CDN}; style-src 'unsafe-inline' ${CDN} https://fonts.googleapis.com; font-src data: ${CDN} https://fonts.gstatic.com; img-src data: blob:; media-src data: blob:; connect-src data: blob: ${CDN}; worker-src blob:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'`;
const isMail = e => /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length < 200;
const LIMITS = { own: { read: 60, pack: 40, ask: 120, look: 40, post: 20, join: 60, inv: 40, prof: 80, say: 600, copy: 60 }, other: { read: 8, pack: 6, ask: 25, look: 6, post: 6, join: 25, inv: 15, prof: 40, say: 300, copy: 20 } };

async function count(s, k) { // daily limits, so one person can't use up everybody's AI
  const day = new Date(Date.now() + 198e5).toISOString().slice(0, 10), max = LIMITS[s.own ? 'own' : 'other'][k]; let over = false;
  await change('day/' + s.uid, v => { if (v.day !== day) v = { day }; over = (v[k] || 0) >= max; if (!over) v[k] = (v[k] || 0) + 1; return over ? undefined : v; }, {});
  if (over) throw oops(429, `That is the limit of ${max} a day. It starts again at midnight.`);
}
async function state(s) { const st = await readJSON('state/' + s.uid); if (!st || st.sv !== s.sv) throw oops(401, 'Log in again.'); return st; }
async function work(url, body) {
  const r = await fetch(new URL('/hooks/work', url), { method: 'POST', headers: { 'x-work': await sign({ ...body, exp: Date.now() + 6e5 }) }, signal: AbortSignal.timeout(15000) }).catch(e => ({ ok: false, status: e.message }));
  if (!r.ok && r.status !== 202) { console.log('worker', r.status); throw oops(503, 'It is saved, but checking could not start. Open it and try again.'); }
}
const logged = async (u, st, extra = {}) => json({ me: { id: pid(u.id), name: u.name, email: u.email, owner: !!u.owner }, ...extra }, 200, { 'set-cookie': cookie(await session(u, st.sv)) });

// Saved ideas, and builds that did not come from one, that still have no picture.
const needPic = st => Object.entries(st.docs).filter(([p, v]) => !v.d.thumb && (v.d.thumbTry || 0) < 2 && (p.startsWith('ideas/') ? v.d.a && !v.d.work : p.startsWith('projects/') && !v.d.idea)).map(([p]) => p.split('/')[1]).slice(0, 6);
// Who can make an account: people with the owner's link (the campus), anyone, or nobody.
const joinMode = cf => cf.owner ? cf.join || 'invite' : 'closed';
const routes = {
  async 'GET hello'(c) { const cf = await conf(), s = await who(c.req); let me = null; if (s) { const u = await readJSON('user/' + s.e), st = u && await readJSON('state/' + s.uid); if (st && st.sv === s.sv) me = { id: pid(u.id), name: u.name, email: u.email, owner: !!u.owner }; } return json({ me, join: joinMode(cf), ready: !!cf.owner }); },
  async 'POST signup'({ b }) {
    const email = str(b.email, 200).trim().toLowerCase(), name = str(b.name, 30).trim(), cf = await conf(), first = !cf.owner && b.code && sha(str(b.code, 80)) === SETUP;
    const mode = joinMode(cf); if (!first && mode === 'closed') throw oops(403, 'New accounts are closed right now.'); if (!first && mode === 'invite' && (!cf.invite || str(b.invite, 40) !== cf.invite)) throw oops(403, 'Tinkreel is only for VIT students right now. Ask a friend at VIT for the link.'); if (!first && b.age !== true) throw oops(400, 'Tick the box about your age first.');
    if (!first) { const day = new Date().toISOString().slice(0, 10); let full = false; await change('day/signups', v => { if (v.day !== day) v = { day, n: 0 }; full = v.n >= 80; v.n++; return v; }, {}); if (full) throw oops(429, 'Too many new accounts today. Try again tomorrow.'); } if (!name) throw oops(400, 'Add your name.'); if (!isMail(email)) throw oops(400, 'That email doesn\'t look right.'); if (str(b.password, 300).length < 8) throw oops(400, 'Use at least 8 characters for the password.');
    const e = eid(email), sd = first ? await readJSON('app/seed') : null, id = sd ? sd.id : randomUUID(), rec = newRecovery(), u = { id, eid: e, email, name, pw: await hashIt(b.password), rec: await hashIt(cleanCode(rec)), created: Date.now(), owner: !!first };
    const { modified } = await data().setJSON('user/' + e, u, { onlyIfNew: true }); if (!modified) throw oops(409, 'There is already an account with that email. Log in instead.');
    const st = await change('state/' + id, v => apply(v, [{ path: 'bench/me', op: v.docs['bench/me'] ? 'update' : 'set', data: { name } }], true), EMPTY);
    if (first) { await change('app/config', v => ({ ...v, owner: id }), {}); await data().delete('app/seed'); } return logged(u, st, { recovery: rec });
  },
  async 'POST login'({ b }) { const e = eid(str(b.email, 200)), u = await readJSON('user/' + e); if (!await guard(e, () => matches(str(b.password, 300), u && u.pw))) throw oops(401, 'That email and password don\'t match.'); if (u.off) throw oops(403, 'This account is switched off. Ask the person who runs the site.'); return logged(u, await readJSON('state/' + u.id)); },
  async 'POST recover'({ b }) {
    const e = eid(str(b.email, 200)), u = await readJSON('user/' + e); if (str(b.password, 300).length < 8) throw oops(400, 'Use at least 8 characters for the password.');
    if (!await guard('r' + e, () => matches(cleanCode(b.recovery), u && u.rec))) throw oops(401, 'That email and recovery code don\'t match.'); if (u.off) throw oops(403, 'This account is switched off. Ask the person who runs the site.');
    const rec = newRecovery(); u.pw = await hashIt(b.password); u.rec = await hashIt(cleanCode(rec)); await writeJSON('user/' + e, u); const st = await change('state/' + u.id, v => { v.sv++; return v; }, EMPTY); return logged(u, st, { recovery: rec });
  },
  async 'POST logout'() { return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) }); },
  async 'POST password'({ s, b }) {
    await state(s); const u = await readJSON('user/' + s.e); if (!await guard(s.e, () => matches(str(b.old, 300), u.pw))) throw oops(401, 'The current password isn\'t right.'); if (str(b.password, 300).length < 8) throw oops(400, 'Use at least 8 characters for the new password.');
    u.pw = await hashIt(b.password); await writeJSON('user/' + s.e, u); return logged(u, await change('state/' + s.uid, v => { v.sv++; return v; }, EMPTY));
  },
  async 'POST close'({ s, b }) {
    const st = await state(s), u = await readJSON('user/' + s.e); if (!await guard(s.e, () => matches(str(b.password, 300), u.pw))) throw oops(401, 'The password isn\'t right.');
    for (const p of Object.keys(st.docs)) if (p.startsWith('ideas/')) await forget(s.uid, p.slice(6)); else if (p.startsWith('projects/')) await files().delete(`thumb/${s.uid}/${p.slice(9)}`); await leaveAll(s.uid); await Promise.all(['state/' + s.uid, 'user/' + s.e, 'day/' + s.uid].map(k => data().delete(k))); if (s.own) await change('app/config', v => { delete v.owner; v.join = 'closed'; return v; }, {});
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  },

  async 'GET state'({ s, q }) { const st = await state(s), rev = Math.max(0, +q.get('rev') || 0); return json(since(st, rev > st.rev ? 0 : rev)); },
  async 'POST state'({ s, b }) {
    await state(s); const rev = Math.max(0, +b.rev || 0), ops = arr(b.ops), st = await change('state/' + s.uid, v => apply(v, ops), EMPTY);
    for (const o of ops) if (o && o.op === 'del' && /^(ideas|projects)\/[\w-]+$/.test(o.path)) await (o.path[0] === 'i' ? forget(s.uid, o.path.slice(6)) : files().delete(`thumb/${s.uid}/${o.path.slice(9)}`)); const own = st.docs['bench/me']?.d, shown = own && own.prof ? arr(own.prof.top).filter(Boolean).flatMap(t => [t.id, st.docs['projects/' + t.id]?.d.idea]) : []; if (ops.some(o => o && (/^(bench\/me$|projects\/)/.test(o.path) || shown.includes(String(o.path).slice(6))))) await refresh(s.uid, st); return json(since(st, rev));
  },
  // Save a link, some text, screenshots or a short video, and start reading it straight away.
  async 'POST add'({ s, req, url }) {
    const f = await req.formData(), link = str(f.get('url'), 2000).trim(), typed = str(f.get('text'), 6000).trim(), old = str(f.get('id'), 48), id = ID.test(old) ? old : 'i' + randomUUID().slice(0, 12), up = f.getAll('file').filter(x => x && x.size && /^(image|video)\//.test(x.type)).slice(0, 11), st = await state(s), cur = st.docs['ideas/' + id];
    if (!cur && !link && !typed && !up.length) throw oops(400, 'Paste a link, or add a screenshot or a line about it.'); if (link && !place(link)) throw oops(400, 'That doesn\'t look like a link.');
    const k = link && keyOf(link), same = !cur && k && Object.entries(st.docs).find(([p, v]) => p.startsWith('ideas/') && v.d.url && keyOf(v.d.url) === k); if (same) return json({ id: same[0].slice(6), dup: true, ...since(st, 0) });
    await count(s, 'read'); for (const [i, x] of up.entries()) await files().set(`up/${s.uid}/${id}/${i}`, x, { metadata: { type: x.type } });
    const w = { k: 'read', stage: 'Starting', at: Date.now() }, rev = Math.max(0, +f.get('rev') || 0), next = await change('state/' + s.uid, v => apply(v, [cur ? { path: 'ideas/' + id, op: 'update', data: { ...(link ? { url: link } : {}), ...(typed ? { typed } : {}), ...(up.length ? { up: up.length } : {}), why: null, again: null, work: w } } : { path: 'ideas/' + id, op: 'set', data: { url: link, typed, up: up.length, added: Date.now(), state: 'new', status: 'idea', work: w } }], true), EMPTY);
    // The whole plan is made and checked straight away, unless that is switched off or there already is one.
    const plan = (st.docs['bench/me']?.d || {}).auto !== false && !(cur && cur.d.packed) && (await leftFor(s)).plans && await count(s, 'pack').then(() => true, () => false);
    try { await work(url, { job: 'read', uid: s.uid, id, plan }); } catch (e) { await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { work: null, state: cur && cur.d.a ? 'ready' : 'failed', why: e.message } }], true), EMPTY); }
    return json({ id, ...since(next, rev) });
  },
  async 'POST pack'({ s, b, url }) {
    const st = await state(s), id = str(b.id, 48), it = st.docs['ideas/' + id]; if (!it || !it.d.a) throw oops(404, 'That project is not here any more.'); const how = ['look', 'mend'].includes(b.how) ? b.how : 'make', want = how === 'make' ? arr(b.want).filter(k => ['model', 'wiring', 'code', 'steps'].includes(k)) : [], flow = b.flow === true; if (how === 'make' && !want.length) throw oops(400, 'Nothing to prepare.');
    if (it.d.work && it.d.work.at > Date.now() - 9e5) return json(since(st, +b.rev || 0)); await hasShare(s); await count(s, how === 'look' ? 'look' : 'pack');
    const next = await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { packFail: null, again: null, work: { k: 'pack', left: [...want, 'review'], stage: { look: 'Checking all of it like an engineer', mend: 'Fixing what was found' }[how] || 'Starting', at: Date.now(), ...(flow ? { flow: 1 } : {}) } } }], true), EMPTY); await work(url, { job: 'pack', uid: s.uid, id, want, how, flow }); return json(since(next, +b.rev || 0));
  },
  // The server was stopped halfway through a project. It carries on with what is missing, twice at most.
  async 'POST resume'({ s, b, url }) {
    const st = await state(s), id = str(b.id, 48), it = st.docs['ideas/' + id]?.d, w = it && it.work, rev = +b.rev || 0; if (!w || w.at > Date.now() - 9e5) return json(since(st, rev)); const save = data => change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data }], true), EMPTY);
    if ((it.again || 0) >= 2 || !(await leftFor(s)).plans) return json(since(await save({ work: null, ...(it.a ? {} : { state: 'failed', why: 'Reading it was cut off. Try again.' }) }), rev));
    const pk = await readJSON(`pack/${s.uid}/${id}`) || {}, auto = (st.docs['bench/me']?.d || {}).auto !== false, plan = w.k === 'pack' ? true : auto && !it.packed, want = ['wiring', 'code', 'steps', 'model'].filter(k => !pk[k] && !(k === 'code' && pk.wiring && !(pk.wiring.board && pk.wiring.board.ref)));
    if (it.a && !plan) return json(since(await save({ work: null }), rev)); const next = await save({ again: (it.again || 0) + 1, work: { k: it.a ? 'pack' : 'read', stage: 'Carrying on where it stopped', at: Date.now(), ...(it.a ? { left: [...want, 'review'], flow: 1 } : {}) } });
    await work(url, it.a ? { job: 'pack', uid: s.uid, id, want, how: 'make', flow: true } : { job: 'read', uid: s.uid, id, plan }); return json(since(next, rev));
  },
  async 'GET pack'({ s, q }) { await state(s); const id = str(q.get('id'), 48); if (!ID.test(id)) throw oops(400, 'Bad id'); const [p, c] = await Promise.all([readJSON(`pack/${s.uid}/${id}`), readJSON(`chat/${s.uid}/${id}`)]); return json({ pack: p || {}, chat: c ? c.turns : [] }); },
  async 'POST ticks'({ s, b }) { await state(s); const id = str(b.id, 48), ints = v => [...new Set(arr(v).filter(Number.isInteger))].slice(0, 200); if (!ID.test(id)) throw oops(400, 'Bad id'); await change(`pack/${s.uid}/${id}`, v => ({ ...v, ...(b.wires ? { wires: ints(b.wires) } : {}), ...(b.ticks ? { ticks: ints(b.ticks) } : {}) }), {}); return json({ ok: true }); },
  async 'POST shop'({ s, b }) { const st = await state(s), id = str(b.id, 48), it = st.docs['ideas/' + id]; if (!it || !it.d.a) throw oops(404, 'That project is not here any more.'); const shop = await prices(it.d.a.parts); if (!shop) throw oops(502, 'The shop\'s listings could not be opened just now. Prices shown are estimates.'); return json(since(await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { shop } }], true), EMPTY), +b.rev || 0)); },
  async 'POST ask'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), it = st.docs['ideas/' + id], q = str(b.q, 6000).trim(); if (!it || !it.d.a || !q) throw oops(400, 'Type a question first.'); await hasShare(s); await count(s, 'ask');
    const pk = await readJSON(`pack/${s.uid}/${id}`) || {}, was = arr((await readJSON(`chat/${s.uid}/${id}`) || {}).turns), turns = [...was, { role: 'user', content: q }], enc = new TextEncoder();
    return new Response(new ReadableStream({ async start(c) { try { const r = await ask({ uid: s.uid, json: false, light: true, max: 4000, prompt: chat(it.d, pk, st.docs['bench/me']?.d || {}, turns.slice(-10)), onText: t => c.enqueue(enc.encode(t)) }); await writeJSON(`chat/${s.uid}/${id}`, { turns: [...turns, { role: 'assistant', content: r.text }].slice(-30) }); } catch (e) { c.enqueue(enc.encode('\u0000' + (e.status ? e.message : 'The answer was cut off. Ask again.'))); } c.close(); } }), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  },
  async 'POST rate'({ s, b }) { await state(s); await hasShare(s); await count(s, 'ask'); const { value: v } = await ask({ uid: s.uid, light: true, max: 1500, prompt: rate({ title: str(b.title, 90), notes: str(b.notes, 2000) }) }), sk = {}; for (const k of KEYS) { const n = Math.round(+(v.skills || {})[k] || 0); if (n > 0) sk[k] = Math.min(5, n); } return json({ skills: sk, level: Math.max(1, Math.min(10, +v.level || 2)), tech: arr(v.tech).map(t => str(t, 30)).slice(0, 12) }); },
  async 'GET pic'({ s, q }) { const id = str(q.get('id'), 48); if (!ID.test(id)) throw oops(404, 'No picture'); const get = k => files().getWithMetadata(`${k}/${s.uid}/${id}`, { type: 'arrayBuffer' }), f = q.has('post') ? await get('pic') : await get('thumb') || await get('pic'); if (!f) throw oops(404, 'No picture'); return new Response(f.data, { headers: { 'content-type': /^image\/(jpeg|png|webp|heic|avif)$/.test(f.metadata.type) ? f.metadata.type : 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }); },
  // A version changed in another AI, or going back to an earlier one.
  async 'GET version'({ s, q }) { await state(s); const id = str(q.get('id'), 48); if (!ID.test(id)) throw oops(400, 'Bad id'); return json({ vers: await listOf(s.uid, id) }); },
  async 'POST version'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), it = st.docs['ideas/' + id]; if (!it || !it.d.a) throw oops(404, 'That project is not here any more.'); if (it.d.work && it.d.work.at > Date.now() - 9e5) throw oops(409, 'The app is still working on this project. Try again when it is done.');
    const r = b.use ? await goTo(s.uid, id, it.d, +b.use) : await bring(s.uid, id, it.d, b.inc, tidy); if (!r) throw b.use ? oops(404, 'That version is not here any more.') : oops(400, 'There is no project in that answer.');
    return json({ ...since(await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: r.patch }], true), EMPTY), +b.rev || 0), vers: await listOf(s.uid, id) });
  },
  // A 3D page made in another AI tool. It is shown walled off: no cookies, no access to this site, nothing sent anywhere.
  async 'POST page'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), html = typeof b.html === 'string' ? b.html : ''; if (!st.docs['ideas/' + id]) throw oops(404, 'That project is not here any more.'); if (html.length > 4.2e6) throw oops(413, 'That page is over 4 MB. Ask the tool for a smaller one.');
    if (html) await files().set(`page/${s.uid}/${id}`, html); else await files().delete(`page/${s.uid}/${id}`); return json(since(await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { page: html ? Date.now() : null } }], true), EMPTY), +b.rev || 0));
  },
  async 'GET page'({ s, q }) { const id = str(q.get('id'), 48), h = ID.test(id) && await files().get(`page/${s.uid}/${id}`); if (!h) throw oops(404, 'No page'); return new Response(h, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': PAGE } }); },
  // Change a project's picture: your own photo, one the AI makes, the moment from the post, or one taken from its 3D model.
  async 'POST thumb'({ s, b, url }) {
    const st = await state(s), id = str(b.id, 48), path = ['ideas/', 'projects/'].map(k => k + id).find(p => st.docs[p]), d = path && st.docs[path].d, save = data => change('state/' + s.uid, v => v.docs[path] ? apply(v, [{ path, op: 'update', data }], true) : undefined, EMPTY); if (!path) throw oops(404, 'That project is not here any more.');
    if (typeof b.image === 'string') {
      const m = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/.exec(b.image), buf = m && Buffer.from(m[2], 'base64'), ok = buf && buf.length < 1.5e6 && (buf[0] === 0xff && buf[1] === 0xd8 || buf.toString('latin1', 0, 4) === 'RIFF' || buf.toString('latin1', 1, 4) === 'PNG'); if (!ok) throw oops(400, 'That picture could not be used. Try another one.');
      const model = b.by === 'model'; if (model && d.thumb) return json(since(st, +b.rev || 0)); return json(since(await save(await put(s.uid, id, buf, m[1], model ? 'model' : 'you')), +b.rev || 0));
    }
    await count(s, 'pack'); if (b.kind !== 'reel') await hasShare(s); const next = await save({ picWork: Date.now() }); await work(url, { job: 'thumbs', uid: s.uid, ids: [id], again: b.kind === 'reel' ? 'reel' : 'made' }); return json(since(next, +b.rev || 0));
  },
  // Projects saved before pictures existed get theirs here, a few at a time.
  async 'POST thumbs'({ s, url }) { const st = await state(s), ids = needPic(st); if (ids.length) { await count(s, 'pack'); await work(url, { job: 'thumbs', uid: s.uid, ids }); } return json({ ids }); },
  async 'GET export'({ s }) { const st = await state(s), out = { app: 'Tinkreel', at: new Date().toISOString(), docs: Object.fromEntries(Object.entries(st.docs).map(([p, v]) => [p, v.d])), packs: {} }; for (const p of Object.keys(st.docs)) if (p.startsWith('ideas/')) { const k = await readJSON(`pack/${s.uid}/${p.slice(6)}`); if (k) out.packs[p.slice(6)] = k; } return new Response(JSON.stringify(out, null, 1), { headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="tinkreel.json"', 'cache-control': 'no-store' } }); },

  async 'GET settings'({ s }) { await state(s); if (!s.own) throw oops(403, 'Only the owner can see this.'); let c = await conf(); if (!c.invite) c = await change('app/config', v => ({ ...v, invite: v.invite || newInvite() }), {}); const u = await usage(); return json({ join: joinMode(c), invite: c.invite || '', gemini: !!(c.gemini || process.env.RTB_GEMINI_KEY), apify: !!(c.apify || process.env.APIFY_TOKEN), used: u.usd || 0, max: MONTH_USD, calls: u.calls || 0, included: !!process.env.GEMINI_API_KEY, last: await readJSON('app/ai-last') }); },
  async 'POST settings'({ s, b }) {
    await state(s); if (!s.own) throw oops(403, 'Only the owner can change this.'); const p = {};
    if (['open', 'invite', 'closed'].includes(b.join)) p.join = b.join; if (b.join === 'invite' || b.newInvite) p.invite = b.newInvite || !(await conf()).invite ? newInvite() : (await conf()).invite; if (typeof b.gemini === 'string') { const k = b.gemini.trim(); if (k && !await testKey(k).catch(() => false)) throw oops(400, 'Google did not accept that key. Copy it again from AI Studio.'); p.gemini = k ? await seal(k) : ''; }
    if (typeof b.apify === 'string') { const k = b.apify.trim(); if (k) { const r = await fetch('https://api.apify.com/v2/users/me', { headers: { authorization: 'Bearer ' + k } }).catch(() => ({})); if (!r.ok) throw oops(400, 'Apify did not accept that token. Copy it again.'); } p.apify = k ? await seal(k) : ''; }
    await change('app/config', v => ({ ...v, ...p }), {}); return routes['GET settings']({ s });
  },
  // Before the first account exists, the one-time code can load earlier projects and read their links again.
  async 'POST seed'({ b, url }) {
    if ((await conf()).owner || sha(str(b.code, 80)) !== SETUP) throw oops(403, 'Not allowed.'); const sd = await readJSON('app/seed') || { id: randomUUID() }; await writeJSON('app/seed', sd);
    if (b.docs) await change('state/' + sd.id, v => apply(v, Object.entries(b.docs).map(([path, d]) => ({ path, op: 'set', data: d })), true), EMPTY);
    for (const id of arr(b.read)) { await change('state/' + sd.id, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { why: null, work: { k: 'read', stage: 'Starting', at: Date.now() } } }], true), EMPTY); await work(url, { job: 'read', uid: sd.id, id }); }
    if (b.prices) for (const [path, v] of Object.entries((await readJSON('state/' + sd.id)).docs)) if (path.startsWith('ideas/') && v.d.a) { const shop = await prices(v.d.a.parts); if (shop) await change('state/' + sd.id, x => apply(x, [{ path, op: 'update', data: { shop } }], true), EMPTY); }
    if (ID.test(b.pack || '')) await work(url, { job: 'pack', uid: sd.id, id: b.pack, want: ['model', 'wiring', 'code', 'steps'] });
    return json({ ...since(await readJSON('state/' + sd.id) || EMPTY, 0), ai: await readJSON('app/ai-last'), usage: await usage(), pack: b.show ? await readJSON(`pack/${sd.id}/${str(b.show, 48)}`) : undefined });
  }
};
Object.assign(routes, social({ json, state, count }));
const OPEN = new Set(['GET peek', 'GET postpic', 'GET hello', 'POST signup', 'POST login', 'POST recover', 'POST logout', 'POST seed']);

export default async req => {
  const url = new URL(req.url), name = `${req.method} ${url.pathname.replace(/^\/api\//, '')}`, fn = routes[name];
  try {
    if (!fn) throw oops(404, 'Not found.');
    if (req.method !== 'GET') { const o = req.headers.get('origin'); if (o && new URL(o).host !== url.host) throw oops(403, 'Not allowed from here.'); if (name !== 'POST add' && !/json/.test(req.headers.get('content-type') || '')) throw oops(415, 'Send JSON.'); if (name === 'POST add' && !req.headers.get('x-rtb')) throw oops(403, 'Not allowed from here.'); }
    let s = null; if (!OPEN.has(name)) { s = await who(req); if (!s) throw oops(401, 'Log in again.'); }
    const b = req.method === 'POST' && name !== 'POST add' ? await req.json().catch(() => ({})) : {}; return await fn({ req, url, s, b: b && typeof b === 'object' ? b : {}, q: url.searchParams });
  } catch (e) { if (!e.status) console.log(name, e.stack || e); return json({ error: e.status ? e.message : 'Something went wrong on the server. Try again.', code: e.code }, e.status || 500); }
};
export const config = { path: '/api/*', rateLimit: { windowLimit: 240, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
