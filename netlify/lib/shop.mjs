// Live prices from Visha World, Lamington Road. Each search is remembered for twelve hours.
import { data } from './store.mjs';
const num = (v, d = 0) => Number.isFinite(+v) && v !== '' && v !== null ? +v : d, slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
export const near = (g, p) => g && num(g.price) > 0 && (!num(p.inr) || (g.price <= Math.max(60, p.inr * 3.2) && g.price >= p.inr * .25));
// A listing only counts when it is really the same part. A wrong price is worse than an estimate.
const DULL = new Set('module board sensor pack set of kit for the with and a an type mini small new pin pins piece pieces breakout based original generic compatible or male female to'.split(' ')), SAME = { cell: ['battery'], battery: ['cell'], wire: ['cable'], perfboard: ['pcb', 'zero'], screen: ['display'], display: ['screen', 'oled', 'lcd'], esc: ['speed'], buzzer: ['piezo'], pot: ['potentiometer'] };
const words = t => String(t || '').toLowerCase().replace(/(\w)-(?=\w)/g, '$1').replace(/([a-z])\s+(?=\d{3,}\b)/g, '$1 ').split(/[^a-z0-9.]+/).filter(Boolean).map(w => w.replace(/^\.+|\.+$/g, '')).filter(Boolean).map(w => /[a-z]{3,}s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w);
const spec = w => /^\d+(\.\d+)?(v|a|ma|mah|mm|cm|m|w|k|ohm|r|uf|nf|pf|rpm|kv|g|mb|gb|s|ch|x\d+\w*|inch|p)?$/.test(w) && !/^\d{4,}$/.test(w), model = w => /\d/.test(w) && !spec(w);
export function fits(p, title) {
  const want = words(p.find || p.name), flat = String(title).toLowerCase().replace(/[^a-z0-9]/g, ''), T = words(title), has = w => T.some(t => t === w || (w.length > 1 && (t.startsWith(w) || (/\d/.test(t) && t.includes(w))))) || (w.length > 3 && flat.includes(w)) || (SAME[w] || []).some(x => T.includes(x));
  const ids = want.filter(model), text = want.filter(w => w.length > 1 && !model(w) && !spec(w) && !DULL.has(w)), nums = want.filter(spec);
  for (const id of [...ids, ...words(p.name).filter(model)]) { const m = /^([a-z]{2,})(\d+)/.exec(id); if (m && !flat.includes(m[1] + m[2]) && new RegExp(m[1] + '\\d').test(flat)) return false; } // OV5640 is not OV2640
  const all = `${p.find} ${p.name} ${p.key}`.toLowerCase().replace(/[^a-z0-9]/g, ''), kind = /esp32(c\d|s\d|h\d|p\d|cam)/.exec(flat); if (kind && !all.includes(kind[0])) return false; // an ESP32-C6 is not an ESP32
  if (num(p.inr) > 0 && num(p.inr) <= 25 && /module/.test(flat) && !/module/.test(all)) return false; // a bare part is not its module
  if (ids.length) return flat.includes(ids[0]) && (!text.length || text.filter(has).length >= text.length * .5);
  if (!text.length) return false; const got = [...text, ...nums].filter(w => has(w) || (spec(w) && flat.includes(w.replace('.', '')))).length; return has(text.at(-1)) && got / (text.length + nums.length) >= .6;
}
async function look(p) {
  const q = String(p.find || p.name).slice(0, 60), k = 'shop/' + slug(q), was = await data().get(k, { type: 'json' }); let items = was && was.at > Date.now() - 432e5 ? was.items : null;
  if (!items) {
    const r = await fetch('https://vishaworld.com/search/suggest.json?q=' + encodeURIComponent(q) + '&resources[type]=product&resources[limit]=6', { headers: { accept: 'application/json', 'user-agent': 'ReelToBench/1.0 (+personal project planner)' }, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('shop ' + r.status);
    items = ((await r.json()).resources?.results?.products || []).map(x => ({ title: String(x.title).slice(0, 110), price: num(x.price), ok: x.available === true, url: /^[\w-]+$/.test(x.handle) ? 'https://vishaworld.com/products/' + x.handle : '' }));
    await data().setJSON(k, { at: Date.now(), items }).catch(() => {});
  }
  const good = items.filter(g => near(g, p) && fits(p, g.title)); return good.find(g => g.ok) || good[0] || { none: true };
}
export async function prices(parts) {
  const out = {}, todo = parts.slice(0, 28); let fails = 0;
  await Promise.all([0, 1, 2, 3, 4].map(async () => { while (todo.length && fails < 5) { const p = todo.shift(); try { out[p.key] = await look(p); } catch (e) { fails++; console.log('shop', e.message); } } }));
  return Object.keys(out).length ? { at: new Date(Date.now() + 198e5).toISOString().slice(0, 10), items: out } : null;
}
