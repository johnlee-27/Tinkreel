// What can happen to a post, and who may see what. No storage and no network in here, so the same rules
// run on the server, in the draft and in the tests.
import '../../public/js/levels.js';
export const { ROLES } = globalThis.Levels;
export const MAX = { open: 5, team: 10, invs: 20, reqs: 60, asks: 60, msgs: 200, tasks: 50 };
const arr = v => Array.isArray(v) ? v : [], no = (m, status = 400) => { throw Object.assign(new Error(m), { status }); }, rid = () => Math.random().toString(36).slice(2, 10);
export const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
// Anyone can read a post, so contact details don't belong in one.
const PRIVATE = /[^\s@]+@[^\s@]+\.[a-z]{2,}|(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)|\+\d[\d\s-]{8,}\d|wa\.me|t\.me\/|chat\.whatsapp|discord\.gg/i;
export const open = (v, n) => { const t = clean(v, n); if (PRIVATE.test(t)) no('Leave out phone numbers, emails and chat links here, because everyone can read this. Teammates see your contact once you accept them.'); return t; };
const first = n => String(n || 'Someone').split(/\s+/)[0], left = r => Math.max(0, r.n - r.got.length), who = m => ({ uid: m.uid, name: clean(m.name, 30) || 'Someone', branch: clean(m.branch, 8), sem: Math.min(8, Math.max(1, +m.sem || 1)), ...(m.look ? { look: { hue: Math.min(4, Math.max(0, +m.look.hue || 0)), face: Math.min(2, Math.max(0, +m.look.face || 0)) } } : {}) });
const roles = (l, was = []) => { const out = []; for (const r of arr(l).slice(0, 6)) { const k = r && typeof r.k === 'string' && Object.hasOwn(ROLES, r.k) ? r.k : '', old = was.find(x => x.k === k), got = old ? old.got : []; if (k && !out.some(x => x.k === k)) out.push({ k, n: Math.max(got.length, Math.min(5, Math.max(1, Math.round(+r.n) || 1))), got }); } for (const x of was) if (x.got.length && !out.some(o => o.k === x.k)) out.push({ ...x, n: x.got.length }); return out; };
// Everyone here is on one campus, so a place is only worth saying when the project goes to a competition or an exhibition.
export const WHY = { fun: 'For fun', class: 'Subject project', event: 'Competition or exhibition' };
const DAY = /^\d{4}-\d\d-\d\d$/, today = now => new Date(now + 198e5).toISOString().slice(0, 10);
export const over = (p, now) => !!(p.ev && p.ev.date && p.ev.date < today(now));
function event(v, now, was) {
  const e = v || {}, k = Object.hasOwn(WHY, e.k) ? e.k : 'fun', date = DAY.test(e.date || '') && !isNaN(new Date(e.date)) ? e.date : ''; if (k === 'fun') return { k };
  if (date && date < today(now) && !(was && was.date === date)) no('That date has already passed.'); if (k === 'class') return { k, name: open(e.name, 60), ...(date ? { date } : {}) };
  const name = open(e.name, 60), place = open(e.place, 60); if (name.length < 3) no('Write the name of the competition or exhibition.'); return { k, name, place, ...(date ? { date } : {}) };
}
const words = (b, now, was) => ({ text: open(b.text, 700), ev: event(b.ev, now, was), copy: b.copy !== false });

export function make(id, me, proj, b, now) {
  const kind = b.kind === 'built' ? 'built' : 'team', R = kind === 'team' ? roles(b.roles) : [], w = words(b, now); if (kind === 'team' && !R.length) no('Choose at least one role you need.'); if (w.text.length < 12) no(kind === 'team' ? 'Write a line or two about what you want to build together.' : 'Write a line or two about how it went.');
  return { id, kind, by: who(me), at: now, upd: now, title: clean(proj.title, 90), line: clean(proj.line, 160), area: clean(proj.area, 40), level: Math.min(10, Math.max(1, +proj.level || 1)), pic: proj.pic || 0, plan: !!proj.plan, ...w, roles: R, open: kind === 'team', reqs: [], invs: [], team: [], asks: [], tasks: arr(proj.steps).slice(0, 20).map(t => ({ id: rid(), t: clean(t, 90), who: '', done: 0 })).filter(t => t.t), msgs: [], reports: [] };
}
export const inTeam = (p, uid) => p.by.uid === uid || p.team.some(m => m.uid === uid);
// Every change goes through here. It gives back the changed post and the notes to send to other people.
export function act(post, me, b, now) {
  const p = structuredClone(post), I = who(me), mine = p.by.uid === I.uid, team = inTeam(p, I.uid), out = [], tell = (to, id, title, text) => to !== I.uid && out.push({ to, id: `${id}-${p.id}`, title, text }), boss = () => mine || no('Only the person who posted this can do that.', 403), crew = () => team || no('Only the team can do that.', 403), all = [p.by.uid, ...p.team.map(m => m.uid)];
  if (p.hidden && !team && !me.owner) no('That post is not here any more.', 404); p.upd = now; p.invs ||= [];
  const seat = k => { const r = p.roles.find(x => x.k === k); return r && left(r) && p.team.length < MAX.team ? r : null; }, enter = (m, r) => { r.got.push(m.uid); p.team.push({ ...who(m), role: r.k, at: now }); p.invs = p.invs.filter(x => x.uid !== m.uid); if (p.roles.every(x => !left(x))) p.open = false; };
  const DO = {
    ask() {
      if (team) no('You are already in this team.'); if (p.invs.some(x => x.uid === I.uid)) return DO.join(); if (p.kind !== 'team' || !p.open) no('This team is full.', 409); if (over(p, now)) no('The date for this one has passed.', 409); if (p.reqs.some(r => r.uid === I.uid && r.st === 'new')) no('You have already asked. They will answer soon.', 409); if (p.reqs.filter(r => r.st === 'new').length >= MAX.reqs) no('Too many people are waiting already.', 409);
      const r = p.roles.find(x => x.k === b.role); if (!r || !left(r)) no('That place is taken. Pick another one.', 409); p.reqs = p.reqs.filter(x => x.uid !== I.uid); p.reqs.push({ id: rid(), ...I, role: r.k, lv: Math.min(5, Math.max(0, Math.round(+b.lv) || 0)), note: open(b.note, 300), at: now, st: 'new' }); tell(p.by.uid, 'ask', `${first(I.name)} wants to join`, `${ROLES[r.k]} for ${p.title}.`);
    },
    cancel() { p.reqs = p.reqs.filter(r => r.uid !== I.uid || r.st === 'yes'); },
    yes() {
      boss(); const q = p.reqs.find(r => r.id === b.req && r.st === 'new'); if (!q) no('That request is not here any more.', 404); const r = seat(q.role); if (!r) no('That place is already taken. Add another place first.', 409);
      q.st = 'yes'; enter(q, r); tell(q.uid, 'yes', 'You are in the team', `${first(p.by.name)} said yes for ${p.title}. You can see each other's contact now.`);
    },
    no() { boss(); const q = p.reqs.find(r => r.id === b.req && r.st === 'new'); if (!q) no('That request is not here any more.', 404); q.st = 'no'; tell(q.uid, 'no', 'Not this time', `${first(p.by.name)} went with someone else for ${p.title}.`); },
    // The other way round: the person who posted asks someone in. They only join when they say yes.
    invite() {
      boss(); const to = b.to; if (!to || to.uid === I.uid) no('That person is not here any more.', 404); if (inTeam(p, to.uid)) no('They are already in this team.'); if (p.kind !== 'team' || !p.open || over(p, now)) no('This team is not taking people right now.', 409); if (p.invs.some(x => x.uid === to.uid)) no('You have already asked them.', 409); if (p.invs.length >= MAX.invs) no('You have asked many people already. Wait for a few answers.', 409); if (p.reqs.some(q => q.uid === to.uid && q.st === 'new')) no('They have already asked to join. Look at your requests.', 409);
      const r = seat(b.role); if (!r) no('That place is taken. Pick another one.', 409); p.invs.push({ ...who(to), role: r.k, at: now }); tell(to.uid, 'inv', `${first(I.name)} wants you in the team`, `${ROLES[r.k]} for ${p.title}.`);
    },
    uninvite() { boss(); p.invs = p.invs.filter(x => pid(x.uid) !== b.who); },
    join() { const v = p.invs.find(x => x.uid === I.uid); if (!v) no('That invite is not here any more.', 404); const r = p.kind === 'team' && !over(p, now) && seat(v.role); if (!r) no('That place is not free any more.', 409); p.reqs = p.reqs.filter(q => q.uid !== I.uid); enter({ ...I, uid: I.uid }, r); tell(p.by.uid, 'yes', `${first(I.name)} joined your team`, `${ROLES[r.k]} for ${p.title}. You can see each other's contact now.`); },
    pass() { const v = p.invs.find(x => x.uid === I.uid); if (!v) no('That invite is not here any more.', 404); p.invs = p.invs.filter(x => x !== v); tell(p.by.uid, 'no', `${first(I.name)} can't join this time`, `${ROLES[v.role]} for ${p.title} is still free.`); },
    leave() { if (mine || !team) no('You are not in this team.'); gone(I.uid); tell(p.by.uid, 'left', `${first(I.name)} left the team`, `${p.title} has a place free again.`); },
    out() { boss(); const m = p.team.find(x => pid(x.uid) === b.who); if (!m) no('That person is not in the team.', 404); gone(m.uid); tell(m.uid, 'left', 'You are not in this team any more', p.title); },
    say() { crew(); const t = clean(b.text, 1000); if (!t) no('Write something first.'); p.msgs = [...p.msgs, { id: rid(), uid: I.uid, name: I.name, t, at: now }].slice(-MAX.msgs); for (const u of all) tell(u, 'msg', `${first(I.name)} in ${p.title}`, t.length > 90 ? t.slice(0, 88) + '…' : t); },
    task() {
      crew(); const t = p.tasks.find(x => x.id === b.task); if (!b.task) { const n = clean(b.text, 90); if (!n) no('Write what has to be done.'); if (p.tasks.length >= MAX.tasks) no('That is enough tasks. Finish or remove some first.'); p.tasks.push({ id: rid(), t: n, who: '', done: 0 }); return; }
      if (!t) no('That task is not here any more.', 404); if (b.gone) { p.tasks = p.tasks.filter(x => x !== t); return; } if ('done' in b) t.done = b.done ? now : 0; if ('who' in b) { const u = all.find(x => pid(x) === b.who); t.who = u || ''; if (u) tell(u, 'task', `${first(I.name)} gave you a task`, `${t.t}, in ${p.title}.`); }
    },
    q() { const t = open(b.text, 300); if (t.length < 3) no('Write your question first.'); if (p.asks.length >= MAX.asks) no('There are too many questions here already.', 409); p.asks.push({ id: rid(), uid: I.uid, name: I.name, t, at: now }); tell(p.by.uid, 'q', `${first(I.name)} asked something`, `About ${p.title}: ${t.slice(0, 80)}`); },
    a() { boss(); const q = p.asks.find(x => x.id === b.ask); if (!q) no('That question is not here any more.', 404); q.re = open(b.text, 400); tell(q.uid, 'a', `${first(p.by.name)} answered you`, `About ${p.title}.`); },
    unq() { const q = p.asks.find(x => x.id === b.ask); if (!q || (!mine && q.uid !== I.uid && !me.owner)) no('You can only remove your own question.', 403); p.asks = p.asks.filter(x => x !== q); },
    edit() { boss(); Object.assign(p, words(b, now, p.ev)); if (p.text.length < 12) no('Write a line or two about it.'); if (p.kind === 'team') { p.roles = roles(b.roles, p.roles); if (!p.roles.length) no('Choose at least one role you need.'); p.open = p.roles.some(left); } },
    shut() { boss(); p.open = false; }, reopen() { boss(); if (!p.roles.some(left)) no('Every place is taken. Edit the post to add one.'); if (over(p, now)) no('The date has passed. Change it first.'); p.open = true; },
    built() { boss(); const t = open(b.text, 700); p.kind = 'built'; p.open = false; p.invs = []; if (t.length > 11) p.text = t; for (const m of p.team) tell(m.uid, 'built', 'It is built', `${p.title} is in the Built list now.`); },
    report() { if (mine) no('This is your own post.'); if (!p.reports.some(r => r.uid === I.uid)) p.reports.push({ uid: I.uid, why: clean(b.why, 200), at: now }); if (p.reports.length >= 3) p.hidden = now; },
    keep() { me.owner || no('Only the owner of the site can do that.', 403); p.reports = []; delete p.hidden; }
  };
  function gone(uid) { p.team = p.team.filter(m => m.uid !== uid); p.reqs = p.reqs.filter(r => r.uid !== uid); for (const r of p.roles) r.got = r.got.filter(u => u !== uid); for (const t of p.tasks) if (t.who === uid) t.who = ''; if (p.kind === 'team') p.open = p.roles.some(left); }
  if (!Object.hasOwn(DO, b.do)) no('That is not possible.'); DO[b.do](); p.invs = p.invs.filter(x => seat(x.role)); return { post: p, tell: out };
}
// Ids of people are never sent out. Everyone else sees this short stand-in.
let hash = s => { let h = 0xcbf29ce484222325n; for (const c of String(s)) h = BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0))) * 0x100000001b3n); return h.toString(36); };
export const useHash = f => { hash = f; };
export const pid = uid => hash('p:' + uid).slice(0, 12);
const face = m => ({ id: pid(m.uid), name: m.name, branch: m.branch || '', sem: m.sem, ...(m.look ? { look: m.look } : {}) });
export const card = p => ({ id: p.id, kind: p.kind, by: face(p.by), title: p.title, line: p.line, area: p.area, level: p.level, pic: p.pic, roles: p.roles.map(r => ({ k: r.k, left: left(r) })), open: p.open, at: p.at, who: [p.by, ...p.team].map(m => ({ id: pid(m.uid), ...(m.look ? { look: m.look } : {}) })), ev: p.ev || { k: 'fun' }, plan: p.plan && p.copy });
// One post as this person may see it. Contacts, messages and tasks are for the team, requests are for the poster.
export function view(p, uid, contacts = {}) {
  const mine = p.by.uid === uid, team = inTeam(p, uid), q = p.reqs.find(r => r.uid === uid);
  return { ...card(p), text: p.text, copy: p.copy, mine, in: team, inv: !team && (p.invs || []).filter(x => x.uid === uid).map(x => ({ role: x.role }))[0] || null, my: q && !team ? { st: q.st, role: q.role } : null, roles: p.roles.map(r => ({ k: r.k, n: r.n, left: left(r), got: r.got.map(u => { const m = p.team.find(x => x.uid === u) || {}; return { id: pid(u), name: first(m.name), ...(m.look ? { look: m.look } : {}) }; }) })), asks: p.asks.map(x => ({ id: x.id, name: first(x.name), t: x.t, re: x.re || '', at: x.at, mine: x.uid === uid, ...(mine && x.uid !== uid ? { who: pid(x.uid) } : {}) })), hidden: !!p.hidden,
    ...(mine ? { reqs: p.reqs.filter(r => r.st === 'new').map(r => ({ req: r.id, ...face(r), role: r.role, lv: r.lv, note: r.note, at: r.at })), invs: (p.invs || []).map(x => ({ ...face(x), role: x.role, at: x.at })) } : {}),
    ...(team ? { team: [{ ...p.by, role: '' }, ...p.team].map(m => ({ ...face(m), role: m.role, me: m.uid === uid, boss: m.uid === p.by.uid, contact: m.uid === uid ? null : contacts[m.uid] || null })), tasks: p.tasks.map(t => ({ ...t, who: t.who ? pid(t.who) : '' })), msgs: p.msgs.map(m => ({ id: m.id, name: first(m.name), me: m.uid === uid, t: m.t, at: m.at })) } : {}) };
}
// What someone with only the link sees before they log in.
export const peek = p => ({ id: p.id, title: p.title, line: p.line, pic: p.pic, by: first(p.by.name), roles: p.roles.filter(left).map(r => ROLES[r.k]), open: p.open, kind: p.kind });
// Someone deleted their account: nothing that points at them stays behind.
export function forgetIn(p, uid) { const q = structuredClone(p); q.team = q.team.filter(m => m.uid !== uid); q.reqs = q.reqs.filter(r => r.uid !== uid); q.invs = (q.invs || []).filter(r => r.uid !== uid); q.asks = q.asks.filter(x => x.uid !== uid); q.reports = q.reports.filter(r => r.uid !== uid); for (const r of q.roles) r.got = r.got.filter(u => u !== uid); for (const t of q.tasks) if (t.who === uid) t.who = ''; for (const m of q.msgs) if (m.uid === uid) { m.uid = ''; m.name = 'Someone who left'; } if (q.kind === 'team' && p.team.length > q.team.length) q.open = q.roles.some(left); return q; }
