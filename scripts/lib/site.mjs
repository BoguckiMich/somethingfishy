// A dev-mode bundle of this checkout, served from a temp folder: it loads far quicker than the dev server's hundreds of modules, and edits
// made while a script runs cannot leak in. The dev flags and the harness work as on the dev server.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/json' };

export async function serveDevBundle() {
  const site = join(tmpdir(), `rybki-site-${process.pid}`);
  const built = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', 'development', '--outDir', site, '--emptyOutDir', '--logLevel', 'error'], { env: { ...process.env, NODE_ENV: 'development' }, encoding: 'utf8' });
  if (built.status !== 0) throw new Error(`the build failed:\n${built.stdout}${built.stderr}`);
  const server = createServer((q, r) => {
    const path = join(site, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!path.startsWith(site) || !existsSync(path)) return void r.writeHead(404).end();
    r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close() {
      server.close();
      rmSync(site, { recursive: true, force: true });
    },
  };
}
