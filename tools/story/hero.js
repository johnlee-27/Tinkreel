// The home page story: a desk robot leaves a reel, comes apart, gets wired and wakes up. Three.js r128.
const Bench = (() => {
  const C = { shell: 0xeed7c3, ink: 0x2b1d15, white: 0xf4e2d2, yellow: 0xe0793f, blue: 0x2f5d8c, red: 0xc9563a, pcb: 0x1b1512, gold: 0xd9a566, metal: 0xcfc8c0 };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
  // hold on each scene, move between them
  const at = (t, v) => { const i = Math.min(v.length - 2, Math.floor(t)), k = ease(clamp((t - i - .22) / .56)); return Array.isArray(v[0]) ? v[i].map((a, j) => mix(a, v[i + 1][j], k)) : mix(v[i], v[i + 1], k); };

  function rr(w, h, r, n = 14) { r = Math.min(r, w / 2 - .001, h / 2 - .001); const x = w / 2 - r, y = h / 2 - r, p = []; [[x, -y, -.5], [x, y, 0], [-x, y, .5], [-x, -y, 1]].forEach(([cx, cy, q]) => { for (let i = 0; i <= n; i++) { const a = (q + i / n * .5) * Math.PI; p.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); } }); return new THREE.Shape(p); }
  // rounded shading across small angles, crisp on real edges
  function smooth(g, crease = .62) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array, n = p.length / 9, fn = new Float32Array(n * 3), map = new Map(), out = new Float32Array(p.length), key = i => Math.round(p[i] * 2e3) + '_' + Math.round(p[i + 1] * 2e3) + '_' + Math.round(p[i + 2] * 2e3);
    for (let t = 0; t < n; t++) { const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2]; fn[t * 3] = ay * bz - az * by; fn[t * 3 + 1] = az * bx - ax * bz; fn[t * 3 + 2] = ax * by - ay * bx; for (let c = 0; c < 3; c++) { const k = key(o + c * 3); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); } }
    const len = t => Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1;
    for (let t = 0; t < n; t++) { const L = len(t); for (let c = 0; c < 3; c++) { const o = t * 9 + c * 3; let x = 0, y = 0, z = 0; for (const u of map.get(key(o))) if ((fn[t * 3] * fn[u * 3] + fn[t * 3 + 1] * fn[u * 3 + 1] + fn[t * 3 + 2] * fn[u * 3 + 2]) / (L * len(u)) > crease) { x += fn[u * 3]; y += fn[u * 3 + 1]; z += fn[u * 3 + 2]; } const m = Math.hypot(x, y, z) || 1; out[o] = x / m; out[o + 1] = y / m; out[o + 2] = z / m; } }
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g; }
  function slab(w, h, d, r, b = .04, hole) { const s = rr(w - 2 * b, h - 2 * b, Math.max(.01, r - b)); if (hole) s.holes.push(hole); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: b > .1 ? 10 : 4, curveSegments: 24 }); g.center(); return b > .1 || hole ? smooth(g) : g; }
  function face2d(w, h, r) { const g = new THREE.ShapeGeometry(rr(w, h, r), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
  const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).convertSRGBToLinear(), roughness: .42, metalness: 0, clearcoat: .5, clearcoatRoughness: .25, ...o });
  function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); paint(x, w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.ctx = x; return t; }

  // Softbox studio, used for reflections only
  function studio(renderer) {
    const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0xb2beb2, side: THREE.BackSide })); s.add(box);
    const lamp = (x, y, z, w, h, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * 1.02), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    lamp(0, 9.5, 0, 12, 12, 3.2); lamp(-9, 3, 5, 5, 11, 2.6); lamp(9, 2, 4, 3, 10, 1.7); lamp(0, 1, -9, 12, 5, .9);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0xe4e8de })); floor.rotation.x = -Math.PI / 2; floor.position.y = -9; s.add(floor);
    const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .035).texture; p.dispose(); return t;
  }

  // 64 x 40 pixels, like the little OLED it is
  const EYES = {
    open: [['r', 17, 11, 8, 14], ['r', 39, 11, 8, 14], ['r', 16, 12, 10, 12], ['r', 38, 12, 10, 12], ['r', 28, 28, 1, 1], ['r', 29, 29, 6, 1], ['r', 35, 28, 1, 1], ['x', 22, 13, 2, 3], ['x', 44, 13, 2, 3]],
    happy: [0, 22].flatMap(d => [['r', 15 + d, 19, 2, 3], ['r', 16 + d, 17, 2, 3], ['r', 17 + d, 15, 3, 2], ['r', 19 + d, 14, 4, 2], ['r', 22 + d, 15, 3, 2], ['r', 24 + d, 17, 2, 3], ['r', 25 + d, 19, 2, 3]]).concat([['r', 27, 26, 2, 2], ['r', 28, 28, 8, 2], ['r', 35, 26, 2, 2]]),
    sleep: [0, 22].flatMap(d => [['r', 15 + d, 18, 2, 2], ['r', 17 + d, 20, 8, 2], ['r', 25 + d, 18, 2, 2]]).concat([['r', 29, 28, 5, 1]]), off: []
  };
  function drawEyes(x, w, h, m) {
    x.fillStyle = '#140c08'; x.fillRect(0, 0, w, h); const cy = h * .5, dx = w * .19, look = m.look || [0, 0], ox = look[0] * w * .045, oy = look[1] * h * .06, open = m.open ?? 1;
    x.fillStyle = x.strokeStyle = '#ffc7a1'; x.shadowColor = '#ff7a33'; x.shadowBlur = h * .09; x.lineCap = 'round'; x.lineWidth = h * .1;
    for (const s of [-1, 1]) {
      const ex = w / 2 + s * dx + ox, ey = cy - h * .04 + oy;
      if (m.kind === 'off') continue; if (m.kind === 'sleep') { x.beginPath(); x.moveTo(ex - h * .13, ey + h * .06); x.quadraticCurveTo(ex, ey + h * .15, ex + h * .13, ey + h * .06); x.stroke(); } else if (m.kind === 'happy') { x.beginPath(); x.arc(ex, ey + h * .09, h * .15, Math.PI * 1.12, Math.PI * 1.88); x.stroke(); }
      else { const eh = Math.max(h * .035, h * .36 * open), ew = h * .23; x.beginPath(); const r = Math.min(ew, eh) / 2; x.moveTo(ex - ew / 2 + r, ey - eh / 2); x.arcTo(ex + ew / 2, ey - eh / 2, ex + ew / 2, ey + eh / 2, r); x.arcTo(ex + ew / 2, ey + eh / 2, ex - ew / 2, ey + eh / 2, r); x.arcTo(ex - ew / 2, ey + eh / 2, ex - ew / 2, ey - eh / 2, r); x.arcTo(ex - ew / 2, ey - eh / 2, ex + ew / 2, ey - eh / 2, r); x.fill(); }
    }
    if (m.kind !== 'off') { x.lineWidth = h * .045; x.beginPath(); x.arc(w / 2 + ox, cy + h * .13 + oy, h * .085, Math.PI * .15, Math.PI * .85); x.stroke(); } x.shadowBlur = 0;
  }

  // the reel on the phone: a bench shot with a board, jumper wires and a caption bar
  function reelScreen(x, w, h) {
    const F = '"PJ",sans-serif', g0 = x.createLinearGradient(0, 0, w * .6, h); g0.addColorStop(0, '#f0a476'); g0.addColorStop(.55, '#c8622f'); g0.addColorStop(1, '#5b2a14'); x.fillStyle = g0; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, h * .62, 0, h); g.addColorStop(0, 'rgba(40,16,6,0)'); g.addColorStop(1, 'rgba(40,16,6,.8)'); x.fillStyle = g; x.fillRect(0, h * .62, w, h * .38);
    x.fillStyle = 'rgba(255,250,244,.92)'; x.beginPath(); x.arc(w * .5, h * .34, w * .13, 0, 7); x.fill(); x.fillStyle = '#c8622f'; x.beginPath(); x.moveTo(w * .465, h * .34 - w * .06); x.lineTo(w * .565, h * .34); x.lineTo(w * .465, h * .34 + w * .06); x.closePath(); x.fill();
    x.fillStyle = '#fff'; x.font = `600 ${w * .058}px ${F}`; x.fillText('9:41', w * .1, h * .052); x.beginPath(); x.roundRect(w * .8, h * .036, w * .1, h * .017, 9); x.fill();
    x.font = `700 ${w * .06}px ${F}`; x.fillText('Desk robot with an ESP32', w * .08, h * .9); x.font = `500 ${w * .046}px ${F}`; x.fillText('Comment BOT for the parts', w * .08, h * .93);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(w * .08, h * .956, w * .84, 7); x.fillStyle = '#fff'; x.fillRect(w * .08, h * .956, w * .3, 7);
  }
  function boardArt(x, w, h) {
    x.fillStyle = '#101513'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2c3a33'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 0; i < 9; i++) { const y = h * (.2 + i * .035); x.beginPath(); x.moveTo(w * .08, y); x.lineTo(w * (.2 + i * .012), y); x.lineTo(w * (.27 + i * .012), y + h * .1); x.lineTo(w * .92, y + h * .1); x.stroke(); }
    x.fillStyle = '#e2b04a'; for (let i = 0; i < 20; i++) for (const y of [.075, .925]) { x.beginPath(); x.arc(w * (.12 + i * .04), h * y, 13, 0, 7); x.fill(); }
    x.fillStyle = '#f1efe2'; x.font = `700 58px "PJ",sans-serif`; x.fillText('RTB-01', w * .07, h * .82); x.font = `500 34px "PJ",sans-serif`; x.fillText('5V', w * .86, h * .82); x.strokeStyle = '#f1efe2'; x.lineWidth = 4; x.strokeRect(w * .3, h * .18, w * .4, h * .64);
  }
  function pcbArt(x, w, h) {
    x.fillStyle = '#14161c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2c303b'; x.lineWidth = 3; for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(w * .12, h * (.42 + i * .034)); x.lineTo(w * .3, h * (.42 + i * .034)); x.lineTo(w * .4, h * (.46 + i * .025)); x.lineTo(w * .88, h * (.46 + i * .025)); x.stroke(); }
    x.strokeStyle = '#e2b04a'; x.lineWidth = 9; x.beginPath(); let px = w * .24; x.moveTo(px, h * .115); for (let i = 0; i < 6; i++) { x.lineTo(px, i % 2 ? h * .115 : h * .035); px += w * .088; x.lineTo(px, i % 2 ? h * .115 : h * .035); } x.stroke();
    x.fillStyle = '#dfe6ee'; x.font = `600 ${w * .055}px "PJ",sans-serif`; x.textAlign = 'center'; x.fillText('ESP32', w * .5, h * .66); x.font = `500 ${w * .034}px "PJ",sans-serif`; for (let i = 0; i < 15; i++) { const yy = h * (.09 + i * .0605); x.fillText(['3V3', 'EN', 'VP', 'VN', '34', '35', '32', '33', '25', '26', '27', '14', '12', 'GND', '13'][i], w * .165, yy + 8); x.fillText(['GND', '23', '22', 'TX', 'RX', '21', 'GND', '19', '18', '5', '17', '16', '4', '0', '2'][i], w * .835, yy + 8); }
    for (const c of [[.36, .72], [.62, .73], [.5, .77], [.42, .82], [.6, .82]]) { x.fillStyle = '#8b6b42'; x.fillRect(w * c[0], h * c[1], w * .06, h * .012); x.fillStyle = '#c9ced6'; x.fillRect(w * c[0], h * c[1], w * .012, h * .012); x.fillRect(w * (c[0] + .048), h * c[1], w * .012, h * .012); }
  }

  function build() {
    const T = THREE, add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const root = new T.Group(), P = {}; const part = (n, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.home = g.position.clone(); g.off = new T.Vector3(); root.add(g); return P[n] = g; };
    const shell = mat(C.shell, { roughness: .34, clearcoat: .9, clearcoatRoughness: .14 }), dark = mat(C.ink, { roughness: .5 }), white = mat(C.white, { roughness: .4 }), gold = mat(C.gold, { metalness: .9, roughness: .3, clearcoat: 0 }), steel = mat(C.metal, { metalness: .85, roughness: .34, clearcoat: 0 }), yellow = mat(C.yellow, { roughness: .36, clearcoat: .8 });
    const eyes = canvasTex(1024, 640, (x, w, h) => drawEyes(x, w, h, {}));
    const glow = () => new T.MeshBasicMaterial({ map: eyes, toneMapped: false });

    const front = part('front', 0, 0, .55); add(front, slab(3.1, 2.7, .74, .85, .34), shell); const visor = add(front, slab(2.42, 1.62, .1, .5, .045), mat(0x1a110c, { roughness: .1, clearcoat: 1, clearcoatRoughness: .04 }), 0, .05, .36); visor.castShadow = false;
    const lens = add(front, face2d(2.2, 1.4, .42), glow(), 0, .05, .415); lens.castShadow = lens.receiveShadow = false; P.lens = lens;
    const mid = part('mid'); const ringHole = rr(2.8, 2.4, .72); add(mid, slab(3.1, 2.7, 1.1, .85, 0, ringHole), shell);
    for (const s of [-1, 1]) { const e = add(mid, new T.CylinderGeometry(.44, .44, .2, 48), white, s * 1.62, .02, 0); e.rotation.z = Math.PI / 2; const i = add(mid, new T.CylinderGeometry(.27, .27, .05, 40), dark, s * 1.73, .02, 0); i.rotation.z = Math.PI / 2; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, d = add(mid, new T.SphereGeometry(.028, 10, 8), yellow, s * 1.757, .02 + Math.cos(a) * .15, Math.sin(a) * .15); d.castShadow = false; } }
    add(mid, new T.CylinderGeometry(.1, .13, .1, 24), white, .72, 1.39, 0); add(mid, new T.CylinderGeometry(.03, .03, .56, 16), steel, .72, 1.68, 0); add(mid, new T.SphereGeometry(.15, 32, 24), yellow, .72, 2.02, 0);
    const back = part('back', 0, 0, -.55); add(back, slab(3.1, 2.7, .74, .85, .34), shell); for (let i = -2; i <= 2; i++) add(back, slab(.09, .8, .06, .045, .01), dark, i * .24, .1, -.36);

    const oled = part('oled', 0, .1, .1); add(oled, slab(1.62, 1.62, .08, .1, .015), mat(C.blue, { roughness: .5 })); add(oled, slab(1.5, .98, .1, .04, .015), mat(0x05080f, { roughness: .12 }), 0, -.08, .07); const os = add(oled, face2d(1.36, .82, .03), glow(), 0, -.05, .125); os.castShadow = false; for (let i = 0; i < 4; i++) { add(oled, new T.BoxGeometry(.06, .06, .34), gold, -.3 + i * .2, .7, .08); } for (const c of [[-.7, .7], [.7, .7], [-.7, -.7], [.7, -.7]]) { const h = add(oled, new T.CylinderGeometry(.06, .06, .09, 20), gold, c[0], c[1], 0); h.rotation.x = Math.PI / 2; }

    const esp = part('esp', 0, .02, -.32); const art = canvasTex(620, 1160, pcbArt), pcb = add(esp, slab(1.24, 2.32, .08, .06, .012), mat(C.pcb, { roughness: .55 })); add(esp, face2d(1.2, 2.28, .05), new T.MeshStandardMaterial({ map: art, roughness: .6 }), 0, 0, .042).castShadow = false;
    add(esp, slab(.74, .84, .13, .03, .02), steel, 0, .42, .1); const etch = canvasTex(360, 400, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#5b6370'; x.textAlign = 'center'; x.font = '600 46px "PJ",sans-serif'; x.fillText('WROOM-32', w / 2, 120); x.font = '400 28px "PJ",sans-serif'; x.fillText('Wi-Fi + BLE', w / 2, 170); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i * 7 + j * 5 + i * j) % 3) x.fillRect(120 + i * 13, 215 + j * 13, 11, 11); }); const em = add(esp, new T.PlaneGeometry(.68, .76), new T.MeshStandardMaterial({ map: etch, transparent: true, roughness: .5, metalness: .3 }), 0, .42, .168); em.castShadow = false;
    add(esp, slab(.4, .3, .15, .04, .02), steel, 0, -1.07, .1); for (const s of [-1, 1]) { add(esp, slab(.17, .17, .09, .02, .01), steel, s * .36, -1.02, .08); add(esp, new T.CylinderGeometry(.045, .045, .06, 16), dark, s * .36, -1.02, .14).rotation.x = Math.PI / 2; add(esp, new T.BoxGeometry(.1, 1.86, .12), dark, s * .56, .05, -.09); const pins = new T.InstancedMesh(new T.BoxGeometry(.035, .035, .42), gold, 15), m4 = new T.Matrix4(); for (let i = 0; i < 15; i++) pins.setMatrixAt(i, m4.makeTranslation(s * .56, .92 - i * .124, -.12)); pins.castShadow = true; esp.add(pins); }
    const led = add(esp, new T.BoxGeometry(.05, .03, .03), new T.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false }), .2, -.62, .06); led.castShadow = false;

    const servo = part('servo', 0, -1.52, 0); const sv = new T.Group(); sv.scale.setScalar(.82); servo.add(sv); const sb = mat(0x2f78f0, { roughness: .28, transparent: true, opacity: .93 }); add(sv, slab(1.02, .92, .52, .06, .03), sb); add(sv, slab(1.5, .1, .5, .04, .02), sb, 0, .18, 0); add(sv, new T.CylinderGeometry(.25, .25, .16, 36), sb, .22, .52, 0); add(sv, new T.CylinderGeometry(.13, .13, .16, 24), sb, -.08, .52, 0); add(sv, new T.CylinderGeometry(.09, .09, .16, 24), white, .22, .66, 0); const horn = add(sv, slab(1.0, .2, .07, .1, .015), white, .22, .74, 0); horn.rotation.x = Math.PI / 2; add(sv, new T.CylinderGeometry(.05, .05, .05, 16), steel, .22, .79, 0); const lab = canvasTex(256, 200, (x, w, h) => { x.fillStyle = '#101b33'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '700 58px "PJ",sans-serif'; x.fillText('SG90', 48, 100); x.font = '400 30px "PJ",sans-serif'; x.fillText('micro servo', 48, 146); }); add(sv, new T.PlaneGeometry(.72, .52), new T.MeshStandardMaterial({ map: lab, roughness: .5 }), 0, -.13, .262).castShadow = false;

    const touch = part('touch', -.62, 1.0, -.05); add(touch, slab(.72, .52, .06, .04, .01), mat(C.red, { roughness: .45 })).rotation.x = -Math.PI / 2; const tp = canvasTex(200, 150, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(w * .5, h * .5, 46, 0, 7); x.stroke(); x.beginPath(); x.arc(w * .5, h * .5, 26, 0, 7); x.stroke(); }); const tm = add(touch, new T.PlaneGeometry(.7, .5), new T.MeshStandardMaterial({ map: tp, transparent: true }), 0, .034, 0); tm.rotation.x = -Math.PI / 2; tm.castShadow = false; for (let i = 0; i < 3; i++) add(touch, new T.BoxGeometry(.03, .3, .03), gold, -.12 + i * .12, -.12, .2);

    const base = part('base', 0, -1.75, 0); const prof = []; const R = 1.2, H = .5, q = .16; prof.push(new T.Vector2(0, -H / 2)); prof.push(new T.Vector2(R - .06, -H / 2)); for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI / 2; prof.push(new T.Vector2(R - .06 + Math.cos(a) * .06, -H / 2 + .06 + Math.sin(a) * .06)); } for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; prof.push(new T.Vector2(R - q + Math.cos(a) * q, H / 2 - q + Math.sin(a) * q)); } prof.push(new T.Vector2(0, H / 2)); add(base, new T.LatheGeometry(prof, 72), white); add(base, new T.CylinderGeometry(.5, .5, .16, 48), dark, 0, .3, 0); const bl = add(base, new T.SphereGeometry(.045, 16, 12), new T.MeshBasicMaterial({ color: 0xff9a5c }), 0, .02, 1.19); bl.castShadow = false;
    const cable = new T.CatmullRomCurve3([[0, -.1, -1.1], [.2, -.16, -1.9], [1.5, -.19, -2.5], [3.1, -.19, -1.5], [3.5, -.19, .2], [4.9, -.19, .7], [7.5, -.19, -.4]].map(p => new T.Vector3(...p))); const cord = new T.Mesh(new T.TubeGeometry(cable, 120, .062, 12), yellow); cord.castShadow = true; base.add(cord); base.userData.cord = cord;

    // wires for the exploded view: from board pins to each part
    const W = new T.Group(); root.add(W); const wires = []; const wire = (a, b, c, up = .7, side = 0) => { const m = a.clone().lerp(b, .5); m.y += up; m.x += side; const cv = new T.CatmullRomCurve3([a, a.clone().add(new T.Vector3(side * .4, up * .45, 0)), m, b.clone().add(new T.Vector3(side * .3, up * .35, 0)), b]), g = new T.TubeGeometry(cv, 60, .032, 8), o = new T.Mesh(g, mat(c, { roughness: .4 })); o.castShadow = true; g.setDrawRange(0, 0); W.add(o); wires.push(o); };
    P.wire = wire; P.wires = wires; P.W = W; P.eyes = eyes;
    front.off.set(0, 0, 2.75); oled.off.set(0, .1, 1.62); esp.off.set(0, 0, .1); mid.off.set(0, 0, -1.55); back.off.set(0, 0, -2.75); servo.off.set(0, -.62, .55); base.off.set(0, -1.2, 0); touch.off.set(.62, 1.05, .3);
    const pos = (n, x, y, z) => P[n].home.clone().add(P[n].off).add(new T.Vector3(x, y, z));
    ['#ffb21f', '#12a45c', '#17241c', '#d9302c'].forEach((c, i) => wire(pos('esp', .56, .8 - i * .124, .06), pos('oled', -.3 + i * .2, .7, -.08), c, .55 + i * .1, .25));
    ['#ff8a1f', '#d9302c', '#6b3f1d'].forEach((c, i) => wire(pos('esp', -.56, -.3 - i * .124, .06), pos('servo', -.3 + i * .09, -.1, .24), c, -.35, -.75 - i * .1));
    ['#2f78f0', '#f6f9fc', '#17241c'].forEach((c, i) => wire(pos('esp', -.56, .8 - i * .124, .06), pos('touch', -.12 + i * .12, -.2, .2), c, .35, -.6 + i * .08));

    const phone = new T.Group(); add(phone, slab(2.62, 5.2, .26, .44, .09), mat(0x2a211c, { metalness: .55, roughness: .28, clearcoat: .8 })); const scr = add(phone, face2d(2.42, 5.0, .36), new T.MeshBasicMaterial({ map: canvasTex(900, 1860, reelScreen), toneMapped: false }), 0, 0, .134); scr.castShadow = false; scr.receiveShadow = false; add(phone, slab(.62, .15, .02, .075, .004), mat(0x05080f), 0, 2.32, .14); add(phone, slab(.05, .6, .1, .02, .01), steel, 1.32, .9, 0);
    return { root, P, phone, shellMat: shell };
  }

  const TAGS = [['oled', [-.4, .8, 0], [-110, -130], '0.96 inch OLED', '₹200'], ['touch', [0, .05, 0], [-8, -74], 'Touch sensor', '₹10'], ['back', [.2, 1.3, 0], [50, -110], 'Shell', '3D printed'], ['esp', [.5, -.8, .1], [170, 120], 'ESP32 board', '₹495'], ['servo', [-.4, -.1, .3], [-230, 70], 'SG90 servo', '₹120']];

  function start(stage, opts) {
    const T = THREE, cv = document.createElement('canvas'); let r;
    r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(opts.dpr || Math.min(2, devicePixelRatio || 1)); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap; cv.className = 'gl'; stage.prepend(cv);
    const scene = new T.Scene(); scene.environment = studio(r); const { root, P, phone } = build(); scene.add(root, phone);
    const key = new T.DirectionalLight(0xfff6ea, 1.25); key.position.set(-4.5, 8, 6.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 15; key.shadow.bias = -.0006; key.shadow.normalBias = .03; Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 }); scene.add(key);
    const fill = new T.HemisphereLight(0xfff3e8, 0xd9b9a2, .35), eyeLight = new T.PointLight(0x49dcff, 0, 9, 2), desk = new T.SpotLight(0xffb469, 0, 26, .62, .8, 1.4); eyeLight.position.set(0, .2, 2.6); desk.position.set(4.5, 7, 3); desk.target = root; scene.add(fill, eyeLight, desk);
    const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ color: 0x2b1405, opacity: .2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.0; floor.receiveShadow = true; if (!opts.pose) scene.add(floor);
    const cam = new T.PerspectiveCamera(27, 1, .5, 80), tags = TAGS.map(([n, a, d, t, s]) => { const el = document.createElement('div'); el.className = 'tag'; el.innerHTML = `<b>${t}</b><span>${s}</span>`; const ln = document.createElementNS('http://www.w3.org/2000/svg', 'path'); stage.querySelector('.lines').append(ln); stage.append(el); return { n, a: new T.Vector3(...a), d, el, ln }; });
    let w = 1, h = 1, t = 0, goal = 0, live = true, blink = 0, next = 2, ptr = [0, 0], lk = [0, 0], last = 0, eyeKey = ''; const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const size = () => { w = stage.clientWidth || 1; h = stage.clientHeight || 1; r.setSize(w, h, false); cam.aspect = w / h; frame(performance.now(), true); };
    function frame(now, once) {
      const s = now / 1000, dt = Math.min(.05, Math.max(0, s - last)); last = s; t = still || once ? goal : mix(t, goal, 1 - Math.exp(-dt * 8));
      // 0 in the reel, 1 out of it, 2 readiness, 3 in parts, 4 wired, 5 waiting, 6 at night
      const film = !!opts.film, wide = film || w >= 940, e = at(t, [0, 0, 0, 1, 1, 0, 0]), wr = clamp((at(t, [0, 0, 0, 0, 1, 0, 0]) - .15) / .85), night = opts.day ? 0 : at(t, [0, 0, 0, 0, 0, 0, 1]), bob = still || opts.pose || film ? 0 : Math.sin(s * 1.5) * .035 * (1 - e);
      const [px, py, pz] = at(t, [[0, .3, -.7], wide ? [2.35, .7, -3.0] : [4.6, .1, -5], [16, .6, -9], [16, .6, -9], [16, .6, -9], [16, .6, -9], [16, .6, -9]]); phone.position.set(px, py, pz); phone.rotation.set(-.06, at(t, [0, -.42, -.9, -.9, -.9, -.9, -.9]), 0); phone.visible = px < 15 && !opts.pose;
      const sc = at(t, [.74, 1, 1, 1, 1, .78, 1]), rp = at(t, [[0, film ? -.05 : .75, .25], wide ? [-1.15, 0, 0] : [-.4, 0, 0], [0, 0, 0], [0, .35, 0], [0, .35, 0], [0, -.44, 0], [0, 0, 0]]); root.scale.setScalar(opts.pose ? 1 : sc); root.position.set(...(opts.pose ? [0, 0, 0] : rp));
      lk[0] = mix(lk[0], ptr[0], .06); lk[1] = mix(lk[1], ptr[1], .06);
      const calm = opts.pose ? 0 : 1, yaw = calm * (at(t, [-.1, -.18, 0, 0, 0, .12, -.2]) + lk[0] * .3 * (1 - e)), pitch = calm * (lk[1] * .1 * (1 - e) + at(t, [.05, 0, 0, 0, 0, .06, 0]));
      for (const n of ['front', 'mid', 'back', 'oled', 'esp', 'touch', 'servo', 'base']) { const g = P[n]; g.position.copy(g.home).addScaledVector(g.off, e); if (n !== 'servo' && n !== 'base') { g.position.applyAxisAngle(new T.Vector3(0, 1, 0), yaw * (1 - e)); g.rotation.set(pitch, yaw * (1 - e), 0); g.position.y += bob; } }
      const grow = opts.pose ? 1 : at(t, [.001, 1, 1, 1, 1, 1, 1]); P.base.scale.setScalar(Math.max(.001, grow)); P.servo.visible = P.esp.visible = P.oled.visible = P.touch.visible = e > .015; P.base.visible = grow > .02; P.base.userData.cord.visible = !opts.pose;
      P.wires.forEach((o, i) => { const k = clamp(wr * 1.7 - i * .07); o.geometry.setDrawRange(0, Math.floor(k * 60) * 48); }); P.W.visible = wr > .01 && e > .98;
      if (!still && s > next) { blink = 1; next = s + 2.4 + Math.random() * 3; } blink = Math.max(0, blink - dt * 7); const open = 1 - Math.sin(Math.min(1, blink) * Math.PI) * .95, kind = opts.eyes || (t < .34 || (t > 4.72 && t < 5.5) ? 'sleep' : night > .7 || (t > .75 && t < 1.3) ? 'happy' : 'open'), k2 = kind + open.toFixed(1) + lk.map(v => v.toFixed(1)); if (k2 !== eyeKey) { eyeKey = k2; const x = P.eyes.ctx; drawEyes(x, x.canvas.width, x.canvas.height, { kind, open, look: lk }); P.eyes.needsUpdate = true; }
      key.intensity = 1.24; fill.intensity = .16; eyeLight.intensity = 0; desk.intensity = 0; floor.material.opacity = .15; floor.material.color.setRGB(.1, .035, .01); floor.position.y = -2 - e * .87; root.traverse(o => { if (o.material && o.material.envMapIntensity !== undefined) o.material.envMapIntensity = .5; });
      stage.style.setProperty('--night', night.toFixed(3));
      // the object sits in the middle column, under the headline
      const az = opts.pose ? 0 : at(t, [-.22, .1, 0, .82, .7, -.12, .1]), el = opts.pose ? .02 : at(t, [.05, .1, .06, .2, .3, .08, .07]), asp = w / h, wf = wide ? .46 : .9;
      const D = at(t, (wide ? [[5.6, 3.6, .74], [5, 7.6, .6], [6.9, 6.9, .64], [6.8, 9.4, .64], [6.6, 9, .62], [8.2, 8.2, .66], [5.2, 4.6, .6]] : [[5.4, 3.5, .56], [4.7, 4.3, .4], [6.2, 5.6, .42], [6.6, 7.2, .44], [6, 6.8, .42], [8, 6.4, .42], [4.7, 4.4, .42]]).map(([oh, ow, f]) => Math.max(oh / (f * .48), ow / (wf * .48 * asp)))), Dq = film ? at(t, [6.1, 7.2, 5.6, 9.2, 8.8, 7.4, 5.4]) / (.92 * .48) : 0, look = film ? at(t, [[0, .15, 0], [0, .1, 0], [0, -.15, 0], [0, -.15, 0], [0, -.05, 0], [0, -.35, 0], [0, -.1, 0]]) : at(t, [[0, .55, 0], [0, .1, 0], [0, 0, 0], [0, .1, 0], [0, .2, 0], [0, -.3, 0], [0, .15, 0]]);
      const DD = Dq || D; cam.position.set(look[0] + Math.sin(az) * Math.cos(el) * DD, look[1] + Math.sin(el) * DD, Math.cos(az) * Math.cos(el) * DD); cam.lookAt(look[0], look[1], 0);
      const sy = opts.pose || film ? 0 : wide ? at(t, [-.33, -.13, -.11, -.11, -.12, -.13, -.17]) : at(t, [-.3, .04, .02, .0, .02, .02, -.1]); cam.setViewOffset(w, h, 0, sy * h, w, h);
      r.render(scene, cam);
      const show = clamp(1 - Math.abs(t - 3) * 3.2), v = new T.Vector3(), small = w < 760; for (const g of tags) { v.copy(g.a); P[g.n].localToWorld(v); v.project(cam); const ax = (v.x + 1) / 2 * w, ay = (1 - v.y) / 2 * h, k = small ? .5 : .82, bx = clamp(ax + g.d[0] * k, 10, w - (small ? 96 : 150)), by = ay + g.d[1] * k - (!small ? 0 : g.n === 'touch' ? 12 : g.n === 'servo' ? 28 : 0); g.el.style.opacity = show; g.el.style.transform = `translate(${bx}px,${by}px)`; const tx = g.d[0] < 0 ? bx + g.el.offsetWidth : bx; g.ln.setAttribute('d', `M${ax} ${ay}L${tx} ${by + 22}`); g.ln.style.opacity = show; }
      v.set(0, 0, 0); root.localToWorld(v); const o = v.clone().project(cam), q = v.set(0, 1, 0).applyMatrix4(root.matrixWorld).project(cam);
      opts.onFrame && opts.onFrame({ t, night, x: (o.x + 1) / 2 * w, y: (1 - o.y) / 2 * h, unit: Math.abs(q.y - o.y) / 2 * h, w, h, wide });
      opts.tags = tags.map(g => { v.copy(g.a); P[g.n].localToWorld(v); v.project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }); if (opts.pose === 'measure') { const c = [[-1.1, .7], [1.1, .7], [1.1, -.7], [-1.1, -.7]].map(([x, y]) => { const u = new T.Vector3(x, y, 0); P.lens.localToWorld(u); u.project(cam); return [(u.x + 1) / 2 * w, (1 - u.y) / 2 * h]; }); opts.lens = c; }
    }
    let raf = 0; const loop = now => { raf = 0; if (!live) return; frame(now); raf = requestAnimationFrame(loop); }, go = () => { if (live && !raf) raf = requestAnimationFrame(loop); };
    const roHero = new ResizeObserver(size), ioHero = new IntersectionObserver(es => { live = es[0].isIntersecting && !document.hidden; go(); }); roHero.observe(stage); ioHero.observe(stage); size();
    const vis = () => { live = !document.hidden; go(); }, move = e => { const b = stage.getBoundingClientRect(); ptr = [clamp((e.clientX - b.left) / b.width * 2 - 1, -1, 1), clamp((e.clientY - b.top) / b.height * 2 - 1, -1, 1)]; }; document.addEventListener('visibilitychange', vis); addEventListener('pointermove', move, { passive: true }); go();
    return { to(v) { goal = clamp(v, 0, 5.999); go(); }, jump(v) { goal = t = clamp(v, 0, 5.999); frame(performance.now(), true); }, stop() { live = false; cancelAnimationFrame(raf); roHero.disconnect(); ioHero.disconnect(); document.removeEventListener('visibilitychange', vis); removeEventListener('pointermove', move); tags.forEach(g => { g.el.remove(); g.ln.remove(); }); r.dispose(); r.forceContextLoss(); cv.remove(); } };
  }
  return { start, studio, slab, rr };
})();
