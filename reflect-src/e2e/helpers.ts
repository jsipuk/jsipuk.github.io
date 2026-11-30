import { expect, type Page } from '@playwright/test';

export function londonDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

export const rate = (page: Page, label: string, n: number) => page.getByRole('button', { name: new RegExp(`^${label}: ${n}`) });
export const chip = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const saveBtn = (page: Page) => page.getByRole('button', { name: 'Save', exact: true });
export const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name });

export async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

export async function dbEntries(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const r = indexedDB.open('reflect');
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const db = r.result;
          const g = db.transaction('reflections').objectStore('reflections').getAll();
          g.onsuccess = () => {
            resolve(g.result);
            db.close();
          };
          g.onerror = () => reject(g.error);
        };
      }),
  );
}

export async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    }
  });
}

export async function quickSave(page: Page, energy = 4) {
  await rate(page, 'Energy', energy).click();
  await saveBtn(page).click();
  await expect(page.getByRole('heading', { level: 1, name: /saved/ })).toBeVisible();
}
