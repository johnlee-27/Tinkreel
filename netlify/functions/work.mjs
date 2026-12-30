// Background worker: up to fifteen minutes per job. Only this site's own server can start it.
import { unsign } from '../lib/auth.mjs';
import { evening } from '../lib/alerts.mjs';
import { nightly } from '../lib/backup.mjs';
import { pack, read, thumb } from '../lib/jobs.mjs';
import { freshen } from '../lib/social.mjs';
export default async req => {
  const j = await unsign(req.headers.get('x-work'), 'work'); if (!j || !j.job) return;
  if (j.job === 'read' && await read(j.uid, j.id, new URL(req.url).origin.replace(/^http:\/\/(?!localhost|127)/, 'https://'), j.plan) && j.plan) await pack(j.uid, j.id, ['wiring', 'code', 'steps', 'model'], 'make', true);
  if (j.job === 'thumbs') { await new Promise(r => setTimeout(r, (j.wait || 0) * 1000)); const got = []; for (const id of j.ids) got.push(await thumb(j.uid, id, j.again)); console.log('pictures', got.join(' ')); }
  if (j.job === 'copies') { await nightly(); await freshen(); }
  if (j.job === 'pages') await freshen();
  if (j.job === 'evening') await evening();
  if (j.job === 'pack') await pack(j.uid, j.id, j.want, j.how, j.flow);
};
export const config = { path: '/hooks/work', background: true };
