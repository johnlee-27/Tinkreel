// The second pair of eyes. Once a plan is made, the rules run over all of it, then the AI goes through it again
// as a strict engineer who did not make it. What is wrong gets fixed, and the fix is looked at once more.
import '../../public/js/check.js';
import { ask } from './ai.mjs';
import * as P from './prompts.mjs';
const Check = globalThis.Check, arr = v => Array.isArray(v) ? v : [], str = (v, n) => String(v ?? '').trim().slice(0, n), flat = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
export const AREAS = ['parts', 'wiring', 'code', 'steps'];
export const line = f => Check.line(f);

// Everything the fixed rules have against the project as it stands.
export function rules(a, p) {
  const L = Check.list(a), W = p.wiring ? Check.wiring(p.wiring, p.code) : { stop: [], care: [], ran: [] }, put = (l, area) => l.map(f => ({ area: area || (f.id === 'code' ? 'code' : 'wiring'), lvl: f.lvl, t: f.t, why: f.why, fix: f.fix, at: arr(f.refs), by: 'rule' }));
  return { faults: [...put(L.stop, 'parts'), ...put(W.stop), ...put(W.care.filter(f => f.id === 'code')).map(f => ({ ...f, lvl: 'stop' }))], care: [...put(L.care, 'parts'), ...put(W.care.filter(f => f.id !== 'code'))], ran: W.ran.length };
}
// A fault only counts when it points at something that is really there. This drops the ones an AI makes up.
export function holds(f, a, p) {
  const at = arr(f.at).map(x => str(x, 200)).filter(Boolean); if (!at.length || !AREAS.includes(f.area) || !f.what || !f.fix) return false;
  if (f.area === 'wiring') { if (!p.wiring) return false; const w = p.wiring, refs = new Set([w.board && w.board.ref, ...arr(w.parts).map(x => x.ref)].filter(Boolean)), pins = new Set([...arr(w.nets).flatMap(n => arr(n.pins)), ...arr(w.parts).flatMap(x => arr(x.pins).map(q => `${x.ref}.${q}`))].map(flat)); return at.every(x => { const i = x.indexOf('.'); return i < 0 ? refs.has(x) : refs.has(x.slice(0, i)) && pins.has(flat(x)); }); }
  if (f.area === 'code') { const c = flat(p.code); return !!c && at.some(x => flat(x).length > 3 && c.includes(flat(x))); }
  if (f.area === 'parts') { const n = arr(a.parts).map(x => flat(x.name)); return at.some(x => n.some(y => y.includes(flat(x)) || flat(x).includes(y))) || /missing|not in the list|no /i.test(f.what); }
  return at.some(x => { const n = parseInt(String(x).replace(/\D+/g, ''), 10); return n >= 1 && n <= arr(p.steps).length; });
}
export async function look(uid, a, p, known, before) {
  const { value: v } = await ask({ uid, prompt: P.review(a, p, known.map(line), before && before.map(line)), think: 'MEDIUM', max: 14000 }), all = arr(v.faults).filter(f => f && typeof f === 'object').slice(0, 14).map(f => ({ ...f, area: str(f.area, 10), what: str(f.what, 120).replace(/[.\s]+$/, ''), why: str(f.why, 400), fix: str(f.fix, 400) }));
  const good = all.filter(f => holds(f, a, p)); if (all.length > good.length) console.log('look', all.length - good.length, 'dropped');
  return { faults: good.map(f => ({ area: f.area, lvl: f.level === 'stop' ? 'stop' : 'care', t: f.what, why: f.why, fix: f.fix, at: arr(f.at).map(x => str(x, 120)).slice(0, 6), by: 'look' })), fine: arr(v.fine).map(x => str(x, 90)).filter(Boolean).slice(0, 8) };
}
const same = (x, y) => x.area === y.area && (x.t === y.t || arr(x.at).some(q => arr(y.at).map(flat).includes(flat(q))));

// `remake(area, faults, now)` gives back { a, p } with that area made again, or nothing when it did not get better.
export async function review({ uid, a, p, known = [], fix = true, first: begin = true, by = 'app', remake, stage = async () => {} }) {
  const R = rules(a, p), stop = l => l.filter(f => f.lvl === 'stop'), whole = !!p.wiring; let first = { faults: [], fine: [] }, looks = 0, off = '';
  if (begin && whole) { await stage('Checking all of it like an engineer'); try { first = await look(uid, a, p, R.faults); looks = 1; } catch (e) { console.log('look', e.message); off = e.status ? e.message : 'The second look could not run.'; } }
  const found = [...R.faults, ...[...known, ...first.faults].filter(f => !R.faults.some(r => same(r, f)))], bad = stop(found), done = new Set(); let now = { a, p }, left = bad, care = [...R.care, ...first.faults.filter(f => f.lvl !== 'stop')], fine = first.fine;
  if (fix && bad.length) {
    await stage(`Fixing ${bad.length} ${bad.length === 1 ? 'thing' : 'things'} it found`); let moved = false;
    for (const area of AREAS) { const mine = bad.filter(f => f.area === area).map(line); if (moved && (area === 'code' || area === 'steps')) mine.push('The wiring has changed. Use exactly the pins and parts of the WIRING above.'); if (area === 'wiring' && done.has('parts') && now.p.wiring) mine.push('The parts list has changed. Use the parts in PROJECT.'); if (!mine.length || (area !== 'parts' && !now.p[area])) continue; const next = await remake(area, mine, now).catch(e => { console.log('remake', area, e.message); return null; }); if (next) { now = next; done.add(area); if (area === 'wiring') moved = true; } }
    const after = rules(now.a, now.p), other = bad.filter(f => f.by === 'look'); care = after.care; let second = null;
    if (done.size && now.p.wiring && (other.length || moved)) { await stage('Checking it once more'); try { second = await look(uid, now.a, now.p, after.faults, bad); looks++; fine = second.fine.length ? second.fine : fine; care = [...after.care, ...second.faults.filter(f => f.lvl !== 'stop')]; } catch (e) { console.log('look 2', e.message); } }
    left = [...after.faults, ...(second ? stop(second.faults).filter(f => !after.faults.some(r => same(r, f))) : other.filter(f => !done.has(f.area)))];
  }
  const gone = bad.filter(f => done.has(f.area) && !left.some(l => same(l, f))), clip = (l, state) => l.map(({ area, lvl, t, why, fix: x, at, by: b }) => ({ area, lvl, t, why, fix: x, at, by: b, state }));
  return { ...now, changed: [...done], note: { at: Date.now(), by, sig: Check.whole(now.a, now.p), looks, off: off || undefined, rules: R.ran, faults: [...clip(gone, 'fixed'), ...clip(left, 'left'), ...clip(care.slice(0, 8), 'watch')], fine } };
}
