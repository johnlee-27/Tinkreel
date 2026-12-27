// The slow work: watching a post, and preparing a build. Runs in the background worker.
import { apply, change, data, files, patchIdea, readJSON, EMPTY } from './store.mjs';
import { randomUUID } from 'node:crypto';
import { ask, keys, picture } from './ai.mjs';
import { sign } from './auth.mjs';
import { getImage, getVideo, openPost } from './read.mjs';
import * as P from './prompts.mjs';
import { makeThumb } from './thumb.mjs';
import { prices } from './shop.mjs';
import { after, nowOf } from './versions.mjs';
import '../../public/js/check.js';
import { review, rules } from './review.mjs';
const Check = globalThis.Check;

const arr = v => Array.isArray(v) ? v : [], num = (v, d = 0) => Number.isFinite(+v) && v !== '' && v !== null ? +v : d, slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60), str = (v, n = 400) => String(v ?? '').slice(0, n);
const lines = (v, n = 12, l = 400) => arr(v).filter(x => x && typeof x !== 'object').map(x => str(x, l)).slice(0, n);
export function tidy(a) {
  const objs = (v, n) => arr(v).filter(x => x && typeof x === 'object').slice(0, n), seen = new Set(), needs = {};
  for (const k of P.KEYS) { const n = Math.round(num(a.needs && a.needs[k])); if (n > 0) needs[k] = Math.min(5, n); }
  return { title: str(a.title, 80), one_line: str(a.one_line, 160), area: str(a.area, 24), what: str(a.what, 1200), seen: objs(a.seen, 8).map(s => ({ at: str(s.at, 8), what: str(s.what, 200) })), from_source: lines(a.from_source), filled_in: lines(a.filled_in), source_detail: Math.max(0, Math.min(100, num(a.source_detail))), level: Math.max(1, Math.min(10, num(a.level, 4))), level_why: str(a.level_why), first_steps: objs(a.first_steps, 4).filter(s => s.title).map(s => ({ title: str(s.title, 80), tech: str(s.tech, 30), do: str(s.do), hours: num(s.hours, 2) })), board: { pick: str(a.board && a.board.pick, 60), why: str(a.board && a.board.why) }, needs, hours: Math.max(1, Math.min(400, num(a.hours, 8))),
    parts: objs(a.parts, 40).filter(p => p.name).map(p => { let k = slug(p.key || p.name); while (seen.has(k)) k += '-2'; seen.add(k); return { key: k, name: str(p.name, 90), spec: str(p.spec, 160), qty: Math.max(1, Math.min(200, Math.round(num(p.qty, 1)))), inr: Math.max(0, num(p.inr)), optional: p.optional === true, find: str(p.find || p.name, 60), ask: str(p.ask, 200), ...(['post', 'swap', 'guess', 'you'].includes(p.from) ? { from: p.from } : {}), ...(p.at ? { at: str(p.at, 8) } : {}) }; }),
    swaps: objs(a.swaps, 8).map(s => ({ from: str(s.from, 90), to: str(s.to, 90), why: str(s.why, 200) })), tools: lines(a.tools, 8, 40), risk: { level: ['low', 'medium', 'high'].includes(a.risk && a.risk.level) ? a.risk.level : 'low', notes: lines(a.risk && a.risk.notes, 6) }, subjects: lines(a.subjects, 6, 80), learn: lines(a.learn, 8, 160), team: Math.max(1, Math.min(8, num(a.team, 1))), simpler: a.simpler && a.simpler.title ? { title: str(a.simpler.title, 90), how: str(a.simpler.how) } : null, steps_up: objs(a.steps_up, 4).filter(s => s.title).map(s => ({ title: str(s.title, 90), trains: lines(s.trains, 5, 20), why: str(s.why, 240) })) };
}

// With the owner's own key, media travels inside the request. The included AI only takes small requests, so there it gets a short-lived address to fetch instead.
async function attach(list, own, site) {
  const temp = [], out = []; let small = 0;
  for (const g of list) {
    if (own || !site || (g.buf.length < 150000 && (small += g.buf.length) < 180000)) { out.push(picture(g)); continue; }
    const key = 'tmp/' + randomUUID(), ext = (g.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace('quicktime', 'mov'); await files().set(key, new Blob([g.buf], { type: g.type })); temp.push(key);
    out.push({ fileData: { mimeType: g.type, fileUri: `${site}/clip/${await sign({ clip: key, type: g.type, size: g.buf.length, exp: Date.now() + 6e5 }, 'clip')}.${ext}` } });
  }
  return { out, clear: () => Promise.allSettled(temp.map(k => files().delete(k))) };
}

export async function read(uid, id, site, plan) {
  const it = (await readJSON('state/' + uid) || EMPTY).docs['ideas/' + id]?.d; if (!it) return;
  const stage = t => patchIdea(uid, id, { work: { k: 'read', stage: t, at: Date.now() } });
  const need = why => patchIdea(uid, id, { state: 'need', why, work: null });
  try {
    await stage(it.url ? 'Opening the post' : 'Reading what you added'); const k = await keys(uid);
    const up = []; for (let i = 0; i < Math.min(11, num(it.up)); i++) { const f = await files().getWithMetadata(`up/${uid}/${id}/${i}`, { type: 'arrayBuffer' }); if (f) up.push({ type: f.metadata.type, buf: Buffer.from(f.data) }); }
    const post = it.url ? await openPost(it.url, k).catch(e => { console.log('open', e.message); return null; }) : null; let video = up.find(f => /^video\//.test(f.type)) || null; const shots = up.filter(f => /^image\//.test(f.type));
    if (!video && post && post.video) { await stage('Fetching the video'); video = await getVideo(post.video); }
    const pics = shots.slice(0, 10); if (post) for (const u of post.images.slice(0, video ? 1 : 5)) { const g = await getImage(u); if (g) pics.push({ ...g, post: true }); }
    const cover = pics.find(p => p.post) || shots[0]; if (cover) await files().set(`pic/${uid}/${id}`, new Blob([cover.buf], { type: cover.type }), { metadata: { type: cover.type } });
    if (!post && !up.length && !str(it.typed).trim()) return need(it.url ? 'That post could not be opened. It may be private or deleted. Screen-record it or take a few screenshots and add them here.' : 'Add a link, a video, a screenshot or a line about it.');
    await stage(video ? `Watching ${post && post.secs ? post.secs + ' seconds of video' : 'the video'}` : pics.length ? 'Looking at the pictures' : 'Reading the text');
    const own = !!k.gemini, yt = !video && post && post.youtube, tell = { site: post && post.site, url: it.url, text: post && post.text, by: post && post.by, comments: post && post.comments, secs: post && post.secs, pics: pics.length, typed: it.typed };
    const still = (video ? shots : pics).slice(0, 10), look = async (list, extra, hasVideo) => { const m = await attach(list, own, site); try { return (await ask({ uid, media: [...m.out, ...extra], think: 'MEDIUM', max: 20000, prompt: P.assess({ ...tell, hasVideo }) })).value; } finally { await m.clear(); } };
    // the whole video first, then the post's own address for it, then its pictures and words
    const plans = [...(video ? [() => look([video, ...still], [], true)] : []), ...(video && !own && post && post.video ? [() => look(still, [{ fileData: { mimeType: 'video/mp4', fileUri: post.video } }], true)] : []), ...(yt ? [() => look(still, [{ fileData: { fileUri: yt } }], true)] : []), () => look(pics.slice(0, 10), [], false)];
    let value, watched = false; for (const [n, go] of plans.entries()) try { value = await go(); watched = n < plans.length - 1; break; } catch (e) { if (n === plans.length - 1 || ![400, 413, 502].includes(e.status)) throw e; console.log('plan', n, e.message); }
    const src = str(post && post.text, 6000), how = watched ? 'video' : pics.length ? 'pictures' : 'text', base = { src, how, secs: post ? post.secs : 0, by: str(post && post.by, 60), ...(cover ? { cover: Date.now() } : {}) };
    if (value.readable === false || !value.title) { await patchIdea(uid, id, { ...base, state: 'need', why: str(value.why_not, 240) || 'It is not clear what this project is.', work: null }); return; }
    let a = tidy(value); const was = it.ver ? await nowOf(uid, id, it) : null, clash = Check.list(a).stop; if (clash.length) { await stage('Checking the parts list'); try { const v = (await ask({ uid, prompt: P.parts(a, clash.map(Check.line)), max: 16000 })).value, n = tidy({ ...a, parts: arr(v.parts || v) }); if (n.parts.length > 1 && Check.list(n).stop.length < clash.length) a = n; } catch (e) { console.log('list', e.message); } } await patchIdea(uid, id, { ...base, a, state: 'ready', why: null, fresh: Date.now(), work: { k: 'shop', stage: 'Picking a picture and checking prices', at: Date.now() } }); const vers = await after(uid, id, was, 'The app read the post again') || {};
    const [shop, pic] = await Promise.all([prices(a.parts).catch(() => null), makeThumb({ uid, id, a, video, secs: post && post.secs, pics: [...shots, ...pics.filter(p => !shots.includes(p))] }).catch(e => { console.log('thumb', e.message); return null; })]); await patchIdea(uid, id, { ...(shop ? { shop } : {}), ...(pic || {}), ...vers, thumbTry: 1, work: plan ? { k: 'pack', left: ['wiring', 'code', 'steps', 'model', 'review'], stage: 'Making the plan', at: Date.now(), flow: 1 } : null }); return true;
  } catch (e) { console.log('read failed', e.message); await patchIdea(uid, id, { state: it.a ? 'ready' : 'failed', why: e.status ? e.message : 'Something went wrong while reading it. Try again.', work: null }); }
}

// Gives a project saved earlier its picture.
export async function thumb(uid, id, again) {
  const docs = (await readJSON('state/' + uid) || EMPTY).docs, own = docs['projects/' + id]?.d; if (own) return ownThumb(uid, id, own, again); const it = docs['ideas/' + id]?.d; if (!it || !it.a || (it.thumb && !again)) return 'kept'; let out = null;
  try {
    const k = await keys(uid), up = []; for (let i = 0; i < Math.min(11, num(it.up)); i++) { const f = await files().getWithMetadata(`up/${uid}/${id}/${i}`, { type: 'arrayBuffer' }); if (f) up.push({ type: f.metadata.type, buf: Buffer.from(f.data) }); }
    const post = it.url ? await openPost(it.url, k).catch(() => null) : null, pics = up.filter(f => /^image\//.test(f.type)); let video = up.find(f => /^video\//.test(f.type)) || null; if (!video && post && post.video) video = await getVideo(post.video);
    if (post && !video) for (const u of post.images.slice(0, 5)) { const g = await getImage(u); if (g) pics.push(g); }
    if (!pics.length && !video) { const c = await files().getWithMetadata(`pic/${uid}/${id}`, { type: 'arrayBuffer' }); if (c) pics.push({ type: c.metadata.type, buf: Buffer.from(c.data) }); }
    out = await makeThumb({ uid, id, a: it.a, video: again === 'made' ? null : video, secs: post && post.secs, pics: again === 'made' ? [] : pics });
  } catch (e) { console.log('thumb', e.message); }
  await patchIdea(uid, id, { ...(out || {}), thumbTry: num(it.thumbTry) + 1, picWork: null }); return out ? out.thumbBy : 'none';
}
// A project built before the app existed has only a name and a few notes to go by.
async function ownThumb(uid, id, p, again) {
  if (p.thumb && !again) return 'kept'; let out = null; try { out = await makeThumb({ uid, id, a: { title: str(p.title, 90), one_line: str(p.notes, 200), what: '', parts: [] } }); } catch (e) { console.log('thumb', e.message); }
  await change('state/' + uid, st => st.docs['projects/' + id] ? apply(st, [{ path: 'projects/' + id, op: 'update', data: { ...(out || {}), thumbTry: num(p.thumbTry) + 1, picWork: null } }], true) : undefined, EMPTY); return out ? out.thumbBy : 'none';
}

const NAMES = { model: '3D model', wiring: 'wiring', code: 'code', steps: 'steps' }, tell = l => l.map(Check.line);
// An answer is checked by the same rules the page shows. If it has faults the AI is told which, and the better answer is kept.
async function better(go, faults, had, extra = []) {
  const one = had || await go(), bad = [...new Set([...faults(one), ...extra])]; if (!bad.length) return one;
  try { const two = await go(one, bad); return faults(two).length < bad.length ? two : one; } catch (e) { console.log('again', e.message); if (had) throw e; return one; }
}
// `want` is what to make. After that the whole project is reviewed: 'make' and 'mend' also fix what is wrong, 'look' only reports.
export async function pack(uid, id, want, how = 'make', flow = false) {
  const it = (await readJSON('state/' + uid) || EMPTY).docs['ideas/' + id]?.d; if (!it || !it.a) return; const key = `pack/${uid}/${id}`, was = it.ver ? await nowOf(uid, id, it) : null, todo = want.filter(k => NAMES[k]), left = new Set([...todo, 'review']), failed = [], mine = x => ({ ...x, parts: arr(x.parts).map(p => (it.sure || {})[p.key] ? { ...p, from: 'you' } : p) }); let vers = {}, a = mine(it.a);
  const show = stage => patchIdea(uid, id, { work: left.size ? { k: 'pack', left: [...left], stage: stage || (left.size > 1 ? 'Making the ' + [...left].filter(x => NAMES[x]).map(x => NAMES[x]).join(', ') : 'Checking all of it like an engineer'), at: Date.now(), ...(flow ? { flow: 1 } : {}) } : null, ...(left.size ? {} : { packed: Date.now(), packFail: failed.length ? failed : null, ...vers }) });
  const put = p => change(key, v => ({ ...v, ...p }), {}), step = async (k, fn) => { if (!left.has(k)) return; try { await put(await fn()); } catch (e) { console.log('pack', k, e.message); failed.push(k + ': ' + (e.status ? e.message : 'could not be made')); } left.delete(k); await show(); };
  const J = async (prompt, o) => (await ask({ uid, prompt, ...o })).value, text = async prompt => { const r = await ask({ uid, prompt, json: false, think: 'MEDIUM', max: 32000 }); if (r.cut) throw Object.assign(new Error('the code came out too long. Try the simpler version'), { status: 500 }); return r.text.replace(/^\s*```[a-z+]*\n?/i, '').replace(/\n?```\s*$/, ''); };
  const wire = async (x, one, bad) => { const first = P.wiring(x), v = await J(bad ? P.mend(first, JSON.stringify(one), bad) : first, { think: 'MEDIUM', max: 24000 }); if (!arr(v.parts).length) throw new Error('empty'); return v; }, guide = async (x, w, one, bad) => { const first = P.steps(x, w), s = await J(bad ? P.mend(first, JSON.stringify(one), bad) : first, { max: 20000 }), v = arr(s.steps || s); if (!v.length) throw new Error('empty'); return v; };
  const wBad = w => tell(Check.wiring(w).stop), cBad = w => c => { const r = Check.wiring(w, c); return tell([...r.stop, ...r.care].filter(f => f.id === 'code')); };
  await show();
  if (todo.length) {
    const three = step('model', async () => { const m = P.tidyModel(await J(P.model(a), { think: 'MEDIUM', max: 32000 })); if (m.parts.length < 4) throw new Error('empty'); return { model: m }; });
    await step('wiring', async () => ({ wiring: await better((one, bad) => wire(a, one, bad), wBad), wires: [] })); const w = (await readJSON(key) || {}).wiring; if (left.has('code') && !(w && w.board && w.board.ref)) left.delete('code');
    await Promise.all([three, step('code', async () => { const first = P.code(a, w); return { code: await better((one, bad) => text(bad ? P.mend(first, one, bad) : first), cBad(w)) }; }), step('steps', async () => ({ steps: await guide(a, w), ticks: [] }))]);
  }
  // now the whole of it, by rules and by a fresh look
  const p = await readJSON(key) || {}, old = p.review && p.review.sig === Check.whole(it.a, p) ? arr(p.review.faults).filter(f => f.state === 'left' && f.by === 'look') : [];
  if (todo.length && todo.every(k => k === 'model')) left.clear(); // a new 3D model changes nothing electrical
  if (left.has('review')) try {
    const r = await review({ uid, a, p, by: how === 'look' ? 'you' : 'app', fix: how !== 'look', known: how === 'mend' ? old : [], first: how !== 'mend' || (!old.length && !rules(a, p).faults.length), stage: show, remake: async (area, bad, now) => {
      if (area === 'parts') { const v = await J(P.parts(now.a, bad), { max: 16000 }), n = tidy({ ...now.a, parts: arr(v.parts || v) }); return n.parts.length > 1 && Check.list(n).stop.length <= Check.list(now.a).stop.length && Check.whole(n) !== Check.whole(now.a) ? { ...now, a: n } : null; }
      const w = now.p.wiring; if (area === 'wiring') { const v = await better((one, f) => wire(now.a, one, f), wBad, w, bad); return v !== w && wBad(v).length <= wBad(w).length ? { a: now.a, p: { ...now.p, wiring: v, wires: [] } } : null; }
      if (area === 'code') { const first = P.code(now.a, w), c = await better((one, f) => text(P.mend(first, one, f)), cBad(w), now.p.code, bad); return c !== now.p.code ? { a: now.a, p: { ...now.p, code: c } } : null; }
      return { a: now.a, p: { ...now.p, steps: await guide(now.a, w, now.p.steps, bad), ticks: [] } };
    } });
    if (r.changed.includes('parts')) { const shop = await prices(r.a.parts).catch(() => null); await patchIdea(uid, id, { a: r.a, ...(shop ? { shop } : {}) }); }
    await put({ ...Object.fromEntries(['wiring', 'code', 'steps', 'wires', 'ticks'].filter(k => r.p[k] !== p[k]).map(k => [k, r.p[k]])), review: r.note }); if (how === 'mend' && !r.changed.length) failed.push('The AI could not fix it this time. Try again, or copy the problems and change it by hand');
  } catch (e) { console.log('review', e.message); }
  left.clear(); if (was) vers = await after(uid, id, was, how === 'mend' ? 'The app fixed the problems it found' : `The app made the ${todo.map(x => NAMES[x]).join(', ')} again`) || {}; await show();
  if (flow) { const f = arr(((await readJSON(key) || {}).review || {}).faults), n = f.filter(x => x.state === 'fixed').length, l = f.filter(x => x.state === 'left').length; await change('state/' + uid, st => st.docs['ideas/' + id] ? apply(st, [{ path: 'pings/made-' + id, op: 'set', data: { kind: 'ready', idea: id, title: it.a.title, text: `The plan is made and checked.${n ? ` The app found ${n} ${n === 1 ? 'problem' : 'problems'} and fixed ${n === 1 ? 'it' : 'them'}.` : ''}${l ? ` ${l} ${l === 1 ? 'is' : 'are'} left for you to look at.` : ''}`, at: Date.now(), read: false } }], true) : undefined, EMPTY); }
}
export async function forget(uid, id) { const f = files(); await Promise.allSettled([data().delete(`pack/${uid}/${id}`), data().delete(`chat/${uid}/${id}`), data().delete(`vers/${uid}/${id}`), f.delete(`pic/${uid}/${id}`), f.delete(`thumb/${uid}/${id}`), f.delete(`page/${uid}/${id}`), ...Array.from({ length: 11 }, (_, i) => f.delete(`up/${uid}/${id}/${i}`))]); }
