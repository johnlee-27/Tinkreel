// Six in the evening, Indian time: asks the worker to look for projects that are due soon.
import { sign } from '../lib/auth.mjs';
export default async () => { const base = process.env.URL; if (!base) return; const r = await fetch(new URL('/hooks/work', base), { method: 'POST', headers: { 'x-work': await sign({ job: 'evening', exp: Date.now() + 6e5 }, 'work') } }); console.log('evening alerts asked for', r.status); };
export const config = { schedule: '30 12 * * *' };
