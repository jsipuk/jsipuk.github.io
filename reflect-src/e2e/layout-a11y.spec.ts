import { expect, test } from '@playwright/test';
import { open, rate, saveBtn, tab } from './helpers';

for (const width of [320, 375, 390, 430]) {
  test(`no horizontal scroll and save reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    await rate(page, 'Energy', 3).click();
    for (const t of ['Today', 'History', 'Insights', 'Settings']) {
      await tab(page, t).click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${t} at ${width}px`).toBeLessThanOrEqual(0);
    }
    await tab(page, 'Today').click();
    const box = (await saveBtn(page).boundingBox())!;
    const nav = (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(nav.y); // sticky save sits above the tab bar
    expect(box.y).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });
}

test('touch targets are at least 44px', async ({ page }) => {
  await open(page);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.scale-btn, .chip, .tab, .btn')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ t: el.textContent, h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width }))
      .filter((r) => r.h < 44 || r.w < 44),
  );
  expect(small).toEqual([]);
});

test('keyboard only: answer and save', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab'); // skip link
  let found = false;
  for (let i = 0; i < 12 && !found; i++) {
    await page.keyboard.press('Tab');
    found = (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Energy: 1, Very low';
  }
  expect(found).toBe(true);
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(rate(page, 'Energy', 1)).toHaveAttribute('aria-pressed', 'true');
  await saveBtn(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /saved/ })).toBeVisible();
});

test('selected state is not shown by colour alone', async ({ page }) => {
  await open(page);
  await rate(page, 'Energy', 2).click();
  const deco = await rate(page, 'Energy', 2).evaluate((el) => getComputedStyle(el).textDecorationLine);
  expect(deco).toContain('underline');
  await page.getByRole('button', { name: 'Interest', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Interest', exact: true }).locator('svg')).toHaveCount(1);
});

test('dark mode and reduced motion render', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await open(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(16, 22, 24)');
  await page.screenshot({ path: 'test-results/today-dark-390.png', fullPage: true });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.screenshot({ path: 'test-results/today-light-390.png', fullPage: true });
});
