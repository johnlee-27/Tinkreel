// Accounts: email and password, a signed cookie, and a recovery code instead of reset emails.
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
import { change, firstSecret, secret } from './store.mjs';

const kdf = promisify(scrypt), DAYS = 60;
export const sha = s => createHash('sha256').update(s).digest('hex');
export const oops = (status, message, code) => Object.assign(new Error(message), { status, code });
export const eid = email => sha('rtb:' + String(email).trim().toLowerCase());
// Slow on purpose: trying a stolen list of passwords costs this much for every single guess.
const COST = { n: 15, p: 3 }, make = (pw, salt, { n = 14, p = 1 }) => kdf(String(pw), salt, 48, { N: 2 ** n, r: 8, p, maxmem: 128 * 2 ** n * 8 * 2 });
export async function hashIt(pw) { const salt = randomBytes(16).toString('hex'); return { salt, ...COST, hash: (await make(pw, salt, COST)).toString('hex') }; }
export async function matches(pw, rec) { if (!rec) { await make(pw, 'x'.repeat(32), COST); return false; } return timingSafeEqual(await make(pw, rec.salt, rec), Buffer.from(rec.hash, 'hex')); }
export const isOld = rec => !rec.n || rec.n < COST.n;
const ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const newRecovery = () => Array.from({ length: 4 }, () => Array.from(randomBytes(5), b => ALPHA[b % ALPHA.length]).join('')).join('-');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 60);
export const same = (a, b) => timingSafeEqual(Buffer.from(sha(String(a))), Buffer.from(sha(String(b))));

// The passwords people try first.
const COMMON = new Set('password passw0rd p@ssword p@ssw0rd qwerty qwertyui qwertyuiop asdfgh asdfghjk asdfghjkl zxcvbn zxcvbnm iloveyou admin administrator welcome letmein monkey dragon football cricket baseball superman batman spiderman princess sunshine india indian hindustan mumbai bombay krishna radhakrishna ganesh ganpati jaimatadi jaishreeram jaihind omsairam sairam shivshakti mahadev lakshmi abcdef abcdefg abcdefgh abcd1234 a1b2c3d4 1q2w3e4r 1qaz2wsx q1w2e3r4 student college school teacher vidyalankar tinkreel engineer engineering electronics arduino raspberry google facebook instagram whatsapp youtube samsung pokemon naruto master shadow michael rohit virat viratkohli kohli dhoni sachin tendulkar test testing tester hello helloworld secret changeme default computer internet'.split(' '));
export function weak(pw, ...own) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Use at least 8 characters for the password.'; const p = pw.toLowerCase(), core = p.replace(/^[\d\W_]+|[\d\W_]+$/g, ''), mine = own.flatMap(o => { const v = String(o || '').toLowerCase(); return [v, v.replace(/[\d\W_]+$/, ''), v.split(' ')[0]]; }).filter(o => o.length > 3);
  return new Set(p).size < 5 || (/^\d+$/.test(p) && p.length < 14) || COMMON.has(p) || (COMMON.has(core) && p.length - core.length < 7) || mine.some(o => o === p || o === core) ? 'That password is easy to guess. Three unrelated words in a row work well.' : '';
}

// A ticket is signed for one use only, so a link to a file or a job for the worker is never good as a login.
const keyFor = async use => use ? createHmac('sha256', await secret()).update('use:' + use).digest() : secret();
export async function sign(body, use = '') { const p = Buffer.from(JSON.stringify(body)).toString('base64url'); return p + '.' + createHmac('sha256', await keyFor(use)).update(p).digest('base64url'); }
export async function unsign(t, use = '') {
  const [p, m] = String(t || '').split('.'); if (!p || !m) return null;
  const want = createHmac('sha256', await keyFor(use)).update(p).digest(), got = Buffer.from(m, 'base64url');
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try { const b = JSON.parse(Buffer.from(p, 'base64url')); return b.exp > Date.now() ? b : null; } catch { return null; }
}
export const cookie = (v, days = DAYS) => `rtb=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}`;
export const session = (u, sv) => sign({ uid: u.id, e: u.eid, sv, own: !!u.owner, exp: Date.now() + DAYS * 864e5 });
export async function who(req) { const s = await unsign((/(?:^|;\s*)rtb=([^;]+)/.exec(req.headers.get('cookie') || '') || [])[1]); return s && typeof s.uid === 'string' && typeof s.e === 'string' && s.sv ? s : null; }

// ---------- guessing ----------
// A try is counted before the answer is looked at, so a hundred at the same moment get no further than one after another.
// Everything sits in 256 small records that empty themselves, and an address is only kept as a scrambled code.
const near = ip => { const a = String(ip || 'none'); return a.includes(':') ? a.split(':').slice(0, 4).join(':') : a; }, area = ip => near(ip).replace(/^(\d+\.\d+\.\d+)\.\d+$/, '$1');
const mix = async t => createHmac('sha256', await secret()).update('gate:' + t).digest('hex'), WAIT = 6e5;
async function take(what, max, sub = '', maxSub = 0, ms = WAIT) {
  const h = await mix(what), k = h.slice(2, 22), s = sub && (await mix(sub)).slice(0, 12); let over = false;
  await change('gate/' + h.slice(0, 2), v => {
    const now = Date.now(); for (const x of Object.keys(v)) if (v[x].t < now) delete v[x]; const e = v[k] || { n: 0, t: now + ms, by: {} }; over = e.n >= max || (s && (e.by[s] || 0) >= maxSub); if (over) return undefined;
    e.n++; if (s) e.by[s] = (e.by[s] || 0) + 1; v[k] = e; return v;
  }, {}); return !over;
}
async function give(what, sub = '') {
  const h = await mix(what), k = h.slice(2, 22), s = sub && (await mix(sub)).slice(0, 12);
  await change('gate/' + h.slice(0, 2), v => { const e = v[k]; if (!e) return undefined; if (s) { e.n -= e.by[s] || 0; delete e.by[s]; } else e.n--; if (e.n <= 0) delete v[k]; return v; }, {}).catch(() => {});
}
const busy = () => oops(429, 'Too many tries. Wait ten minutes, then try again.');
// Eight wrong tries from one place, neighbouring addresses included, lock that place out of that account, forty from everywhere lock the account, for ten minutes.
export async function guard(key, ip, work) {
  const at = near(ip), by = area(ip), [a, b] = await Promise.all([take('who ' + key, 40, by, 8), take('ip ' + at, 60)]); if (!a || !b) throw busy();
  const ok = await work(); if (ok) await Promise.all([give('who ' + key, by), give('ip ' + at)]); return ok;
}
export async function invited(ip, work) { const at = 'link ' + near(ip); if (!await take(at, 30)) throw busy(); const ok = work(); if (ok) await give(at); return ok; }

// Keys the owner adds in Settings are encrypted before they are stored, and never sent back to a browser.
const boxKey = s => createHash('sha256').update('box:' + s).digest();
export async function seal(text) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', boxKey(await secret()), iv), d = Buffer.concat([c.update(text, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64'); }
export async function unseal(b) {
  const r = Buffer.from(b, 'base64'), open = s => { const d = createDecipheriv('aes-256-gcm', boxKey(s), r.subarray(0, 12)); d.setAuthTag(r.subarray(12, 28)); return Buffer.concat([d.update(r.subarray(28)), d.final()]).toString('utf8'); };
  try { return open(await secret()); } catch (e) { const old = await firstSecret(); if (!old) throw e; return open(old); }
}
