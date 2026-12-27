// Saved data. Everything a person saves sits in one record, written with compare-and-swap so the
// browser and the background worker can both change it without losing each other's edits.
import { getStore } from '@netlify/blobs';
import { randomBytes } from 'node:crypto';

let fake = null;
export const useFake = f => { fake = f; };
const open = name => fake ? fake(name) : getStore({ name, consistency: 'strong' });
export const data = () => open('bench');
export const files = () => open('files');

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

// One random secret for the whole site, made on first use and kept on the server only.
let secretP = null;
export const secret = () => secretP ||= (async () => {
  const s = await data().get('app/secret'); if (s) return s;
  const mine = randomBytes(48).toString('base64url'); const { modified } = await data().set('app/secret', mine, { onlyIfNew: true });
  return modified ? mine : data().get('app/secret');
})().catch(e => { secretP = null; throw e; });

// ---------- a person's record: { rev, sv, docs: { path: { r, d } }, gone: { path: rev } } ----------
export const EMPTY = { rev: 0, sv: 1, docs: {}, gone: {} };
const PATH = /^(bench\/(me|parts)|(ideas|projects)\/[\w-]{1,48}|pings\/[\w-]{1,96})$/;
export const LIMIT = { ideas: 400, bytes: 4_500_000 };
export function apply(st, ops, server = false) {
  st.rev++; const now = st.rev;
  for (const o of ops.slice(0, 200)) {
    if (!o || !PATH.test(o.path || '')) continue; const cur = st.docs[o.path];
    if (o.op === 'del') { if (cur) { delete st.docs[o.path]; st.gone[o.path] = now; } continue; }
    if (!o.data || typeof o.data !== 'object' || Array.isArray(o.data)) continue;
    if (!server) { delete o.data.work; if (o.op !== 'set' && /^(ideas|projects)\//.test(o.path)) for (const k of ['a', 'src', 'cover', 'thumb', 'thumbBy', 'thumbTry', 'picWork', 'page', 'ver', 'verName']) delete o.data[k]; }
    if (o.op === 'set') { if (!cur && o.path.startsWith('ideas/') && Object.keys(st.docs).filter(p => p.startsWith('ideas/')).length >= LIMIT.ideas) throw Object.assign(new Error('You have reached 400 saved ideas. Delete a few first.'), { status: 409 }); st.docs[o.path] = { r: now, d: o.data }; delete st.gone[o.path]; }
    else if (o.op === 'update') { if (!cur) continue; const d = { ...cur.d }; for (const [k, v] of Object.entries(o.data)) v === null ? delete d[k] : d[k] = v; st.docs[o.path] = { r: now, d }; }
  }
  if (JSON.stringify(st).length > LIMIT.bytes) throw Object.assign(new Error('Storage is full. Delete a few old ideas first.'), { status: 409 });
  return st;
}
export const since = (st, rev) => ({ rev: st.rev, docs: Object.fromEntries(Object.entries(st.docs).filter(([, v]) => v.r > rev).map(([p, v]) => [p, v.d])), gone: rev ? Object.entries(st.gone).filter(([, r]) => r > rev).map(([p]) => p) : [] });
export const patchIdea = (uid, id, patch) => change('state/' + uid, st => { if (!st.docs['ideas/' + id]) return undefined; return apply(st, [{ path: 'ideas/' + id, op: 'update', data: patch }], true); }, EMPTY);
