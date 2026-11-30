// Minimal static server for e2e tests. Logs every request so tests can prove
// no reflection data reaches the host. Not used in production.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export function startServer(root, port) {
  const log = [];
  const absRoot = resolve(root);
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/__requests') {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(log));
        return;
      }
      log.push({ method: req.method, url: req.url, body: Buffer.concat(chunks).toString('utf8') });
      let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
      if (p === '' || p.endsWith('/')) p += 'index.html';
      const file = join(absRoot, p);
      if (!file.startsWith(absRoot) || !existsSync(file) || statSync(file).isDirectory()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
      res.setHeader('cache-control', 'no-cache');
      res.end(readFileSync(file));
    });
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ server, log, port: server.address().port })));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const root = process.env.DIST ?? 'dist';
  const port = Number(process.env.PORT ?? 4321);
  if (!existsSync(join(root, 'index.html'))) {
    console.error(`No build found in ${root}. Run "npm run build" first.`);
    process.exit(1);
  }
  await startServer(root, port);
  console.log(`serving ${root} on http://127.0.0.1:${port}`);
}
