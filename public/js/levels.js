// Skills, and the level someone is likely to have in each. The pages and the server both use this, so a profile shows the same level everywhere.
globalThis.Levels = (() => {
  const SK = { bread: 'Breadboard wiring', analog: 'Analog circuits', code: 'Microcontroller code', sensors: 'Sensors, I2C and SPI', power: 'Power and batteries', motors: 'Motors and drivers', wireless: 'Wi-Fi, Bluetooth and IoT', display: 'Displays and interfaces', solder: 'Soldering and PCBs', mech: 'Mechanical and 3D printing', control: 'Control and signal processing', vision: 'Vision and machine learning' }, KEYS = Object.keys(SK);
  const LEVELS = ['New to me', 'Seen it', 'Done with a guide', 'Can do alone', 'Can design it', 'Can teach it'];
  // Starting guess of a typical electronics student's level at the start of each semester. Built projects raise it; the person can overrule it.
  const BASE = [[1,1,1,1,0,0,0,0,0,0,0,0],[2,1,2,1,1,1,0,1,1,1,0,0],[3,2,2,2,1,1,1,2,2,1,0,0],[3,3,3,3,2,2,2,2,2,1,1,0],[4,3,3,3,2,3,3,3,3,2,2,1],[4,3,4,4,3,3,3,3,3,2,3,2],[4,4,4,4,3,3,4,4,3,3,3,3],[5,4,5,4,4,4,4,4,4,3,4,3]];
  // The branches at VIT: short name, full name, what they usually bring or have seen less of, and how far that moves their overall level.
  const COMP = { code: 1, vision: 1, wireless: 1, analog: -1, power: -1, solder: -1, motors: -1 }, BRANCH = { extc: ['EXTC', 'Electronics and telecommunication'], excs: ['EXCS', 'Electronics and computer science', { code: 1, power: -1 }], cmpn: ['CMPN', 'Computer', COMP, -.4], inft: ['INFT', 'Information technology', COMP, -.4], biom: ['BIOM', 'Biomedical', { sensors: 1, code: -1, power: -1, wireless: -1 }, -.4], other: ['Other branch', 'Something else', { bread: -1, analog: -1, code: -1, power: -1, solder: -1, sensors: -1 }, -1] };
  const branch = k => BRANCH[k] ? k : { comp: 'cmpn', mech: 'other' }[k] || 'extc', num = v => Number.isFinite(+v) && v !== '' && v !== null ? +v : 0, semester = v => Math.min(8, Math.max(1, Math.round(num(v)) || 1));
  // The best of: what the semester suggests, what a finished build needed, and what the person set.
  function skills(me = {}, built = []) {
    const sem = semester(me.semester), shift = BRANCH[branch(me.branch)][2] || {}, out = {}; KEYS.forEach((k, i) => { out[k] = { v: Math.max(0, Math.min(5, BASE[sem - 1][i] + num(shift[k]))), from: 'From semester ' + sem, by: 'sem' }; });
    for (const p of built) for (const k of KEYS) { const v = Math.min(5, Math.round(num(p && p.skills && p.skills[k]))); if (v > out[k].v || (v && v === out[k].v)) out[k] = { v, from: 'From ' + p.title, by: 'built' }; }
    for (const k of KEYS) if (Number.isFinite(me.skills && me.skills[k])) out[k] = { v: Math.min(5, Math.max(0, Math.round(me.skills[k]))), from: 'Set by you', by: 'you' }; return out;
  }
  // The jobs in a team, and the skills each one leans on.
  const ROLES = { wire: 'Circuit and wiring', code: 'Code', mech: '3D design and mechanics', pcb: 'Soldering and PCB', app: 'App or website', ai: 'AI and vision', docs: 'Report and slides', any: 'Anyone keen to learn' }, USES = { wire: ['bread', 'analog', 'power'], code: ['code', 'sensors'], mech: ['mech'], pcb: ['solder'], app: ['wireless'], ai: ['vision'] };
  const fit = (role, sk) => USES[role] ? Math.max(...USES[role].map(k => sk[k].v)) : 0;
  return { SK, KEYS, LEVELS, BASE, BRANCH, ROLES, USES, branch, semester, skills, fit };
})();
