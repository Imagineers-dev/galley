// Server layer for exporting a book: loads its current records and live asset bytes from ClickHouse, builds the
// portable agent-friendly ZIP archive, and optionally writes it atomically to Galley's local exports folder.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { galleyHome } from '../../bin/galley-config.mjs';
import type { Asset } from '../book/asset-types';
import { type BookExportManifest, buildBookExportZip } from '../book/export';
import { type Current, currentOf, entries } from '../book/views';
import { readRange } from '../store/files';
import { readCurrent } from '../store/records';
import { today } from './clock';

export type ServerBookExport = {
  filename: string;
  bytes: Uint8Array;
  agentsMd: string;
  manifest: BookExportManifest;
};

/** Directory where MCP book_export writes archives; never accepts arbitrary caller paths. */
export const exportDir = () => process.env.GALLEY_EXPORT_DIR?.trim() || join(galleyHome(), 'exports');

/** Loads all live asset bytes for a book (deduplicated by hash, handling 0-byte files safely) and builds the ZIP. */
export async function exportBookZip(
  book: string,
  options: { now?: Current; asOf?: string | null } = {},
): Promise<ServerBookExport | null> {
  const now = options.now ?? currentOf(await readCurrent(book));
  if (!now.get('project')) return null;

  const unique = new Map<string, number>();
  for (const asset of entries<Asset>(now, 'asset')) {
    if (asset.body.withdrawn) continue;
    unique.set(asset.body.file.hash, asset.body.file.size);
  }

  const files = new Map<string, Uint8Array>();
  for (const [hash, size] of unique) {
    if (size === 0) {
      files.set(hash, new Uint8Array(0));
      continue;
    }
    const buf = await readRange(book, hash, size);
    if (buf) files.set(hash, new Uint8Array(buf));
  }

  const built = buildBookExportZip({ book, now, files, today: today(), asOf: options.asOf ?? null });
  return { filename: built.filename, bytes: built.bytes, agentsMd: built.agentsMd, manifest: built.manifest };
}

/** Exports a book and writes the ZIP atomically into Galley's dedicated local exports folder (0700 dir, 0600 file). */
export async function writeBookExport(book: string): Promise<(ServerBookExport & { path: string }) | null> {
  const result = await exportBookZip(book);
  if (!result) return null;
  const dir = exportDir();
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const target = join(dir, result.filename);
  const tmp = join(dir, `.${result.filename}.${randomBytes(6).toString('hex')}.tmp`);
  writeFileSync(tmp, result.bytes, { mode: 0o600 });
  renameSync(tmp, target);
  return { ...result, path: target };
}
