// Runs once when the Galley server starts: it begins listening to Hex for finished meetings (lib/server/hex-listener).
// GALLEY_HEX=off turns that off, as tests and a second server on the same machine do.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.GALLEY_HEX === 'off') return;
  (await import('./lib/server/hex-listener')).listen();
}
