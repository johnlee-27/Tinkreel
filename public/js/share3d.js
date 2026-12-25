// Taking the 3D model somewhere else: as one web page, or as a prompt for another AI tool.
const Share3D = (() => {
  const n = v => Math.round(num(v) * 100) / 100, at = p => nums3(p.pos).map(n).join(', '), nums3 = v => [0, 1, 2].map(i => num(arr(v)[i]));
  const FACE = { matte: 'matte plastic', gloss: 'glossy plastic', metal: 'brushed metal', rubber: 'soft rubber', glass: 'clear glass', glow: 'lit, gives off light', plain: 'plastic' };
  const text = async u => { const r = await fetch(u); if (!r.ok) throw new Error('missing ' + u); return r.text(); };
  const data = async u => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };

  // ---------- one web page with everything inside ----------
  async function page(a, model) {
    const [three, viewer, css, head, body] = await Promise.all([text('vendor/three.min.js'), text('js/viewer.js'), text('viewer.css'), data('fonts/head.woff2'), data('fonts/figtree.woff2')]);
    const m = Solid.clean(model), keep = { about: m.about, make: m.make, parts: m.parts.map(({ name, shape, size, pos, rot, color, print, see_through, explode, finish, points }) => ({ name, shape, size, pos, rot, color, print, see_through, explode, finish, points })) }, size = Solid.extent(m), js = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), json = JSON.stringify(keep).replace(/</g, '\\u003c');
    const li = (p, i) => `<li><button type="button" data-i="${i}"><i style="background:${/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#cfdad7'}"></i><span>${esc(p.name)}<small>${esc(Solid.say(p))}${p.print === true ? ', 3D print' : ''}</small></span></button></li>`;
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(a.title)} in 3D</title>
<meta name="claude:search" content="${esc(`An interactive 3D model of ${a.title}. Turn it, zoom in, open it up to see the parts inside, and tap a part for its name and size. ${a.one_line}`.slice(0, 560))}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
@font-face{font-family:Head;src:url(data:font/woff2;base64,${head}) format("woff2");font-weight:400 800}@font-face{font-family:Figtree;src:url(data:font/woff2;base64,${body}) format("woff2");font-weight:400 700}
:root{--bg:#fff;--mat:#e8f4f1;--panel:#fff;--soft:#f1f8f6;--line:#d6e7e3;--ink:#16302e;--sub:#54706c;--acc:#3b9c8e;--tick:rgba(34,117,106,.24);color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#142321;--mat:#1b2f2d;--panel:#1d3330;--soft:#1b2e2c;--line:rgba(170,226,215,.13);--ink:#eef8f6;--sub:#a1bcb7;--acc:#69c6b8;--tick:rgba(170,226,215,.2);color-scheme:dark}}
:root[data-theme=dark]{--bg:#142321;--mat:#1b2f2d;--panel:#1d3330;--soft:#1b2e2c;--line:rgba(170,226,215,.13);--ink:#eef8f6;--sub:#a1bcb7;--acc:#69c6b8;--tick:rgba(170,226,215,.2);color-scheme:dark}
*{box-sizing:border-box;margin:0}body{background:var(--bg);color:var(--ink);font:400 16px/1.55 Figtree,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:clip}main{max-width:1200px;margin:auto;padding:30px 20px 50px}
h1,h2{font-family:Head,Figtree,sans-serif;font-weight:600;letter-spacing:-.015em;line-height:1.1;text-wrap:balance}h1{font-size:clamp(30px,4.6vw,46px)}h2{font-size:22px;margin-bottom:12px}.sum{color:var(--sub);font-size:18px;margin-top:8px;max-width:60ch}
#stage{position:relative;height:clamp(380px,66vh,680px);margin-top:24px;border-radius:30px;overflow:hidden;background-color:var(--mat);background-image:repeating-linear-gradient(90deg,var(--tick) 0 1.5px,transparent 1.5px 12px),repeating-linear-gradient(90deg,var(--tick) 0 1.5px,transparent 1.5px 60px);background-size:calc(100% - 71px) 6px,calc(100% - 71px) 12px;background-position:36px 0;background-repeat:no-repeat}
.two{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:36px;margin-top:36px}ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}li button{width:100%;height:100%;display:flex;gap:12px;align-items:center;text-align:left;font:inherit;font-weight:600;color:inherit;border:0;border-radius:14px;background:var(--soft);padding:10px 14px;min-height:56px;cursor:pointer}li button[aria-pressed=true]{outline:2px solid var(--acc)}li i{flex:none;width:18px;height:18px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(127,127,127,.35)}li small{display:block;font-weight:400;font-size:14px;color:var(--sub)}.two p+p{margin-top:10px}.two p{color:var(--sub)}footer{margin-top:40px;color:var(--sub);font-size:14px}:focus-visible{outline:2px solid var(--acc);outline-offset:2px}.no{position:absolute;inset:0;display:grid;place-items:center;padding:30px;text-align:center}
@media (max-height:520px){main{padding-top:14px!important}h1{font-size:21px}.sum{display:none}#stage{margin-top:12px!important;height:calc(100vh - 66px)!important;min-height:190px}}
@media (max-width:760px){main{padding:22px 14px 40px}.two{grid-template-columns:minmax(0,1fr);gap:28px}#stage{border-radius:24px;height:62vh}ul{grid-template-columns:minmax(0,1fr)}}
${css}</style></head><body><main>
<h1>${esc(a.title)}</h1><p class="sum">${esc(a.one_line)}</p>
<div id="stage"><div class="v3" id="v"></div></div>
<div class="two"><section><h2>${m.parts.length} parts</h2><ul id="list">${m.parts.map(li).join('')}</ul></section><section><h2>About the build</h2>${m.about ? `<p>${esc(m.about)}</p>` : ''}${m.make ? `<p>${esc(m.make)}</p>` : ''}${size ? `<p>About ${size[0]} mm wide, ${size[1]} mm tall and ${size[2]} mm deep.</p>` : ''}</section></div>
<footer>Made with Tinkreel. Sizes are planned sizes, so measure your real parts before you cut or print.</footer>
</main>
<script>${js(three)}</script>
<script>${js(viewer)}</script>
<script>
const model = ${json};
const list = document.getElementById('list'), mark = i => list.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
let api; const start = () => { const v = document.getElementById('v'); try { api = Solid.view(v, model, { onPick: mark, onLost: () => { try { api.stop(); } catch {} setTimeout(start, 400); } }); } catch (e) { v.innerHTML = '<p class="no">This browser could not start 3D graphics. Try Chrome, Edge or Safari on another device.</p>'; } };
start(); list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !api) return; api.pick(+b.dataset.i); if (innerWidth < 760) document.getElementById('stage').scrollIntoView({ block: 'center', behavior: 'smooth' }); });
</script></body></html>`;
  }

  // ---------- prompts ----------
  const COLOURS = { power: 'red', ground: 'black' }, WIRES = ['yellow', 'blue', 'orange', 'purple', 'green', 'white', 'brown', 'grey'];
  const SIZES = [[/esp32-?cam-?mb|usb.*(base|programmer)/i, '40 x 27 x 12 mm'], [/esp32-?cam/i, '40.5 x 27 x 10 mm, camera lens near one short edge'], [/esp32/i, '52 x 28 x 13 mm, 15 or 19 pins down each long side, silver metal shield over the chip, USB port on one short edge'], [/uno/i, '68.6 x 53.4 x 15 mm, blue, square USB port and round power jack on one short edge'], [/nano/i, '45 x 18 x 8 mm'], [/oled/i, '27 x 27 x 4 mm, black glass 25 x 14 mm'], [/16x2|lcd/i, '80 x 36 x 12 mm, window 64 x 16 mm'], [/sg90|servo/i, '23 x 12 x 29 mm, blue, white arm on top'], [/l298/i, '43 x 43 x 27 mm, red board with a black heatsink'], [/hc-?sr04|ultrasonic/i, '45 x 20 x 15 mm, two silver cylinders 16 mm across'], [/mpu/i, '21 x 16 x 3 mm'], [/18650/i, 'cylinder 18.5 mm across, 65 mm long'], [/9 ?v/i, '48.5 x 26.5 x 17.5 mm'], [/breadboard/i, '82 x 55 x 9 mm for a half-size one'], [/bo motor|tt motor|gear ?motor/i, '70 x 22 x 19 mm, yellow'], [/coreless|8520/i, 'cylinder 8.5 mm across, 20 mm long'], [/wheel/i, 'about 65 mm across, 26 mm wide']];
  const real = p => (SIZES.find(([re]) => re.test(p.name + ' ' + (p.key || ''))) || [])[1];
  const joins = w => { let k = 0; return arr(w && w.nets).slice(0, 24).map(t => `- ${COLOURS[t.kind] || WIRES[k++ % WIRES.length]} wire, ${t.name}: ${arr(t.pins).join(' to ')}`); };
  const buys = a => arr(a.parts).filter(p => !p.optional).map(p => `- ${num(p.qty, 1) > 1 ? num(p.qty) + ' x ' : ''}${p.name}${p.spec ? `, ${p.spec}` : ''}${real(p) ? `. Real size ${real(p)}` : ''}`);
  const DO = { cylinder: s => `cylinder ${n(s[0] * 2)} mm across, ${n(s[1])} mm long`, cone: s => `cone ${n(s[0] * 2)} mm across, ${n(s[1])} mm tall`, sphere: s => `ball ${n(s[0] * 2)} mm across`, ring: s => `ring ${n(s[0] * 2)} mm across, ${n(s[1] * 2)} mm thick`, pipe: s => `tube ${n(s[0] * 2)} mm outside, ${n(s[1] * 2)} mm inside, ${n(s[2])} mm long`, cable: s => `cable ${n(s[0] * 2)} mm thick` };
  const row = (p, i) => { const s = Solid.dims(p), r = nums3(p.rot); return `${i + 1}. ${p.name}: ${DO[p.shape] ? DO[p.shape](s) : `block ${s.map(n).join(' x ')} mm`}, centre at (${at(p)})${r.some(Boolean) ? `, turned (${r.map(n).join(', ')}) degrees` : ''}, colour ${/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#cfdad7'}, ${FACE[Solid.finish(p)]}${p.print === true ? ', 3D printed' : ''}`; };
  const facts = (a, pack) => { const m = pack.model ? Solid.clean(pack.model) : null, w = joins(pack.wiring); return { m, w, size: m && Solid.extent(m), intro: `${a.title}. ${a.one_line}\n\n${a.what || ''}`.trim(), seen: arr(a.seen).map(s => s.what).filter(t => t && !/\b(IDE|sketch|serial|upload\w*|install\w*|librar\w+|code|address|credentials|firmware|software|motioneye|app|website)\b/i.test(t)).slice(0, 8) }; };

  function webPrompt(a, pack) {
    const f = facts(a, pack), m = f.m;
    return `Build an interactive 3D model of my electronics project as ONE complete HTML file I can open in a browser.

## The project
${f.intro}
${f.seen.length ? `\nWhat the original post shows:\n${f.seen.map(s => '- ' + s).join('\n')}\n` : ''}
## Real components it uses
${buys(a).join('\n')}

## Space and units
- 1 unit = 1 millimetre. Y is up, the front faces +Z, and the model stands on y = 0, centred on x = 0 and z = 0.
${f.size ? `- The whole thing is about ${f.size[0]} mm wide, ${f.size[1]} mm tall and ${f.size[2]} mm deep.\n` : ''}- Use the true size of every component. Nothing may float, and nothing may pass through anything else. Every part must rest on, plug into or be held by another part.

${m ? `## Starting layout
This is a rough plan of the ${m.parts.length} pieces. Keep the sizes and the arrangement, but model each piece far better than a plain block.
${m.parts.map(row).join('\n')}
${m.about ? `\nThe look I want: ${m.about}\n` : ''}` : `## Body
Design a neat enclosure or frame that a student could 3D print, with walls 2 to 3 mm thick. Leave openings for the USB port, the screen, sensors, buttons and cables. Pick one main body colour and one accent colour.
`}
${f.w.length ? `## Wiring to show inside
Draw these as thin, softly curved cables that start and end exactly at the right pins:
${f.w.join('\n')}
` : ''}
## Detail that makes it look real
- Circuit boards: coloured board 1.6 mm thick, rows of gold header pins, black chips with tiny legs, a silver metal shield where the real board has one, the USB socket, small resistors and capacitors, and the board's name in white print.
- Screens: dark glass with something believable on the display. LEDs glow softly. Lenses have depth and a small reflection.
- Body: rounded edges on every visible corner, thin gaps between panels, screws, vents, rubber feet, and button caps that stand slightly proud.
- Physically based materials: matte plastic, brushed metal, clear plastic and rubber must each look different.
- Soft studio light from the upper left with a gentle fill light, a soft shadow on the ground, and a calm plain background. No neon, no grid floor, no lens flare.

## Controls
- Drag to turn with a little inertia, scroll or pinch to zoom, double-click to reset the view.
- An "Open it up" slider that pulls the parts apart smoothly along sensible directions: lid up, walls outwards, boards forward. Each part's name appears beside it with a thin line once it is open.
- Tap a part to highlight it and show its name, its real size and one line on what it does.
- A list of all parts next to the model. Tapping a name selects that part.
- Works with mouse, touch and arrow keys, from a 360 px phone to a wide monitor. Up and down swipes on a phone must still scroll the page.

## Technical rules
- One HTML file with the CSS and JavaScript inside it. The only outside file allowed is three.js, from https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js
- That version has no OrbitControls, RoundedBoxGeometry or CapsuleGeometry built in, so write the turning, zooming and rounded shapes yourself.
- Do not load any images, fonts or 3D files. Draw textures on a canvas in code.
- Build it from small functions, such as makeBoard(), makeServo() and makeCable(), with all sizes in one list at the top so I can change them.
- Turn on sRGB output, ACES tone mapping and soft shadows. Cap the pixel ratio at 2. Draw a new frame only when something moves, so it stays smooth on a cheap laptop.
- Follow the device's light or dark setting, and switch the big movements off when reduced motion is on.

## Check before you answer
1. The page starts with no errors, and the whole model fits in view at first load.
2. Turn it in your head through front, back, both sides and top. No gaps, no floating parts, no flickering faces.
3. A classmate should be able to name the project from the picture alone.
4. Give me the full file from <!DOCTYPE html> to </html>, with nothing shortened or left as "add the rest here".`.replace(/\n{3,}/g, '\n\n');
  }
  function shapePrompt(a, pack) {
    const f = facts(a, pack), m = f.m, body = m && m.parts.filter(p => p.print === true), main = m && [...new Set(m.parts.filter(p => !/wall|floor|ceiling|panel|pcb|baseboard|shield|slot|sensor base|screw/i.test(p.name)).map(p => p.name))].slice(0, 9).join(', '), sum = {}; for (const p of body || []) { const s = nums3(p.size); sum[p.color] = (sum[p.color] || 0) + (p.shape === 'box' ? s[0] * s[1] + s[1] * s[2] + s[0] * s[2] : s[0] * (s[1] || s[0]) * 2); } const col = Object.keys(sum).sort((x, y) => sum[y] - sum[x])[0];
    return `${a.title}, a small student-built electronics gadget. ${a.one_line.replace(/\.?$/, '.')} ${m && m.about ? m.about.replace(/\.?$/, '.') + ' ' : ''}${main ? `Clearly visible: ${main}. ` : `Clearly visible: ${arr(a.parts).filter(p => !p.optional).slice(0, 5).map(p => p.name).join(', ')}. `}${col ? `Main body colour ${col}, matte plastic. ` : 'Matte plastic body with one accent colour. '}${f.size ? `Proportions ${f.size[0]} wide by ${f.size[1]} tall by ${f.size[2]} deep. ` : ''}Clean product design, softly rounded edges, crisp panel gaps, realistic circuit boards with gold pins, one single object standing upright, neutral pose, no base plate, no text, no background.`;
  }
  const KINDS = { web: ['Web page', 'For Claude, ChatGPT or Gemini. You get an interactive 3D page.', webPrompt], mesh: ['3D file', 'For text-to-3D tools such as Meshy or Tripo. Short, because they cut long prompts off.', shapePrompt] };
  return { page, KINDS, prompt: (k, a, pack) => (KINDS[k] || KINDS.web)[2](a, pack || {}) };
})();
