// Lays out the board away from the page, so nothing freezes while it works.
importScripts('pcb.js');
onmessage = e => { let r; try { r = Pcb.make(e.data.w, { title: e.data.title }); if (r.M) { r = { ...r, M: { ...r.M, re: null, type: null } }; } } catch (x) { r = { why: 'The board could not be laid out.', err: String(x) }; } postMessage(r); };
