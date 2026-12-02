// Checks on font files shared by the build (scripts/fonts.ts) and the editor's Fonts panel.

// The table directory of a TrueType or OpenType file must point inside the file. Catches files cut off
// part-way through an upload or a download, which the font reader would otherwise accept.
export function intact(buf: Uint8Array): boolean {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  if (buf.byteLength < 12) return false
  const tag = v.getUint32(0)
  if (tag === 0x774f4632 || tag === 0x774f4646) return v.getUint32(8) === buf.byteLength // WOFF2, WOFF: declared length
  if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return false // TrueType, 'OTTO', 'true'
  const tables = v.getUint16(4)
  if (12 + tables * 16 > buf.byteLength) return false
  for (let i = 0; i < tables; i++) {
    const offset = v.getUint32(12 + i * 16 + 8), length = v.getUint32(12 + i * 16 + 12)
    if (offset + length > buf.byteLength) return false
  }
  return true
}
