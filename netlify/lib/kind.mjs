// What a file really is, from its first bytes. What it calls itself doesn't count.
const at = (b, i, n) => b.toString('latin1', i, i + n);
export function kindOf(v) {
  const b = Buffer.isBuffer(v) ? v : Buffer.from(v); if (b.length < 12) return '';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'; if (at(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png'; if (at(b, 0, 4) === 'RIFF' && at(b, 8, 4) === 'WEBP') return 'image/webp'; if (/^GIF8[79]a/.test(at(b, 0, 6))) return 'image/gif';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'video/webm'; const box = at(b, 4, 4), brand = at(b, 8, 4); if (box === 'ftyp') return /^(avif|avis)$/.test(brand) ? 'image/avif' : /^(hei[cxms]|hev[cx]|mif1|msf1)$/.test(brand) ? 'image/heic' : brand === 'qt  ' ? 'video/quicktime' : 'video/mp4';
  return /^(moov|mdat|wide|free|skip)$/.test(box) ? 'video/quicktime' : '';
}
