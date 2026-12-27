// Runs once after each release: projects saved before pictures existed get theirs without anyone waiting for it.
import { sign } from '../lib/auth.mjs';
import { data, readJSON } from '../lib/store.mjs';
export default async () => {
  const base = process.env.URL; if (!base) return; const { blobs } = await data().list({ prefix: 'state/' });
  for (const { key } of blobs.slice(0, 20)) {
    const uid = key.slice(6), st = await readJSON(key), ids = Object.entries((st && st.docs) || {}).filter(([p, v]) => !v.d.thumb && (v.d.thumbTry || 0) < 1 && (p.startsWith('ideas/') ? v.d.a && !v.d.work : p.startsWith('projects/') && !v.d.idea)).map(([p]) => p.split('/')[1]).slice(0, 8);
    if (ids.length) { const r = await fetch(new URL('/hooks/work', base), { method: 'POST', headers: { 'x-work': await sign({ job: 'thumbs', uid, ids, wait: 30, exp: Date.now() + 6e5 }, 'work') } }); console.log('pictures asked for', ids.length, r.status); }
  }
};
