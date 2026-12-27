// Saved data. Everything a person saves sits in one record, written with compare-and-swap so the
// browser and the background worker can both change it without losing each other's edits.
import { getStore } from '@netlify/blobs';
import { randomBytes } from 'node:crypto';

let fake = null;
export const useFake = f => { fake = f; };
const open = name => fake ? fake(name) : getStore({ name, consistency: 'strong' });
export const data = () => open('bench');
export const files = () => open('files');
export const vault = () => open('vault');

export const readJSON = key => data().get(key, { type: 'json' });
export const writeJSON = (key, v) => data().setJSON(key, v);
export async function change(key, fn, empty = {}) {
  for (let i = 0; i < 12; i++) {
    const cur = await data().getWithMetadata(key, { type: 'json' }), val = cur ? cur.data : structuredClone(empty), next = await fn(val);
    if (next === undefined) return val;
    const { modified } = await data().setJSON(key, next, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (modified) return next;
    await new Promise(r => setTimeout(r, 30 + Math.random() * 90 * (i + 1)));
  }
  throw Object.assign(new Error('busy'), { status: 503 });
}

// One random secret for the whole site, made on first use and kept on the server only. It was changed once: releases from
// before the security update only know the first one, so nothing they sign counts here, and nothing signed here counts there.
let secretP = null;
export const secret = () => secretP ||= (async () => {
  const s = await data().get('app/secret2'); if (s) return s;
  const mine = randomBytes(48).toString('base64url'); const { modified } = await data().set('app/secret2', mine, { onlyIfNew: true });
  return modified ? mine : data().get('app/secret2');
})().catch(e => { secretP = null; throw e; });
export const firstSecret = () => data().get('app/secret');

// ---------- a person's record: { rev, sv, docs: { path: { r, d } }, gone: { path: rev } } ----------
export const EMPTY = { rev: 0, sv: 1, docs: {}, gone: {} };
const PATH = /^(bench\/(me|parts)|(ideas|projects)\/[\w-]{1,48}|pings\/[\w-]{1,96})$/;
export const LIMIT = { ideas: 400, projects: 400, pings: 800, bytes: 4_500_000, doc: 60_000 };
// What a person's own browser may change on a saved idea, and what it may never touch on a finished project.
const MINE = new Set(['notes', 'status', 'tier', 'deadline', 'spent', 'touched', 'talked', 'post', 'proof', 'sure', 'hand', 'prog', 'vt', 'vs']), OURS = new Set(['a', 'src', 'cover', 'thumb', 'thumbBy', 'thumbTry', 'picWork', 'page', 'ver', 'verName', 'work', 'up', 'packed', 'shop', 'from', 'url', 'typed']), ODD = new Set(['__proto__', 'constructor', 'prototype']);
const pick = (d, f) => Object.fromEntries(Object.entries(d).filter(([k]) => !ODD.has(k) && f(k))), full = m => { throw Object.assign(new Error(m), { status: 409 }); };
function fromBrowser(o, cur) {
  const kind = o.path.split('/')[0]; if (kind === 'ideas') return o.op === 'update' ? pick(o.data, k => MINE.has(k)) : null; const d = pick(o.data, k => kind !== 'projects' || !OURS.has(k)); return o.op === 'set' && kind === 'projects' && cur ? { ...pick(cur.d, k => OURS.has(k)), ...d } : d;
}
export function apply(st, ops, server = false) {
  st.rev++; const now = st.rev;
  for (const o of ops.slice(0, 200)) {
    if (!o || !PATH.test(o.path || '')) continue; const cur = st.docs[o.path];
    if (o.op === 'del') { if (cur) { delete st.docs[o.path]; st.gone[o.path] = now; } continue; }
    if (!o.data || typeof o.data !== 'object' || Array.isArray(o.data)) continue;
    const data = server ? o.data : fromBrowser(o, cur); if (!data) continue; if (!server && JSON.stringify(data).length > LIMIT.doc) full('That is too much text for one project. Shorten it a little.');
    if (o.op === 'set') { const kind = o.path.split('/')[0]; if (!cur && LIMIT[kind] && Object.keys(st.docs).filter(p => p.startsWith(kind + '/')).length >= LIMIT[kind]) { if (kind === 'pings') continue; full(`You have reached ${LIMIT[kind]} saved ${kind}. Delete a few first.`); } st.docs[o.path] = { r: now, d: data }; delete st.gone[o.path]; }
    else if (o.op === 'update') { if (!cur) continue; const d = { ...cur.d }; for (const [k, v] of Object.entries(data)) v === null ? delete d[k] : d[k] = v; st.docs[o.path] = { r: now, d }; }
  }
  if (JSON.stringify(st).length > LIMIT.bytes) full('Storage is full. Delete a few old ideas first.');
  return st;
}
export const since = (st, rev) => ({ rev: st.rev, docs: Object.fromEntries(Object.entries(st.docs).filter(([, v]) => v.r > rev).map(([p, v]) => [p, v.d])), gone: rev ? Object.entries(st.gone).filter(([, r]) => r > rev).map(([p]) => p) : [] });
export const patchIdea = (uid, id, patch) => change('state/' + uid, st => { if (!st.docs['ideas/' + id]) return undefined; return apply(st, [{ path: 'ideas/' + id, op: 'update', data: patch }], true); }, EMPTY);
