// Sends an alert to a phone or a laptop through the push service of its own browser, sealed so that only that browser can read it.
// It follows the open standard (RFC 8030, 8188, 8291 and 8292). Nothing has to be set up: the site makes its own pair of keys the first time.
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';
import { data, readJSON } from './store.mjs';
import { seal, unseal } from './auth.mjs';

const b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(String(s || ''), 'base64url'), CURVE = 'prime256v1';
// The address to send to comes from someone's browser, so anything could be in it. Only the push services of Google, Mozilla, Apple and
// Microsoft are ever called, over https and without following them anywhere else.
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|([a-z0-9-]+\.){1,3}notify\.windows\.com)$/;
export function address(sub) {
  try {
    if (typeof sub.endpoint !== 'string' || sub.endpoint.length > 1200) return null; const u = new URL(sub.endpoint); if (u.protocol !== 'https:' || u.port || u.username || u.password || u.hash || !HOSTS.test(u.hostname) || (u.pathname + u.search).length < 8) return null;
    const p = un(sub.keys.p256dh), a = un(sub.keys.auth); if (p.length !== 65 || p[0] !== 4 || a.length !== 16) return null; const t = createECDH(CURVE); t.generateKeys(); t.computeSecret(p); return { e: u.href, p: b64(p), a: b64(a) };
  } catch { return null; }
}

let keysP = null;
export const keys = () => keysP ||= (async () => {
  const open = async k => ({ pub: k.pub, key: await unseal(k.key) }), had = await readJSON('app/push'); if (had) return open(had);
  const d = createECDH(CURVE); d.generateKeys(); const priv = Buffer.alloc(32); d.getPrivateKey().copy(priv, 32 - d.getPrivateKey().length);
  const mine = { pub: b64(d.getPublicKey()), key: await seal(b64(priv)) }, { modified } = await data().setJSON('app/push', mine, { onlyIfNew: true }); return open(modified ? mine : await readJSON('app/push'));
})().catch(e => { keysP = null; throw e; });
export const forgetKeys = () => { keysP = null; };

// Says who is sending: a short pass for that one push service, good for twelve hours.
export async function pass(to, k) {
  const pub = un(k.pub), key = createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)), d: k.key }, format: 'jwk' });
  const t = `${b64('{"typ":"JWT","alg":"ES256"}')}.${b64(JSON.stringify({ aud: new URL(to).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: process.env.URL && process.env.URL.startsWith('https:') ? process.env.URL : 'https://tinkreel.netlify.app' }))}`;
  return `vapid t=${t}.${b64(sign('sha256', Buffer.from(t), { key, dsaEncoding: 'ieee-p1363' }))}, k=${k.pub}`;
}
export function lock(text, to, fixed = {}) {
  const d = createECDH(CURVE); if (fixed.key) d.setPrivateKey(un(fixed.key)); else d.generateKeys(); const me = d.getPublicKey(), you = un(to.p), salt = fixed.salt ? un(fixed.salt) : randomBytes(16), h = (k, s, i, n) => Buffer.from(hkdfSync('sha256', k, s, i, n));
  const ikm = h(d.computeSecret(you), un(to.a), Buffer.concat([Buffer.from('WebPush: info\0'), you, me]), 32), c = createCipheriv('aes-128-gcm', h(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), h(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const head = Buffer.alloc(21); salt.copy(head); head.writeUInt32BE(4096, 16); head[20] = me.length; return Buffer.concat([head, me, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}

// 'sent', 'gone' when that browser no longer wants it, or 'failed'. One more try when the service was only busy.
export async function send(dev, msg, { ttl = 86400, topic = '' } = {}) {
  const to = address({ endpoint: dev.e, keys: { p256dh: dev.p, auth: dev.a } }); if (!to) return 'gone'; const k = await keys(); let st = 0;
  for (let i = 0; i < 2; i++) {
    try { const r = await fetch(to.e, { method: 'POST', redirect: 'manual', headers: { authorization: await pass(to.e, k), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency: 'normal', ...(topic ? { topic } : {}) }, body: lock(JSON.stringify(msg), to), signal: AbortSignal.timeout(8000) }); st = r.status; if (r.body) r.body.cancel().catch(() => {}); } catch { st = 0; }
    if (st && st !== 429 && st < 500) break; if (!i) await new Promise(r => setTimeout(r, 1200));
  }
  if (st < 200 || st > 299) console.log('alert', new URL(to.e).hostname, st); return st >= 200 && st < 300 ? 'sent' : [403, 404, 410].includes(st) ? 'gone' : 'failed';
}
