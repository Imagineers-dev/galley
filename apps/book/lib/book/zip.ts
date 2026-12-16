// Minimal, zero-dependency ZIP archive writer for portable book exports. Pure over its entries: uses Node's built-in
// zlib (crc32, deflateRawSync), marks every filename UTF-8 (bit 11), stores already-compressed binaries without
// re-compressing, and refuses path traversal segments so an archive can never write outside its root.
import { crc32, deflateRawSync } from 'node:zlib';

export type ZipEntry = { path: string; data: string | Uint8Array; mtime?: Date };

const UTF8_FLAG = 0x0800;
const STORE = 0;
const DEFLATE = 8;
const COMPRESSED_EXT = /\.(?:png|jpe?g|gif|webp|avif|pdf|zip|gz|bz2|xz|7z|mp4|mov|webm|mp3|m4a|ogg|aac|woff2?)$/i;

/** Normalizes a path for a ZIP entry: forward slashes, no leading slash, no ".." or "." or control characters. */
export function safeZipPath(raw: string): string {
  return raw
    .replace(/\\/g, '/')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part && part !== '.' && part !== '..')
    .join('/');
}

/** DOS time & date fields for a ZIP header (UTC), falling back to 2026-01-01 when out of range. */
function dosTimeDate(date: Date): { time: number; day: number } {
  const year = Math.min(2107, Math.max(1980, date.getUTCFullYear()));
  const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1);
  const day = ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  return { time, day };
}

/** Ensures every entry in an archive has a unique, safe path by suffixing collisions before the extension. */
export function dedupePath(path: string, seen: Set<string>): string {
  const clean = safeZipPath(path) || 'file';
  if (!seen.has(clean)) {
    seen.add(clean);
    return clean;
  }
  const slash = clean.lastIndexOf('/');
  const dir = slash >= 0 ? clean.slice(0, slash + 1) : '';
  const base = slash >= 0 ? clean.slice(slash + 1) : clean;
  const dot = base.indexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : '';
  for (let n = 2; ; n++) {
    const candidate = `${dir}${stem}-${n}${ext}`;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      return candidate;
    }
  }
}

/** Packs entries into a standards-compliant ZIP archive. */
export function createZip(entries: ZipEntry[], now = new Date()): Uint8Array {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  const seen = new Set<string>();
  let offset = 0;

  for (const entry of entries) {
    const name = dedupePath(entry.path, seen);
    const nameBytes = Buffer.from(name, 'utf8');
    const raw = typeof entry.data === 'string' ? Buffer.from(entry.data, 'utf8') : Buffer.from(entry.data);
    const crc = crc32(raw) >>> 0;
    const shouldCompress = raw.length >= 64 && !COMPRESSED_EXT.test(name);
    const deflated = shouldCompress ? deflateRawSync(raw, { level: 6 }) : raw;
    const method = shouldCompress && deflated.length < raw.length ? DEFLATE : STORE;
    const body = method === DEFLATE ? deflated : raw;
    const { time, day } = dosTimeDate(entry.mtime ?? now);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); // local file header signature
    local.writeUInt16LE(20, 4); // version needed (2.0)
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28); // extra length
    localParts.push(local, nameBytes, body);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); // central directory header signature
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(UTF8_FLAG, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt16LE(0, 30); // extra length
    central.writeUInt16LE(0, 32); // comment length
    central.writeUInt16LE(0, 34); // disk number start
    central.writeUInt16LE(0, 36); // internal attrs
    central.writeUInt32LE(0, 38); // external attrs
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBytes);

    offset += local.length + nameBytes.length + body.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // end of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(seen.size, 8);
  eocd.writeUInt16LE(seen.size, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localParts, ...centralParts, eocd]));
}
