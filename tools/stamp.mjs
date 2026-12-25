// Before every release: give the offline copy a new version, so phones pick up the changes.
import { createHash } from 'node:crypto'; import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const root = new URL('../public/', import.meta.url).pathname, h = createHash('sha256'); const walk = d => readdirSync(d).sort().flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(root)) if (!f.endsWith('/sw.js')) h.update(readFileSync(f)); const v = h.digest('hex').slice(0, 10), p = root + 'sw.js'; writeFileSync(p, readFileSync(p, 'utf8').replace(/const V = '[^']*'/, `const V = '${v}'`)); console.log('version', v);
