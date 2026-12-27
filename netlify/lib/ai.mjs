// Asking the model. Uses the owner's own Gemini key when there is one, otherwise Netlify's AI Gateway,
// and steps down to a lighter model when the first one is busy or out of free requests.
import { change, readJSON, writeJSON } from './store.mjs';
import { oops, unseal } from './auth.mjs';

const BEST = own => ['gemini-3.8-flash', own ? 'gemini-3.6-flash' : 'gemini-3.7-flash', 'gemini-3.5-flash-lite'], LIGHT = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const PRICE = { 'gemini-3.8-flash': [.75, 3.75], 'gemini-3.7-flash': [.75, 3.75], 'gemini-3.5-flash-lite': [.3, 2.5], 'gemini-3.1-flash-lite': [.25, 1.5], 'gemini-3.1-flash-lite-image': [.25, 30], 'gemini-2.5-flash-image': [.3, 30] };
export const MONTH_USD = +(process.env.AI_MONTH_USD || .85); // the included AI stops here, so it can never use up the site's hosting credits
const month = () => new Date().toISOString().slice(0, 7);
export const usage = () => readJSON('usage/' + month()).then(u => u || { usd: 0, calls: 0, by: {} });
export const conf = () => readJSON('app/config').then(c => c || {});
// The included AI is small, so everyone except the owner gets a share of it: enough for about one full plan a month
// each, and never more than half of it all together. A person's own free key has no such limit.
export const SHARE = { each: .13, all: .5, plan: .08, slack: .08 };
export async function leftFor(s) {
  const mine = await readJSON('key/' + s.uid), c = await conf(), site = !!(c.gemini || process.env.RTB_GEMINI_KEY); if (mine && mine.gemini) return { own: true, usd: 9, raw: 9, pct: 100, plans: true }; if (site) return { own: false, usd: 9, raw: 9, pct: 100, plans: true };
  const u = await usage(), by = u.by || {}, all = Math.max(0, MONTH_USD - (u.usd || 0)); if (s.own || s.uid === c.owner) return { own: false, usd: all, raw: all, pct: Math.round(all / MONTH_USD * 100), plans: all > SHARE.plan };
  const others = Object.entries(by).reduce((n, [k, v]) => n + (k === c.owner ? 0 : v.usd), 0), raw = Math.min(all, SHARE.each - (by[s.uid]?.usd || 0), MONTH_USD * SHARE.all - others), usd = Math.max(0, raw); return { own: false, usd, raw: all ? raw : -9, pct: Math.round(usd / SHARE.each * 100), plans: usd > SHARE.plan };
}
const spent = () => oops(402, 'Your share of the free AI is used up this month. Add your own free Gemini key in Settings to carry on now. It takes two minutes.', 'spent');
// Asked before something new is started. A plan that has already begun may go a little over, so nobody is left with half of one.
export async function hasShare(s) { if ((await leftFor(s)).usd <= 0) throw spent(); }
async function mayUse(uid) { const k = await keys(uid); if (k.gemini) return k.gemini; const l = await leftFor({ uid }), c = await conf(); if (l.raw <= (uid === c.owner ? 0 : -SHARE.slack)) throw spent(); return ''; }
export async function keys(uid) { const c = await conf(), get = async (e, k) => process.env[e] || (c[k] ? await unseal(c[k]).catch(() => '') : ''); const mine = uid && await readJSON('key/' + uid), own = mine && mine.gemini ? await unseal(mine.gemini).catch(() => '') : ''; return { gemini: own || await get('RTB_GEMINI_KEY', 'gemini'), apify: await get('APIFY_TOKEN', 'apify') }; }

let fake = null; export const useFakeAI = f => { fake = f; };
// The library is big, so it is only opened when something is really asked. Everything else answers sooner.
async function client(key, apiVersion) {
  const { GoogleGenAI } = await import('@google/genai');
  if (key) return new GoogleGenAI({ apiKey: key, vertexai: false, apiVersion, httpOptions: { baseUrl: 'https://generativelanguage.googleapis.com' } });
  if (!process.env.GEMINI_API_KEY) throw oops(503, 'The AI is not ready yet. Try again in a minute, or add a free Gemini key in Settings.', 'noai'); return new GoogleGenAI({ vertexai: false, apiVersion });
}
// Ways to ask, fullest first. A way that is refused is skipped from then on.
const WAYS = [{ v: 'v1beta', think: 1, mime: 1 }, { v: 'v1beta', mime: 1 }, { v: 'v1', mime: 0 }]; let way = 0;
async function spend(uid, model, m, own) {
  const [i, o] = PRICE[model] || [1, 5], usd = own ? 0 : ((m.promptTokenCount || 0) * i + ((m.candidatesTokenCount || 0) + (m.thoughtsTokenCount || 0)) * o) / 1e6;
  await change('usage/' + month(), u => { u.usd = (u.usd || 0) + usd; u.calls = (u.calls || 0) + 1; u.by ||= {}; const b = u.by[uid] ||= { usd: 0, calls: 0 }; b.usd += usd; b.calls++; return u; }, {}).catch(() => {}); return usd;
}
export function parse(t) {
  let s = String(t || '').trim().replace(/^```\w*\n?/, '').replace(/\n?```$/, ''); const a = s.search(/[[{]/); if (a > 0) s = s.slice(a);
  try { return JSON.parse(s); } catch {} const e = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')); if (e > 0) try { return JSON.parse(s.slice(0, e + 1).replace(/,\s*([}\]])/g, '$1')); } catch {} return null;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function ask({ uid, prompt, media = [], json = true, light = false, think = 'LOW', max = 16000, onText }) {
  if (fake) return fake({ prompt, media, json, onText });
  const k = await mayUse(uid);
  const contents = [{ role: 'user', parts: [...media, { text: prompt }] }], notes = []; let last, sent = false, tries = 0;
  for (const model of light ? LIGHT : BEST(!!k)) for (let w = way, again = 0; w < WAYS.length && tries < 9;) {
    const W = WAYS[w], config = { maxOutputTokens: max, temperature: json ? .4 : .5, ...(json && W.mime ? { responseMimeType: 'application/json' } : {}), ...(think && W.think ? { thinkingConfig: { thinkingLevel: think } } : {}) }; tries++;
    try {
      const ai = await client(k, W.v); let text = '', m = {}, stop = ''; sent = false;
      if (onText) { for await (const c of await ai.models.generateContentStream({ model, contents, config })) { if (c.text) { sent = true; text += c.text; onText(c.text, text); } m = c.usageMetadata || m; stop = (c.candidates && c.candidates[0] && c.candidates[0].finishReason) || stop; } }
      else { const r = await ai.models.generateContent({ model, contents, config }); text = r.text || ''; m = r.usageMetadata || {}; stop = (r.candidates && r.candidates[0] && r.candidates[0].finishReason) || ''; }
      way = w; await spend(uid, model, m, !!k);
      if (!json) { if (!text.trim()) throw new Error('empty ' + stop); return { text, cut: stop === 'MAX_TOKENS', model }; }
      const v = parse(text); if (v) return { value: v, model }; if (stop === 'MAX_TOKENS') max = Math.min(48000, max * 2); throw new Error('bad json ' + stop + ' ' + text.slice(0, 80));
    } catch (e) {
      if (e.code === 'noai') throw e; last = e; const s = e.status || +(/\b(4\d\d|5\d\d)\b/.exec(e.message || '') || [])[1] || 0; notes.push(`${model} ${W.v}/${w} ${s} ${String(e.message).slice(0, 260)}`); console.log('ai', notes.at(-1));
      if (sent) throw oops(502, 'The answer was cut off. Ask again.'); if (/tokens_exceeded|size exceeds/.test(e.message)) { await writeJSON('app/ai-last', { at: Date.now(), notes }).catch(() => {}); throw oops(413, 'That is too big for the included AI. Add a free Gemini key in Settings, or a shorter recording.', 'big'); } if (s === 400 || s === 404) { w++; continue; } if (s === 429 || s === 403 || again++) break; await wait(900);
    }
  }
  await writeJSON('app/ai-last', { at: Date.now(), notes }).catch(() => {});
  const s = last && last.status; throw oops(s === 429 ? 429 : 502, s === 429 ? 'The AI has reached its free limit for now. Your link is saved, so try again in a while.' : 'The AI did not answer properly. Try again in a minute.', s === 429 ? 'limit' : 'ai');
}
// Makes a picture. Used only for a project that the post never really shows.
export async function draw({ uid, prompt, ref }) {
  if (fake) return fake({ prompt, image: true, ref }); const k = await mayUse(uid); if (!process.env.GEMINI_API_KEY && !k) throw oops(503, 'No AI for pictures.', 'noai'); let last; if (process.env.GEMINI_API_KEY && (await leftFor({ uid })).usd < .045 && !k) throw oops(402, 'Not enough of the free AI is left for a picture.', 'spent');
  for (const [own, model] of [...(process.env.GEMINI_API_KEY ? [['', 'gemini-3.1-flash-lite-image'], ['', 'gemini-2.5-flash-image']] : []), ...(k ? [[k, 'gemini-2.5-flash-image']] : [])]) try {
    const r = await (await client(own, 'v1beta')).models.generateContent({ model, contents: [{ role: 'user', parts: [...(ref ? [picture(ref)] : []), { text: prompt }] }], config: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '4:3' } } }); await spend(uid, model, r.usageMetadata || {}, !!own);
    const d = (r.candidates?.[0]?.content?.parts || []).find(p => p.inlineData && p.inlineData.data); if (d) return { type: d.inlineData.mimeType || 'image/png', buf: Buffer.from(d.inlineData.data, 'base64') }; last = new Error('no image');
  } catch (e) { last = e; console.log('draw', model, String(e.message).slice(0, 300)); }
  throw last;
}
export const picture = g => ({ inlineData: { mimeType: g.type, data: g.buf.toString('base64') } });
export async function testKey(key) { const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(15000) }); return r.ok; }
