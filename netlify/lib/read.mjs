// Opens a post and brings back what is really in it: the caption, the pictures and the video itself.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const MAX_VIDEO = 13_500_000, UA = 'ReelToBench/1.0 (+personal project planner)';
const un = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = h => un(String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').trim();
const meta = (h, k) => { const m = h.match(new RegExp(`<meta[^>]+(?:property|name)="${k}"[^>]+content="([^"]*)"`, 'i')) || h.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${k}"`, 'i')); return m ? un(m[1]) : ''; };
const timed = (u, o = {}, ms = 20000) => fetch(u, { redirect: 'follow', ...o, headers: { 'user-agent': UA, 'accept-language': 'en', ...o.headers }, signal: AbortSignal.timeout(ms) });

export function place(raw) {
  let u; try { u = new URL(raw); } catch { return null; } if (!/^https?:$/.test(u.protocol)) return null; u.protocol = 'https:';
  const h = u.hostname.replace(/^www\.|^m\./, '');
  if (/(^|\.)instagram\.com$|^instagr\.am$/.test(h)) { const m = u.pathname.match(/\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,})/); return { site: 'Instagram', url: u.href, code: m && m[2] !== 'audio' ? m[2] : '' }; }
  if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(h)) { const m = decodeURIComponent(u.href).match(/(?:activity|share|ugcPost)[-:](\d{15,})/); return { site: 'LinkedIn', url: u.href, code: m ? m[1] : '' }; }
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) { const id = h === 'youtu.be' ? u.pathname.slice(1, 12) : u.searchParams.get('v') || (u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]{11})/) || [])[1]; return { site: 'YouTube', url: u.href, code: id || '' }; }
  return { site: h, url: u.href, code: '' };
}
// The same post shared twice gets the same key, whatever tracking bits the link carries.
export const keyOf = raw => { const p = place(raw); return !p ? '' : p.code ? `${p.site}:${p.code}` : p.url.split(/[?#]/)[0].toLowerCase(); };

// Only the media hosts these sites use are ever downloaded from.
const MEDIA = /(^|\.)(cdninstagram\.com|fbcdn\.net|licdn\.com|ytimg\.com|apify\.com)$/;
async function grab(u, max, ms = 60000) {
  if (!u || !MEDIA.test(new URL(u).hostname)) return null; const r = await timed(u, {}, ms); if (!r.ok) return null;
  const len = +r.headers.get('content-length') || 0, type = (r.headers.get('content-type') || '').split(';')[0], out = []; let n = 0;
  for await (const c of r.body) { out.push(c); n += c.length; if (n >= max) break; }
  const buf = Buffer.concat(out).subarray(0, max), cut = n >= max && len > max;
  // a cut-off MP4 still plays when its index comes first
  if (cut && /mp4/.test(type) && !(buf.indexOf('moov') > 0 && buf.indexOf('moov') < buf.indexOf('mdat') + (buf.indexOf('mdat') < 0 ? 1e9 : 0))) return null;
  return { type, buf, cut };
}
export const getImage = async u => { const g = await grab(u, 1_500_000, 20000).catch(() => null); return g && /^image\//.test(g.type) && !g.cut ? g : null; };
export const getVideo = async u => { const g = await grab(u, MAX_VIDEO).catch(() => null); return g && /^video\//.test(g.type) ? g : null; };

// An address somebody typed is only opened when it is a public one, and so is every address it sends us on to.
const inside = ip => /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(ip) || /^(::1?$|f[cd]|fe80|::ffff:)/i.test(ip);
async function walk(url) {
  for (let hop = 0; hop < 5; hop++) {
    const u = new URL(url); if (u.protocol !== 'https:' && u.protocol !== 'http:' || isIP(u.hostname.replace(/[[\]]/g, '')) || !u.hostname.includes('.') || u.port) return null;
    if ((await lookup(u.hostname, { all: true }).catch(() => [{ address: '127.0.0.1' }])).some(a => inside(a.address))) return null;
    const r = await timed(url, { redirect: 'manual' }).catch(() => null); if (!r) return null;
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location'), url).href; continue; } return r.ok ? { r, u } : null;
  }
  return null;
}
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
  if (!p.code) { const o = await walk(p.url).catch(() => null); if (o) p.code = (place(o.u.href) || {}).code || ''; if (!p.code) return null; }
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
  const m = h.match(/data-sources="([^"]+)"/); let video = '', secs = 0, text = '';
  if (m) try { const s = JSON.parse(un(m[1])).filter(x => /mp4/.test(x.type)).sort((a, b) => (a['data-bitrate'] || 0) - (b['data-bitrate'] || 0)); video = s.length ? s[0].src : ''; } catch {}
  for (const j of h.matchAll(/application\/ld\+json">([\s\S]*?)<\/script>/g)) try { const d = JSON.parse(j[1]); text ||= d.articleBody || d.description || d.text || ''; video ||= d.contentUrl || ''; const s = /PT(?:(\d+)M)?(?:(\d+)S)?/.exec(d.duration || ''); if (s) secs = (+s[1] || 0) * 60 + (+s[2] || 0); } catch {}
  const c = h.match(/data-test-id="main-feed-activity-card__commentary"[^>]*>([\s\S]*?)<\/p>/); if (c && strip(c[1]).length > text.length) text = strip(c[1]);
  return { text: text || meta(h, 'og:description'), by: (meta(h, 'og:title').match(/\|\s*([^|]+?) posted/) || [])[1] || '', video, secs, images: [meta(h, 'og:image')].filter(Boolean) };
}
async function linkedin(p) {
  for (const u of [p.url, p.code && `https://www.linkedin.com/embed/feed/update/urn:li:activity:${p.code}`].filter(Boolean)) { const o = await walk(u).catch(() => null); if (!o) continue; const g = liPage(await o.r.text()); if (g.text || g.video) return g; }
  return null;
}
async function youtube(p) {
  if (!p.code) return null; const r = await timed('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + p.code)).catch(() => null), d = r && r.ok ? await r.json() : null;
  return d && { text: d.title, by: d.author_name, video: '', youtube: 'https://www.youtube.com/watch?v=' + p.code, secs: 0, images: [`https://i.ytimg.com/vi/${p.code}/hqdefault.jpg`] };
}
// ---------- any other page ----------
async function page(p) {
  const o = await walk(p.url); if (!o || !/html|text/.test(o.r.headers.get('content-type') || '')) return null; const { r, u } = o;
  const h = (await r.text()).slice(0, 600000), body = strip(h.replace(/<(script|style|nav|header|footer|svg)[\s\S]*?<\/\1>/gi, ' ')).replace(/\s*\n\s*/g, '\n').slice(0, 9000);
  return { text: [meta(h, 'og:title') || strip((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]), meta(h, 'og:description') || meta(h, 'description'), body].filter(Boolean).join('\n\n'), by: u.hostname, video: '', secs: 0, images: [] };
}
export async function openPost(raw, keys = {}) {
  const p = place(raw); if (!p) return null;
  const g = await ({ Instagram: instagram, LinkedIn: linkedin, YouTube: youtube }[p.site] || page)(p, keys); return g && { site: p.site, ...g };
}
