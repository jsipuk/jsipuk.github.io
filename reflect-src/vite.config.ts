import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { reflectCsp, reflectServiceWorker, validateBase } from './build/reflect-plugins.ts';

// Deployment base. "/" for a dedicated origin such as https://reflect.jsip.uk/,
// or e.g. REFLECT_BASE=/reflect/ for a sub-path (less isolated; see README).
const base = validateBase(process.env.REFLECT_BASE);
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), reflectCsp(), reflectServiceWorker(fileURLToPath(new URL('./build/sw-template.js', import.meta.url)))],
  build: { sourcemap: false, target: 'es2020', assetsInlineLimit: 0 },
  server: { port: 5173 },
  preview: { port: 4173 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
