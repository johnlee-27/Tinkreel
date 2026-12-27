// One good picture for every project, always of the project itself: the clearest moment of the reel, cropped to it,
// or a picture from the post. When the post never shows it, only its parts, a picture of the project is made instead.
import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { chmod, copyFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { files } from './store.mjs';
import { ask, draw, picture } from './ai.mjs';
const run = promisify(execFile); let tool = null;
// It opens files other people sent, so it gets no network, none of the server's settings, and a time limit.
const ALONE = { timeout: 60000, maxBuffer: 1e6, env: { PATH: '/usr/bin:/bin' }, killSignal: 'SIGKILL' };
async function ffmpeg(args) {
  if (!tool) { const from = [process.env.FFMPEG, join(process.env.LAMBDA_TASK_ROOT || '/var/task', 'netlify/bin/ffmpeg'), join(process.cwd(), 'netlify/bin/ffmpeg')].find(p => p && existsSync(p)); if (!from) throw new Error('no ffmpeg'); const to = join(tmpdir(), 'rtb-ffmpeg'); if (!existsSync(to)) await copyFile(from, to); await chmod(to, 0o755); tool = to; }
  return run(tool, ['-v', 'error', '-y', '-protocol_whitelist', 'file', ...args], ALONE);
}
const ext = t => /png/.test(t) ? 'png' : /webp/.test(t) ? 'webp' : /webm/.test(t) ? 'webm' : /quicktime/.test(t) ? 'mov' : /video/.test(t) ? 'mp4' : 'jpg';
const about = a => `${a.title}: ${a.one_line}. ${String(a.what || '').slice(0, 400)}`;

const W = 880, H = 660;
// Turn the box around the project into a 4:3 crop with some air around it.
export function crop(box, w, h) {
  const b = Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[2] > box[0] && box[3] > box[1] ? box.map(v => Math.min(1000, Math.max(0, v)) / 1000) : [.28, .1, .72, .9];
  const cx = (b[1] + b[3]) / 2 * w, cy = (b[0] + b[2]) / 2 * h; let cw = Math.max((b[3] - b[1]) * w, (b[2] - b[0]) * h * 4 / 3) * 1.16; cw = Math.min(Math.max(cw, Math.min(w, h * 4 / 3) * .42), w, h * 4 / 3); const ch = cw * .75;
  const even = v => Math.max(2, Math.floor(v / 2) * 2); return { w: even(cw), h: even(ch), x: Math.round(Math.min(w - cw, Math.max(0, cx - cw / 2))), y: Math.round(Math.min(h - ch, Math.max(0, cy - ch / 2))) };
}
// JPEG, PNG and WebP all carry their size near the start.
export function sizeOf(b) {
  if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i < b.length - 9) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } }
  if (b.toString('latin1', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)]; return null;
}
export async function makeThumb({ uid, id, a, video, secs, pics = [], make = true }) {
  const dir = await mkdtemp(join(tmpdir(), 'rtb-')), at = n => join(dir, n);
  try {
    let list = [], full = null, spare = null;
    if (video) try {
      const src = at('in.' + ext(video.type)); await writeFile(src, video.buf); let len = secs || 0; if (!len) { const e = await run(tool || (await ffmpeg(['-version']), tool), ['-protocol_whitelist', 'file', '-i', src], ALONE).catch(x => x); const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(e.stderr || ''); len = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 20; }
      const n = Math.min(18, Math.max(4, Math.round(len / 1.4))), step = len / n; await ffmpeg(['-i', src, '-vf', `fps=1/${step.toFixed(3)}`, '-frames:v', String(n), '-q:v', '2', at('b%02d.jpg')]); await ffmpeg(['-i', at('b%02d.jpg'), '-vf', 'scale=300:-2', '-q:v', '5', at('f%02d.jpg')]);
      for (const f of (await readdir(dir)).filter(x => /^f\d+\.jpg$/.test(x)).sort()) list.push({ type: 'image/jpeg', buf: await readFile(at(f)) }); full = async i => at(`b${String(i + 1).padStart(2, '0')}.jpg`);
    } catch (e) { console.log('frames', e.message.slice(0, 200)); list = []; full = null; }
    if (!list.length && pics.length) { const use = pics.slice(0, 8); for (const [i, p] of use.entries()) { await writeFile(at('p' + i + '.' + ext(p.type)), p.buf); await ffmpeg(['-i', at('p' + i + '.' + ext(p.type)), '-frames:v', '1', '-vf', 'scale=300:-2', '-q:v', '5', at('s.jpg')]).then(async () => list.push({ i, type: 'image/jpeg', buf: await readFile(at('s.jpg')) })).catch(() => {}); } full = async k => { const p = use[list[k].i]; await ffmpeg(['-i', at('p' + list[k].i + '.' + ext(p.type)), '-frames:v', '1', '-q:v', '2', at('big.jpg')]); return at('big.jpg'); }; }
    if (list.length) {
      const { value: v } = await ask({ uid, light: true, max: 600, media: list.flatMap((p, i) => [{ text: `Picture ${i + 1}` }, picture(p)]), prompt: `These are ${list.length} pictures from a post about this hardware project.\n${about(a)}\nIt becomes the small picture in a list, where a person has to see at a glance which project it is. Pick the picture that shows the PROJECT ITSELF, built and in one piece, or at least its working prototype: whole, sharp, large and well lit. When two are about as good, take the one without a caption across it. Avoid pictures that are mostly text, code, a menu, a face or empty. Reply with only JSON: {"best":3,"shows":"project"}. shows says what that picture really shows: "project" for the built project, "parts" for loose parts, a bare module, a diagram or an unfinished pile of wires, "none" for anything else. If the project is one single board, that board is the project.` });
      const k = Math.round(+v.best) - 1; if (['project', 'parts', true].includes(v.shows) && list[k]) {
        const big = await full(k), buf = await readFile(big), [w, h] = sizeOf(buf) || [720, 1280]; await ffmpeg(['-i', big, '-frames:v', '1', '-vf', 'scale=600:-2', '-q:v', '4', at('mid.jpg')]);
        const { value: d } = await ask({ uid, light: true, max: 400, media: [picture({ type: 'image/jpeg', buf: await readFile(at('mid.jpg')) })], prompt: `Find the hardware project in this picture: ${a.title}, ${a.one_line}. Draw one box around the whole object, leaving out captions, logos and interface around it. Reply with only JSON: {"box_2d":[ymin,xmin,ymax,xmax]} with whole numbers from 0 to 1000.` }).catch(() => ({ value: {} }));
        const c = crop(d.box_2d, w, h); await ffmpeg(['-i', big, '-frames:v', '1', '-vf', `crop=${c.w}:${c.h}:${c.x}:${c.y},scale=${W}:${H}`, '-q:v', '3', at('out.jpg')]); spare = await readFile(at('out.jpg')); if (v.shows !== 'parts') return await put(uid, id, spare, 'image/jpeg', 'reel');
      }
    }
    if (!make) return null; let g; try { g = await draw({ uid, ref: spare && { type: 'image/jpeg', buf: spare }, prompt: `A realistic product photo of this student hardware project, finished, assembled and working: ${about(a)}${(a.seen || []).length ? ` In the post it looks like this: ${a.seen.slice(0, 5).map(s => s.what).join('; ')}.` : ''} It is used as a small picture in a list, so the whole thing has to be recognised at a glance by its shape and what it does. Show the one finished object, whole and centred, filling most of the frame, three-quarter view, on a plain soft grey-green desk with daylight and a gentle shadow. Never show loose parts, a parts layout, a diagram or a bare board unless the project is one. No people, no text, no logos.${spare ? ' The attached picture shows its parts: use the same parts and colours.' : ''}` }); } catch (e) { if (spare) return await put(uid, id, spare, 'image/jpeg', 'reel'); throw e; }
    let buf = g.buf, type = g.type; try { await writeFile(at('g.' + ext(type)), buf); const s = sizeOf(buf), c = s && crop([0, 0, 1000, 1000], ...s); await ffmpeg(['-i', at('g.' + ext(type)), '-frames:v', '1', '-vf', `${c ? `crop=${c.w}:${c.h}:${c.x}:${c.y},` : ''}scale=${W}:${H}`, '-q:v', '3', at('out.jpg')]); buf = await readFile(at('out.jpg')); type = 'image/jpeg'; } catch {}
    return await put(uid, id, buf, type, 'made');
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
export async function put(uid, id, buf, type, from) { await files().set(`thumb/${uid}/${id}`, new Blob([buf], { type }), { metadata: { type } }); return { thumb: Date.now(), thumbBy: from }; }
