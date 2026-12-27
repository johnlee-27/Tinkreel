// Storage in memory, with the same rules as the real one: a write can insist on nothing there yet, or on what was read.
export const mem = new Map(); let tag = 0; const clone = v => v === undefined ? v : structuredClone(v);
export const bump = () => 'e' + ++tag;
export const mk = n => {
  const K = k => n + '|' + k, read = async (v, t) => t === 'json' ? JSON.parse(v) : t === 'stream' ? (v instanceof Blob ? v : new Blob([v])).stream() : t === 'arrayBuffer' ? (v instanceof Blob ? v.arrayBuffer() : v instanceof ArrayBuffer ? v : ArrayBuffer.isView(v) ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : new TextEncoder().encode(v).buffer) : v;
  const put = (k, v, o = {}) => { const c = mem.get(K(k)); if (o.onlyIfNew && c) return { modified: false }; if (o.onlyIfMatch && (!c || c.etag !== o.onlyIfMatch)) return { modified: false }; const etag = bump(); mem.set(K(k), { v, etag, metadata: clone(o.metadata) || {} }); return { modified: true, etag }; };
  return { get: async (k, o = {}) => { const c = mem.get(K(k)); return c ? read(c.v, o.type) : null; }, getWithMetadata: async (k, o = {}) => { const c = mem.get(K(k)); return c ? { data: await read(c.v, o.type), etag: c.etag, metadata: c.metadata } : null; }, set: async (k, v, o) => put(k, v, o), setJSON: async (k, v, o) => put(k, JSON.stringify(v), o), delete: async k => { mem.delete(K(k)); }, list: async ({ prefix = '' } = {}) => ({ blobs: [...mem.keys()].filter(k => k.startsWith(K(prefix))).map(k => ({ key: k.slice(n.length + 1) })) }) };
};
