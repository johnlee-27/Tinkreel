// What someone shows of themselves: up to three projects, five skills, and whether they want a team.
// No storage and no network in here, so the server, the draft and the tests all use the same rules.
import '../../public/js/levels.js';
import { clean, open, pid } from './crew.mjs';
const L = globalThis.Levels, arr = v => Array.isArray(v) ? v : [], uniq = a => [...new Set(a)], no = m => { throw Object.assign(new Error(m), { status: 400 }); }, cut = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v) || 0));
export const NOW = { join: 'Looking for a team', mates: 'Looking for teammates', no: 'Not looking right now' };
export const MOST = { top: 3, skills: 5, roles: 3 };
const short = (t, n) => { t = clean(t, 700).replace(/\s+/g, ' '); if (t.length <= n) return t; const c = t.slice(0, n), e = c.lastIndexOf('. '); return e > 40 ? c.slice(0, e + 1) : c.slice(0, c.lastIndexOf(' ')) + '…'; };
const SITES = { github: /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w-]{1,39})\/?(?:\?.*)?$/i, linkedin: /^(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/([\w%-]{2,100})\/?(?:\?.*)?$/i };
function site(k, v) { const t = clean(v, 200); if (!t) return ''; const m = SITES[k].exec(t) || (k === 'github' && /^@?([\w-]{1,39})$/.exec(t)); return m ? k === 'github' ? 'https://github.com/' + m[1] : 'https://www.linkedin.com/in/' + m[1] : no(k === 'github' ? 'That does not look like a GitHub profile. Paste the link to it.' : 'That does not look like a LinkedIn profile. Paste the link that has /in/ in it.'); }
// A project can be shown once it is built, or is being built right now. A saved reel is not a project yet.
export const showable = (docs, id) => { const p = docs['projects/' + id], i = docs['ideas/' + id]; return p ? { own: p, it: docs['ideas/' + p.idea] || null } : i && i.a && ['building', 'done'].includes(i.status) ? { own: null, it: i } : null; };
export function tidy(b, docs) {
  const v = b && typeof b === 'object' ? b : {}, seen = new Set(), top = []; for (const t of arr(v.top)) { const id = clean(t && t.id, 48); if (!id || seen.has(id) || top.length >= MOST.top || !showable(docs, id)) continue; seen.add(id); top.push({ id, did: open(t.did, 160) }); }
  return { line: open(v.line, 140), now: Object.hasOwn(NOW, v.now) ? v.now : 'no', roles: uniq(arr(v.roles)).filter(k => k !== 'any' && Object.hasOwn(L.ROLES, k)).slice(0, MOST.roles), skills: uniq(arr(v.skills)).filter(k => L.KEYS.includes(k)).slice(0, MOST.skills), top, github: site('github', v.github), linkedin: site('linkedin', v.linkedin), look: { hue: cut(v.look && v.look.hue, 0, 4), face: cut(v.look && v.look.face, 0, 2) } };
}
const soft = (b, docs) => { try { return tidy(b, docs); } catch { const v = { ...b }; for (const k of ['line', 'github', 'linkedin']) try { tidy({ [k]: v[k] }, docs); } catch { v[k] = ''; } v.top = arr(v.top).map(t => { try { tidy({ top: [t] }, docs); return t; } catch { return { id: t && t.id }; } }); return tidy(v, docs); } };
// Goes up when the way levels are worked out changes, so pages made before that are made again.
export const RULES = 2;
// The page other people get. It is worked out from the bench each time that changes, so a level or a title is never out of date.
export function faceOf(uid, docs, now = Date.now()) {
  const me = docs['bench/me'] || {}, base = { uid, id: pid(uid), name: clean(me.name, 30) || 'Someone', branch: L.branch(me.branch), sem: L.semester(me.semester), r: RULES }; if (!me.prof) return { ...base, set: false };
  const p = soft(me.prof, docs), built = Object.entries(docs).filter(([k]) => k.startsWith('projects/')).map(([, d]) => d), sk = L.skills({ semester: base.sem, branch: base.branch, skills: me.skills }, built);
  const top = p.top.map(t => { const { own, it } = showable(docs, t.id), a = it && it.a, src = own && own.idea && it ? own.idea : t.id, pic = +((it || own).thumb || (it && it.cover)) || 0; return { id: t.id, src, title: clean(own ? own.title : a.title, 90), line: short(a ? a.one_line : own.notes, 150), did: t.did, pic, built: !!own || it.status === 'done', sem: own ? L.semester(own.semester) : 0, hours: own ? cut(own.hours, 0, 999) : 0, bench: !!(it && it.proof && it.proof.bench), ...(it && it.from && it.from.name ? { from: clean(it.from.name, 30) } : {}) }; });
  return { ...base, set: true, line: p.line, now: p.now, roles: p.roles, skills: p.skills.filter(k => sk[k].v > 0).map(k => ({ k, v: sk[k].v, by: sk[k].by, from: sk[k].by === 'built' ? clean(sk[k].from.slice(5), 90) : sk[k].by === 'sem' ? sk[k].from : '' })), top, github: p.github, linkedin: p.linkedin, look: p.look, builds: built.length };
}
// The short version, for a request, the list of people and the little card in the join form.
export const mini = f => ({ id: f.id, name: f.name, branch: f.branch, sem: f.sem, set: !!f.set, ...(f.look ? { look: f.look } : {}), ...(f.set ? { line: f.line, now: f.now, roles: f.roles, skills: f.skills.slice(0, 3).map(({ k, v, by }) => ({ k, v, by })), top: f.top.map(({ id, title, pic, built }) => ({ id, title, pic, built })) } : {}) });
export const full = ({ uid, r, ...f }) => ({ ...f, ...(f.top ? { top: f.top.map(({ src, ...t }) => t) } : {}) });
