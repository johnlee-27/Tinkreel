// The scroll story on the front page. It is a film of 121 small pictures, so scrolling only ever draws one picture.
const Film = (() => {
  const N = 120, TAGS = [[.338, .363, 'OLED screen', 200], [.481, .24, 'Touch sensor', 10], [.543, .533, 'ESP32 board', 495], [.411, .676, 'SG90 servo', 120]], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const thin = (navigator.connection && (navigator.connection.saveData || /2g|3g/.test(navigator.connection.effectiveType))) || innerWidth < 700 || !!window.DRAFT, step = thin ? 2 : 1;
  const blobs = [], maps = new Map(), want = new Set(); const wake = []; let moved = scrollY > 40, cx, cur = 0, goal = 0, raf = 0, shown = -1, scenes, tags, scene = -1, on = false;
  const get = async i => { if (blobs[i] !== undefined) return; blobs[i] = null; try { const r = await (window.DRAFT ? DRAFT.frame(i) : fetch(`/scroll/${String(i).padStart(3, '0')}.webp`)); if (!r.ok) throw 0; blobs[i] = await r.blob(); if (Math.abs(i - cur * 20) < 14) ask(); } catch { blobs[i] = undefined; } };
  const open = i => { if (maps.has(i) || want.has(i) || !blobs[i]) return; want.add(i); createImageBitmap(blobs[i]).then(m => { want.delete(i); if (Math.abs(i - cur * 20) > 30) return m.close(); maps.set(i, m); ask(); }, () => want.delete(i)); };
  // decoded pictures are kept only around where you are, so memory stays small on a phone
  function near(at) { for (const [i, m] of maps) if (Math.abs(i - at) > 14 * step) { m.close(); maps.delete(i); } for (let d = 0; d <= 8; d++) for (const i of [at + d * step, at - d * step]) if (i >= 0 && i <= N) open(i); }
  function paint() {
    const at = Math.round(cur * 20 / step) * step; near(at); let best = -1, gap = 99; for (const i of maps.keys()) if (Math.abs(i - at) < gap) { gap = Math.abs(i - at); best = i; }
    if (best >= 0 && best !== shown) { shown = best; cx.clearRect(0, 0, 760, 760); cx.drawImage(maps.get(best), 0, 0); }
    const s = Math.round(cur); if (s !== scene) { scene = s; scenes.forEach((x, i) => x.classList.toggle('live', i === s)); tags.classList.toggle('on', s === 3); }
  }
  const loop = () => { raf = 0; const d = goal - cur; cur = calm || Math.abs(d) < .002 ? goal : cur + d * .2; paint(); if (cur !== goal) ask(); }, ask = () => { if (!raf && on) raf = requestAnimationFrame(loop); };
  const scrolled = () => { const t = $('track'); if (!t) return; const h = t.offsetHeight - innerHeight; goal = Math.min(6, Math.max(0, scrollY / Math.max(1, h) * 6)); if (scrollY > 40 && !moved) { moved = true; for (const r of wake.splice(0)) r(); } ask(); };
  async function start() {
    on = true; if (cx) { load(); return scrolled(); } cx = $('film').getContext('2d'); scenes = [...document.querySelectorAll('.sc')]; tags = $('tags');
    tags.innerHTML = TAGS.map(([x, y, n, p]) => `<span style="left:${x * 100}%;top:${y * 100}%"><b>${inr(p)}</b>${n}</span>`).join(''); addEventListener('scroll', () => on && scrolled(), { passive: true }); addEventListener('resize', () => on && scrolled());
    load();
  }
  async function load() {
    await get(0); scrolled(); const order = [], add = (to, g) => { for (let i = 0; i <= to; i += g) if (!order.includes(i)) order.push(i); }; add(N, 20); add(N, 10); add(20, step * 2); const first = order.length; for (const g of [4, 2, 1]) if (g >= step) add(N, g); const all = order.length;
    // The first scene and one picture in ten are enough to start. The rest come once someone really scrolls, so a quick visit stays light.
    const pull = async () => { while (order.length) { if (!on) return; if (all - order.length >= first && !moved) await new Promise(r => { wake.push(r); }); await get(order.shift()); } }; for (let k = 0; k < 5; k++) pull();
  }
  return { start, stop() { on = false; for (const m of maps.values()) m.close(); maps.clear(); shown = -1; } };
})();

// The example on the front page is drawn by the same code that draws real projects.
const EX = { board: { ref: 'U1', name: 'ESP32 board', type: 'esp32' }, parts: [{ ref: 'U2', name: '0.96 inch OLED', kind: 'display', pins: ['VCC', 'GND', 'SDA', 'SCL'] }, { ref: 'M1', name: 'SG90 servo', kind: 'motor', pins: ['V+', 'GND', 'SIG'] }, { ref: 'S1', name: 'Touch sensor', kind: 'sensor', pins: ['VCC', 'GND', 'OUT'] }], nets: [{ name: '3V3', kind: 'power', volts: 3.3, pins: ['U1.3V3', 'U2.VCC', 'S1.VCC'] }, { name: '5V', kind: 'power', volts: 5, pins: ['U1.VIN', 'M1.V+'] }, { name: 'GND', kind: 'ground', pins: ['U1.GND', 'U2.GND', 'M1.GND', 'S1.GND'] }, { name: 'SDA', kind: 'signal', pins: ['U1.GPIO21', 'U2.SDA'] }, { name: 'SCL', kind: 'signal', pins: ['U1.GPIO22', 'U2.SCL'] }, { name: 'Servo', kind: 'signal', pins: ['U1.GPIO18', 'M1.SIG'] }, { name: 'Touch', kind: 'signal', pins: ['U1.GPIO27', 'S1.OUT'] }] };
const DEMO = {
  verdict: ['A straight answer', 'Which group it goes in, and why.', () => `<div class="dv">${bot('open')}<div>${tag(1)}<h3>Desk robot</h3><p class="soft">A palm-sized robot that blinks, looks around and reacts to touch.</p><ul class="why"><li>New to you: ESP32. Get that working on its own first.</li><li>About 14 hours, and you have about 40 free this semester.</li><li>₹885 of parts, within your ₹1,500 limit.</li></ul></div></div>`],
  parts: ['A shopping list', 'What to ask for at the counter, with shop prices.', () => `<p class="fig">₹885<small>5 parts to buy</small></p><dl>${[['ESP32 board, 38 pin', 495], ['0.96 inch I2C OLED', 200], ['SG90 servo', 120], ['Jumper wires, set of 40', 60], ['TTP223 touch sensor', 10]].map(([a, b]) => `<div><dt>${a}</dt><dd>${inr(b)}</dd></div>`).join('')}</dl><p class="soft sm">Visha World prices, 24 December 2026.</p>`],
  wiring: ['A wiring diagram', 'Every pin, checked for common mistakes.', () => `<div class="dg paper">${drawWiring(EX)}</div>`],
  code: ['Code that matches', 'The same pins as the diagram, commented for a beginner.', () => `<pre>${esc(`// Same pins as the wiring diagram
const int SERVO = 18;
const int TOUCH = 27;

void loop() {
  if (digitalRead(TOUCH) == HIGH) {
    showFace(HAPPY);     // smile when patted
    wiggle();
  }
  blinkEveryFewSeconds();
}`)}</pre>`],
  steps: ['Steps you can tick off', 'One part working at a time, with what to check.', () => `<ol class="steps">${[['Blink the board on its own', 'done'], ['Get a face on the screen', 'done'], ['Make the head turn', 'now'], ['Wake it with a touch', '']].map(([t, c], i) => `<li class="${c}"><span class="node">${i + 1}</span><div class="card"><h3>${t}</h3>${c === 'now' ? '<p><b>It worked if</b> the servo sweeps left and right without the board restarting.</p>' : ''}</div></li>`).join('')}</ol>`]
};
// A made-up post on the front page, drawn with the same pieces the community uses.
function demoPost() {
  const face = (g, m) => `<span class="av g${g}">${bot(m)}</span>`, row = (n, who, seat) => `<li><span><b>${n}</b><small>${who}</small></span><span class="seats">${seat}</span></li>`;
  return `<div class="card dpost"><div class="dph">${bot('happy')}</div><h3>Desk robot</h3><p class="soft">For the March tech fest. I have the parts and the wiring, and I need two more people.</p><ul class="places">${row('Circuit and wiring', 'You', face(0, 'open'))}${row('Code', 'Meera, semester 4', face(1, 'happy'))}${row('3D design and mechanics', 'One place left', '<i></i>')}</ul></div>`;
}
function demo(k) { $('picks').innerHTML = Object.entries(DEMO).map(([i, d]) => `<button role="tab" data-demo="${i}" aria-selected="${i === k}"><b>${d[0]}</b><span>${d[1]}</span></button>`).join(''); $('out').innerHTML = DEMO[k][2](); }
$('home').addEventListener('click', e => { const d = e.target.closest('[data-demo]'), j = e.target.closest('[data-jump]'); if (d) { demo(d.dataset.demo); $('picks').querySelector('[aria-selected=true]').focus({ preventScroll: true }); } if (j) { e.preventDefault(); $(j.dataset.jump).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } });
