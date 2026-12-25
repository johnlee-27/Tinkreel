// Runs the whole site on this machine with storage in memory. AI answers come from test/answers.mjs unless REAL=1.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { useFake } from '../netlify/lib/store.mjs'; import { useFakeAI } from '../netlify/lib/ai.mjs'; import { sha } from '../netlify/lib/auth.mjs'; import { answer } from './answers.mjs';
const root = join(fileURLToPath(import.meta.url), '../../public'), mem = new Map(), clone = v => v === undefined ? v : structuredClone(v); let tag = 0;
const mk = n => { const K = k => n + '|' + k, read = async (v, t) => t === 'json' ? JSON.parse(v) : t === 'stream' ? (v instanceof Blob ? v : new Blob([v])).stream() : t === 'arrayBuffer' ? (v instanceof Blob ? v.arrayBuffer() : new TextEncoder().encode(v).buffer) : v; const put = (k, v, o = {}) => { const c = mem.get(K(k)); if (o.onlyIfNew && c) return { modified: false }; if (o.onlyIfMatch && (!c || c.etag !== o.onlyIfMatch)) return { modified: false }; const etag = 'e' + ++tag; mem.set(K(k), { v, etag, metadata: clone(o.metadata) || {} }); return { modified: true, etag }; };
  return { get: async (k, o = {}) => { const c = mem.get(K(k)); return c ? read(c.v, o.type) : null; }, getWithMetadata: async (k, o = {}) => { const c = mem.get(K(k)); return c ? { data: await read(c.v, o.type), etag: c.etag, metadata: c.metadata } : null; }, set: async (k, v, o) => put(k, v, o), setJSON: async (k, v, o) => put(k, JSON.stringify(v), o), delete: async k => { mem.delete(K(k)); }, list: async ({ prefix = '' } = {}) => ({ blobs: [...mem.keys()].filter(k => k.startsWith(K(prefix))).map(k => ({ key: k.slice(n.length + 1) })) }) }; };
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
      const a = await (path.startsWith('/clip/') ? clip : api)(req); r.writeHead(a.status, Object.fromEntries(a.headers)); if (a.body) for await (const c of a.body) r.write(c); return r.end();
    }
    if (path === '/test/released') { process.env.URL = `http://${q.headers.host}`; await (await import('../netlify/functions/deploy-succeeded.mjs')).default(); return r.end('ok'); }
    if (path === '/test/bare') { for (const [k, c] of mem) if (k.startsWith('bench|state/')) { const v = JSON.parse(c.v); for (const d of Object.values(v.docs)) { delete d.d.thumb; delete d.d.thumbTry; } mem.set(k, { ...c, v: JSON.stringify(v), etag: 'e' + ++tag }); } return r.end('ok'); }
    if (path === '/test/pack') { const id = JSON.parse([...mem].find(([k]) => k === 'bench|app/seed')[1].v).id, d = JSON.parse(await readFile(process.argv[2], 'utf8')); await mk('bench').setJSON(`pack/${id}/imy1urlnxr35mi`, d.pack); return r.end('ok'); }
    const f = path === '/' ? '/index.html' : path, b = await readFile(join(root, f)); r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'content-security-policy': csp }); r.end(b);
  } catch (e) { r.writeHead(e.code === 'ENOENT' ? 404 : 500); r.end(String(e.message)); if (e.code !== 'ENOENT') console.log(e); }
});
srv.listen(+process.env.PORT || 8787, '127.0.0.1', () => console.log('up'));
