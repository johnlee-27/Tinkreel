// Two in the morning, Indian time: asks the worker for a copy of everybody's projects.
import { sign } from '../lib/auth.mjs';
export default async () => { const base = process.env.URL; if (!base) return; const r = await fetch(new URL('/hooks/work', base), { method: 'POST', headers: { 'x-work': await sign({ job: 'copies', exp: Date.now() + 6e5 }, 'work') } }); console.log('copies asked for', r.status); };
export const config = { schedule: '30 20 * * *' };
