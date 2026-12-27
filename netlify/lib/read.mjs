// Opens a post and brings back what is really in it: the caption, the pictures and the video itself.
import { lookup } from 'node:dns';
import http from 'node:http'; import https from 'node:https'; import { BlockList, isIP } from 'node:net'; import zlib from 'node:zlib';
import { kindOf } from './kind.mjs';

const MAX_VIDEO = 13_500_000, UA = 'ReelToBench/1.0 (+personal project planner)';
const un = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = h => un(String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^<>]*>/g, '')).replace(/[ \t]+/g, ' ').trim();
// Pages are written by strangers, so each of these goes through one once, from front to back, however it is made.
const metas = h => { const out = []; for (let i = h.indexOf('<meta'); i >= 0 && out.length < 300; i = h.indexOf('<meta', i + 5)) { const t = h.slice(i, i + 4000), e = t.search(/content="[^"]*"[^<>]*>|>/); if (e >= 0) out.push(t.slice(0, t.indexOf('>', e) + 1)); } return out; };
const meta = (h, k) => { const t = metas(h).find(t => t.includes(`="${k}"`)), m = t && /content="([^"]*)"/.exec(t); return m ? un(m[1]) : ''; };
const between = (h, a, b, max = 40000) => { const i = h.indexOf(a), s = i < 0 ? -1 : h.indexOf('>', i), e = s < 0 ? -1 : h.indexOf(b, s); return e < 0 ? '' : h.slice(s + 1, Math.min(e, s + max)); };
function bare(h) { const low = h.toLowerCase(), tag = /<(script|style|nav|header|footer|svg)\b/g; let out = '', from = 0, m; while ((m = tag.exec(low))) { out += h.slice(from, m.index) + ' '; const e = low.indexOf('</' + m[1], m.index); if (e < 0) return out; from = tag.lastIndex = e + m[1].length + 3; } return out + h.slice(from); }
export const words = h => { h = h.slice(0, 600000); return [meta(h, 'og:title') || strip(between(h, '<title', '</title')), meta(h, 'og:description') || meta(h, 'description'), strip(bare(h)).split('\n').map(x => x.trim()).filter(Boolean).join('\n').slice(0, 9000)].filter(Boolean).join('\n\n'); };
const timed = (u, o = {}, ms = 20000) => fetch(u, { redirect: 'follow', ...o, headers: { 'user-agent': UA, 'accept-language': 'en', ...o.headers }, signal: AbortSignal.timeout(ms) });

export function place(raw) {
  let u; try { u = new URL(raw); } catch { return null; } if (!/^https?:$/.test(u.protocol)) return null; u.protocol = 'https:';
  const h = u.hostname.replace(/^www\.|^m\./, '');
  if (/(^|\.)instagram\.com$|^instagr\.am$/.test(h)) { const m = u.pathname.match(/\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,})/); return { site: 'Instagram', url: u.href, code: m && m[2] !== 'audio' ? m[2] : '' }; }
  if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(h)) { let l = u.href; try { l = decodeURIComponent(l); } catch {} const m = l.match(/(?:activity|share|ugcPost)[-:](\d{15,})/); return { site: 'LinkedIn', url: u.href, code: m ? m[1] : '' }; }
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) { const id = h === 'youtu.be' ? u.pathname.slice(1, 12) : u.searchParams.get('v') || (u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]{11})/) || [])[1]; return { site: 'YouTube', url: u.href, code: id || '' }; }
  return { site: h, url: u.href, code: '' };
}
// The same post shared twice gets the same key, whatever tracking bits the link carries.
export const keyOf = raw => { const p = place(raw); return !p ? '' : p.code ? `${p.site}:${p.code}` : p.url.split(/[?#]/)[0].toLowerCase(); };

// Only the media hosts these sites use are ever downloaded from.
const MEDIA = /(^|\.)(cdninstagram\.com|fbcdn\.net|licdn\.com|ytimg\.com|apify\.com)$/;
async function grab(u, max, ms = 60000) {
  let r = null; for (let hop = 0; hop < 4; hop++) { const at = u && new URL(u); if (!at || at.protocol !== 'https:' || !MEDIA.test(at.hostname)) return null; r = await timed(u, { redirect: 'manual' }, ms); if (r.status < 300 || r.status > 399) break; u = r.headers.get('location') && new URL(r.headers.get('location'), u).href; } if (!r || !r.ok) return null;
  const len = +r.headers.get('content-length') || 0, out = []; let n = 0;
  for await (const c of r.body) { out.push(c); n += c.length; if (n >= max) break; }
  const buf = Buffer.concat(out).subarray(0, max), cut = n >= max && len > max, type = kindOf(buf);
  // a cut-off MP4 still plays when its index comes first
  if (cut && /mp4/.test(type) && !(buf.indexOf('moov') > 0 && buf.indexOf('moov') < buf.indexOf('mdat') + (buf.indexOf('mdat') < 0 ? 1e9 : 0))) return null;
  return { type, buf, cut };
}
export const getImage = async u => { const g = await grab(u, 1_500_000, 20000).catch(() => null); return g && /^image\//.test(g.type) && !g.cut ? g : null; };
export const getVideo = async u => { const g = await grab(u, MAX_VIDEO).catch(() => null); return g && /^video\//.test(g.type) ? g : null; };

// An address somebody typed is only opened when it is a public one. The address is checked at the moment of connecting,
// so a name that points somewhere else a second later gets nowhere either.
const shut = new BlockList(), odd6 = new BlockList(), out6 = new BlockList(); for (const [n, b] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) shut.addSubnet(n, b, 'ipv4');
out6.addSubnet('2000::', 3, 'ipv6'); for (const [n, b] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) odd6.addSubnet(n, b, 'ipv6');
export const inside = ip => { const a = String(ip).replace(/^\[|\]$/g, '').split('%')[0], v = isIP(a); return v === 4 ? shut.check(a, 'ipv4') : v === 6 ? !out6.check(a, 'ipv6') || odd6.check(a, 'ipv6') : true; };
const guarded = resolve => (host, o, cb) => { if (typeof o === 'function') { cb = o; o = {}; } resolve(host, { ...o, all: true }, (e, l) => { if (e) return cb(e); if (!l.length || l.some(a => inside(a.address))) return cb(new Error('not a public address')); return o.all ? cb(null, l) : cb(null, l[0].address, l[0].family); }); };
const once = (u, resolve, port, max, ms) => new Promise((ok, no) => {
  const q = (u.protocol === 'https:' ? https : http).get(u, { lookup: guarded(resolve), agent: false, ...(port ? { port } : {}), signal: AbortSignal.timeout(ms), headers: { host: u.hostname, 'user-agent': UA, accept: '*/*', 'accept-language': 'en', 'accept-encoding': 'gzip, deflate, br' } }, r => {
    const z = { gzip: zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress }[String(r.headers['content-encoding'] || '').toLowerCase()], from = z ? r.pipe(z()) : r, parts = []; let n = 0; const done = () => ok({ status: r.statusCode, to: r.headers.location, type: String(r.headers['content-type'] || ''), text: Buffer.concat(parts).toString('utf8') });
    if (r.statusCode >= 300) { done(); return r.destroy(); } from.on('data', c => { if (n >= max) return; parts.push(c); n += c.length; if (n >= max) { done(); r.destroy(); } }); from.on('end', done); from.on('error', e => n ? done() : no(e)); r.on('error', no);
  }); q.on('error', no);
});
export async function openSafe(url, { resolve = lookup, port = 0, max = 3e6, ms = 20000 } = {}) {
  for (let hop = 0; hop < 6; hop++) {
    const u = new URL(url); if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password || isIP(u.hostname.replace(/[[\]]/g, '')) || !u.hostname.includes('.')) return null;
    const r = await once(u, resolve, port, max, ms).catch(() => null); if (!r) return null; if (r.status >= 300 && r.status < 400 && r.to) { url = new URL(r.to, url).href; continue; } return r.status >= 200 && r.status < 300 ? { ...r, u } : null;
  }
  return null;
}
const asPage = o => o && /html|text/.test(o.type) ? { text: words(o.text), by: o.u.hostname, video: '', secs: 0, images: [] } : null;
// ---------- Instagram ----------
export function igEmbed(h) {
  const t = h.replace(/\\\\\\\//g, '/').replace(/\\\//g, '/').replace(/\\\\"/g, '\u0001').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  const str = k => { const m = t.match(new RegExp(`"${k}":"((?:[^"\\\\]|\\\\.)*)"`)); if (!m) return ''; try { return JSON.parse('"' + m[1].replace(/\u0001/g, '\\"') + '"'); } catch { return m[1].replace(/\\u0026/g, '&'); } };
  const cap = t.match(/"edge_media_to_caption":\{"edges":\[\{"node":\{"text":"((?:[^"\\]|\\.)*)"/); let text = '';
  if (cap) try { text = JSON.parse('"' + cap[1].replace(/\u0001/g, '\\"') + '"'); } catch {}
  if (!text) { const c = h.match(/class="Caption"[^>]*>([\s\S]*?)(?:<div class="CaptionComments|<\/div>)/); if (c) text = strip(c[1].replace(/<a class="CaptionUsername"[\s\S]*?<\/a>/, '')); }
  const img = h.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/), by = h.match(/class="UsernameText"[^>]*>([^<]+)</) || t.match(/"owner":\{[^}]*"username":"([\w.]+)"/);
  const dur = t.match(/"video_duration":([\d.]+)/), pics = [...t.matchAll(/"display_url":"([^"]+)"/g)].map(m => m[1].replace(/\\u0026/g, '&'));
  return { text, by: by ? by[1] : '', video: str('video_url'), secs: dur ? Math.round(+dur[1]) : 0, images: [...new Set([img ? un(img[1]) : '', ...pics].filter(Boolean))].slice(0, 6) };
}
async function instagram(p, keys) {
  if (!p.code) { const o = await openSafe(p.url).catch(() => null); if (o) { const q = place(o.u.href) || {}; p.code = q.site === 'Instagram' ? q.code : ''; } if (!p.code) return null; }
  let best = null;
  for (const path of [`reel/${p.code}/embed/captioned/`, `p/${p.code}/embed/captioned/`, `reel/${p.code}/embed/`]) {
    const r = await timed(`https://www.instagram.com/${path}`).catch(() => null); if (!r || !r.ok) continue;
    const g = igEmbed(await r.text()); if (g.video) return g; if (!best || (g.text + g.images).length > (best.text + best.images).length) best = g.text || g.images.length ? g : best;
    await new Promise(r => setTimeout(r, 700));
  }
  if (keys.apify) try {
    const r = await timed('https://api.apify.com/v2/acts/apify~instagram-reel-scraper/run-sync-get-dataset-items?timeout=120', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + keys.apify }, body: JSON.stringify({ username: [`https://www.instagram.com/reel/${p.code}/`], resultsLimit: 1 }) }, 130000);
    const [x] = r.ok ? await r.json() : []; if (x && (x.videoUrl || x.caption)) return { text: x.caption || '', by: x.ownerUsername || '', video: x.videoUrl || '', secs: Math.round(x.videoDuration || 0), images: [x.displayUrl, ...(x.images || [])].filter(Boolean).slice(0, 6), comments: (x.latestComments || []).map(c => c.text).filter(Boolean).slice(0, 8) };
  } catch {}
  return best;
}
// ---------- LinkedIn ----------
export function liPage(h) {
  h = h.slice(0, 2e6);   const m = h.match(/data-sources="([^"]+)"/); let video = '', secs = 0, text = '';
  if (m) try { const s = JSON.parse(un(m[1])).filter(x => /mp4/.test(x.type)).sort((a, b) => (a['data-bitrate'] || 0) - (b['data-bitrate'] || 0)); video = s.length ? s[0].src : ''; } catch {}
  for (let i = h.indexOf('application/ld+json">'), k = 0; i >= 0 && k < 12; i = h.indexOf('application/ld+json">', i + 21), k++) try { const e = h.indexOf('</script>', i); if (e < 0) break; const d = JSON.parse(h.slice(i + 21, e)); text ||= d.articleBody || d.description || d.text || ''; video ||= d.contentUrl || ''; const s = /PT(?:(\d+)M)?(?:(\d+)S)?/.exec(d.duration || ''); if (s) secs = (+s[1] || 0) * 60 + (+s[2] || 0); } catch {}
  const c = strip(between(h, 'data-test-id="main-feed-activity-card__commentary"', '</p>')); if (c.length > text.length) text = c;
  return { text: text || meta(h, 'og:description'), by: (meta(h, 'og:title').match(/\|\s*([^|]+?) posted/) || [])[1] || '', video, secs, images: [meta(h, 'og:image')].filter(Boolean) };
}
async function linkedin(p) {
  for (const u of [p.url, p.code && `https://www.linkedin.com/embed/feed/update/urn:li:activity:${p.code}`].filter(Boolean)) { const o = await openSafe(u).catch(() => null); if (!o) continue; if (!/(^|\.)linkedin\.com$/.test(o.u.hostname)) return asPage(o); const g = liPage(o.text); if (g.text || g.video) return g; }
  return null;
}
async function youtube(p) {
  if (!p.code) return null; const r = await timed('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + p.code)).catch(() => null), d = r && r.ok ? await r.json() : null;
  return d && { text: d.title, by: d.author_name, video: '', youtube: 'https://www.youtube.com/watch?v=' + p.code, secs: 0, images: [`https://i.ytimg.com/vi/${p.code}/hqdefault.jpg`] };
}
// ---------- any other page ----------
const page = async p => asPage(await openSafe(p.url));
export async function openPost(raw, keys = {}) {
  const p = place(raw); if (!p) return null;
  const g = await ({ Instagram: instagram, LinkedIn: linkedin, YouTube: youtube }[p.site] || page)(p, keys); return g && { site: p.site, ...g };
}
