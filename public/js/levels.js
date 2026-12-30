// Skills, and the level someone is likely to have in each. The pages and the server both use this, so a profile shows the same level everywhere.
globalThis.Levels = (() => {
  const SK = { bread: 'Breadboard wiring', analog: 'Analog circuits', code: 'Microcontroller code', sensors: 'Sensors, I2C and SPI', power: 'Power and batteries', motors: 'Motors and drivers', wireless: 'Wi-Fi, Bluetooth and IoT', display: 'Displays and interfaces', solder: 'Soldering and PCBs', mech: 'Mechanical and 3D printing', control: 'Control and signal processing', vision: 'Vision and machine learning' }, KEYS = Object.keys(SK);
  const LEVELS = ['New to me', 'Seen it', 'Done with a guide', 'Can do alone', 'Can design it', 'Can teach it'];
  // What VIT teaches, semester by semester, as far as it helps at a bench. A plus means it comes with a lab. The newest scheme is in LIST, and what
  // earlier batches had instead is in WAS: branch, the last batch it applies to, semester. Started from PEAK by Rachit Shrirame (MIT licence) and
  // checked against VIT's own files. The full list, its licence and the sources are in docs/vit-subjects.md.
  const LIST = {
    extc: ['Basic Electrical & Electronics+, Structured Programming+, Mechanics+', 'Logic Circuits+, Object Oriented Programming+, Engineering Graphics+', 'Electronic Devices & Circuits+', 'Integrated Circuits+, Microcontrollers+, Signals & Systems+, Mini Project (Hardware)+, Principles of Communication+', 'Digital Signal Processing+, Digital Communication+, Antennas+', 'Mobile Communication+, RF & Microwave+, Computer Networks+', '', ''],
    excs: ['Digital Logic Circuits+, Structured Programming+, Mechanics+', 'Object Oriented Programming+, Engineering Graphics+', 'Electronic Devices & Circuits+, Circuit Analysis+, Python Programming+', 'Control Systems+, Signals & Systems+', 'Microcontrollers+, Mini Project+', 'Analog & Digital Communication+', 'Image Processing+, Computer Networks+', ''],
    cmpn: ['Microprocessor & Assembly+, Digital Logic Circuits+, Structured Programming+, Engineering Graphics+', 'Object Oriented Programming+', '', 'Python Programming+', 'Computer Networks+, Artificial Intelligence+', 'Machine Learning+', 'Machine Vision+', ''],
    inft: ['Microprocessor & Assembly+, Digital Logic Circuits+, Structured Programming+', 'Object Oriented Programming+, Engineering Graphics+', 'Microcontrollers+', 'Computer Networks+, Python Programming+', '', 'Machine Learning+', '', ''],
    biom: ['Basic Electrical & Electronics+, Structured Programming+, Mechanics+', 'Object Oriented Programming+, Engineering Graphics+', 'Electronic Devices & Circuits+, Biomedical Transducers+, Python Programming+', 'Integrated Circuits+, Digital Logic Design+, Signals & Control Systems+', 'Microcontrollers+, Digital Signal Processing+, Mini Project+', 'Image Processing+', '', '']
  }, WAS = [['inft', 2024, 5, 'Machine Learning+'], ['inft', 2024, 6, ''], ['inft', 2025, 1, 'Logic Circuits+, Structured Programming+'], ['inft', 2025, 3, 'Microprocessor+'], ['cmpn', 2025, 1, 'Logic Circuits+, Structured Programming+, Engineering Graphics+'], ['cmpn', 2025, 3, 'Microprocessor+'], ['biom', 2024, 4, 'Integrated Circuits+, Digital Logic Design+']];
  // The skills each subject works on. With a ~ it only touches on it, so it is never more than "Seen it": programming classes, for one, are not about boards.
  const LOGIC = 'bread', WAVES = '~wireless', TEACH = {
    'Basic Electrical & Electronics': 'bread analog', 'Logic Circuits': LOGIC, 'Digital Logic Circuits': LOGIC, 'Digital Logic Design': LOGIC, 'Electronic Devices & Circuits': 'analog bread ~power', 'Circuit Analysis': 'analog', 'Integrated Circuits': 'analog power bread',
    Microcontrollers: 'code sensors', Microprocessor: 'code ~sensors', 'Microprocessor & Assembly': 'code ~sensors', 'Structured Programming': '~code', 'Object Oriented Programming': '~code', 'Python Programming': '~code', 'Biomedical Transducers': 'sensors ~control',
    'Mini Project (Hardware)': 'solder bread', 'Mini Project': '~solder', Mechanics: '~mech', 'Engineering Graphics': '~mech', 'Mobile Communication': 'wireless', 'RF & Microwave': 'wireless', 'Principles of Communication': WAVES, 'Digital Communication': WAVES, 'Analog & Digital Communication': WAVES, Antennas: WAVES, 'Computer Networks': WAVES,
    'Signals & Systems': 'control', 'Control Systems': 'control', 'Signals & Control Systems': 'control', 'Digital Signal Processing': 'control', 'Artificial Intelligence': '~vision', 'Machine Learning': 'vision', 'Image Processing': 'vision', 'Machine Vision': 'vision'
  };
  // No subject teaches these two, and other branches have no list, so they keep a careful guess for each semester.
  const GUESS = { motors: '00011122', display: '00111222' }, OTHER = { bread: '01111111', analog: '00111111', code: '01111111', sensors: '00011111', mech: '01122222' };
  // The year someone joined, from the semester they are in today. A new year starts in June.
  const joined = (sem, now) => { const d = new Date(now); return d.getUTCFullYear() - (d.getUTCMonth() < 5 ? 1 : 0) - Math.floor((sem - 1) / 2); }, taught = (b, y, s) => { const w = WAS.find(x => x[0] === b && x[2] === s && y <= x[1]), t = w ? w[3] : LIST[b][s - 1]; return t ? t.split(', ') : []; };
  // A finished subject gives "Seen it", or "Done with a guide" if it had a lab, and a later one on the same skill adds a level, up to "Can do alone".
  // While its semester is still running it is only "Seen it". Going further takes builds.
  const known = new Map(), learnt = (b, sem, y = joined(sem, Date.now())) => { const k = b + sem + y; if (!known.has(k)) known.set(k, work(b, sem, y)); return { ...known.get(k) }; };
  function work(b, sem, y) {
    const out = {}; for (const k of KEYS) { const g = +((GUESS[k] || (LIST[b] ? '' : OTHER[k]) || '')[sem - 1] || 0); out[k] = { v: g, from: g ? 'A careful guess' : 'No subject on it yet', by: 'sem' }; } if (!LIST[b]) return out;
    for (let s = 1; s <= sem; s++) { const was = Object.fromEntries(KEYS.map(k => [k, out[k].v])); for (const t of taught(b, y, s)) { const lab = t.endsWith('+'), name = lab ? t.slice(0, -1) : t; for (const x of TEACH[name].split(' ')) { const k = x.replace('~', ''), v = s === sem || x !== k ? 1 : Math.min(3, Math.max(lab ? 2 : 1, was[k] + 1)); if (v > out[k].v) out[k] = { v, from: `From ${name}, ${s === sem ? 'this semester' : 'semester ' + s}`, by: 'sem' }; } } } return out;
  }
  // The branches at VIT: short name, full name, and how far a branch moves someone's overall level when projects are sorted.
  const BRANCH = { extc: ['EXTC', 'Electronics and telecommunication'], excs: ['EXCS', 'Electronics and computer science'], cmpn: ['CMPN', 'Computer', -.4], inft: ['INFT', 'Information technology', -.4], biom: ['BIOM', 'Biomedical', -.4], other: ['Other branch', 'Something else', -1] };
  const branch = k => BRANCH[k] ? k : { comp: 'cmpn', mech: 'other' }[k] || 'extc', num = v => Number.isFinite(+v) && v !== '' && v !== null ? +v : 0, semester = v => Math.min(8, Math.max(1, Math.round(num(v)) || 1));
  // What a semester teaches that helps at a bench, the ones that really work on a skill first.
  const teaches = (b, s, y) => { const t = (LIST[b] ? taught(b, y, s) : []).map(x => x.replace('+', '')), deep = t.filter(x => /(^| )[a-z]/.test(TEACH[x])); return deep.length ? deep : t; };
  // The best of: what the subjects so far taught, what a finished build needed, and what the person set.
  function skills(me = {}, built = []) {
    const out = learnt(branch(me.branch), semester(me.semester));
    for (const p of built) for (const k of KEYS) { const v = Math.min(5, Math.round(num(p && p.skills && p.skills[k]))); if (v > out[k].v || (v && v === out[k].v)) out[k] = { v, from: 'From ' + p.title, by: 'built' }; }
    for (const k of KEYS) if (Number.isFinite(me.skills && me.skills[k])) out[k] = { v: Math.min(5, Math.max(0, Math.round(me.skills[k]))), from: 'Set by you', by: 'you' }; return out;
  }
  // The jobs in a team, and the skills each one leans on.
  const ROLES = { wire: 'Circuit and wiring', code: 'Code', mech: '3D design and mechanics', pcb: 'Soldering and PCB', app: 'App or website', ai: 'AI and vision', docs: 'Report and slides', any: 'Anyone keen to learn' }, USES = { wire: ['bread', 'analog', 'power'], code: ['code', 'sensors'], mech: ['mech'], pcb: ['solder'], app: ['wireless'], ai: ['vision'] };
  const fit = (role, sk) => USES[role] ? Math.max(...USES[role].map(k => sk[k].v)) : 0;
  return { SK, KEYS, LEVELS, LIST, WAS, TEACH, BRANCH, ROLES, USES, branch, semester, joined, learnt, teaches, skills, fit };
})();
