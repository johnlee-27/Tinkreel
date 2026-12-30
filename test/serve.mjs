// Runs the whole site on this machine with storage in memory. AI answers come from test/answers.mjs unless REAL=1.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto'; import { EMPTY, apply, change, useFake, writeJSON } from '../netlify/lib/store.mjs'; import { useFakeAI } from '../netlify/lib/ai.mjs'; import { sha } from '../netlify/lib/auth.mjs'; import { answer } from './answers.mjs';
import { bump, mem, mk } from './mem.mjs';
const root = join(fileURLToPath(import.meta.url), '../../public');
// Alerts never leave this machine: they are only counted here.
const rang = [], web = globalThis.fetch; globalThis.fetch = (u, o) => String(u).startsWith('https://fcm.googleapis.com/') ? (rang.push(String(u)), Promise.resolve(new Response(null, { status: 201 }))) : web(u, o);
useFake(mk); if (!process.env.REAL) useFakeAI(answer);
const src = (await readFile(new URL('../netlify/functions/api.mjs', import.meta.url), 'utf8')).replace(/const SETUP = '[^']*'/, `const SETUP = '${sha('test-code')}'`); const { writeFile, rm } = await import('node:fs/promises'); const tmp = new URL('../netlify/functions/_api.test.mjs', import.meta.url); await writeFile(tmp, src); const api = (await import(tmp)).default; await rm(tmp); const worker = (await import('../netlify/functions/work.mjs')).default;
const clip = (await import('../netlify/functions/clip.mjs')).default; const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const csp = /Content-Security-Policy = "([^"]+)"/.exec(await readFile(new URL('../netlify.toml', import.meta.url), 'utf8'))[1];
process.env.FFMPEG = new URL('../netlify/bin/ffmpeg', import.meta.url).pathname;
const srv = http.createServer(async (q, r) => {
  const url = `http://${q.headers.host}${q.url}`, path = new URL(url).pathname;
  try {
    if (path.startsWith('/api/') || path === '/hooks/work' || path.startsWith('/clip/')) {
      const body = []; for await (const c of q) body.push(c); const req = new Request(url, { method: q.method, headers: q.headers, ...(q.method === 'POST' ? { body: Buffer.concat(body) } : {}) });
      if (path === '/hooks/work') { worker(req).catch(e => console.log('worker', e)); r.writeHead(202); return r.end(); }
      const a = await (path.startsWith('/clip/') ? clip : api)(req, { ip: q.headers['x-test-ip'] || '127.0.0.1' }); r.writeHead(a.status, Object.fromEntries(a.headers)); if (a.body) for await (const c of a.body) r.write(c); return r.end();
    }
    if (path === '/test/released') { process.env.URL = `http://${q.headers.host}`; await (await import('../netlify/functions/deploy-succeeded.mjs')).default(); return r.end('ok'); }
    if (path === '/test/rang') return r.end(JSON.stringify(rang)); if (path === '/test/evening') return r.end(String(await (await import('../netlify/lib/alerts.mjs')).evening()));
    if (path === '/test/bare') { for (const [k, c] of mem) if (k.startsWith('bench|state/')) { const v = JSON.parse(c.v); for (const d of Object.values(v.docs)) { delete d.d.thumb; delete d.d.thumbTry; } mem.set(k, { ...c, v: JSON.stringify(v), etag: bump() }); } return r.end('ok'); }
    // Puts projects straight into storage: into the first account before it exists, or into somebody's by name.
    if (path === '/test/seed' || path === '/test/plant') {
      const body = []; for await (const c of q) body.push(c); const b = JSON.parse(Buffer.concat(body)); let id; if (path === '/test/seed') { id = randomUUID(); await writeJSON('app/seed', { id }); } else id = [...mem].filter(([k]) => k.startsWith('bench|user/')).map(([, c]) => JSON.parse(c.v)).find(u => u.name === b.name).id;
      await change('state/' + id, v => apply(v, Object.entries(b.docs).map(([p, d]) => ({ path: p, op: 'set', data: d })), true), EMPTY); return r.end('{"ok":true}');
    }
    if (path === '/test/pack') { const id = JSON.parse([...mem].find(([k]) => k === 'bench|app/seed')[1].v).id, d = JSON.parse(await readFile(process.argv[2], 'utf8')); await mk('bench').setJSON(`pack/${id}/imy1urlnxr35mi`, d.pack); return r.end('ok'); }
    const f = path === '/' ? '/index.html' : path, b = await readFile(join(root, f)); r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'content-security-policy': csp }); r.end(b);
  } catch (e) { r.writeHead(e.code === 'ENOENT' ? 404 : 500); r.end(String(e.message)); if (e.code !== 'ENOENT') console.log(e); }
});
srv.listen(+process.env.PORT || 8787, '127.0.0.1', () => console.log('up'));
