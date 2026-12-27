// The slow work: watching a post, and preparing a build. Runs in the background worker.
import { change, data, files, patchIdea, readJSON, EMPTY } from './store.mjs';
import { randomUUID } from 'node:crypto';
import { ask, keys, picture } from './ai.mjs';
import { sign } from './auth.mjs';
import { getImage, getVideo, openPost } from './read.mjs';
import * as P from './prompts.mjs';
import { makeThumb } from './thumb.mjs';
import { prices } from './shop.mjs';
import { after, nowOf } from './versions.mjs';
import '../../public/js/check.js';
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
    out.push({ fileData: { mimeType: g.type, fileUri: `${site}/clip/${await sign({ clip: key, type: g.type, size: g.buf.length, exp: Date.now() + 6e5 })}.${ext}` } });
  }
  return { out, clear: () => Promise.allSettled(temp.map(k => files().delete(k))) };
}

export async function read(uid, id, site) {
  const it = (await readJSON('state/' + uid) || EMPTY).docs['ideas/' + id]?.d; if (!it) return;
  const stage = t => patchIdea(uid, id, { work: { k: 'read', stage: t, at: Date.now() } });
  const need = why => patchIdea(uid, id, { state: 'need', why, work: null });
  try {
    await stage(it.url ? 'Opening the post' : 'Reading what you added'); const k = await keys();
    const up = []; for (let i = 0; i < num(it.up); i++) { const f = await files().getWithMetadata(`up/${uid}/${id}/${i}`, { type: 'arrayBuffer' }); if (f) up.push({ type: f.metadata.type, buf: Buffer.from(f.data) }); }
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
    const a = tidy(value), was = it.ver ? await nowOf(uid, id, it) : null; await patchIdea(uid, id, { ...base, a, state: 'ready', why: null, fresh: Date.now(), work: { k: 'shop', stage: 'Picking a picture and checking prices', at: Date.now() } }); const vers = await after(uid, id, was, 'The app read the post again') || {};
    const [shop, pic] = await Promise.all([prices(a.parts).catch(() => null), makeThumb({ uid, id, a, video, secs: post && post.secs, pics: [...shots, ...pics.filter(p => !shots.includes(p))] }).catch(e => { console.log('thumb', e.message); return null; })]); await patchIdea(uid, id, { ...(shop ? { shop } : {}), ...(pic || {}), ...vers, thumbTry: 1, work: null });
  } catch (e) { console.log('read failed', e.message); await patchIdea(uid, id, { state: it.a ? 'ready' : 'failed', why: e.status ? e.message : 'Something went wrong while reading it. Try again.', work: null }); }
}

// Gives a project saved earlier its picture.
export async function thumb(uid, id) {
  const it = (await readJSON('state/' + uid) || EMPTY).docs['ideas/' + id]?.d; if (!it || !it.a || it.thumb) return 'kept'; let out = null;
  try {
    const k = await keys(), up = []; for (let i = 0; i < num(it.up); i++) { const f = await files().getWithMetadata(`up/${uid}/${id}/${i}`, { type: 'arrayBuffer' }); if (f) up.push({ type: f.metadata.type, buf: Buffer.from(f.data) }); }
    const post = it.url ? await openPost(it.url, k).catch(() => null) : null, pics = up.filter(f => /^image\//.test(f.type)); let video = up.find(f => /^video\//.test(f.type)) || null; if (!video && post && post.video) video = await getVideo(post.video);
    if (post && !video) for (const u of post.images.slice(0, 5)) { const g = await getImage(u); if (g) pics.push(g); }
    if (!pics.length && !video) { const c = await files().getWithMetadata(`pic/${uid}/${id}`, { type: 'arrayBuffer' }); if (c) pics.push({ type: c.metadata.type, buf: Buffer.from(c.data) }); }
    out = await makeThumb({ uid, id, a: it.a, video, secs: post && post.secs, pics });
  } catch (e) { console.log('thumb', e.message); }
  await patchIdea(uid, id, { ...(out || {}), thumbTry: num(it.thumbTry) + 1 }); return out ? out.thumbBy : 'none';
}

const NAMES = { parts: 'parts list', model: '3D model', wiring: 'wiring', code: 'code', steps: 'steps' };
// An answer is checked by the same rules the page shows. If it has faults the AI is told which, and the better answer is kept.
async function better(go, faults, had) {
  let best = had || await go(), bad = faults(best), tries = had ? 2 : 1;
  while (tries-- && bad.length) try { const next = await go(best, bad), b = faults(next); if (b.length < bad.length) { best = next; bad = b; } } catch (e) { console.log('again', e.message); if (had && !tries && best === had) throw e; }
  if (had && best === had) throw Object.assign(new Error('the AI could not fix it this time. Try again, or copy the problems and change it by hand'), { status: 500 }); return best;
}
const WORTH = ['level', 'budget', 'board'], tell = l => l.map(Check.line);
export async function pack(uid, id, want, mend = false) {
  const it = (await readJSON('state/' + uid) || EMPTY).docs['ideas/' + id]?.d; if (!it || !it.a) return; const key = `pack/${uid}/${id}`, was = it.ver ? await nowOf(uid, id, it) : null, left = new Set(want), failed = [], mine = x => ({ ...x, parts: arr(x.parts).map(p => (it.sure || {})[p.key] ? { ...p, from: 'you' } : p) }); let vers = {}, a = mine(it.a), had = mend ? (await readJSON(key) || {}).wiring : null;
  const show = () => patchIdea(uid, id, { work: left.size ? { k: 'pack', left: [...left], stage: 'Preparing the ' + [...left].map(x => NAMES[x]).join(', '), at: Date.now() } : null, ...(left.size ? {} : { packed: Date.now(), packFail: failed.length ? failed : null, ...vers }) });
  const put = p => change(key, v => ({ ...v, ...p }), {}), done = async k => { left.delete(k); if (!left.size && was) vers = await after(uid, id, was, mend ? 'The app fixed the problems it found' : `The app made the ${want.map(x => NAMES[x]).join(', ')} again`) || {}; await show(); };
  const step = async (k, fn) => { if (!left.has(k)) return; try { await put(await fn()); } catch (e) { console.log('pack', k, e.message); failed.push(k + ': ' + (e.status ? e.message : 'could not be made')); } await done(k); };
  await show();
  await step('parts', async () => {
    const bad = x => tell(Check.list(x).stop), next = await better(async (one, f) => { const { value } = await ask({ uid, prompt: P.parts(mine(one), f), max: 16000 }), n = tidy({ ...it.a, parts: arr(value.parts || value) }); if (n.parts.length < 2) throw new Error('empty'); return n; }, bad, it.a);
    const shop = await prices(next.parts).catch(() => null); await patchIdea(uid, id, { a: next, ...(shop ? { shop } : {}) }); it.a = next; a = mine(next); had = null; return {};
  });
  const three = step('model', async () => { const { value } = await ask({ uid, prompt: P.model(a), think: 'MEDIUM', max: 32000 }), m = P.tidyModel(value); if (m.parts.length < 4) throw new Error('empty'); return { model: m }; });
  await step('wiring', async () => {
    const first = P.wiring(a), faults = w => { const r = Check.wiring(w); return tell(had ? [...r.stop, ...r.care.filter(f => WORTH.includes(f.id))] : r.stop); }; if (had && !faults(had).length) had = null;
    const w = await better(async (one, f) => { const { value: v } = await ask({ uid, prompt: f ? P.mend(first, JSON.stringify(one), f) : first, think: 'MEDIUM', max: 24000 }); if (!arr(v.parts).length) throw new Error('empty'); return v; }, faults, had); return { wiring: w, wires: [] };
  });
  const w = (await readJSON(key) || {}).wiring, board = w && w.board && w.board.ref;
  if (left.has('code') && !board) await done('code');
  await Promise.all([three, step('code', async () => {
    const first = P.code(a, w), faults = c => { const r = Check.wiring(w, c); return tell([...r.stop, ...r.care].filter(f => f.id === 'code')); };
    return { code: await better(async (one, f) => { const r = await ask({ uid, prompt: f ? P.mend(first, one, f) : first, json: false, think: 'MEDIUM', max: 32000 }); if (r.cut) throw Object.assign(new Error('the code came out too long. Try the simpler version'), { status: 500 }); return r.text.replace(/^\s*```[a-z+]*\n?/i, '').replace(/\n?```\s*$/, ''); }, faults) };
  }), step('steps', async () => { const { value: s } = await ask({ uid, prompt: P.steps(a, w), max: 20000 }); const v = arr(s.steps || s); if (!v.length) throw new Error('empty'); return { steps: v, ticks: [] }; })]);
}
export async function forget(uid, id) { const f = files(); await Promise.allSettled([data().delete(`pack/${uid}/${id}`), data().delete(`chat/${uid}/${id}`), data().delete(`vers/${uid}/${id}`), f.delete(`pic/${uid}/${id}`), f.delete(`thumb/${uid}/${id}`), f.delete(`page/${uid}/${id}`), ...Array.from({ length: 11 }, (_, i) => f.delete(`up/${uid}/${id}/${i}`))]); }
