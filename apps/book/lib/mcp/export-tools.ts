// Exporting a whole book through MCP as a portable, agent-friendly ZIP archive for another machine.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { href } from '../routes';
import { writeBookExport } from '../server/export';
import { book, run } from './run';

export function registerExportTools(server: McpServer) {
  server.registerTool(
    'book_export',
    {
      description:
        'Exports the entire active book as a portable, agent-friendly .zip archive (AGENTS.md, CLAUDE.md, INDEX.md, book.json, Markdown summaries alongside raw HTML papers, and all attached files) written to Galley’s local exports folder.',
      inputSchema: { book },
    },
    ({ book: name }) =>
      run(async () => {
        const result = await writeBookExport(name);
        if (!result) return { missing: name };
        return {
          path: result.path,
          filename: result.filename,
          bytes: result.bytes.length,
          counts: result.manifest.counts,
          warnings: result.manifest.warnings,
          downloadUrl: href.export(name),
          downloadNote: 'Open downloadUrl in a signed-in editor browser session to download over HTTP.',
          guide: result.agentsMd,
        };
      }),
  );
}
