// A copy of everybody's projects and plans, made every night and kept apart from the real ones. The last five that differ stay.
import { gunzipSync, gzipSync } from 'node:zlib';
import { EMPTY, change, data, readJSON, vault, writeJSON } from './store.mjs';
const KEEP = 5, keysOf = async uid => (await vault().list({ prefix: uid + '/' })).blobs.map(b => b.key).sort(), when = k => +k.split('/')[1].split('-')[0];
async function one(uid) {
  const st = await readJSON('state/' + uid); if (!st || !st.rev) return 0; const had = await keysOf(uid); if (had.length && had.at(-1).endsWith('-' + st.rev)) return 0;
  const packs = {}; for (const p of Object.keys(st.docs)) if (p.startsWith('ideas/')) { const v = await readJSON(`pack/${uid}/${p.slice(6)}`); if (v) packs[p.slice(6)] = v; }
  const docs = Object.fromEntries(Object.entries(st.docs).filter(([p]) => !p.startsWith('pings/')).map(([p, v]) => [p, v.d])); await vault().set(`${uid}/${Date.now()}-${st.rev}`, new Blob([gzipSync(JSON.stringify({ docs, packs }))]));
  await Promise.all(had.slice(0, Math.max(0, had.length + 1 - KEEP)).map(k => vault().delete(k))); return 1;
}
export async function nightly() { const { blobs } = await data().list({ prefix: 'state/' }); let n = 0; for (let i = 0; i < blobs.length; i += 5) n += (await Promise.all(blobs.slice(i, i + 5).map(b => one(b.key.slice(6)).catch(e => (console.log('copy', e.message), 0))))).reduce((a, b) => a + b, 0); console.log('copies made', n); return n; }
export async function last(uid) { const k = (await keysOf(uid)).at(-1); return k ? when(k) : 0; }
// Puts the projects back as they were in the last copy. Updates and the account itself stay as they are.
export async function goBack(uid) {
  const k = (await keysOf(uid)).at(-1); if (!k) return null; const v = JSON.parse(gunzipSync(Buffer.from(await vault().get(k, { type: 'arrayBuffer' }))));
  for (const [id, p] of Object.entries(v.packs)) await writeJSON(`pack/${uid}/${id}`, p);
  return change('state/' + uid, st => { const r = st.rev + 1, docs = {}, gone = { ...st.gone }; for (const [p, d] of Object.entries(st.docs)) if (p.startsWith('pings/')) docs[p] = d; else if (!v.docs[p]) gone[p] = r; for (const [p, d] of Object.entries(v.docs)) { docs[p] = { r, d: { ...d, ...(d.work ? { work: undefined } : {}) } }; delete gone[p]; } return { ...st, rev: r, docs, gone }; }, EMPTY);
}
export const wipeCopies = async uid => { await Promise.all((await keysOf(uid)).map(k => vault().delete(k))); };
