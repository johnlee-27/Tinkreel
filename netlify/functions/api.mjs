// Everything the app asks the server for.
import { randomUUID } from 'node:crypto';
import { EMPTY, apply, change, data, files, readJSON, since, writeJSON } from '../lib/store.mjs';
import { cleanCode, cookie, crowded, eid, guard, hashIt, isOld, matches, newRecovery, oops, seal, session, sha, sign, weak, who } from '../lib/auth.mjs';
import { goBack, last, wipeCopies } from '../lib/backup.mjs';
import { buzz, forgetAll, turnOff, turnOn } from '../lib/alerts.mjs';
import { keys as pushKeys } from '../lib/push.mjs';
import { kindOf } from '../lib/kind.mjs';
import { MONTH_USD, ask, conf, hasShare, leftFor, testKey, usage } from '../lib/ai.mjs';
import { chat, KEYS, rate } from '../lib/prompts.mjs';
import { keyOf, place } from '../lib/read.mjs';
import { forget, tidy } from '../lib/jobs.mjs';
import { bring, built, goTo, listOf } from '../lib/versions.mjs';
import { prices } from '../lib/shop.mjs';
import { put } from '../lib/thumb.mjs';
import { leaveAll, refresh, social } from '../lib/social.mjs';
import { clean, pid } from '../lib/crew.mjs';

const SETUP = '2b42c978c90decff1ab24afb3f3967a9a3c3eed2fa38bb32cd1d48e2b540fc99'; // hash of the one-time link that makes the first, owner account
const json = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const arr = v => Array.isArray(v) ? v : [], str = (v, n) => String(v ?? '').slice(0, n), ID = /^[\w-]{4,48}$/;
const CDN = 'https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com', PAGE = `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${CDN}; style-src 'unsafe-inline' ${CDN} https://fonts.googleapis.com; font-src data: ${CDN} https://fonts.gstatic.com; img-src data: blob:; media-src data: blob:; connect-src data: blob: ${CDN}; worker-src blob:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'`;
const isMail = e => /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length < 200;
const LIMITS = { own: { read: 60, pack: 40, ask: 120, look: 40, post: 20, join: 60, inv: 40, prof: 80, say: 600, copy: 60, shop: 120, key: 30, file: 200, bell: 60, buzz: 10 }, other: { read: 8, pack: 6, ask: 25, look: 6, post: 6, join: 25, inv: 15, prof: 40, say: 300, copy: 20, shop: 15, key: 8, file: 40, bell: 30, buzz: 5 } };

async function count(s, k) { // daily limits, so one person can't use up everybody's AI
  const day = new Date(Date.now() + 198e5).toISOString().slice(0, 10), max = LIMITS[s.own ? 'own' : 'other'][k]; let over = false;
  await change('day/' + s.uid, v => { if (v.day !== day) v = { day }; over = (v[k] || 0) >= max; if (!over) v[k] = (v[k] || 0) + 1; return over ? undefined : v; }, {});
  if (over) throw oops(429, `That is the limit of ${max} a day. It starts again at midnight.`);
}
async function state(s) { const st = await readJSON('state/' + s.uid); if (!st || st.sv !== s.sv) throw oops(401, 'Log in again.'); return st; }
async function work(url, body) {
  const r = await fetch(new URL('/hooks/work', url), { method: 'POST', headers: { 'x-work': await sign({ ...body, exp: Date.now() + 6e5 }, 'work') }, signal: AbortSignal.timeout(15000) }).catch(e => ({ ok: false, status: e.message }));
  if (!r.ok && r.status !== 202) { console.log('worker', r.status); throw oops(503, 'It is saved, but checking could not start. Open it and try again.'); }
}
const logged = async (u, st, extra = {}) => json({ me: { id: pid(u.id), name: u.name, email: u.email, owner: !!u.owner }, ...extra }, 200, { 'set-cookie': cookie(await session(u, st.sv)) });

// Saved ideas, and builds that did not come from one, that still have no picture.
const needPic = st => Object.entries(st.docs).filter(([p, v]) => !v.d.thumb && (v.d.thumbTry || 0) < 2 && (p.startsWith('ideas/') ? v.d.a && !v.d.work : p.startsWith('projects/') && !v.d.idea)).map(([p]) => p.split('/')[1]).slice(0, 6);
// Anyone can make an account, unless the owner has closed the door in Settings.
const joinMode = cf => cf.owner && cf.join !== 'closed' ? 'open' : 'closed';
const routes = {
  async 'GET hello'(c) { const [cf, s] = await Promise.all([conf(), who(c.req)]); let me = null; if (s) { const [u, st] = await Promise.all([readJSON('user/' + s.e), readJSON('state/' + s.uid)]); if (u && st && st.sv === s.sv) me = { id: pid(u.id), name: u.name, email: u.email, owner: !!u.owner }; } return json({ me, join: joinMode(cf), ready: !!cf.owner }); },
  async 'POST signup'({ b, ip }) {
    const email = str(b.email, 200).trim().toLowerCase(), name = clean(b.name, 30), cf = await conf(), first = !cf.owner && b.code && sha(str(b.code, 80)) === SETUP;
    const mode = joinMode(cf); if (!first && mode === 'closed') throw oops(403, 'New accounts are closed right now.'); if (!first && b.age !== true) throw oops(400, 'Tick the box about your age first.');
    if (!name) throw oops(400, 'Add your name.'); if (!isMail(email)) throw oops(400, 'That email doesn\'t look right.'); const poor = weak(b.password, name, email.split('@')[0]); if (poor) throw oops(400, poor);
    if (!first) { await crowded(ip); const day = new Date().toISOString().slice(0, 10); let full = false; await change('day/signups', v => { if (v.day !== day) v = { day, n: 0 }; full = v.n >= 300; if (full) return undefined; v.n++; return v; }, {}); if (full) throw oops(429, 'Too many new accounts today. Try again tomorrow.'); }
    const e = eid(email), sd = first ? await readJSON('app/seed') : null, id = sd ? sd.id : randomUUID(), rec = newRecovery(), u = { id, eid: e, email, name, pw: await hashIt(str(b.password, 300)), rec: await hashIt(cleanCode(rec)), created: Date.now(), owner: !!first };
    const { modified } = await data().setJSON('user/' + e, u, { onlyIfNew: true }); if (!modified) throw oops(409, 'There is already an account with that email. Log in instead.');
    const st = await change('state/' + id, v => apply(v, [{ path: 'bench/me', op: v.docs['bench/me'] ? 'update' : 'set', data: { name } }], true), EMPTY);
    if (first) { await change('app/config', v => ({ ...v, owner: id }), {}); await data().delete('app/seed'); } return logged(u, st, { recovery: rec });
  },
  async 'POST login'({ b, ip }) {
    const e = eid(str(b.email, 200)), pw = str(b.password, 300); let u = null; if (!await guard(e, ip, async () => { u = await readJSON('user/' + e); return matches(pw, u && u.pw); })) throw oops(401, 'That email and password don\'t match.'); if (u.off) throw oops(403, 'This account is switched off. Ask the person who runs the site.'); if (isOld(u.pw)) { const next = await hashIt(pw); await change('user/' + e, v => v.id && isOld(v.pw) ? { ...v, pw: next } : undefined, {}); }
    return logged(u, await readJSON('state/' + u.id));
  },
  async 'POST recover'({ b, ip }) {
    const e = eid(str(b.email, 200)), poor = weak(b.password, str(b.email, 200).split('@')[0]); if (poor) throw oops(400, poor); let u = null;
    if (!await guard('r' + e, ip, async () => { u = await readJSON('user/' + e); return matches(cleanCode(b.recovery), u && u.rec); })) throw oops(401, 'That email and recovery code don\'t match.'); if (u.off) throw oops(403, 'This account is switched off. Ask the person who runs the site.');
    const rec = newRecovery(), pw = await hashIt(str(b.password, 300)), hid = await hashIt(cleanCode(rec)); await change('user/' + e, v => v.id ? { ...v, pw, rec: hid } : undefined, {}); const st = await change('state/' + u.id, v => { v.sv++; return v; }, EMPTY); return logged(u, st, { recovery: rec });
  },
  async 'POST logout'({ req, b }) { if (typeof b.e === 'string') { const s = await who(req); if (s) await turnOff(s.uid, b.e).catch(() => {}); } return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) }); },
  async 'POST password'({ s, b, ip }) {
    await state(s); const u = await readJSON('user/' + s.e); if (!await guard(s.e, ip, () => matches(str(b.old, 300), u && u.pw))) throw oops(401, 'The current password isn\'t right.'); const poor = weak(b.password, u.name, u.email.split('@')[0]); if (poor) throw oops(400, poor);
    const pw = await hashIt(str(b.password, 300)); await change('user/' + s.e, v => v.id ? { ...v, pw } : undefined, {}); return logged(u, await change('state/' + s.uid, v => { v.sv++; return v; }, EMPTY));
  },
  async 'POST close'({ s, b, ip }) {
    const st = await state(s), u = await readJSON('user/' + s.e); if (!await guard(s.e, ip, () => matches(str(b.password, 300), u && u.pw))) throw oops(401, 'The password isn\'t right.');
    for (const p of Object.keys(st.docs)) if (p.startsWith('ideas/')) await forget(s.uid, p.slice(6)); else if (p.startsWith('projects/')) await files().delete(`thumb/${s.uid}/${p.slice(9)}`); await Promise.all([leaveAll(s.uid), wipeCopies(s.uid), forgetAll(s.uid)]); await Promise.all(['state/' + s.uid, 'user/' + s.e, 'day/' + s.uid].map(k => data().delete(k))); if (s.own) await change('app/config', v => { delete v.owner; v.join = 'closed'; return v; }, {});
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  },

  async 'GET state'({ s, q }) { const st = await state(s), rev = Math.max(0, +q.get('rev') || 0); return json(since(st, rev > st.rev ? 0 : rev)); },
  async 'POST state'({ s, b }) {
    const rev = Math.max(0, +b.rev || 0), ops = arr(b.ops).slice(0, 200), st = await change('state/' + s.uid, v => { if (v.sv !== s.sv || !v.rev) throw oops(401, 'Log in again.'); return apply(v, ops); }, EMPTY);
    for (const o of ops) if (o && o.op === 'del' && /^(ideas|projects)\/[\w-]+$/.test(o.path)) await (o.path[0] === 'i' ? forget(s.uid, o.path.slice(6)) : files().delete(`thumb/${s.uid}/${o.path.slice(9)}`)); const own = st.docs['bench/me']?.d, shown = own && own.prof ? arr(own.prof.top).filter(Boolean).flatMap(t => [t.id, st.docs['projects/' + t.id]?.d.idea]) : []; if (ops.some(o => o && (/^(bench\/me$|projects\/)/.test(o.path) || shown.includes(String(o.path).slice(6))))) await refresh(s.uid, st); return json(since(st, rev));
  },
  // Save a link, some text, screenshots or a short video, and start reading it straight away.
  async 'POST add'({ s, req, url }) {
    const f = await req.formData(), link = str(f.get('url'), 2000).trim(), typed = str(f.get('text'), 6000).trim(), old = str(f.get('id'), 48), id = ID.test(old) ? old : 'i' + randomUUID().slice(0, 12), up = f.getAll('file').filter(x => x && x.size && x.slice).slice(0, 11), kinds = await Promise.all(up.map(async x => kindOf(await x.slice(0, 32).arrayBuffer()))), st = await state(s), cur = st.docs['ideas/' + id];
    if (!cur && !link && !typed && !up.length) throw oops(400, 'Paste a link, or add a screenshot or a line about it.'); if (link && !place(link)) throw oops(400, 'That doesn\'t look like a link.');
    if (kinds.some(k => !k)) throw oops(400, 'One of those files is not a picture or a video that can be read here.');
    const k = link && keyOf(link), twin = !cur && k && Object.entries(st.docs).find(([p, v]) => p.startsWith('ideas/') && v.d.url && keyOf(v.d.url) === k); if (twin) return json({ id: twin[0].slice(6), dup: true, ...since(st, 0) });
    await count(s, 'read'); for (const [i, x] of up.entries()) await files().set(`up/${s.uid}/${id}/${i}`, x, { metadata: { type: kinds[i] } });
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
  async 'GET pack'({ s, q }) { const id = str(q.get('id'), 48); if (!ID.test(id)) throw oops(400, 'Bad id'); const [, p, c] = await Promise.all([state(s), readJSON(`pack/${s.uid}/${id}`), readJSON(`chat/${s.uid}/${id}`)]); return json({ pack: p || {}, chat: c ? c.turns : [] }); },
  async 'POST ticks'({ s, b }) { const st = await state(s), id = str(b.id, 48), ints = v => [...new Set(arr(v).filter(Number.isInteger))].slice(0, 200); if (!ID.test(id) || !st.docs['ideas/' + id]) throw oops(404, 'That project is not here any more.'); await change(`pack/${s.uid}/${id}`, v => ({ ...v, ...(b.wires ? { wires: ints(b.wires) } : {}), ...(b.ticks ? { ticks: ints(b.ticks) } : {}) }), {}); return json({ ok: true }); },
  async 'POST shop'({ s, b }) { const st = await state(s), id = str(b.id, 48), it = st.docs['ideas/' + id]; if (!it || !it.d.a) throw oops(404, 'That project is not here any more.'); await count(s, 'shop'); const shop = await prices(arr(it.d.a.parts)); if (!shop) throw oops(502, 'The shop\'s listings could not be opened just now. Prices shown are estimates.'); return json(since(await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { shop } }], true), EMPTY), +b.rev || 0)); },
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
    await count(s, 'file'); const r = b.use ? await goTo(s.uid, id, it.d, +b.use) : await bring(s.uid, id, it.d, b.inc, tidy); if (!r) throw b.use ? oops(404, 'That version is not here any more.') : oops(400, 'There is no project in that answer.');
    return json({ ...since(await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: r.patch }], true), EMPTY), +b.rev || 0), vers: await listOf(s.uid, id) });
  },
  // A project that is already finished, from the file the person's own AI wrote. It is all cleaned again here, whatever the browser did.
  async 'POST past'({ s, b }) {
    const st = await state(s), T = globalThis.Tinker, C = globalThis.Check, e = b.entry && typeof b.entry === 'object' ? b.entry : {}, into = str(b.into, 48), old = into ? st.docs['projects/' + into] : null; if (into && !old) throw oops(404, 'That project is not here any more.'); if (old && st.docs['ideas/' + old.d.idea]) throw oops(409, 'That project already has its details.');
    const inc = T.clean(b.inc), g = inc.project || {}, w = inc.past || {}, title = str(e.title, 80).trim() || g.title; if (!title || !(inc.past || T.PARTS.some(k => inc[k]))) throw oops(400, 'There is no project in that file.'); await count(s, 'file'); if (inc.code) inc.code = T.hide(inc.code).code;
    const cap = (v, n) => Math.max(0, Math.min(n, Math.round(+v) || 0)), notes = str(e.notes, 1500).trim(), hours = cap(e.hours, 2000), when = T.clean({ past: { when: e.when } }).past?.when || '', level = Math.max(1, Math.min(10, +e.level || g.level || 2)), skills = {}, now = Date.now(), id = 'i' + randomUUID().slice(0, 12), pid = into || 'p' + randomUUID().slice(0, 12); for (const k of KEYS) { const n = cap(e.skills && e.skills[k], 5); if (n) skills[k] = n; }
    const a = tidy({ needs: skills, level, ...g, title, one_line: g.one_line || notes.split(/(?<=[.!?])\s/)[0], what: g.what || notes, hours: g.hours || hours || 8, parts: arr(g.parts).map(p => ({ ...p, from: 'you' })) }); if (arr(w.unsure).length) a.check = w.unsure;
    let next; try {
      const p = await built(s.uid, id, a, inc), at = when ? Math.min(now, Date.parse(when + 'T12:00:00Z')) : now, pic = old && old.d.thumb && await files().getWithMetadata(`thumb/${s.uid}/${into}`, { type: 'arrayBuffer' }); if (pic) await files().set(`thumb/${s.uid}/${id}`, pic.data, { metadata: pic.metadata });
      next = await change('state/' + s.uid, v => { const x = old && v.docs['projects/' + into]; if (old && (!x || v.docs['ideas/' + x.d.idea])) throw oops(409, 'That project was changed just now. Open Built and try again.'); return apply(v, [{ path: 'ideas/' + id, op: 'set', data: { url: '', typed: '', up: 0, added: now, state: 'ready', status: 'done', a, how: 'file', ver: 1, verName: 'As you built it', ...(Object.keys(p).length ? { packed: now } : {}), ...(pic ? { thumb: now, thumbBy: old.d.thumbBy || 'you' } : {}), past: { at: now, worked: w.worked || '', result: w.result || '', problems: w.problems || [] }, ...(w.worked === 'yes' && p.wiring ? { proof: { bench: { at, s: C.wsig(p.wiring) + C.sig(p.code || '') }, ...(p.code ? { code: { at, s: C.sig(p.code) } } : {}) } } : {}) } },
        { path: 'projects/' + pid, op: old ? 'update' : 'set', data: { title, notes, semester: cap(e.semester, 8), when, hours, cost: cap(e.cost, 1e7), skills, level, tech: arr(e.tech).filter(t => typeof t === 'string').map(t => str(t, 30)).slice(0, 16), idea: id } }], true); }, EMPTY);
    } catch (x) { await forget(s.uid, id).catch(() => {}); throw x; }
    await refresh(s.uid, next); return json({ id, ...since(next, +b.rev || 0) });
  },
  // A 3D page made in another AI tool. It is shown walled off: no cookies, no access to this site, nothing sent anywhere.
  async 'POST page'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), html = typeof b.html === 'string' ? b.html : ''; if (!st.docs['ideas/' + id]) throw oops(404, 'That project is not here any more.'); if (html.length > 4.2e6) throw oops(413, 'That page is over 4 MB. Ask the tool for a smaller one.'); await count(s, 'file');
    if (html) await files().set(`page/${s.uid}/${id}`, html); else await files().delete(`page/${s.uid}/${id}`); return json(since(await change('state/' + s.uid, v => apply(v, [{ path: 'ideas/' + id, op: 'update', data: { page: html ? Date.now() : null } }], true), EMPTY), +b.rev || 0));
  },
  async 'GET page'({ s, q }) { const id = str(q.get('id'), 48), h = ID.test(id) && await files().get(`page/${s.uid}/${id}`); if (!h) throw oops(404, 'No page'); return new Response(h, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': PAGE } }); },
  // Change a project's picture: your own photo, one the AI makes, the moment from the post, or one taken from its 3D model.
  async 'POST thumb'({ s, b, url }) {
    const st = await state(s), id = str(b.id, 48), path = ['ideas/', 'projects/'].map(k => k + id).find(p => st.docs[p]), d = path && st.docs[path].d, save = data => change('state/' + s.uid, v => v.docs[path] ? apply(v, [{ path, op: 'update', data }], true) : undefined, EMPTY); if (!path) throw oops(404, 'That project is not here any more.');
    if (typeof b.image === 'string') {
      await count(s, 'file');      const m = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/.exec(b.image), buf = m && Buffer.from(m[2], 'base64'), ok = buf && buf.length < 1.5e6 && (buf[0] === 0xff && buf[1] === 0xd8 || buf.toString('latin1', 0, 4) === 'RIFF' || buf.toString('latin1', 1, 4) === 'PNG'); if (!ok) throw oops(400, 'That picture could not be used. Try another one.');
      const model = b.by === 'model'; if (model && d.thumb) return json(since(st, +b.rev || 0)); return json(since(await save(await put(s.uid, id, buf, m[1], model ? 'model' : 'you')), +b.rev || 0));
    }
    await count(s, 'pack'); if (b.kind !== 'reel') await hasShare(s); const next = await save({ picWork: Date.now() }); await work(url, { job: 'thumbs', uid: s.uid, ids: [id], again: b.kind === 'reel' ? 'reel' : 'made' }); return json(since(next, +b.rev || 0));
  },
  // Projects saved before pictures existed get theirs here, a few at a time.
  async 'POST thumbs'({ s, url }) { const st = await state(s), ids = needPic(st); if (ids.length) { await count(s, 'pack'); await work(url, { job: 'thumbs', uid: s.uid, ids }); } return json({ ids }); },
  async 'GET export'({ s }) { const st = await state(s), out = { app: 'Tinkreel', at: new Date().toISOString(), docs: Object.fromEntries(Object.entries(st.docs).map(([p, v]) => [p, v.d])), packs: {} }; for (const p of Object.keys(st.docs)) if (p.startsWith('ideas/')) { const k = await readJSON(`pack/${s.uid}/${p.slice(6)}`); if (k) out.packs[p.slice(6)] = k; } return new Response(JSON.stringify(out, null, 1), { headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="tinkreel.json"', 'cache-control': 'no-store' } }); },

  async 'GET settings'({ s }) { await state(s); if (!s.own) throw oops(403, 'Only the owner can see this.'); const [c, u] = await Promise.all([conf(), usage()]); return json({ join: joinMode(c), gemini: !!(c.gemini || process.env.RTB_GEMINI_KEY), apify: !!(c.apify || process.env.APIFY_TOKEN), used: u.usd || 0, max: MONTH_USD, calls: u.calls || 0, included: !!process.env.GEMINI_API_KEY, last: await readJSON('app/ai-last') }); },
  async 'POST settings'({ s, b }) {
    await state(s); if (!s.own) throw oops(403, 'Only the owner can change this.'); const p = {};
    if (['open', 'closed'].includes(b.join)) p.join = b.join; if (typeof b.gemini === 'string') { const k = b.gemini.trim(); if (k && !await testKey(k).catch(() => false)) throw oops(400, 'Google did not accept that key. Copy it again from AI Studio.'); p.gemini = k ? await seal(k) : ''; }
    if (typeof b.apify === 'string') { const k = b.apify.trim(); if (k) { const r = await fetch('https://api.apify.com/v2/users/me', { headers: { authorization: 'Bearer ' + k } }).catch(() => ({})); if (!r.ok) throw oops(400, 'Apify did not accept that token. Copy it again.'); } p.apify = k ? await seal(k) : ''; }
    await change('app/config', v => ({ ...v, ...p }), {}); return routes['GET settings']({ s });
  },
  // Alerts on this one device. The browser asks for the site's public key, then hands over its own address.
  async 'GET push'({ s }) { await state(s); return json({ key: (await pushKeys()).pub }); },
  async 'POST push'({ s, b }) {
    await state(s); if (b.do === 'on') { await count(s, 'bell'); await turnOn(s.uid, s.sv, b.sub); return json({ on: true }); } if (b.do === 'off') { await turnOff(s.uid, b.e); return json({ on: false }); } if (b.do !== 'try' || typeof b.e !== 'string') throw oops(400, 'That is not possible.');
    await count(s, 'buzz'); if (!await buzz(s.uid, { t: 'Alerts are on', b: 'You will hear from Tinkreel 7, 3 and 1 day before a project is due.', u: '#settings', g: 'try' }, { only: b.e, ttl: 600 })) throw oops(502, 'It could not be sent. Turn the switch off and on again.'); return json({ ok: true });
  },
  // Last night's copy of your projects, in case something was deleted or changed by mistake.
  async 'GET lastcopy'({ s }) { await state(s); return json({ at: await last(s.uid) }); },
  async 'POST back'({ s, b }) { await state(s); await count(s, 'file'); const st = await goBack(s.uid); if (!st) throw oops(404, 'There is no copy yet. The first one is made tonight.'); await refresh(s.uid, st); return json(since(st, +b.rev || 0)); }
};
Object.assign(routes, social({ json, state, count }));
const OPEN = new Set(['GET peek', 'GET postpic', 'GET hello', 'POST signup', 'POST login', 'POST recover', 'POST logout']);

// Every answer says: only for this site, never inside someone else's page, and not a page itself.
const SHELL = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' }, SHUT = { 'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", 'x-frame-options': 'DENY' };
const wrap = r => { for (const [k, v] of Object.entries(SHELL)) if (!r.headers.has(k)) r.headers.set(k, v); if (!r.headers.has('content-security-policy')) for (const [k, v] of Object.entries(SHUT)) r.headers.set(k, v); return r; };
// Only a page of this very site may change anything.
function sameSite(req, url, name) {
  const o = req.headers.get('origin'), f = req.headers.get('sec-fetch-site'); if ((o && !(URL.canParse(o) && new URL(o).host === url.host)) || (f && f !== 'same-origin')) throw oops(403, 'Not allowed from here.');
  if (name === 'POST add' ? !req.headers.get('x-rtb') : !/^application\/json\s*(;|$)/i.test(req.headers.get('content-type') || '')) throw oops(name === 'POST add' ? 403 : 415, 'Not allowed from here.');
}
const BOSS = / (settings|people)$/;
export default async (req, context) => {
  const url = new URL(req.url), name = `${req.method} ${url.pathname.replace(/^\/api\//, '')}`, fn = Object.hasOwn(routes, name) && routes[name];
  try {
    if (!fn || /--[\w-]+\.netlify\.app$/.test(url.hostname)) throw oops(404, 'Not found.'); if (req.method !== 'GET') sameSite(req, url, name);
    let s = null; if (!OPEN.has(name)) { s = await who(req); if (!s) throw oops(401, 'Log in again.'); if (s.own && BOSS.test(name)) s.own = (await conf()).owner === s.uid; }
    const b = req.method === 'POST' && name !== 'POST add' ? await req.json().catch(() => ({})) : {}; return wrap(await fn({ req, url, s, ip: context && context.ip, later: p => { const q = p.catch(e => console.log('later', e.message)); if (context && context.waitUntil) context.waitUntil(q); return context && context.waitUntil ? undefined : q; }, b: b && typeof b === 'object' && !Array.isArray(b) ? b : {}, q: url.searchParams }));
  } catch (e) { if (!e.status) console.log(name, e.stack || e); return wrap(json({ error: e.status ? e.message : 'Something went wrong on the server. Try again.', code: e.code }, e.status || 500)); }
};
export const config = { path: '/api/*', excludedPath: ['/api/login', '/api/signup', '/api/recover'], rateLimit: { windowLimit: 480, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
