import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { startServer } from './server.mjs';
import { chip, dbEntries, open, quickSave, rate, saveBtn, waitForServiceWorker } from './helpers';

test('works offline after first load: launch, save, reopen', async ({ page, context }) => {
  await open(page);
  await waitForServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await quickSave(page, 5);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today’s reflection saved' })).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today’s reflection saved' })).toBeVisible();
  // The Cache API holds only app shell files.
  const cached = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) for (const req of await (await caches.open(name)).keys()) out.push(`${name} ${new URL(req.url).pathname}`);
    return out;
  });
  expect(cached.length).toBeGreaterThan(5);
  for (const c of cached) expect(c).toMatch(/^reflect-shell-[0-9a-f]{12} \/(index\.html|manifest\.webmanifest|assets\/.+\.(js|css)|icons\/.+\.(png|svg))$/);
});

test('no reflection data in any network request; no third-party requests', async ({ page, request }) => {
  const seen: { url: string; method: string; body: string | null }[] = [];
  page.on('request', (r) => seen.push({ url: r.url(), method: r.method(), body: r.postData() }));
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await open(page);
  await rate(page, 'Energy', 4).click();
  await chip(page, 'Novelty').click();
  await page.getByText('A little more detail').click();
  await page.getByLabel('Anything worth remembering?').fill('QQSECRETQQ synthetic');
  await saveBtn(page).click();
  await expect(page.getByRole('heading', { name: /saved/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Prepare assessment export' }).click();
  await page.getByLabel(/Include typed text/).check();
  await page.reload();
  await expect(page.getByRole('heading', { name: /saved/ })).toBeVisible();

  for (const r of seen) {
    expect(new URL(r.url).origin).toBe('http://127.0.0.1:4321');
    expect(r.method).toBe('GET');
    expect(r.url).not.toMatch(/QQSECRETQQ|novelty|energy/i);
    expect(r.body ?? '').not.toContain('QQSECRETQQ');
  }
  const serverLog = (await (await request.get('/__requests')).json()) as { method: string; url: string; body: string }[];
  for (const r of serverLog) {
    expect(r.method).toBe('GET');
    expect(r.url + r.body).not.toMatch(/QQSECRETQQ|novelty/i);
  }
  expect(errors.filter((e) => /Content Security Policy|Refused/.test(e))).toEqual([]);
  // Answers aren't in the URL either.
  expect(page.url()).toBe('http://127.0.0.1:4321/');
});

test('manifest and icons are installable', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m).toMatchObject({ name: 'Reflect', short_name: 'Reflect', display: 'standalone', start_url: './', scope: './' });
  const sizes = m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}:${i.purpose ?? 'any'}`);
  expect(sizes).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable', '180x180:any']));
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
  const html = await (await request.get('/')).text();
  expect(html).toContain('rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png"');
  expect(html).toContain('Content-Security-Policy');
});

test('an app update keeps saved data and other apps’ caches, and only reloads when asked', async ({ browser }) => {
  // Serve a private copy of the build so it can be "updated" mid-test.
  const dir = mkdtempSync(join(tmpdir(), 'reflect-upd-'));
  cpSync('dist', dir, { recursive: true });
  const { server, port } = await startServer(dir, 0);
  const context = await browser.newContext({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto(`http://127.0.0.1:${port}/`);
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await waitForServiceWorker(page);
    await quickSave(page, 3);
    await page.evaluate(async () => {
      await (await caches.open('another-jsip-app-v1')).put('/other', new Response('keep me'));
    });
    const oldCaches = await page.evaluate(() => caches.keys());

    // Publish a "new version": change the worker so the browser sees an update.
    const swPath = join(dir, 'sw.js');
    writeFileSync(swPath, readFileSync(swPath, 'utf8').replace(/const VERSION = '([0-9a-f]+)'/, "const VERSION = 'aaaaaaaaaaaa'"));
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update());
    await expect(page.getByText('An update to Reflect is ready.')).toBeVisible();

    // While answers are unsaved, reload is held back.
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await rate(page, 'Focus', 2).click();
    await expect(page.getByRole('button', { name: 'Reload' })).toBeDisabled();
    await saveBtn(page).click();
    await expect(page.getByRole('heading', { name: /saved/ })).toBeVisible();

    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Reload' }).click()]);
    await expect(page.getByRole('heading', { name: 'Today’s reflection saved' })).toBeVisible();
    const after = await page.evaluate(() => caches.keys());
    expect(after).toContain('another-jsip-app-v1');
    expect(after).toContain('reflect-shell-aaaaaaaaaaaa');
    for (const c of oldCaches.filter((c) => c.startsWith('reflect-shell-'))) expect(after).not.toContain(c);
    const rows = await dbEntries(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ energy: 3, focus: 2 });
  } finally {
    await context.close();
    server.close();
  }
});
