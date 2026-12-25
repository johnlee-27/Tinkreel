// Accounts: email and password, a signed cookie, and a recovery code instead of reset emails.
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
import { change, readJSON, secret } from './store.mjs';

const kdf = promisify(scrypt), DAYS = 60;
export const sha = s => createHash('sha256').update(s).digest('hex');
export const oops = (status, message, code) => Object.assign(new Error(message), { status, code });
export const eid = email => sha('rtb:' + String(email).trim().toLowerCase());
export async function hashIt(pw) { const salt = randomBytes(16).toString('hex'); return { salt, hash: (await kdf(String(pw), salt, 48)).toString('hex') }; }
export async function matches(pw, rec) { if (!rec) { await kdf(String(pw), 'x'.repeat(32), 48); return false; } return timingSafeEqual(await kdf(String(pw), rec.salt, 48), Buffer.from(rec.hash, 'hex')); }
const ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const newRecovery = () => Array.from({ length: 4 }, () => Array.from(randomBytes(5), b => ALPHA[b % ALPHA.length]).join('')).join('-');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function sign(body) { const p = Buffer.from(JSON.stringify(body)).toString('base64url'); return p + '.' + createHmac('sha256', await secret()).update(p).digest('base64url'); }
export async function unsign(t) {
  const [p, m] = String(t || '').split('.'); if (!p || !m) return null;
  const want = createHmac('sha256', await secret()).update(p).digest(), got = Buffer.from(m, 'base64url');
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try { const b = JSON.parse(Buffer.from(p, 'base64url')); return b.exp > Date.now() ? b : null; } catch { return null; }
}
export const cookie = (v, days = DAYS) => `rtb=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}`;
export const session = (u, sv) => sign({ uid: u.id, e: u.eid, sv, own: !!u.owner, exp: Date.now() + DAYS * 864e5 });
export const who = req => unsign((/(?:^|;\s*)rtb=([^;]+)/.exec(req.headers.get('cookie') || '') || [])[1]);

// Slow down guessing: eight wrong tries lock that email for ten minutes.
export async function guard(key, work) {
  const k = 'try/' + key, t = await readJSON(k); if (t && t.until > Date.now()) throw oops(429, 'Too many tries. Wait ten minutes, then try again.');
  const ok = await work();
  if (!ok) await change(k, v => { const n = v.at > Date.now() - 6e5 ? (v.n || 0) + 1 : 1; return { n, at: Date.now(), until: n >= 8 ? Date.now() + 6e5 : 0 }; });
  else if (t) await change(k, () => ({ n: 0 }));
  return ok;
}

// Keys the owner adds in Settings are encrypted before they are stored, and never sent back to a browser.
const boxKey = async () => createHash('sha256').update('box:' + await secret()).digest();
export async function seal(text) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', await boxKey(), iv), d = Buffer.concat([c.update(text, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64'); }
export async function unseal(b) { const r = Buffer.from(b, 'base64'), d = createDecipheriv('aes-256-gcm', await boxKey(), r.subarray(0, 12)); d.setAuthTag(r.subarray(12, 28)); return Buffer.concat([d.update(r.subarray(28)), d.final()]).toString('utf8'); }
