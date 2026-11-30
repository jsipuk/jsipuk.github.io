import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Validate the deployment base path. Must be '/' or '/segment/.../'. */
export function validateBase(raw: string | undefined): string {
  const base = raw && raw.trim() !== '' ? raw.trim() : '/';
  if (!/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(base) || base.includes('/../') || base.includes('/./')) {
    throw new Error(
      `REFLECT_BASE must be "/" or a path like "/reflect/" (leading and trailing slash, no dots-only segments). Got: ${JSON.stringify(raw)}`,
    );
  }
  return base;
}

export const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

/** Adds the CSP meta tag to production HTML only (Vite dev needs inline styles). */
export function reflectCsp(): Plugin {
  return {
    name: 'reflect-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
      ];
    },
  };
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Writes dist/sw.js with a precache list of every built file and a content hash version. */
export function reflectServiceWorker(templatePath: string): Plugin {
  let outDir = 'dist';
  return {
    name: 'reflect-sw',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = walk(outDir)
        .map((f) => relative(outDir, f).split(sep).join('/'))
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.startsWith('.') && f !== 'CNAME' && f !== '_headers')
        .sort();
      const hash = createHash('sha256');
      for (const f of files) {
        hash.update(f);
        hash.update(readFileSync(join(outDir, f)));
      }
      const version = hash.digest('hex').slice(0, 12);
      const sw = readFileSync(templatePath, 'utf8')
        .replace('__REFLECT_VERSION__', version)
        .replace('= __REFLECT_ASSETS__;', `= ${JSON.stringify(files)};`);
      writeFileSync(join(outDir, 'sw.js'), sw);
      writeFileSync(join(outDir, 'version.json'), JSON.stringify({ version, files: files.length }) + '\n');
    },
  };
}
