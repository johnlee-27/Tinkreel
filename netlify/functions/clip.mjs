// Hands one stored video or picture to the AI service while it is being read. The address is signed and stops working after ten minutes.
import { unsign } from '../lib/auth.mjs';
import { files } from '../lib/store.mjs';
export default async req => {
  const t = new URL(req.url).pathname.split('/').pop().replace(/\.\w+$/, ''), j = await unsign(t, 'clip'), no = () => new Response('Not found', { status: 404 }); if (!j || !/^tmp\/[\w-]+$/.test(j.clip) || !/^(image|video)\/[\w.+-]+$/.test(j.type)) return no();
  const f = await files().getWithMetadata(j.clip, { type: 'stream' }); if (!f) return no();
  return new Response(req.method === 'HEAD' ? null : f.data, { headers: { 'content-type': j.type, 'content-length': String(j.size), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
};
export const config = { path: '/clip/*', method: ['GET', 'HEAD'] };
