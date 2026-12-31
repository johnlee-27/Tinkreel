// Tinkreel: what the app knows. The person's level, how hard a project is, and where that puts it.
const $ = id => document.getElementById(id);
const { SK, KEYS, LEVELS, BRANCH, ROLES, USES } = Levels;
const SAY = { bread: 'breadboard wiring', analog: 'analog circuits', code: 'coding', sensors: 'sensors', power: 'power and batteries', motors: 'motors', wireless: 'Wi-Fi and Bluetooth', display: 'displays', solder: 'soldering', mech: 'mechanical work', control: 'control systems', vision: 'machine vision' };
const TOOLS = ['Soldering iron', 'Multimeter', '3D printer access', 'Wire stripper', 'Hot glue gun', 'Drill', 'Oscilloscope', 'Bench power supply'];
const COMMON = [['arduino-uno', 'Arduino Uno'], ['esp32-devkit', 'ESP32 board'], ['breadboard', 'Breadboard'], ['jumper-wires', 'Jumper wires'], ['usb-cable', 'USB cable'], ['resistor-kit', 'Resistor kit'], ['led', 'LEDs'], ['ldr', 'LDR'], ['n-mosfet', 'N-channel MOSFET'], ['tcs34725', 'TCS34725 colour sensor'], ['rgb-led', 'RGB LED'], ['lcd-16x2', '16x2 LCD'], ['ultrasonic-hc-sr04', 'HC-SR04 ultrasonic'], ['servo-sg90', 'SG90 servo'], ['dht11', 'DHT11 or DHT22'], ['l298n', 'L298N motor driver']];
const SHOPS = [['Visha World', '357 Lamington Road, Ganesh Bhavan, 1st floor, opposite the police station. Monday to Saturday, 10.30 am to 7 pm.', 'https://vishaworld.com/'], ['Macnet Technology', '18 Shree Ganesh Bhavan, 357 Lamington Road. Lists Arduino boards, gas and temperature sensors.', 'https://m.indiamart.com/macnet-technology/photos.html'], ['Bombay Electronics', '13-B Shamrao Vithal Marg, off Lamington Road. Lists ESP32 boards, sensor modules, motors and shields.', 'https://m.indiamart.com/bombayelectronics-mumbai/profile.html'], ['Rajguru Electronics', '3rd floor, Manek Chamber, 399 Dr D. Bhadkamkar Marg. Lists ESP32, NodeMCU and ESP32-CAM boards.', 'https://m.indiamart.com/rajguruelectronics/wifi-modules.html']];
const ME0 = { name: '', branch: 'extc', known: [], semester: 2, termStart: '2027-01-11', termEnd: '2027-04-03', freeFrom: '', hoursTerm: 5, examWeeks: 2, holidayWeeks: 6, hoursHoliday: 20, budget: 1500, tools: [], skills: {} };


const TK0 = () => ({ job: 'change', want: '', me: true, paste: '', got: null, open: new Set(), vers: null });
const S = { me: ME0, box: {}, ideas: new Map(), built: new Map(), pings: new Map(), pack: {}, chat: [], tk: TK0(), packAt: 0, tab: 'overview', q: '', area: '', only: '', pin: 0 };
const busy = new Map(); // short waits in this browser, such as a price check
let openId = null; const drafts = { ask: '' };

// ---------- helpers ----------
const day = d => d ? new Date(d + 'T00:00') : null;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nice = d => d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }) : '';
const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const num = (v, d = 0) => Number.isFinite(+v) && v !== '' && v !== null ? +v : d;
const plural = (n, w, m = w + 's') => `${n} ${n === 1 ? w : m}`;
const ago = t => { const m = Math.max(0, Date.now() - num(t)) / 6e4; return m < 60 ? 'Just now' : m < 1440 ? plural(Math.round(m / 60), 'hour') + ' ago' : m < 10080 ? plural(Math.round(m / 1440), 'day') + ' ago' : new Date(num(t)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const list = a => arr(a).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
const web = u => /^https:\/\//i.test(u || '') ? u : '';
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

const site = u => { const h = (() => { try { return new URL(u).hostname.replace(/^www\.|^m\./, ''); } catch { return ''; } })(); return /instagram\.com$/.test(h) ? 'Instagram' : /linkedin\.com$|lnkd\.in$/.test(h) ? 'LinkedIn' : /youtube\.com$|youtu\.be$/.test(h) ? 'YouTube' : h; };

// The robot is one rendered picture with a blank screen. Its face is drawn on top.
const EYE = (d, x = 160, y = 246) => [x, 428.6 - x].map(c => d(c, y)).join('');
const FACE = {
  open: EYE((x, y) => `<rect x="${x - 20}" y="${y - 32}" width="40" height="65" rx="20"/>`) + '<path d="M201 283q13.3 13 26.6 0"/>', happy: EYE((x, y) => `<path class="w" d="M${x - 25} ${y + 13}q25 -40 50 0"/>`) + '<path d="M201 281q13.3 14 26.6 0"/>',
  sleep: EYE((x, y) => `<path class="w" d="M${x - 24} ${y + 8}q24 18 48 0"/>`) + '<path d="M203 284q11.3 10 22.6 0"/>', sad: EYE((x, y) => `<rect x="${x - 18}" y="${y - 16}" width="36" height="42" rx="18"/>`) + '<path d="M201 293q13.3 -13 26.6 0"/>', off: ''
};
const bot = (m = 'open', cls = '') => `<span class="bot${m === 'busy' ? ' busy' : ''}${cls ? ' ' + cls : ''}" aria-hidden="true"><img src="/robot.webp" alt="" width="429" height="520" decoding="async"><svg viewBox="0 0 429 520"><g class="eye">${FACE[m] ?? FACE.open}</g></svg></span>`;
// ---------- one Back closes what is open ----------
// Something open on top of a page adds one step to the history, and takes it away again however it is closed. So Back closes it and leaves the
// page as it was, the next Back goes to the page before, and phones that close a sheet by themselves don't need a second Back.
const Back = (() => {
  const top = []; let wait = 0, going = false; const held = () => !!(history.state && history.state.top);
  const settle = () => { if (!wait && !going) wait = setTimeout(() => { wait = 0; if (going) return; if (top.length && !held()) { try { history.pushState({ top: 1 }, ''); } catch {} } else if (!top.length && held()) { going = true; history.back(); } }); };
  const done = f => { const i = top.indexOf(f); if (i >= 0) top.splice(i, 1); settle(); };
  addEventListener('popstate', () => { if (going) going = false; else if (!held() && top.length) top.pop()(); settle(); });
  return { settle, done, open(f) { if (!top.includes(f)) top.push(f); settle(); }, clear() { while (top.length) top.pop()(); },
    // A page opened from inside a sheet takes the place of the sheet's own step.
    go(h) { if (h === location.hash) return; if (held()) location.replace(h); else location.hash = h; }, held };
})();
document.addEventListener('click', e => { const a = Back.held() && !e.defaultPrevented && !e.button && !(e.ctrlKey || e.metaKey || e.shiftKey) && e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); Back.go(a.getAttribute('href')); } });
function openBox(d) { if (d.open) return; if (!d.shutIt) { d.shutIt = () => d.open && d.close(); d.addEventListener('close', () => d.open || Back.done(d.shutIt)); } d.showModal(); Back.open(d.shutIt); }

let toastT = 0;
function say(t, bad, mood) { const el = $('toast'); clearTimeout(toastT); el.hidden = !t; if (!t) return; el.innerHTML = bot(mood || (bad ? 'sad' : 'happy')); el.append(Object.assign(document.createElement('span'), { textContent: t })); toastT = setTimeout(() => { el.hidden = true; }, bad ? 7000 : 4200); }

// ---------- the person's level ----------
const skills = () => Levels.skills({ ...S.me, semester: semOf() }, [...S.built.values()]);
function pace() { const r = [...S.built.values()].filter(p => num(p.hours) > 0 && num(p.estHours) > 0).map(p => p.hours / p.estHours); return r.length ? Math.min(3, Math.max(.5, r.reduce((a, b) => a + b, 0) / r.length)) : 1; }
function windows() {
  const m = S.me, t = today(), ts = day(m.termStart), te = day(m.termEnd), wk = 6048e5, out = { brk: 0, term: 0, hol: num(m.holidayWeeks) * num(m.hoursHoliday) };
  const free = day(m.freeFrom);
  if (free && ts && t < ts) out.brk = Math.max(0, (ts - Math.max(t, free)) / wk) * num(m.hoursHoliday);
  if (ts && te) out.term = Math.max(0, (te - num(m.examWeeks) * 7 * 864e5 - Math.max(t, ts)) / wk) * num(m.hoursTerm);
  return out;
}
const boxHas = p => !!S.box[p.key];
const buyList = a => arr(a.parts).filter(p => !p.optional && !boxHas(p));
const found = (it, p) => it.shop && it.shop.items && it.shop.items[p.key];
// Use the shop's price when the match is believable, otherwise the estimate.
const near = (g, p) => g && num(g.price) > 0 && (!num(p.inr) || (g.price <= Math.max(60, p.inr * 3.2) && g.price >= p.inr * .25));
const priceOf = (it, p) => { const g = found(it, p); return near(g, p) ? num(g.price) : num(p.inr); };
const lineCost = (it, p) => priceOf(it, p) * Math.max(1, num(p.qty, 1));

// Up to three subjects of a coming semester, for this person's branch and batch.
const study = n => Levels.teaches(Levels.branch(S.me.branch), n, Levels.joined(semOf(), Date.now())).slice(0, 3);
const semOf = () => Math.min(8, Math.max(1, num(S.me.semester, 1)));
const termOver = () => { const e = day(S.me.termEnd); return !!e && today() > e; };
// On the same 1 to 10 scale as projects: a typical student moves up a little over one step a semester, and finished builds add to it.
const bonus = () => { const b = [...S.built.values()], top = Math.max(0, ...b.map(p => num(p.level, 2))); return Math.min(2, b.length * .15 + Math.max(0, top - semOf() - 1) * .5); };
const myLevel = (sem = semOf()) => Math.max(.8, sem * 1.1 + .8 + bonus() + num(BRANCH[Levels.branch(S.me.branch)][2]));

// Boards and techniques already used, read from finished builds plus whatever was ticked off as learnt.
const TECH = { Arduino: /arduino|\buno\b|\bnano\b/i, ESP32: /esp32(?!-?cam)/i, 'ESP32-CAM': /esp32-?cam/i, 'Wi-Fi': /wi-?fi|\biot\b|web server/i, Bluetooth: /bluetooth|\bble\b|hc-?05/i, 'motor driver': /l298|l293|motor driver|tb6612/i, servo: /servo|sg90/i, 'LiPo battery': /li-?po|18650/i, soldering: /solder|zero pcb|perfboard/i, '3D printing': /3d.?print/i, 'OLED display': /oled/i, IMU: /mpu.?6050|\bimu\b|gyro/i, 'PID control': /\bpid\b/i, 'brushless motors': /brushless|\besc\b/i, GPS: /\bgps\b/i, 'RF remote': /nrf24|flysky|\brf\b/i, 'computer vision': /opencv|computer vision/i };
function known() { const k = new Set(arr(S.me.known).map(x => x.toLowerCase())); for (const p of S.built.values()) { arr(p.tech).forEach(t => k.add(t.toLowerCase())); const s = `${p.title} ${p.notes}`; for (const [t, re] of Object.entries(TECH)) if (re.test(s)) k.add(t.toLowerCase()); } return k; }
const stepKey = s => (s.tech || s.title).toLowerCase();
// What has to be learnt first, and is still to be learnt.
function firsts(a) {
  const k = known(); let l = arr(a.first_steps); if (!l.length) { const words = arr(a.parts).filter(p => !p.optional).map(p => p.key + ' ' + p.name).join(' '); l = ['ESP32-CAM', 'ESP32', 'brushless motors', 'IMU'].filter(t => TECH[t].test(words)).slice(0, 2).map(t => ({ title: { ESP32: 'Get an ESP32 online', 'ESP32-CAM': 'Get a picture from an ESP32-CAM', IMU: 'Read tilt from an MPU6050', 'brushless motors': 'Spin one brushless motor safely' }[t], tech: t, do: 'Get this one part working on its own before you start.', hours: 2 })); }
  // The board itself comes before what you do with it.
  if (!k.has('esp32') && !l.some(s => s.tech === 'ESP32') && arr(a.parts).some(p => !p.optional && TECH.ESP32.test(p.key + ' ' + p.name))) { const i = l.findIndex(s => /esp32/i.test(s.title)); if (i >= 0) l = [{ ...l[i], tech: 'ESP32' }, ...l.filter((_, j) => j !== i)]; else l = [{ title: 'Get an ESP32 online', tech: 'ESP32', do: 'Upload Blink, then join your Wi-Fi and print the IP address.', hours: 2 }, ...l]; }
  return l.filter(s => !k.has(stepKey(s)));
}
// Older saves have no difficulty number, so work one out from the skills they need.
const levelOf = a => num(a.level) || Math.max(1, Math.min(9.5, Math.round(KEYS.reduce((s, k) => s + num(a.needs && a.needs[k]), 0) / 2.9 * 2) / 2));

// What a finished project says about you: its skills, less so when it was shared work, and the boards and techniques in it.
function earned(a, own = 1) {
  const skills = {}, words = JSON.stringify([a.title, arr(a.parts).filter(p => !p.optional).map(p => p.key + ' ' + p.name)]); KEYS.forEach(q => { const n = num(a.needs && a.needs[q]); if (n) skills[q] = Math.max(1, n - (own - 1)); });
  return { skills, level: Math.max(1, levelOf(a) - (own - 1)), tech: [...new Set([...arr(a.first_steps).map(s => s.tech).filter(Boolean), ...Object.entries(TECH).filter(([, re]) => re.test(words)).map(x => x[0])])] };
}

const TIERS = [{ k: 'now', name: 'Build now', line: 'You have the skills, the time and the money.' }, { k: 'soon', name: 'Within reach', line: 'Learn one or two things first, then build it.' }, { k: 'push', name: 'Slightly ambitious', line: 'Give it a semester and a few smaller builds.' }, { k: 'far', name: 'Ambitious', line: 'The big ones, for later semesters.' }];
const REACH = 2.6, PUSH = 4; // how far above your level still counts as within reach, and as slightly ambitious

function verdict(it, id) {
  const a = it.a || {}, have = skills(), lvl = levelOf(a), mine = myLevel(), diff = lvl - mine, first = firsts(a);
  const need = KEYS.filter(k => num(a.needs && a.needs[k]) > 0).map(k => ({ k, need: num(a.needs[k]), have: have[k].v, gap: Math.max(0, num(a.needs[k]) - have[k].v) })).sort((x, y) => y.gap - x.gap || y.need - x.need), gaps = need.filter(n => n.gap > 0);
  const learn = first.reduce((s, f) => s + num(f.hours, 2), 0), hours = Math.max(1, Math.round(num(a.hours, 8) * pace() * Math.min(1.6, 1 + Math.max(0, diff) * .12) + learn)), w = windows();
  const taken = [...S.ideas].filter(([i, x]) => i !== id && x.status === 'building' && x.a).reduce((s, [, x]) => s + Math.max(0, num(x.a.hours) - num(x.spent)), 0);
  const cost = buyList(a).reduce((s, p) => s + lineCost(it, p), 0), budget = num(S.me.budget, 1500), over = cost > budget, semHours = Math.max(0, w.brk + w.term - taken), due = day(it.deadline), risk = (a.risk && a.risk.level) || 'low', missTools = arr(a.tools).filter(t => !arr(S.me.tools).includes(t));
  const dueHours = due ? Math.max(0, (due - today()) / 6048e5) * num(S.me.hoursTerm) : null, fits = due ? hours <= dueHours : hours <= semHours, holiday = !fits && !due && hours <= Math.max(w.hol, 1);
  // Once everything it says to learn first is ticked off, a slightly harder project counts as ready too.
  const ready = arr(a.first_steps).length && !first.length ? 1.5 : .6;
  let auto = diff <= ready ? 0 : diff <= REACH ? 1 : diff <= PUSH ? 2 : 3;
  if (auto === 0 && (first.length || !fits || over || risk === 'high')) auto = 1; if (auto === 1 && (cost > budget * 1.6 || (!fits && !holiday))) auto = 2;
  const tier = Number.isInteger(it.tier) ? it.tier : auto; let unlock = null; if (auto > 1) for (let s = semOf() + 1; s <= 8; s++) if (lvl - myLevel(s) <= REACH) { unlock = s; break; }
  const why = [];
  if (first.length) why.push(`New to you: ${and(first.map(f => f.tech || f.title.toLowerCase()).slice(0, 4))}. ${first.length === 1 ? 'Get that working on its own first.' : 'Get those working on their own first.'}`); else why.push(gaps.length ? `You would get better at ${and(gaps.slice(0, 3).map(g => SAY[g.k]))}.` : 'Nothing in it is new to you.');
  why.push(due ? (fits ? `About ${hours} hours, which fits before ${nice(due)}.` : `About ${hours} hours of work, but only ${Math.round(dueHours)} before ${nice(due)}.`) : fits ? `About ${hours} hours, and you have about ${Math.round(semHours)} free this semester.` : holiday ? `About ${hours} hours, more than the ${Math.round(semHours)} left this semester. A holiday build.` : `About ${hours} hours, too long even for one holiday.`);
  why.push(over ? `${inr(cost)} of parts, over your ${inr(budget)} limit.` : `${inr(cost)} of parts, within your ${inr(budget)} limit.`);
  if (risk === 'high') why.push('It has real safety risks. Build it with someone experienced beside you.'); if (unlock) why.push(`It should come within reach around semester ${unlock}, or sooner if you build smaller ones first.`);
  return { tier, auto, moved: tier !== auto, lvl, mine, diff, first, why, need, gaps, hours, learn, cost, budget, over, semHours, fits, holiday, missTools, risk, unlock };
}

// ---------- progress on a build ----------
function progOf(p) { const s = arr(p.steps), t = new Set(arr(p.ticks)), w = p.wiring ? cleanWiring(p.wiring).nets.length : 0, mins = x => num(x.minutes, 20) || 20, next = s.findIndex((_, i) => !t.has(i)); return { done: s.filter((_, i) => t.has(i)).length, all: s.length, mins: s.reduce((a, x, i) => a + (t.has(i) ? mins(x) : 0), 0), of: s.reduce((a, x) => a + mins(x), 0), wired: arr(p.wires).filter(i => i < w).length, wires: w, next: next < 0 ? '' : String(s[next].title || '').slice(0, 90) }; }
function progress(it) {
  const p = it.prog || {}, need = arr(it.a && it.a.parts).filter(x => !x.optional), got = need.filter(boxHas).length;
  return { pct: it.status === 'done' ? 100 : p.of ? Math.round(p.mins / p.of * 100) : 0, parts: [got, need.length], wires: [num(p.wired), num(p.wires)], steps: [num(p.done), num(p.all)], next: p.all ? p.next || 'Mark it as built' : got < need.length ? 'Get the parts' : 'Prepare the build', left: p.of ? Math.max(0, p.of - p.mins) : 0 };
}


// ---------- alerts: something saved earlier has moved closer ----------
const ping = (id, p) => { if (S.pings.has(id)) return false; Net.push([{ path: 'pings/' + id, op: 'set', data: { ...p, at: Date.now(), read: false } }]); return true; };
const unread = () => [...S.pings.values()].filter(p => !p.read).length;
function lookForAlerts() {
  if (!Net.fresh) return; const m = S.me, sem = semOf(), t = today(), te = day(m.termEnd), month = iso(t).slice(0, 7), up = [], ops = [];
  for (const [id, it] of S.ideas) {
    if (it.state !== 'ready' || !it.a || it.status === 'done') continue; const v = verdict(it, id);
    if (it.status !== 'building' && v.auto !== it.vt) {
      if (Number.isInteger(it.vt) && v.auto < it.vt && v.auto < 2) { const from = num(it.vs, sem); if (ping(`up-${id}-${sem}-${v.auto}`, { kind: 'ready', idea: id, title: it.a.title, text: `${sem > from ? `You saved this in semester ${from}. Now that you are in semester ${sem}, it` : 'Your skills moved up, so it'} is ${v.auto ? 'within reach' : 'ready to build'}.` })) up.push(it.a.title); }
      ops.push({ path: 'ideas/' + id, op: 'update', data: { vt: v.auto, vs: sem } });
    }
    if (it.status === 'building') {
      const idle = Math.floor((Date.now() - num(it.touched, it.added)) / 864e5), due = day(it.deadline), left = due ? Math.round((due - t) / 864e5) : null;
      if (idle >= 14) ping(`idle-${id}-${month}`, { kind: 'idle', idea: id, title: it.a.title, text: `Nothing has moved for ${idle} days. Next up: ${progress(it).next}.` });
      if (left !== null && left >= 0 && left <= 7) ping(`due-${id}-${it.deadline}`, { kind: 'due', idea: id, title: it.a.title, text: `Due ${left ? 'in ' + plural(left, 'day') : 'today'}, and it is ${progress(it).pct}% done.` });
    }
  }
  if (te && t > te && sem < 8 && (t - te) / 864e5 > num(m.holidayWeeks) * 7) ping(`sem-${sem + 1}`, { kind: 'sem', title: `Has semester ${sem + 1} started?`, text: 'Update your semester and dates, and every saved project is sorted again.', go: 'kit' });
  if (ops.length) Net.push(ops); if (up.length) say(`${up[0]}${up.length > 1 ? ` and ${up.length - 1} more` : ''} just moved closer.`, false);
}
