// The versions of a project: the app's own, and the ones a person brought back from another AI.
import '../../public/js/tinker.js';
import { EMPTY, change, readJSON, writeJSON } from './store.mjs';
const T = globalThis.Tinker, key = (uid, id) => `vers/${uid}/${id}`;
const idea = async (uid, id) => (await readJSON('state/' + uid) || EMPTY).docs['ideas/' + id]?.d;
export const listOf = async (uid, id) => T.meta(await readJSON(key(uid, id)));
export const nowOf = async (uid, id, it) => T.live(it || await idea(uid, id), await readJSON(`pack/${uid}/${id}`) || {});
// What the project itself has to remember about the version in use.
const mark = (rec, it, next) => { const m = rec.list.find(x => x.v === rec.cur); return { a: next.a, shop: T.shopFor(it.shop, it.a, next.a) || null, packed: Date.now(), packFail: null, ver: rec.cur, verName: m.name }; };
const save = async (uid, id, next) => change(`pack/${uid}/${id}`, () => ({ ...next.p, ...next.t }), {});
export async function bring(uid, id, it, raw, tidy) {
  const inc = T.clean(raw); if (!T.PARTS.some(k => inc[k])) return null; const now = await nowOf(uid, id, it), next = T.apply(now, inc), check = next.a.check; next.a = { ...tidy(next.a), ...(check ? { check } : {}) };
  const rec = await change(key(uid, id), r => T.add(T.bank(r.list ? r : null, now), next, 'you', inc.note && inc.note.name, inc.note ? inc.note.changed : []), {}); await save(uid, id, next); return { rec, patch: mark(rec, it, next) };
}
// A finished project from a file: its plan, with everything in it done, and that plan as the first version.
export async function built(uid, id, a, inc) {
  const p = Object.fromEntries(['wiring', 'code', 'steps', 'model'].filter(k => inc[k]).map(k => [k, inc[k]])), t = { ticks: (p.steps || []).map((_, i) => i), wires: (p.wiring ? p.wiring.nets : []).map((_, i) => i) }; await writeJSON(key(uid, id), T.begin(a, p, t)); await writeJSON(`pack/${uid}/${id}`, { ...p, ...t }); return p;
}
export async function goTo(uid, id, it, v) {
  const now = await nowOf(uid, id, it); let next = null; const rec = await change(key(uid, id), r => { if (!r.list || !r.list.some(x => x.v === v)) return undefined; const b = T.bank(r, now); next = b.list.find(x => x.v === v); return { ...b, cur: v }; }, {});
  if (!next) return null; await save(uid, id, next); return { rec, patch: mark(rec, it, next) };
}
// When the app makes something again on a project that has versions, that becomes a new version too, so nobody's changes are lost.
export async function after(uid, id, was, name) {
  if (!was || !await readJSON(key(uid, id))) return null; const next = await nowOf(uid, id); if (JSON.stringify([next.a, next.p]) === JSON.stringify([was.a, was.p])) return null;
  const rec = await change(key(uid, id), r => T.add(T.bank(r, was), next, 'app', name), {}); return { ver: rec.cur, verName: name };
}
