// Community and accounts on the server: posts, teams, copies of a plan, and who may sign up.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { EMPTY, apply, change, data, files, readJSON, since, writeJSON } from './store.mjs';
import { cleanCode, hashIt, newRecovery, oops, seal } from './auth.mjs';
import { conf, leftFor, testKey } from './ai.mjs';
import { tidy } from './jobs.mjs';
import * as Crew from './crew.mjs';
Crew.useHash(s => createHash('sha256').update(s).digest('hex'));
const arr = v => Array.isArray(v) ? v : [], str = (v, n) => String(v ?? '').slice(0, n), ID = /^[\w-]{4,48}$/;
const file = (b, type) => new Response(b, { headers: { 'content-type': /^image\/(jpeg|png|webp)$/.test(type) ? type : 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
const post = async id => { const p = ID.test(id) && await readJSON('post/' + id); if (!p) throw oops(404, 'That post is not here any more.'); return p; };
const me = (s, st, own) => { const m = st.docs['bench/me']?.d || {}; return { uid: s.uid, name: str(m.name, 30) || 'Someone', college: str(m.college, 60), sem: m.semester, owner: !!own }; };
const mineOf = uid => readJSON('soc/' + uid).then(v => ({ posts: [], in: [], asked: [], blocked: [], ...v }));
const note = (uid, f) => change('soc/' + uid, v => { v = { posts: [], in: [], asked: [], blocked: [], ...v }; f(v); return v; }, {});
const toggle = (l, id, on) => { const i = l.indexOf(id); if (on && i < 0) l.unshift(id); if (!on && i >= 0) l.splice(i, 1); };
// The list everyone sees is one small record, so opening the page is one quick read.
const list = (p, gone) => change('posts', v => ({ posts: [...(gone || p.hidden ? [] : [{ ...Crew.card(p), o: p.by.uid }]), ...arr(v.posts).filter(c => c.id !== p.id)].sort((a, b) => b.at - a.at).slice(0, 400) }), { posts: [] });
export async function ping(uid, t, id) { await change('state/' + uid, st => st.rev ? apply(st, [{ path: 'pings/' + t.id, op: 'set', data: { kind: 'crew', post: id, title: t.title, text: t.text, at: Date.now(), read: false } }], true) : undefined, EMPTY).catch(() => {}); }
// Contacts are read fresh each time, so taking yours out of your profile takes it out everywhere.
const contacts = async (p, uid) => { if (!Crew.inTeam(p, uid)) return {}; const out = {}; await Promise.all([p.by.uid, ...p.team.map(m => m.uid)].filter(u => u !== uid).map(async u => { const c = (await readJSON('state/' + u))?.docs['bench/me']?.d.contact; if (c && c.v) out[u] = { k: str(c.k, 12), v: str(c.v, 80) }; })); return out; };
const shown = async (p, s) => ({ post: Crew.view(p, s.uid, await contacts(p, s.uid)), proj: await readJSON('postproj/' + p.id).then(v => v && { a: v.a, url: v.url }) });
const wipePost = async id => { await change('hidden', v => { if (!arr(v.ids).includes(id)) return undefined; toggle(v.ids, id, false); return v; }, {}); await Promise.all(['post/' + id, 'postproj/' + id].map(k => data().delete(k))); await files().delete('post/' + id); };

export const social = ({ json, state, count }) => ({
  async 'GET posts'({ s }) { await state(s); const [v, m] = await Promise.all([readJSON('posts'), mineOf(s.uid)]); return json({ posts: arr(v && v.posts).filter(c => !m.blocked.includes(c.o)).map(({ o, ...c }) => ({ ...c, mine: o === s.uid, in: m.in.includes(c.id), asked: m.asked.includes(c.id) })) }); },
  async 'GET post'({ s, q }) { await state(s); const p = await post(str(q.get('id'), 48)); if (p.hidden && !s.own && !Crew.inTeam(p, s.uid)) throw oops(404, 'That post is not here any more.'); return json(await shown(p, s)); },
  // Put one of your projects up. Only what the post needs is copied, never your notes or what you typed.
  async 'POST post'({ s, b }) {
    const st = await state(s), id = str(b.from, 48), it = st.docs['ideas/' + id]?.d, own = st.docs['projects/' + id]?.d; if (!(it && it.a) && !own) throw oops(404, 'That project is not here any more.'); const m = await mineOf(s.uid); if (m.posts.length >= Crew.MAX.open * 4) throw oops(409, 'You have many posts already. Delete an old one first.');
    // Everything other people will see is cleaned again here, whatever this account saved.
    const pack = it ? await readJSON(`pack/${s.uid}/${id}`) : null, a = tidy(it ? it.a : { title: own.title, what: own.notes, needs: own.skills, level: own.level, hours: own.hours }), pid = 'p' + randomUUID().replace(/-/g, '').slice(0, 14), now = Date.now(), pic = await files().getWithMetadata(`thumb/${s.uid}/${id}`, { type: 'arrayBuffer' }) || (it && await files().getWithMetadata(`pic/${s.uid}/${id}`, { type: 'arrayBuffer' }));
    const p = Crew.make(pid, me(s, st), { title: a.title, line: a.one_line, area: a.area, level: a.level, plan: !!(pack && pack.wiring), pic: pic ? now : 0, steps: arr(pack && pack.steps).map(x => x.title) }, b, now);
    await count(s, 'post'); if (pic) await files().set('post/' + pid, pic.data, { metadata: { type: pic.metadata && pic.metadata.type } });
    const { model, wiring, code, steps, review } = pack || {}; await writeJSON('postproj/' + pid, { a, url: it && /^https:\/\//.test(it.url || '') ? str(it.url, 400) : '', pack: { model, wiring, code, steps, review } });
    await writeJSON('post/' + pid, p); await Promise.all([list(p), note(s.uid, v => toggle(v.posts, pid, true))]); return json({ id: pid, ...await shown(p, s) });
  },
  async 'POST crew'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), k = { ask: 'join', q: 'join', say: 'say', task: 'say' }[b.do], I = me(s, st, s.own); if (k) await count(s, k);
    if (b.do === 'ask' || b.do === 'q') { const p = await post(id); if ((await mineOf(p.by.uid)).blocked.includes(s.uid)) throw oops(403, 'This person is not taking requests from you.'); }
    if (b.do === 'delete') { const p = await post(id); if (p.by.uid !== s.uid && !s.own) throw oops(403, 'Only the person who posted this can do that.'); await wipePost(id); await Promise.all([list(p, true), note(p.by.uid, v => toggle(v.posts, id, false)), ...p.team.map(m => note(m.uid, v => toggle(v.in, id, false))), ...p.reqs.map(r => note(r.uid, v => toggle(v.asked, id, false)))]); return json({ gone: id }); }
    if (b.do === 'block') { const p = await post(id), who = [p.by, ...p.team, ...p.reqs, ...p.asks].find(x => x.uid && x.uid !== s.uid && Crew.pid(x.uid) === b.who); if (!who) throw oops(404, 'That person is not here.'); await note(s.uid, v => toggle(v.blocked, who.uid, true)); if (p.by.uid === s.uid && p.reqs.some(r => r.uid === who.uid && r.st === 'new')) { b.do = 'no'; b.req = p.reqs.find(r => r.uid === who.uid).id; } else return json({ blocked: true }); }
    let tell = [], was = null; const p = await change('post/' + id, v => { if (!v.id) throw oops(404, 'That post is not here any more.'); was = v; const r = Crew.act(v, I, b, Date.now()); tell = r.tell; return r.post; }, {});
    const side = []; if (JSON.stringify(Crew.card(was)) !== JSON.stringify(Crew.card(p)) || !!was.hidden !== !!p.hidden) side.push(list(p)); if (!!was.hidden !== !!p.hidden) side.push(change('hidden', v => { v.ids = arr(v.ids); toggle(v.ids, id, !!p.hidden); return v; }, {})); if (b.do === 'ask' || b.do === 'cancel') side.push(note(s.uid, v => toggle(v.asked, id, b.do === 'ask')));
    for (const m of p.team) if (!was.team.some(x => x.uid === m.uid)) side.push(note(m.uid, v => { toggle(v.in, id, true); toggle(v.asked, id, false); })); for (const m of was.team) if (!p.team.some(x => x.uid === m.uid)) side.push(note(m.uid, v => toggle(v.in, id, false))); if (b.do === 'no') { const r = was.reqs.find(x => x.id === b.req); if (r) side.push(note(r.uid, v => toggle(v.asked, id, false))); }
    if (b.do === 'report') { const c = await conf(); if (c.owner && c.owner !== s.uid) side.push(ping(c.owner, { id: 'report-' + id, title: 'Someone reported a post', text: `${p.title}. Look at it under Settings, People.` }, id)); }
    await Promise.all([...side, ...tell.map(t => ping(t.to, t, id))]); return json(await shown(p, s));
  },
  // Take a shared plan into your own projects. It is already made and checked, so this uses no AI at all.
  async 'POST copy'({ s, b }) {
    const st = await state(s), id = str(b.id, 48), p = await post(id); if (p.hidden) throw oops(404, 'That post is not here any more.'); if (!p.copy && !Crew.inTeam(p, s.uid)) throw oops(403, 'The person who posted this kept the plan for the team.'); const had = Object.entries(st.docs).find(([k, v]) => k.startsWith('ideas/') && v.d.from && v.d.from.post === id); if (had) return json({ id: had[0].slice(6), dup: true, ...since(st, +b.rev || 0) });
    await count(s, 'copy'); const v = await readJSON('postproj/' + id); if (!v || !v.a) throw oops(404, 'The plan is not here any more.'); const mine = 'i' + randomUUID().slice(0, 12), now = Date.now(), pic = await files().getWithMetadata('post/' + id, { type: 'arrayBuffer' }), full = !!(v.pack && v.pack.wiring);
    if (pic) await files().set(`thumb/${s.uid}/${mine}`, pic.data, { metadata: pic.metadata }); if (full) await writeJSON(`pack/${s.uid}/${mine}`, { ...v.pack, wires: [], ticks: [] });
    return json({ id: mine, ...since(await change('state/' + s.uid, x => apply(x, [{ path: 'ideas/' + mine, op: 'set', data: { url: v.url, typed: '', up: 0, added: now, state: 'ready', status: 'idea', a: v.a, how: 'copy', thumbTry: 2, ...(pic ? { thumb: now, thumbBy: 'copy' } : {}), ...(full ? { packed: now } : {}), from: { post: id, name: p.by.name.split(' ')[0] } } }], true), EMPTY), +b.rev || 0) });
  },
  async 'GET postpic'({ q }) { const id = str(q.get('id'), 48), f = ID.test(id) && await files().getWithMetadata('post/' + id, { type: 'arrayBuffer' }); if (!f) throw oops(404, 'No picture'); return file(f.data, f.metadata && f.metadata.type); },
  async 'GET peek'({ q }) { const p = await post(str(q.get('id'), 48)); if (p.hidden) throw oops(404, 'That post is not here any more.'); return json(Crew.peek(p)); },
  // Everyone can add their own free Gemini key. It is stored sealed and only used for them.
  async 'GET share'({ s }) { await state(s); const l = await leftFor(s); return json({ key: l.own, left: l.pct, plans: l.plans }); },
  async 'POST share'({ s, b }) { await state(s); const k = str(b.key, 200).trim(); if (k) { if (!await testKey(k).catch(() => false)) throw oops(400, 'Google did not accept that key. Copy it again from AI Studio.'); await writeJSON('key/' + s.uid, { gemini: await seal(k) }); } else await data().delete('key/' + s.uid); const l = await leftFor(s); return json({ key: l.own, left: l.pct, plans: l.plans }); },
  // For the owner: who is here, reported posts, and a new code for someone who lost theirs.
  async 'GET people'({ s }) {
    await state(s); if (!s.own) throw oops(403, 'Only the owner can see this.'); const { blobs } = await data().list({ prefix: 'user/' }), U = (await Promise.all(blobs.slice(0, 300).map(b => readJSON(b.key)))).filter(Boolean).sort((a, b) => b.created - a.created), v = await readJSON('posts'), R = []; for (const c of arr(v && v.posts).slice(0, 60)) { const p = await readJSON('post/' + c.id); if (p && p.reports.length) R.push(p); } for (const id of arr((await readJSON('hidden'))?.ids)) { const p = await readJSON('post/' + id); if (p && p.hidden) R.push(p); }
    return json({ people: U.map(u => ({ id: Crew.pid(u.id), name: u.name, email: u.email, at: u.created, owner: !!u.owner, off: !!u.off })), reported: R.map(p => ({ id: p.id, title: p.title, by: p.by.name, n: p.reports.length, why: p.reports.map(r => r.why).filter(Boolean).slice(0, 5), hidden: !!p.hidden })) });
  },
  async 'POST people'({ s, b }) {
    await state(s); if (!s.own) throw oops(403, 'Only the owner can do this.'); const { blobs } = await data().list({ prefix: 'user/' }); let u = null; for (const x of blobs) { const v = await readJSON(x.key); if (v && Crew.pid(v.id) === b.who) { u = v; break; } } if (!u || u.owner) throw oops(404, 'That person is not here.');
    if (b.do === 'code') { const rec = newRecovery(); u.rec = await hashIt(cleanCode(rec)); await writeJSON('user/' + u.eid, u); return json({ code: rec }); }
    if (b.do === 'off' || b.do === 'on') { u.off = b.do === 'off'; await writeJSON('user/' + u.eid, u); if (u.off) await change('state/' + u.id, v => { v.sv++; return v; }, EMPTY);
      for (const id of (await mineOf(u.id)).posts) { const p = await change('post/' + id, v => { if (!v.id) return undefined; if (u.off) v.hidden = Date.now(); else if (v.reports.length < 3) delete v.hidden; return v; }, {}); if (p.id) await list(p); } return json({ off: u.off }); } throw oops(400, 'That is not possible.');
  }
});
// Someone deletes their account: their posts go, and they leave every team.
export async function leaveAll(uid) {
  const m = await mineOf(uid); for (const id of m.posts) { const p = await readJSON('post/' + id); if (p && p.by.uid === uid) { await wipePost(id); await list(p, true); } }
  const { blobs } = await data().list({ prefix: 'post/' }); for (let i = 0; i < blobs.length; i += 20) await Promise.all(blobs.slice(i, i + 20).map(async b => { const p = await readJSON(b.key); if (p && [...p.team, ...p.reqs, ...p.asks, ...p.msgs, ...p.reports].some(x => x.uid === uid)) await list(await change(b.key, v => v.id ? Crew.forgetIn(v, uid) : undefined, {})); }));
  await Promise.all(['soc/' + uid, 'key/' + uid].map(k => data().delete(k)));
}
export const newInvite = () => randomBytes(6).toString('base64url').replace(/[-_]/g, 'x');
