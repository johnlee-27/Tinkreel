// Tinkreel: taking a project to another AI as one file, and bringing the changed version back.
// It leans on nothing else, because the server runs this same file to check what comes in.
const Tinker = (() => {
  const arr = v => Array.isArray(v) ? v : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, num = (v, d = 0) => Number.isFinite(+v) && v !== '' && v !== null && typeof v !== 'boolean' ? +v : d, str = (v, n) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v)).trim().slice(0, n), lines = (v, n, l) => (typeof v === 'string' ? [v] : arr(v)).map(x => str(x, l)).filter(Boolean).slice(0, n), slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  const PARTS = ['project', 'wiring', 'code', 'steps', 'model'], NAME = { project: 'project details', wiring: 'wiring', code: 'code', steps: 'steps', model: '3D model', past: 'part about how it went' }, KEYS = ['bread', 'analog', 'code', 'sensors', 'power', 'motors', 'wireless', 'display', 'solder', 'mech', 'control', 'vision'];

  // ---------- making whatever comes back safe to keep ----------
  const tidy = {
    note(v) { v = obj(v); return { name: str(v.name, 70), changed: lines(v.changed, 12, 260), check: lines(v.check, 8, 260) }; },
    project(v) {
      v = obj(v); const o = {}, set = (k, n) => { if (str(v[k], n)) o[k] = str(v[k], n); }; set('title', 80); set('one_line', 160); set('what', 1200); set('level_why', 400); set('area', 24);
      if (num(v.level) > 0) o.level = Math.min(10, Math.max(1, num(v.level))); if (num(v.hours) > 0) o.hours = Math.min(400, Math.max(1, num(v.hours))); if (num(v.team) > 0) o.team = Math.min(8, Math.round(num(v.team)));
      if (obj(v.board).pick) o.board = { pick: str(v.board.pick, 60), why: str(v.board.why, 400) }; if (v.tools !== undefined) o.tools = lines(v.tools, 8, 40); if (v.learn !== undefined) o.learn = lines(v.learn, 8, 160);
      if (Object.keys(obj(v.needs)).some(k => KEYS.includes(k))) { o.needs = {}; for (const k of KEYS) { const n = Math.round(num(v.needs[k])); if (n > 0) o.needs[k] = Math.min(5, n); } }
      if (obj(v.risk).level || obj(v.risk).notes) o.risk = { level: ['low', 'medium', 'high'].includes(v.risk.level) ? v.risk.level : 'medium', notes: lines(v.risk.notes, 6, 400) };
      if (Array.isArray(v.first_steps)) o.first_steps = v.first_steps.filter(s => obj(s).title).slice(0, 4).map(s => ({ title: str(s.title, 80), tech: str(s.tech, 30), do: str(s.do, 400), hours: num(s.hours, 2) }));
      const seen = new Set(), P = arr(v.parts).filter(p => obj(p).name).slice(0, 40).map(p => { let k = slug(p.key || p.name); while (seen.has(k)) k += '-2'; seen.add(k); return { key: k, name: str(p.name, 90), spec: str(p.spec, 160), qty: Math.max(1, Math.min(200, Math.round(num(p.qty, 1)))), inr: Math.max(0, num(typeof p.inr === 'string' ? p.inr.replace(/[^\d.]/g, '') : p.inr)), optional: p.optional === true, find: str(p.find || p.name, 60), ask: str(p.ask, 200), ...(['post', 'swap', 'guess', 'you'].includes(p.from) ? { from: p.from } : {}), ...(p.at ? { at: str(p.at, 8) } : {}) }; }); if (P.length) o.parts = P;
      return Object.keys(o).length ? o : null;
    },
    wiring(v) {
      v = obj(v); const b = obj(v.board), board = b.ref ? { ref: str(b.ref, 12), name: str(b.name, 60) || 'Board', type: str(b.type, 24).toLowerCase() || 'other' } : null, volts = x => x === undefined || x === null || x === '' ? {} : { volts: num(String(x).replace(/[^\d.]/g, '')) };
      const parts = arr(v.parts).filter(p => obj(p).ref).slice(0, 40).map(p => ({ ref: str(p.ref, 12), name: str(p.name, 60) || str(p.ref, 12), value: str(p.value, 60), kind: str(p.kind, 20) || 'other', pins: lines(p.pins, 24, 20) })), nets = arr(v.nets).filter(n => arr(obj(n).pins).length).slice(0, 80).map((n, i) => ({ name: str(n.name, 40) || 'Wire ' + (i + 1), kind: ['power', 'ground'].includes(n.kind) ? n.kind : 'signal', ...volts(n.volts), pins: lines(n.pins, 24, 40) }));
      if (!parts.length || !nets.length) return null; let use = arr(v.boardPins).filter(p => obj(p).pin).slice(0, 60).map(p => ({ pin: str(p.pin, 20), use: str(p.use, 30) }));
      // Some answers forget which board pins are used, and the rule check needs them.
      if (board && !use.length) use = nets.filter(n => n.kind === 'signal').flatMap(n => n.pins.filter(p => p.startsWith(board.ref + '.')).map(p => ({ pin: p.slice(board.ref.length + 1), use: '' })));
      return { board, wifi: v.wifi === true, parts, nets, boardPins: use, notes: lines(v.notes, 12, 400) };
    },
    // Word turns straight quotes into curly ones, and no compiler takes those.
    code(v) { let c = String(typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n').trimEnd().replace(/^\n+/, '').slice(0, 120000); if (!/["']/.test(c)) c = c.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'"); return c.length > 20 ? c + '\n' : null; },
    steps(v) { const s = arr(obj(v).steps || v).filter(x => obj(x).title).slice(0, 40).map(x => ({ title: str(x.title, 120), minutes: Math.max(1, Math.min(2000, Math.round(num(x.minutes, 20)))), do: lines(x.do, 14, 600), check: str(x.check, 500), fix: str(x.fix, 500), careful: str(x.careful, 500) })); return s.length ? s : null; },
    model(v) {
      const n = (q, k, d) => Array.from({ length: k }, (_, i) => Math.max(-3000, Math.min(3000, Math.round(num(arr(q)[i], d) * 100) / 100))), S = ['box', 'cylinder', 'cone', 'sphere', 'ring', 'pipe', 'cable'], F = ['matte', 'gloss', 'metal', 'rubber', 'glass', 'glow']; v = Array.isArray(v) ? { parts: v } : obj(v);
      const P = arr(v.parts).filter(p => S.includes(obj(p).shape)).slice(0, 80).map(p => ({ name: str(p.name, 60) || 'Part', shape: p.shape, size: n(p.size, { sphere: 1, cable: 1, cylinder: 2, cone: 2, ring: 2 }[p.shape] || 3, p.shape === 'cable' ? .7 : 5).map(x => Math.max(.2, Math.abs(x))), pos: n(p.pos, 3, 0), rot: n(p.rot, 3, 0), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#cfdad7', ...(F.includes(p.finish) ? { finish: p.finish } : {}), print: p.print === true, see_through: p.see_through === true, explode: n(p.explode, 3, 0), ...(p.shape === 'cable' ? { points: arr(p.points).slice(0, 12).map(q => n(q, 3, 0)) } : {}) })).filter(p => p.shape !== 'cable' || p.points.length > 1);
      return P.length > 2 ? { about: str(v.about, 400), make: str(v.make, 600), parts: P } : null;
    },
    // How a finished project went. Only what the person or their chat knows.
    past(v) {
      v = obj(v); const amount = x => num(typeof x === 'string' ? (x.slice(0, 60).replace(/,/g, '').match(/\d+(\.\d+)?/) || [''])[0] : x), upTo = (x, n) => Math.max(0, Math.min(n, Math.round(amount(x)))), sem = upTo(v.semester, 99), said = (x, L) => { const t = x === true ? 'yes' : x === false ? 'no' : str(x, 60).toLowerCase(), f = L.find(([, re]) => re.test(t)); return f ? f[0] : ''; };
      const d = str(v.when, 20), m = /^(20\d\d)-(\d\d?)(?:-(\d\d?))?/.exec(d), t = m ? new Date(+m[1], m[2] - 1, +(m[3] || 1)) : /20\d\d/.test(d) ? new Date(d) : null, two = n => String(n).padStart(2, '0'), when = t && !isNaN(t) && t.getFullYear() > 1999 && t <= Date.now() + 864e5 ? `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}` : '';
      const o = { semester: sem > 0 && sem < 9 ? sem : 0, when, hours: upTo(v.hours, 2000), cost: upTo(v.cost, 1e6), team: upTo(v.team, 20), share: said(v.share, [['small', /small|little|less/], ['shared', /shared|half|equal|team/], ['most', /most|all|alone|solo|whole/]]), mine: str(v.mine, 900), worked: said(v.worked, [['partly', /part|some|almost|mostly/], ['no', /^(no|never|fail)|\bnot\b|n.t\b/], ['yes', /^(yes|fully|true)|work/]]), result: str(v.result, 600), problems: lines(v.problems, 10, 300), unsure: lines(v.unsure, 10, 260) };
      return Object.values(o).some(x => Array.isArray(x) ? x.length : x) ? o : null;
    }
  };
  const clean = inc => { const o = {}; for (const k of ['note', 'past', ...PARTS]) if (inc && inc[k] !== undefined && inc[k] !== null) { const v = tidy[k](inc[k]); if (v) o[k] = v; } return o; };

  // ---------- reading an AI's answer, however it is wrapped ----------
  function json(t) { // gives { v } or { cut } when it stops half way, or { bad }
    const go = s => { try { return { v: JSON.parse(s) }; } catch { return null; } }, a = t.search(/[[{]/); if (a < 0) return { bad: true };
    let depth = 0, q = false, end = -1; for (let i = a; i < t.length; i++) { const c = t[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') depth++; else if ((c === '}' || c === ']') && !--depth) { end = i + 1; break; } }
    const s = t.slice(a, end < 0 ? undefined : end), fix = x => x.replace(/[\u201c\u201d]/g, '"').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s,{[\]}])\/\/[^\n]*/g, '$1').replace(/,(\s*[\]}])/g, '$1').replace(/\bNone\b/g, 'null').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false');
    return go(s) || go(fix(s)) || (end < 0 ? { cut: true } : { bad: true });
  }
  const isCode = t => /void\s+(setup|loop)\s*\(|^\s*#include\s*[<"]|\bint\s+main\s*\(|^\s*(from\s+\w+\s+)?import\s+\w|^\s*def\s+\w+\(/m.test(t);
  function sort(v) { // which part of a project is this?
    if (Array.isArray(v)) return v.some(x => obj(x).shape) ? { model: { parts: v } } : v.some(x => obj(x).title && (x.do || x.minutes)) ? { steps: v } : v.some(x => obj(x).name && (x.inr !== undefined || x.qty)) ? { project: { parts: v } } : {};
    v = obj(v); if (v.docs || v.packs) return {}; if (PARTS.some(k => k !== 'code' ? v[k] && typeof v[k] === 'object' : typeof v.code === 'string' && isCode(v.code)) && !v.nets) return Object.fromEntries(['note', 'past', ...PARTS].filter(k => v[k]).map(k => [k, v[k]]));
    if (v.nets) return { wiring: v }; if (arr(v.steps).length) return { steps: v.steps }; if (arr(v.parts).some(p => obj(p).shape)) return { model: v }; if (arr(v.parts).length || v.one_line || v.what) return { project: v }; if (v.changed && v.name) return { note: v }; return {};
  }
  function read(raw) {
    let t = String(raw || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b\u200e\u200f\ufeff]/g, '').replace(/\\?\[\\?\[\s*tinkreel\s*\\?:\s*(\w+)\s*\\?\]\\?\]/gi, '[[tinkreel:$1]]'); const got = {}, trouble = {}, one = (k, body) => {
      const f = body.split(/^\s*(?:```|~~~).*$/m), b = f.length > 1 && !f[0].trim() ? f[1] : f[0]; if (!b.trim()) return;
      if (k === 'code') { const c = tidy.code(b); if (c) { got.code = c; delete trouble.code; if (/^\s*(\/\/|#|\/\*)?\s*(\.\.\.|\u2026)?\s*\(?(rest|remaining).{0,40}(unchanged|same|as before)/im.test(c)) trouble.code = 'short'; } return; }
      const r = json(b), v = r.v !== undefined && tidy[k](r.v); if (v) { got[k] = v; delete trouble[k]; } else if (!got[k]) trouble[k] = r.cut ? 'cut' : 'bad';
    };
    const M = [...t.matchAll(/^[\s>*_`#]*\[\[\s*tinkreel\s*:\s*([a-z0-9]+)\s*\]\][\s*_`:]*$/gim)];
    if (M.length) { M.forEach((m, i) => { const k = m[1].toLowerCase(); if (k === 'note' || k === 'past' || PARTS.includes(k)) one(k, t.slice(m.index + m[0].length, i + 1 < M.length ? M[i + 1].index : undefined)); }); if (!M.some(m => /^end$/i.test(m[1]))) { const last = M[M.length - 1][1].toLowerCase(); if (last === 'code') trouble.code = 'cut'; } }
    else {
      const blocks = [...t.matchAll(/^\s*(?:```|~~~)[^\n]*\n([\s\S]*?)(?:^\s*(?:```|~~~)\s*$|$(?![\s\S]))/gm)].map(m => m[1]); for (const b of blocks.length ? blocks : [t]) {
        const r = /^\s*[[{]/.test(b) ? json(b) : {}; if (r.v !== undefined) { const s = sort(r.v); for (const k of Object.keys(s)) { const v = tidy[k](s[k]); if (v) got[k] = v; } } else if (r.cut) trouble.project = 'cut'; else if (isCode(b)) { const c = tidy.code(b); if (c) got.code = c; }
      }
    }
    return { got, trouble, some: PARTS.some(k => got[k]) };
  }

  // ---------- taking out what nobody else should see ----------
  // Wi-Fi names, passwords, keys and phone numbers end up in code, and code gets shared. Each one becomes a word that says what belongs there.
  const blank = t => t.length < 2 || /your|x{4}|\*{3}|<.*>|enter|change.?me|placeholder/i.test(t.slice(0, 90)), what = name => {
    const w = name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase(), all = w.replace(/_/g, ''), W = w.split('_'), wifi = /wi_?fi|wlan|psk|(^|_)sta(_|$)/.test(w); if (/ssid/.test(all)) return 'YOUR_WIFI_NAME';
    if (/passw(or)?d|passphrase|passcode/.test(all) || W.some(x => ['pass', 'pwd', 'psk', 'wifipass', 'pword'].includes(x))) return wifi ? 'YOUR_WIFI_PASSWORD' : 'YOUR_PASSWORD'; if (/apikey|accesskey|privatekey|writekey|readkey|token|secret|webhook/.test(all) || W.includes('auth') || W.includes('appid')) return 'YOUR_KEY'; return '';
  };
  function hide(code) {
    let n = 0; const Q = `"(?:\\\\.|[^"\\\\\n])*"|'(?:\\\\.|[^'\\\\\n])*'`, put = (q, w) => { if (blank(q.slice(1, -1))) return q; n++; return q[0] + w + q[0]; };
    let t = String(code || '').replace(new RegExp(`(#[ \\t]*define[ \\t]+(\\w+)[ \\t]+|\\b([A-Za-z_]\\w*)[ \\t]*(?:\\[[^\\]\\n]{0,40}\\][ \\t]*)?(?:PROGMEM[ \\t]*)?=[ \\t]*(?:(?:F|String)[ \\t]*\\([ \\t]*)?|["'](\\w+)["'][ \\t]*:[ \\t]*)(${Q})`, 'g'), (all, a, d, v, k, q) => { const w = what(d || v || k); return w ? a + put(q, w) : all; });
    // The name and password written straight into the call that connects.
    t = t.replace(/\b(WiFi\w*|wifi\w*|wlan|Blynk|sta_if|station)\s*\.\s*(begin|addAP|connect|softAP)\s*\(([^()\n]*)\)/g, (all, o, f, args) => { const S = args.match(new RegExp(Q, 'g')); if (!S) return all; const words = f === 'softAP' ? ['', 'YOUR_WIFI_PASSWORD'] : S.length > 2 ? ['YOUR_KEY', 'YOUR_WIFI_NAME', 'YOUR_WIFI_PASSWORD'] : /^\s*["']/.test(args) ? ['YOUR_WIFI_NAME', 'YOUR_WIFI_PASSWORD'] : S.length > 1 ? ['YOUR_WIFI_NAME', 'YOUR_WIFI_PASSWORD'] : ['YOUR_WIFI_PASSWORD']; let i = 0; return all.replace(args, () => args.replace(new RegExp(Q, 'g'), q => { const w = words[i++]; return w ? put(q, w) : q; })); });
    const swap = (re, by) => { t = t.replace(re, (...m) => { n++; return typeof by === 'string' ? by : by(...m); }); };
    swap(/\bAIza[\w-]{30,}|\bsk-[\w-]{20,}|\bgh[pousr]_\w{30,}|\b\d{8,10}:AA[\w-]{30,}/g, 'YOUR_KEY'); swap(/([?&](?:api_?key|key|token|auth|appid|secret)=)(?!YOUR)[\w-]{8,}/gi, (_, a) => a + 'YOUR_KEY'); swap(/(\+91[\s-]?)[6-9]\d{4}[\s-]?\d{5}\b/g, (_, a) => a + 'XXXXXXXXXX'); swap(/(["'])((?:91|0)?)[6-9]\d{9}\1/g, (_, q, a) => q + a + 'XXXXXXXXXX' + q);
    return { code: t, n };
  }

  // ---------- putting a new version on top of the old one ----------
  const live = (it, pack) => ({ a: it.a, p: Object.fromEntries(['wiring', 'code', 'steps', 'model'].filter(k => pack && pack[k]).map(k => [k, pack[k]])), t: { ticks: arr(pack && pack.ticks), wires: arr(pack && pack.wires) } });
  const pins = n => arr(n.pins).map(String).sort().join('|');
  function apply(now, inc) { // work already ticked off stays ticked, as long as that wire or step is still exactly the same
    const a = { ...now.a, ...(inc.project || {}) }, check = inc.note ? inc.note.check : []; if (check.length) a.check = check; else delete a.check;
    const p = { ...now.p }; for (const k of ['wiring', 'code', 'steps', 'model']) if (inc[k]) p[k] = inc[k]; const t = { ...now.t }, kept = (was, L, key) => { const s = new Set(was.map(key)); return L.map((x, i) => s.has(key(x)) ? i : -1).filter(i => i >= 0); };
    if (inc.steps) { const S = arr(now.p.steps), T = new Set(t.ticks); t.ticks = kept(S.filter((_, i) => T.has(i)), inc.steps, s => JSON.stringify([slug(s.title), arr(s.do)])); }
    if (inc.wiring) { const N = arr(now.p.wiring && now.p.wiring.nets), T = new Set(t.wires); t.wires = kept(N.filter((_, i) => T.has(i)), inc.wiring.nets, pins); } return { a, p, t };
  }
  // A shop price only carries over to a part that is still the same part.
  const shopFor = (shop, was, a) => { if (!shop || !shop.items) return shop; const old = new Map(arr(was.parts).map(p => [p.key, p])), items = {}; for (const p of arr(a.parts)) { const o = old.get(p.key); if (o && shop.items[p.key] && o.name === p.name && o.spec === p.spec) items[p.key] = shop.items[p.key]; } return { ...shop, items }; };

  // ---------- the versions a project has been through ----------
  const bank = (rec, now) => { if (!rec || !arr(rec.list).length) return { cur: 1, list: [{ v: 1, at: Date.now(), by: 'app', name: 'Made by Tinkreel', changed: [], ...now }] }; return { ...rec, list: rec.list.map(x => x.v === rec.cur ? { ...x, ...now } : x) }; };
  const add = (rec, next, by, name, changed = []) => { const v = Math.max(...rec.list.map(x => x.v)) + 1, list = [...rec.list, { v, at: Date.now(), by, name: name || 'Changed by you', changed, ...next }]; while (list.length > 12) list.splice(list.findIndex(x => x.v !== 1 && x.v !== rec.cur), 1); return { cur: v, list }; };
  const meta = rec => rec ? { cur: rec.cur, list: rec.list.map(({ v, at, by, name, changed }) => ({ v, at, by, name, changed })) } : { cur: 1, list: [] };

  // The first version of a project that came in finished is the one that was really built.
  const begin = (a, p, t) => ({ cur: 1, list: [{ v: 1, at: Date.now(), by: 'you', name: 'As you built it', changed: [], a, p, t }] });

  // ---------- what is different ----------
  function codeDiff(x, y) {
    const A = String(x || '').replace(/\s+$/, '').split('\n'), B = String(y || '').replace(/\s+$/, '').split('\n'), n = A.length, m = B.length, same = (i, j) => A[i].trim() === B[j].trim(); if (!x) return { plus: m, minus: 0, rows: B.map(t => ['+', t]) }; if (n * m > 4e6) return { plus: m, minus: n, rows: [] };
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = same(i, j) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const all = []; let i = 0, j = 0; while (i < n || j < m) { if (i < n && j < m && same(i, j)) { all.push([' ', B[j]]); i++; j++; } else if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) all.push(['-', A[i++]]); else all.push(['+', B[j++]]); }
    const real = r => r[0] !== ' ' && r[1].trim(), near = all.map((_, k) => all.slice(Math.max(0, k - 2), k + 3).some(r => r[0] !== ' ')), rows = []; all.forEach((r, k) => { if (near[k]) rows.push(r); else if (rows.length && rows[rows.length - 1][0] !== '~') rows.push(['~', '']); }); if (rows.length && rows[rows.length - 1][0] === '~') rows.pop();
    return { plus: all.filter(r => r[0] === '+' && real(r)).length, minus: all.filter(r => r[0] === '-' && real(r)).length, rows };
  }
  function diff(was, now) {
    const out = [], group = (k, rows, more = {}) => { if (rows.length || more.code) out.push({ k, rows, ...more }); }, P = arr(was.a.parts), Q = arr(now.a.parts), by = L => new Map(L.map(p => [p.key, p])), o = by(P), w = by(Q), q = p => (p.qty > 1 ? p.qty + ' × ' : '') + p.name;
    group('Parts', [...Q.filter(p => !o.has(p.key)).map(p => ['+', q(p), p.spec]), ...P.filter(p => !w.has(p.key)).map(p => ['-', q(p), '']), ...Q.filter(p => o.has(p.key)).map(p => { const b = o.get(p.key), c = []; if (b.name !== p.name) c.push('was ' + b.name); if (b.spec !== p.spec && p.spec) c.push('now ' + p.spec); if (b.qty !== p.qty) c.push(`${p.qty} instead of ${b.qty}`); if (b.inr !== p.inr) c.push(`about ₹${p.inr} instead of ₹${b.inr}`); if (b.optional !== p.optional) c.push(p.optional ? 'now optional' : 'no longer optional'); return c.length ? ['~', p.name, c.join(', ')] : null; }).filter(Boolean)]);
    if (now.p.wiring !== was.p.wiring) {
      const nm = W => { const m = new Map(arr(W && W.parts).map(p => [p.ref, p.name])); if (W && W.board) m.set(W.board.ref, W.board.name); return p => { const k = String(p).indexOf('.'), r = String(p).slice(0, k); return k > 0 ? `${m.get(r) || r} ${String(p).slice(k + 1)}` : p; }; }, a = arr(was.p.wiring && was.p.wiring.nets), b = arr(now.p.wiring && now.p.wiring.nets), na = nm(was.p.wiring), nb = nm(now.p.wiring), told = (n, f) => arr(n.pins).map(f).join(' to '), key = (n, f) => arr(n.pins).map(f).sort().join('|'), A = new Set(a.map(n => key(n, na))), B = new Set(b.map(n => key(n, nb)));
      group('Wiring', [...b.filter(n => !A.has(key(n, nb))).map(n => ['+', n.name, told(n, nb)]), ...a.filter(n => !B.has(key(n, na))).map(n => ['-', n.name, told(n, na)])]);
    }
    if (now.p.code !== was.p.code) { const c = codeDiff(was.p.code, now.p.code); if (c.plus || c.minus) group('Code', [], { code: c }); }
    if (now.p.steps !== was.p.steps) { const a = arr(was.p.steps), b = arr(now.p.steps), A = new Map(a.map(s => [slug(s.title), s])), B = new Set(b.map(s => slug(s.title))), flat = s => JSON.stringify([arr(s.do), s.check || '', s.fix || '', s.careful || '']); group('Steps', [...b.filter(s => !A.has(slug(s.title))).map(s => ['+', s.title, '']), ...a.filter(s => !B.has(slug(s.title))).map(s => ['-', s.title, '']), ...b.filter(s => A.has(slug(s.title)) && flat(A.get(slug(s.title))) !== flat(s)).map(s => ['~', s.title, 'rewritten'])]); }
    if (now.p.model !== was.p.model) { const a = arr(was.p.model && was.p.model.parts), b = arr(now.p.model && now.p.model.parts), nA = new Set(a.map(p => p.name)), nB = new Set(b.map(p => p.name)), form = p => JSON.stringify([p.shape, p.size, p.pos, p.color]), mA = new Map(a.map(p => [p.name, form(p)])); const moved = b.filter(p => mA.has(p.name) && mA.get(p.name) !== form(p)).length; group('3D model', [...[...nB].filter(n => !nA.has(n)).map(n => ['+', n, '']), ...[...nA].filter(n => !nB.has(n)).map(n => ['-', n, '']), ...(moved ? [['~', `${moved} ${moved === 1 ? 'piece' : 'pieces'} moved, resized or recoloured`, '']] : [])]); }
    group('About the project', [['title', 'Name'], ['one_line', 'Summary'], ['what', 'How it works'], ['risk', 'Safety notes'], ['first_steps', 'What to learn first'], ['tools', 'Tools']].filter(([k]) => JSON.stringify(was.a[k] ?? null) !== JSON.stringify(now.a[k] ?? null)).map(([k, t]) => ['~', t, typeof now.a[k] === 'string' ? now.a[k] : 'rewritten']));
    return out;
  }

  // ---------- the file that goes out ----------
  const BACK = `When I write the word EXPORT, answer with the new version of the project in one single code block, so I can copy it in one go. If you can make files, also give me the same text as a .txt file.

Build that block from these parts, in this order. Each one begins with its marker, alone on a line:
[[tinkreel:start]], [[tinkreel:note]], [[tinkreel:project]], [[tinkreel:wiring]], [[tinkreel:code]], [[tinkreel:steps]], [[tinkreel:model]], [[tinkreel:end]]

- note is JSON: {"name":"this version in under 8 words","changed":["one line for each change and why"],"check":["anything you are not sure of, and how I can test it myself"]}
- project, wiring, steps and model are strict JSON: double quotes, no comments, no commas before a closing bracket.
- code is the plain sketch exactly as I should paste it into the Arduino IDE.
- Leave out a part that did not change at all. Send a part that did change in full. Never write "rest unchanged" or "..." inside it.
- A change has to be carried through everywhere it matters. A new sensor belongs in the parts, the wiring, the code, the steps and the 3D model.
- Keep the "key" of a part that stays the same. Give a new part a new key.
- If the answer gets too long, stop at the end of a part, write CONTINUE outside the code block, and carry on with the next part in a new code block when I say so.`;
  const FORMS = `project: {"title","one_line" (under 14 words),"what" (2 to 4 plain sentences),"level" (1 to 10),"level_why","hours" (hands-on, with debugging),"board":{"pick","why"},"needs":{skill: 1 to 5},"first_steps":[{"title","tech","do","hours"}],"parts":[{"key","name","spec","qty","inr","optional","find","ask"}],"tools":[],"risk":{"level":"low|medium|high","notes":[]},"learn":[]}
  level: 1 blinks an LED, 2 one sensor on an Uno, 4 a first ESP32 build from an example, 5 a small motor and battery build, 6 a custom PCB or robot arm, 7 a self-balancing robot, 8 a kit quadcopter, 10 research work.
  skills: bread, analog, code, sensors, power, motors, wireless, display, solder, mech, control, vision.
  inr is the counter price of one piece in rupees. find is what to type in a shop's search box. ask is what to say at the counter.
wiring: {"board":{"ref":"U1","name","type":"esp32|uno|nano|esp8266|other"},"wifi":true or false,"parts":[{"ref":"U2","name","value","kind":"sensor|led|resistor|capacitor|motor|driver|display|power|switch|transistor|diode|other","pins":[]}],"nets":[{"name","kind":"power|ground|signal","volts","pins":["U1.GPIO4","U2.DATA"]}],"boardPins":[{"pin":"GPIO4","use":"digital in|digital out|pwm|adc|i2c|spi|uart|onewire"}],"notes":[]}
  Each pin is in one net only. "board" is null when there is no microcontroller.
steps: [{"title","minutes","do":["one action each"],"check":"what I should see if it worked","fix":"the most likely mistake if it did not","careful":"a real danger, or empty"}]
model: {"about","make","parts":[{"name","shape","size","pos","rot","color":"#rrggbb","finish":"matte|gloss|metal|rubber|glass|glow","print":true for pieces I would 3D print,"see_through","explode"}]}
  In millimetres. Y is up, the front faces +Z, it stands on y = 0. pos is the centre of the piece, rot is in degrees, explode is how far the piece moves when the model is opened up.
  Shapes and size: box [x,y,z], cylinder and cone [radius,height], sphere [radius], ring [radius,tube radius], pipe [outer radius,inner radius,height], cable [radius] with "points":[[x,y,z]].`;
  const JOBS = {
    change: ['Change something', 'What do you want to change?', 'Use a PIR sensor, and save photos to a memory card', w => `I want to change this project. ${w || 'Ask me what I want to change.'}`],
    check: ['Find mistakes', 'Does anything look wrong to you?', 'The camera restarts when Wi-Fi turns on', w => `Go through the whole project and look for mistakes: parts that don't work together, wrong or unsafe wiring, code that won't compile or doesn't match the wiring, missing parts or steps, and wrong prices.${w ? ' This looks wrong to me: ' + w : ''}`],
    build: ['Help me build it', 'Where are you stuck?', 'Upload fails at step 6', w => `I am building this now. Take me through it one step at a time, and wait for me to say what happened before you go on.${w ? ' I am stuck here: ' + w : ''}`]
  };
  const nice = o => { // one line for each entry, so a person can read it too
    if (Array.isArray(o)) return '[\n' + o.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]'; return '{\n' + Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && v.some(x => x && typeof x === 'object') ? '[\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : JSON.stringify(v)}`).join(',\n') + '\n}';
  };
  const KEEP = ['title', 'one_line', 'area', 'what', 'level', 'level_why', 'hours', 'board', 'needs', 'first_steps', 'parts', 'tools', 'risk', 'learn'];
  function file({ it, pack, job = 'change', want = '', me = '', faults = [], done = '', ver = 1 }) {
    const a = it.a, L = v => arr(v).filter(Boolean).map(x => '- ' + x).join('\n'), p = pack || {}, have = ['wiring', 'code', 'steps', 'model'].filter(k => p[k]), miss = ['wiring', 'code', 'steps', 'model'].filter(k => !p[k]), out = [];
    out.push(`# ${a.title}

This file holds my whole electronics project. It comes from Tinkreel, a website that turns a saved reel or post into a first plan.

## What I want
${JOBS[job][3](want.trim())}

## Before you start
- An AI made this plan from a short post. Treat it as a first draft, not as something proven. The guesses listed below are the first place to look.
- In your first answer, keep it short: tell me what you would change, what else that touches, and any mistake you noticed. Ask me at most three questions. Don't send the whole project yet.
- Check pinouts, voltages and libraries against the datasheet or the maker's page if you can search. If you can't, say so. When you are not sure, say "not sure" instead of guessing.
- Explain things at my level, and say why.
- Stop me if anything involves mains voltage, lithium cells, high current, heat, lasers or spinning blades, and tell me how to do it safely.`);
    if (me) out.push(`## About me\n${me}`); if (done) out.push(`## How far I am\n${done}`);
    out.push(`## Where the project comes from\n${it.url ? 'Original post: ' + it.url + '\n' : ''}${arr(a.seen).length ? 'What the post showed:\n' + L(a.seen.map(s => `${s.at ? s.at + ' ' : ''}${s.what}`)) : arr(a.from_source).length ? 'What the post said:\n' + L(a.from_source) : 'Nothing is recorded about what the post showed.'}${arr(a.filled_in).length ? '\n\nWhat was guessed, because the post did not say:\n' + L(a.filled_in) : ''}${arr(a.swaps).length ? '\n\nSwapped for parts sold in Mumbai:\n' + L(a.swaps.map(s => `${s.from} became ${s.to}. ${s.why}`)) : ''}${arr(a.check).length ? '\n\nStill to be checked:\n' + L(a.check) : ''}`);
    out.push(`## What a simple rule check says about the wiring\n${p.wiring ? faults.length ? L(faults) : 'No common mistakes found. It only knows a few rules, so look for yourself too.' : 'There is no wiring yet.'}\nThe code has not been compiled.`);
    out.push(`## Sending it back to Tinkreel\n${BACK}\n\nWhat each part looks like:\n${FORMS}`);
    out.push(`## The project now (version ${ver})\nIt is written in the same form you should send it back in.${miss.length ? ` Not made yet: ${miss.map(k => NAME[k]).join(', ')}. ${job === 'change' || job === 'build' ? 'Make them too, once we agree on the design.' : 'Offer to make them.'}` : ''}`);
    out.push(`[[tinkreel:start]]\n[[tinkreel:project]]\n${nice(Object.fromEntries(KEEP.filter(k => a[k] !== undefined && a[k] !== null).map(k => [k, a[k]])))}\n${have.map(k => `[[tinkreel:${k}]]\n${k === 'code' ? p.code.trim() : nice(p[k])}`).join('\n')}\n[[tinkreel:end]]\n\nRemember: talk it over with me first. Send the new version only when I write EXPORT.`);
    return out.join('\n\n') + '\n';
  }
  const reminder = title => `EXPORT\n\nSend me the version of "${title}" we ended up with, in the form that Tinkreel can read.\n\n${BACK.replace('When I write the word EXPORT, answer', 'Answer')}\n\nWhat each part looks like:\n${FORMS}\n`;
  const again = (title, trouble) => `The version of "${title}" you sent is not complete. Send ${Object.entries(trouble).map(([k, w]) => `the ${NAME[k]} (${w === 'cut' ? 'it stops half way' : w === 'short' ? 'part of it was left out' : 'it is not valid JSON'})`).join(' and ')} again, in full, in one code block. Begin each with its marker alone on a line, such as [[tinkreel:${Object.keys(trouble)[0]}]], and finish with [[tinkreel:end]].`;
  // ---------- a project that is already finished ----------
  // The words a person pastes into the chat where they made it. It asks for the same kind of file, plus how it went.
  const PAST = `I finished an electronics project and I want to keep it on Tinkreel, a website for hardware projects. Write one file that holds the whole project, so the website can read it.

## Where to look
- Use everything we made and said in this chat: the code, the parts, the wiring, my photos and files.
- If the project is not in this chat, ask me for my code, photos, report or notes first. If there is more than one project here, ask me which one.

## Rules
- Describe it the way I really built it, with the final code. Don't improve it, and don't add parts I didn't use.
- Don't make anything up. Leave out what you don't know. Anything you worked out yourself, such as a wire you read from the code, goes under "unsure".
- "level", "needs" and shop prices are your own fair estimate. Be strict, and don't flatter me.
- Take out Wi-Fi names, passwords, keys, tokens and phone numbers. Write YOUR_WIFI_NAME, YOUR_WIFI_PASSWORD or YOUR_KEY in their place.

## Before you write it
Ask me, in one short message, only for what you can't find here: which semester and month it was, how many hours and how much money it took, who did what, whether it worked in the end, and what went wrong. If I answer "skip", go on without it.

## What to give me
Then make one text file called tinkreel-project.txt. Not a PDF, and not a summary. If you can't make files, put exactly the same text in one single code block.

Build it from these parts, in this order. Each one begins with its marker, alone on a line:
[[tinkreel:start]], [[tinkreel:project]], [[tinkreel:past]], [[tinkreel:wiring]], [[tinkreel:code]], [[tinkreel:steps]], [[tinkreel:model]], [[tinkreel:end]]

- project, past, wiring, steps and model are strict JSON: double quotes, no comments, no commas before a closing bracket.
- project and past always have to be there. Leave out any other part, with its marker, if you don't know enough for it.
- code is the final program, complete, exactly as it ran. Any language is fine. If there are several files, put them one after the other, each under a comment with its file name. Never write "..." or "rest unchanged".
- steps say how I built it, in order, so that someone else could build it too.
- model is a simple 3D model of how the finished thing looks, from my photos or from what I told you.
- If the answer gets too long, stop at the end of a part, write CONTINUE outside the code block, and carry on with the next part when I say so.

What each part looks like:
${FORMS.replace(/"first_steps":\[[^\]]*\],/, '')}
past: {"semester":1 to 8,"when":"2026-11","hours":what it took in total,"cost":rupees I spent in total,"team":how many of us,"share":"most|shared|small" for how much of the work was mine,"mine":"what I did myself, in two or three sentences","worked":"yes|partly|no","result":"what it did in the end","problems":["what went wrong, and how it was solved"],"unsure":["what you worked out yourself or are not certain of"]}
`;
  return { file, reminder, again, read, clean, hide, PAST, live, apply, diff, shopFor, bank, begin, add, meta, JOBS, NAME, PARTS };
})();
globalThis.Tinker = Tinker;
