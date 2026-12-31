// Community and accounts on the server: posts, teams, copies of a plan, and who may sign up.
import { createHash, randomUUID } from 'node:crypto';
import { purgeCache } from '@netlify/functions';
import { EMPTY, apply, change, data, files, readJSON, since, writeJSON } from './store.mjs';
import { cleanCode, hashIt, newRecovery, oops, seal } from './auth.mjs';
import { conf, leftFor, testKey } from './ai.mjs';
import { tidy } from './jobs.mjs';
import { teamwork } from './alerts.mjs';
import * as Crew from './crew.mjs';
import * as Prof from './profile.mjs';
const Levels = globalThis.Levels;
Crew.useHash(s => createHash('sha256').update(s).digest('hex'));
const arr = v => Array.isArray(v) ? v : [], str = (v, n) => String(v ?? '').slice(0, n), ID = /^[\w-]{4,48}$/;
const file = (b, type) => new Response(b, { headers: { 'content-type': /^image\/(jpeg|png|webp)$/.test(type) ? type : 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
const post = async id => { const p = ID.test(id) && await readJSON('post/' + id); if (!p) throw oops(404, 'That post is not here any more.'); return p; };
const me = (s, st, own) => { const m = st.docs['bench/me']?.d || {}; return { uid: s.uid, name: str(m.name, 30) || 'Someone', branch: Levels.branch(m.branch), sem: m.semester, look: m.prof && m.prof.look, owner: !!own }; };
const SOC = () => ({ posts: [], in: [], asked: [], inv: [], blocked: [] }), mineOf = uid => readJSON('soc/' + uid).then(v => ({ ...SOC(), ...v }));
const note = (uid, f) => change('soc/' + uid, v => { v = { ...SOC(), ...v }; f(v); return v; }, {});
const toggle = (l, id, on) => { const i = l.indexOf(id); if (on && i < 0) l.unshift(id); if (!on && i >= 0) l.splice(i, 1); };
// The list everyone sees is one small record, so opening the page is one quick read.
const list = (p, gone) => change('posts', v => ({ posts: [...(gone || p.hidden ? [] : [{ ...Crew.card(p), o: p.by.uid }]), ...arr(v.posts).filter(c => c.id !== p.id)].sort((a, b) => b.at - a.at).slice(0, 400) }), { posts: [] });
export async function ping(uid, t, id) { await change('state/' + uid, st => st.rev ? apply(st, [{ path: 'pings/' + t.id, op: 'set', data: { kind: 'crew', post: id, title: t.title, text: t.text, at: Date.now(), read: false } }], true) : undefined, EMPTY).catch(() => {}); }
// Contacts are read fresh each time, so taking yours out of your profile takes it out everywhere.
const contacts = async (p, uid) => { if (!Crew.inTeam(p, uid)) return {}; const out = {}; await Promise.all([p.by.uid, ...p.team.map(m => m.uid)].filter(u => u !== uid).map(async u => { const c = (await readJSON('state/' + u))?.docs['bench/me']?.d.contact; if (c && c.v) out[u] = { k: str(c.k, 12), v: str(c.v, 80) }; })); return out; };
// ---------- profiles ----------
// Each person's page is kept ready made, so looking at a request is one small read. It is made again whenever their bench changes.
const docsOf = st => Object.fromEntries(Object.entries(st.docs).map(([k, v]) => [k, v.d]));
export async function refresh(uid, st, quiet) {
  st ||= await readJSON('state/' + uid); if (!st || !st.rev) return null; const f = Prof.faceOf(uid, docsOf(st)), key = 'face/' + f.id, was = await readJSON(key); if (was && was.off) f.off = true; if (was && JSON.stringify(was) === JSON.stringify(f)) return f;
  await writeJSON(key, f); const on = f.set && !f.off && f.now !== 'no', had = was && was.set && !was.off && was.now !== 'no'; if (on || had) await change('people', v => { const l = arr(v.list), i = l.findIndex(x => x.o === uid), me = { ...Prof.mini(f), o: uid, at: quiet && i >= 0 ? l[i].at : Date.now() }; if (quiet && on && i >= 0) return { list: l.with(i, me) }; return { list: [...(on ? [me] : []), ...l.filter(x => x.o !== uid)].slice(0, 600) }; }, { list: [] }); return f;
}
const fresh = async f => f && f.uid && f.r !== Prof.RULES ? await refresh(f.uid, null, true).catch(() => null) || f : f;
// After a release, and every night: pages made by older rules are made again, without moving anyone up the list.
export async function freshen() { const { blobs } = await data().list({ prefix: 'face/' }); let n = 0; for (const { key } of blobs) { const f = await readJSON(key); if (f && f.uid && f.r !== Prof.RULES) n += +!!await refresh(f.uid, null, true).catch(e => console.log('page', e.message)); } console.log('pages made again', n); return n; }
const faceBy = async id => { const f = await fresh(/^[a-z0-9]{6,14}$/.test(id) && await readJSON('face/' + id)); if (!f || f.off) throw oops(404, 'That profile is not here any more.'); return f; };
const minis = async uids => Object.fromEntries((await Promise.all([...new Set(uids)].map(async u => { const f = await fresh(await readJSON('face/' + Crew.pid(u))) || await refresh(u); return f && !f.off && [f.id, Prof.mini(f)]; }))).filter(Boolean));
const shown = async (p, s) => ({ post: Crew.view(p, s.uid, await contacts(p, s.uid)), faces: p.by.uid === s.uid ? await minis([...p.reqs.filter(q => q.st === 'new'), ...(p.invs || [])].map(q => q.uid)) : {}, proj: await readJSON('postproj/' + p.id).then(v => v && { a: v.a, url: v.url }) });
// The picture of a post is kept close to its readers, so opening the list wakes no server. It is dropped there the moment the post goes.
const dropPic = id => purgeCache({ tags: ['post-' + id] }).catch(() => {});
const wipePost = async id => { await change('hidden', v => { if (!arr(v.ids).includes(id)) return undefined; toggle(v.ids, id, false); return v; }, {}); await Promise.all(['post/' + id, 'postproj/' + id].map(k => data().delete(k))); await files().delete('post/' + id); await dropPic(id); };

export const social = ({ json, state, count }) => ({
  async 'GET posts'({ s }) { const [, v, m] = await Promise.all([state(s), readJSON('posts'), mineOf(s.uid)]); return json({ posts: arr(v && v.posts).filter(c => !m.blocked.includes(c.o)).map(({ o, ...c }) => ({ ...c, mine: o === s.uid, in: m.in.includes(c.id), asked: m.asked.includes(c.id), inv: m.inv.includes(c.id) })) }); },
  async 'GET post'({ s, q }) { const [, p] = await Promise.all([state(s), post(str(q.get('id'), 48))]); if (p.hidden && !s.own && !Crew.inTeam(p, s.uid)) throw oops(404, 'That post is not here any more.'); return json(await shown(p, s)); },
  // Put one of your projects up. Only what the post needs is copied, never your notes or what you typed.
  async 'POST post'({ s, b }) {
    const st = await state(s), id = str(b.from, 48), it = st.docs['ideas/' + id]?.d, own = st.docs['projects/' + id]?.d; if (!(it && it.a) && !own) throw oops(404, 'That project is not here any more.'); const m = await mineOf(s.uid); if (m.posts.length >= Crew.MAX.open * 4) throw oops(409, 'You have many posts already. Delete an old one first.');
    // Everything other people will see is cleaned again here, whatever this account saved.
    const pack = it ? await readJSON(`pack/${s.uid}/${id}`) : null, a = tidy(it ? it.a : { title: own.title, what: own.notes, needs: own.skills, level: own.level, hours: own.hours }), pid = 'p' + randomUUID().replace(/-/g, '').slice(0, 14), now = Date.now(), pic = await files().getWithMetadata(`thumb/${s.uid}/${id}`, { type: 'arrayBuffer' }) || (it && await files().getWithMetadata(`pic/${s.uid}/${id}`, { type: 'arrayBuffer' }));
    const p = Crew.make(pid, me(s, st), { title: a.title, line: a.one_line, area: a.area, level: a.level, plan: !!(pack && pack.wiring), pic: pic ? now : 0, steps: arr(pack && pack.steps).map(x => x.title) }, b, now);
    await count(s, 'post'); if (pic) await files().set('post/' + pid, pic.data, { metadata: { type: pic.metadata && pic.metadata.type } });
    const { model, wiring, code, steps, review } = pack || {}; await writeJSON('postproj/' + pid, { a, url: it && /^https:\/\//.test(it.url || '') ? str(it.url, 400) : '', pack: { model, wiring, code: code && globalThis.Tinker.hide(code).code, steps, review } }); // a Wi-Fi password left in the code is nobody else's business
    await writeJSON('post/' + pid, p); await Promise.all([list(p), note(s.uid, v => toggle(v.posts, pid, true)), refresh(s.uid, st)]); return json({ id: pid, ...await shown(p, s) });
  },
  async 'POST crew'({ s, b, later }) {
    const st = await state(s), id = str(b.id, 48), k = { ask: 'join', q: 'join', say: 'say', task: 'say', invite: 'inv' }, kind = typeof b.do === 'string' && Object.hasOwn(k, b.do) && k[b.do], I = me(s, st, s.own), docs = docsOf(st); if (kind) await count(s, kind); delete b.to;
    if (b.do === 'ask' || b.do === 'q') { const p = await post(id); if ((await mineOf(p.by.uid)).blocked.includes(s.uid)) throw oops(403, 'This person is not taking requests from you.'); }
    if (b.do === 'ask') { b.lv = Levels.fit(b.role, Levels.skills({ ...docs['bench/me'], semester: I.sem }, Object.entries(docs).filter(([x]) => x.startsWith('projects/')).map(([, d]) => d))); await refresh(s.uid, st); }
    if (b.do === 'invite') { const f = await faceBy(str(b.who, 14)); if (!f.set || f.now === 'no') throw oops(409, 'They are not looking for a team right now.'); if ((await mineOf(f.uid)).blocked.includes(s.uid)) throw oops(403, 'This person is not taking requests from you.'); b.to = f; }
    if (b.do === 'delete') { const p = await post(id); if (p.by.uid !== s.uid && !s.own) throw oops(403, 'Only the person who posted this can do that.'); await wipePost(id); await Promise.all([list(p, true), note(p.by.uid, v => toggle(v.posts, id, false)), ...p.team.map(m => note(m.uid, v => toggle(v.in, id, false))), ...p.reqs.map(r => note(r.uid, v => toggle(v.asked, id, false))), ...(p.invs || []).map(r => note(r.uid, v => toggle(v.inv, id, false)))]); return json({ gone: id }); }
    if (b.do === 'block') { const p = await post(id), who = [p.by, ...p.team, ...p.reqs, ...p.asks].find(x => x.uid && x.uid !== s.uid && Crew.pid(x.uid) === b.who); if (!who) throw oops(404, 'That person is not here.'); await note(s.uid, v => toggle(v.blocked, who.uid, true)); if (p.by.uid === s.uid && p.reqs.some(r => r.uid === who.uid && r.st === 'new')) { b.do = 'no'; b.req = p.reqs.find(r => r.uid === who.uid).id; } else return json({ blocked: true }); }
    let tell = [], was = null; const p = await change('post/' + id, v => { if (!v.id) throw oops(404, 'That post is not here any more.'); was = v; const r = Crew.act(v, I, b, Date.now()); tell = r.tell; return r.post; }, {});
    const side = p.hidden && !was.hidden ? [dropPic(id)] : []; if (JSON.stringify(Crew.card(was)) !== JSON.stringify(Crew.card(p)) || !!was.hidden !== !!p.hidden) side.push(list(p)); if (!!was.hidden !== !!p.hidden) side.push(change('hidden', v => { v.ids = arr(v.ids); toggle(v.ids, id, !!p.hidden); return v; }, {})); if (b.do === 'ask' || b.do === 'cancel') side.push(note(s.uid, v => toggle(v.asked, id, b.do === 'ask')));
    for (const m of p.team) if (!was.team.some(x => x.uid === m.uid)) side.push(note(m.uid, v => { toggle(v.in, id, true); toggle(v.asked, id, false); }));
    const I0 = (was.invs || []).map(x => x.uid), I1 = (p.invs || []).map(x => x.uid); for (const u of I1) if (!I0.includes(u)) side.push(note(u, v => toggle(v.inv, id, true))); for (const u of I0) if (!I1.includes(u)) side.push(note(u, v => toggle(v.inv, id, false)));
    for (const m of was.team) if (!p.team.some(x => x.uid === m.uid)) side.push(note(m.uid, v => toggle(v.in, id, false))); if (b.do === 'no') { const r = was.reqs.find(x => x.id === b.req); if (r) side.push(note(r.uid, v => toggle(v.asked, id, false))); }
    if (b.do === 'report') { const c = await conf(); if (c.owner && c.owner !== s.uid) side.push(ping(c.owner, { id: 'report-' + id, title: 'Someone reported a post', text: `${p.title}. Look at it under Settings, People.` }, id)); }
    await Promise.all([...side, ...tell.map(t => ping(t.to, t, id))]); await later(teamwork(b.do, s.uid, p, tell)); return json(await shown(p, s));
  },
  // Take a shared plan into your own projects. It is already made and checked, so this uses no AI at all.
  async 'POST copy'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), p = await post(id); if (p.hidden) throw oops(404, 'That post is not here any more.'); if (!p.copy && !Crew.inTeam(p, s.uid)) throw oops(403, 'The person who posted this kept the plan for the team.'); const had = Object.entries(st.docs).find(([k, v]) => k.startsWith('ideas/') && v.d.from && v.d.from.post === id); if (had) return json({ id: had[0].slice(6), dup: true, ...since(st, +b.rev || 0) });
    await count(s, 'copy'); const v = await readJSON('postproj/' + id); if (!v || !v.a) throw oops(404, 'The plan is not here any more.'); const mine = 'i' + randomUUID().slice(0, 12), now = Date.now(), pic = await files().getWithMetadata('post/' + id, { type: 'arrayBuffer' }), full = !!(v.pack && v.pack.wiring);
    if (pic) await files().set(`thumb/${s.uid}/${mine}`, pic.data, { metadata: pic.metadata }); if (full) await writeJSON(`pack/${s.uid}/${mine}`, { ...v.pack, wires: [], ticks: [] });
    return json({ id: mine, ...since(await change('state/' + s.uid, x => apply(x, [{ path: 'ideas/' + mine, op: 'set', data: { url: v.url, typed: '', up: 0, added: now, state: 'ready', status: 'idea', a: v.a, how: 'copy', thumbTry: 2, ...(pic ? { thumb: now, thumbBy: 'copy' } : {}), ...(full ? { packed: now } : {}), from: { post: id, name: p.by.name.split(' ')[0] } } }], true), EMPTY), +b.rev || 0) });
  },
  async 'GET postpic'({ q }) { const id = str(q.get('id'), 48), [p, f] = ID.test(id) ? await Promise.all([readJSON('post/' + id), files().getWithMetadata('post/' + id, { type: 'arrayBuffer' })]) : []; if (!f || !p || p.hidden) throw oops(404, 'No picture'); const r = file(f.data, f.metadata && f.metadata.type); for (const [k, v] of [['netlify-cdn-cache-control', 'public, max-age=2592000, durable'], ['netlify-cache-tag', 'post-' + id], ['netlify-vary', 'query=id'], ['cache-control', 'public, max-age=604800']]) r.headers.set(k, v); return r; },
  // ---------- people ----------
  async 'GET person'({ s, q }) {
    const st = await state(s), id = str(q.get('u'), 14), mine = !id || id === Crew.pid(s.uid), f = mine ? await refresh(s.uid, st) : await faceBy(id), m = await mineOf(s.uid), P = arr((await readJSON('posts'))?.posts).filter(c => c.who.some(w => w.id === f.id)).slice(0, 12), both = !mine && P.some(c => m.in.includes(c.id) || c.o === s.uid);
    const c = both ? (await readJSON('state/' + f.uid))?.docs['bench/me']?.d.contact : null; return json({ person: { ...Prof.full(f), mine, blocked: m.blocked.includes(f.uid), contact: c && c.v ? { k: str(c.k, 12), v: str(c.v, 80) } : null }, posts: P.map(({ o, ...c }) => ({ ...c, boss: o === f.uid })) });
  },
  async 'GET folk'({ s }) { const [, v, m] = await Promise.all([state(s), readJSON('people'), mineOf(s.uid)]); return json({ list: arr(v && v.list).filter(x => x.o !== s.uid && !m.blocked.includes(x.o)).map(({ o, ...x }) => x) }); },
  // A picture from someone's profile. Only the projects they chose to show can be opened this way.
  async 'GET facepic'({ s, q }) { const [, f] = await Promise.all([state(s), faceBy(str(q.get('u'), 14))]), t = arr(f.top).find(x => x.id === q.get('id')), get = k => files().getWithMetadata(`${k}/${f.uid}/${t.src}`, { type: 'arrayBuffer' }), x = t && (await get('thumb') || await get('pic')); if (!x) throw oops(404, 'No picture'); const r = file(x.data, x.metadata && x.metadata.type); r.headers.set('cache-control', 'private, max-age=31536000, immutable'); return r; },
  async 'POST profile'({ s, b }) { const st = await state(s), prof = Prof.tidy(b.prof, docsOf(st)); await count(s, 'prof'); const next = await change('state/' + s.uid, v => apply(v, [{ path: 'bench/me', op: 'update', data: { prof } }], true), EMPTY); await refresh(s.uid, next); return json(since(next, +b.rev || 0)); },
  async 'POST person'({ s, b }) {
    await state(s); const f = await faceBy(str(b.who, 14)); if (f.uid === s.uid) throw oops(400, 'That is you.'); if (b.do === 'block' || b.do === 'unblock') { await note(s.uid, v => toggle(v.blocked, f.uid, b.do === 'block')); return json({ blocked: b.do === 'block' }); } if (b.do !== 'report') throw oops(400, 'That is not possible.');
    await count(s, 'join'); await change('flags', v => { const l = arr(v.list).filter(x => !(x.of === f.uid && x.by === s.uid)); return { list: [{ of: f.uid, by: s.uid, name: f.name, why: str(b.why, 200), at: Date.now() }, ...l].slice(0, 200) }; }, { list: [] }); const c = await conf(); if (c.owner && c.owner !== s.uid) await change('state/' + c.owner, x => x.rev ? apply(x, [{ path: 'pings/flag-' + f.id, op: 'set', data: { kind: 'crew', person: f.id, title: 'Someone reported a profile', text: `${f.name}. Look at it under Settings, People.`, at: Date.now(), read: false } }], true) : undefined, EMPTY); return json({ ok: true });
  },
  async 'GET peek'({ q }) { const p = await post(str(q.get('id'), 48)); if (p.hidden) throw oops(404, 'That post is not here any more.'); return json(Crew.peek(p)); },
  // Everyone can add their own free Gemini key. It is stored sealed and only used for them.
  async 'GET share'({ s }) { await state(s); const l = await leftFor(s); return json({ key: l.own, left: l.pct, plans: l.plans }); },
  async 'POST share'({ s, b }) { await state(s); const k = str(b.key, 200).trim(); if (k) { await count(s, 'key'); if (!await testKey(k).catch(() => false)) throw oops(400, 'Google did not accept that key. Copy it again from AI Studio.'); await writeJSON('key/' + s.uid, { gemini: await seal(k) }); } else await data().delete('key/' + s.uid); const l = await leftFor(s); return json({ key: l.own, left: l.pct, plans: l.plans }); },
  // For the owner: who is here, reported posts, and a new code for someone who lost theirs.
  async 'GET people'({ s }) {
    await state(s); if (!s.own) throw oops(403, 'Only the owner can see this.'); const { blobs } = await data().list({ prefix: 'user/' }), U = (await Promise.all(blobs.slice(0, 300).map(b => readJSON(b.key)))).filter(Boolean).sort((a, b) => b.created - a.created), v = await readJSON('posts'), R = []; for (const c of arr(v && v.posts).slice(0, 60)) { const p = await readJSON('post/' + c.id); if (p && p.reports.length) R.push(p); } for (const id of arr((await readJSON('hidden'))?.ids)) { const p = await readJSON('post/' + id); if (p && p.hidden) R.push(p); } const F = arr((await readJSON('flags'))?.list), flagged = [...new Set(F.map(x => x.of))].map(u => { const l = F.filter(x => x.of === u); return { id: Crew.pid(u), name: l[0].name, n: l.length, why: l.map(x => x.why).filter(Boolean).slice(0, 5) }; });
    return json({ people: U.map(u => ({ id: Crew.pid(u.id), name: u.name, email: u.email, at: u.created, owner: !!u.owner, off: !!u.off })), reported: R.map(p => ({ id: p.id, title: p.title, by: p.by.name, n: p.reports.length, why: p.reports.map(r => r.why).filter(Boolean).slice(0, 5), hidden: !!p.hidden })), flagged });
  },
  async 'POST people'({ s, b }) {
    await state(s); if (!s.own) throw oops(403, 'Only the owner can do this.'); const { blobs } = await data().list({ prefix: 'user/' }); let u = null; for (const x of blobs) { const v = await readJSON(x.key); if (v && Crew.pid(v.id) === b.who) { u = v; break; } } if (!u || u.owner) throw oops(404, 'That person is not here.');
    if (b.do === 'code') { const rec = newRecovery(), hid = await hashIt(cleanCode(rec)); await change('user/' + u.eid, v => v.id ? { ...v, rec: hid } : undefined, {}); return json({ code: rec }); }
    if (b.do === 'fine') { await change('flags', v => ({ list: arr(v.list).filter(x => x.of !== u.id) }), { list: [] }); return json({ ok: true }); }
    if (b.do === 'off' || b.do === 'on') { u.off = b.do === 'off'; await change('user/' + u.eid, v => v.id ? { ...v, off: u.off } : undefined, {}); if (u.off) await change('state/' + u.id, v => { v.sv++; return v; }, EMPTY);
      for (const id of (await mineOf(u.id)).posts) { const p = await change('post/' + id, v => { if (!v.id) return undefined; if (u.off) v.hidden = Date.now(); else if (v.reports.length < 3) delete v.hidden; return v; }, {}); if (p.id) await Promise.all([list(p), u.off && dropPic(id)]); }
      await change('face/' + Crew.pid(u.id), f => { if (!f.uid) return undefined; if (u.off) f.off = true; else delete f.off; return f; }, {}); if (u.off) await change('people', v => ({ list: arr(v.list).filter(x => x.o !== u.id) }), { list: [] }); else { await data().delete('face/' + Crew.pid(u.id)); await refresh(u.id); } return json({ off: u.off }); } throw oops(400, 'That is not possible.');
  }
});
// Someone deletes their account: their posts go, and they leave every team.
export async function leaveAll(uid) {
  const m = await mineOf(uid); for (const id of m.posts) { const p = await readJSON('post/' + id); if (p && p.by.uid === uid) { await wipePost(id); await list(p, true); } }
  const { blobs } = await data().list({ prefix: 'post/' }); for (let i = 0; i < blobs.length; i += 20) await Promise.all(blobs.slice(i, i + 20).map(async b => { const p = await readJSON(b.key); if (p && [...p.team, ...p.reqs, ...(p.invs || []), ...p.asks, ...p.msgs, ...p.reports].some(x => x.uid === uid)) await list(await change(b.key, v => v.id ? Crew.forgetIn(v, uid) : undefined, {})); }));
  await Promise.all([change('people', v => arr(v.list).some(x => x.o === uid) ? { list: v.list.filter(x => x.o !== uid) } : undefined, { list: [] }), change('flags', v => arr(v.list).some(x => x.of === uid || x.by === uid) ? { list: v.list.filter(x => x.of !== uid && x.by !== uid) } : undefined, { list: [] }), ...['soc/' + uid, 'key/' + uid, 'face/' + Crew.pid(uid)].map(k => data().delete(k))]);
}
