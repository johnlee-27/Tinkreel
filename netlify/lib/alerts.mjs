// Who gets an alert, and when: 7, 3 and 1 day before a project is due, and when someone asks to join a team or answers. Nothing else.
import { change, data, readJSON, writeJSON } from './store.mjs';
import { oops, sha } from './auth.mjs';
import { address, send } from './push.mjs';

const MOST = 6, DAYS = [7, 3, 1], arr = v => Array.isArray(v) ? v : [], rec = uid => 'push/' + uid, spot = e => 'pushat/' + sha(e), cut = (s, n) => { const t = String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const day = t => new Date(t + 198e5).toISOString().slice(0, 10); // the date in India

// ---------- the devices ----------
// One entry for each device, tied to the login it was made in. Changing the password or being switched off ends it, like the login itself.
export async function turnOn(uid, sv, sub) {
  const to = address(sub || {}); if (!to) throw oops(400, 'Alerts don\'t work in this browser yet. Try Chrome, Edge, Firefox or Safari.');
  const was = await readJSON(spot(to.e)); if (!was || was.uid !== uid) await writeJSON(spot(to.e), { uid }); if (was && was.uid !== uid) await turnOff(was.uid, to.e); let old = [];
  await change(rec(uid), v => { const d = arr(v.devs), same = d.find(x => x.e === to.e); if (same && same.p === to.p && same.a === to.a && same.sv === sv) { old = []; return undefined; } const next = [...d.filter(x => x.e !== to.e), { ...to, sv, at: Date.now() }]; old = next.slice(0, -MOST); return { ...v, devs: next.slice(-MOST) }; }, {}); await Promise.all(old.map(x => data().delete(spot(x.e))));
}
export async function turnOff(uid, e) { e = String(e || '').slice(0, 1200); let had = false; await change(rec(uid), v => { had = arr(v.devs).some(x => x.e === e); return had ? { ...v, devs: v.devs.filter(x => x.e !== e) } : undefined; }, {}); const at = await readJSON(spot(e)); if (at && at.uid === uid) await data().delete(spot(e)); return had; }
export async function forgetAll(uid) { const v = await readJSON(rec(uid)); if (!v) return; await Promise.all(arr(v.devs).map(x => data().delete(spot(x.e)))); await data().delete(rec(uid)); }

// To every device of one person. An address that is gone, or belongs to an ended login or to somebody else by now, is taken out.
export async function buzz(uid, msg, { st, only, ...opt } = {}) {
  const v = await readJSON(rec(uid)), devs = arr(v && v.devs).filter(d => !only || d.e === only); if (!devs.length) return 0; st ||= await readJSON('state/' + uid);
  const got = await Promise.all(devs.map(async d => { const at = st && d.sv === st.sv && await readJSON(spot(d.e)), r = at && at.uid === uid ? await send(d, msg, opt) : 'gone'; if (r === 'gone') await turnOff(uid, d.e); return r === 'sent'; })); return got.filter(Boolean).length;
}
// Written down before it is sent, so the same alert can't go out twice, even if two runs overlap.
async function first(uid, key) { let mine = false; await change(rec(uid), v => { if (!arr(v.devs).length || (v.sent || {})[key]) { mine = false; return undefined; } mine = true; const now = Date.now(); return { ...v, sent: { ...Object.fromEntries(Object.entries(v.sent || {}).filter(([, t]) => now - t < 2592e6).slice(-400)), [key]: now } }; }, {}); return mine; }

// ---------- a team ----------
// The lock screen shows this to anyone who looks, so it has the project's name and never a person's.
const SAYS = { ask: 'Someone wants to join your team', yes: 'You are in the team', no: 'Your request was answered', join: 'Someone joined your team', pass: 'Your invite was answered' };
export async function teamwork(what, by, post, tell) { if (!Object.hasOwn(SAYS, what)) return; for (const t of tell) if (await first(t.to, `${what} ${post.id} ${sha(by).slice(0, 12)} ${day(Date.now())}`)) await buzz(t.to, { t: SAYS[what], b: cut(post.title, 70), u: '#post-' + post.id, g: 'team-' + post.id }, { ttl: 172800 }); }

// ---------- every evening at six ----------
const pct = i => { const p = i.prog || {}; return +p.of > 0 ? Math.min(100, Math.max(0, Math.round(+p.mins / +p.of * 100) || 0)) : 0; };
async function one(uid, now) {
  const v = await readJSON(rec(uid)); if (!v || !arr(v.devs).length) return 0; const st = await readJSON('state/' + uid); if (!st || !st.docs) { await forgetAll(uid); return 0; } const today = Date.parse(day(now)); let n = 0;
  for (const [k, { d }] of Object.entries(st.docs)) {
    if (!k.startsWith('ideas/') || !d || d.status !== 'building' || !d.a || !/^\d{4}-\d\d-\d\d$/.test(d.deadline || '')) continue; const left = Math.round((Date.parse(d.deadline) - today) / 864e5), id = k.slice(6); if (!DAYS.includes(left) || n >= 5) continue;
    if (await first(uid, `due ${id} ${d.deadline} ${left}`)) n += +!!await buzz(uid, { t: cut(d.a.title, 60) || 'A project is due', b: `Due ${left === 1 ? 'tomorrow' : `in ${left} days`}. ${pct(d)}% done.`, u: '#idea-' + id, g: 'due-' + id }, { st, ttl: 21600 });
  } return n;
}
export async function evening(now = Date.now()) { const { blobs } = await data().list({ prefix: 'push/' }); let n = 0; for (let i = 0; i < blobs.length; i += 8) n += (await Promise.all(blobs.slice(i, i + 8).map(b => one(b.key.slice(5), now).catch(e => (console.log('evening', e.message), 0))))).reduce((a, b) => a + b, 0); console.log('deadline alerts', n); return n; }
