// Runs once after each release: projects saved before pictures existed get theirs, and profiles follow the newest rules, without anyone waiting for it.
import { sign } from '../lib/auth.mjs';
import { data, readJSON } from '../lib/store.mjs';
export default async () => {
  const base = process.env.URL; if (!base) return; const ask = async body => (await fetch(new URL('/hooks/work', base), { method: 'POST', headers: { 'x-work': await sign({ ...body, exp: Date.now() + 6e5 }, 'work') } })).status; console.log('pages asked for', await ask({ job: 'pages' }));
  const { blobs } = await data().list({ prefix: 'state/' });
  for (const { key } of blobs.slice(0, 20)) {
    const uid = key.slice(6), st = await readJSON(key), ids = Object.entries((st && st.docs) || {}).filter(([p, v]) => !v.d.thumb && (v.d.thumbTry || 0) < 1 && (p.startsWith('ideas/') ? v.d.a && !v.d.work : p.startsWith('projects/') && !v.d.idea)).map(([p]) => p.split('/')[1]).slice(0, 8);
    if (ids.length) console.log('pictures asked for', ids.length, await ask({ job: 'thumbs', uid, ids, wait: 30 }));
  }
};
