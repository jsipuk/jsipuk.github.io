import { expect, test } from '@playwright/test';
import { chip, dbEntries, londonDate, open, quickSave, rate, saveBtn } from './helpers';

test('opens straight to today with nothing pre-selected', async ({ page }) => {
  await open(page);
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(saveBtn(page)).toBeDisabled();
  await expect(page.getByText('Tap anything that applies, or skip today.')).toBeVisible();
  // Nothing written by just opening the app.
  expect(await dbEntries(page)).toEqual([]);
});

test('tap, save, reload shows saved state; edit updates without duplicating', async ({ page }) => {
  await open(page);
  await rate(page, 'Energy', 4).click();
  await rate(page, 'Focus', 2).click();
  await chip(page, 'Quiet time').click();
  await chip(page, 'Meetings').click();
  await expect(page.getByText('4 of 5')).toBeVisible();
  await saveBtn(page).click();
  await expect(page.getByRole('heading', { name: 'Today’s reflection saved' })).toBeVisible();
  await expect(page.getByText('Quiet time')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today’s reflection saved' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(rate(page, 'Energy', 4)).toHaveAttribute('aria-pressed', 'true');
  await expect(saveBtn(page)).toBeDisabled(); // no changes yet
  await rate(page, 'Sense of achievement', 5).click();
  await saveBtn(page).click();
  await expect(page.getByRole('heading', { name: 'Today’s reflection saved' })).toBeVisible();

  const rows = await dbEntries(page);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ reflectionDate: londonDate(), energy: 4, focus: 2, achievement: 5, helpful: ['quiet_time'], barriers: ['meetings'], note: null, dayType: null });
  expect(rows[0]!.createdAt).not.toBe(rows[0]!.updatedAt);
});

test('ratings can be cleared and special chips are exclusive', async ({ page }) => {
  await open(page);
  await rate(page, 'Focus', 3).click();
  await rate(page, 'Focus', 3).click();
  await expect(rate(page, 'Focus', 3)).toHaveAttribute('aria-pressed', 'false');
  await rate(page, 'Energy', 1).click();
  await page.getByRole('button', { name: 'Clear Energy' }).click();
  await expect(page.locator('.scale [aria-pressed="true"]')).toHaveCount(0);

  const helped = page.getByRole('group', { name: 'What helped you today?' });
  await helped.getByRole('button', { name: 'Interest', exact: true }).click();
  await helped.getByRole('button', { name: 'Not sure', exact: true }).click();
  await expect(helped.getByRole('button', { name: 'Interest', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(helped.getByRole('button', { name: 'Not sure', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await helped.getByRole('button', { name: 'Nothing significant', exact: true }).click();
  await expect(helped.getByRole('button', { name: 'Not sure', exact: true })).toHaveAttribute('aria-pressed', 'false');

  // "More" reveals extra options, and Other reveals an optional text box.
  const barriers = page.getByRole('group', { name: 'What got in your way?' });
  await barriers.getByRole('button', { name: 'More' }).click();
  await barriers.getByRole('button', { name: 'Other', exact: true }).click();
  await barriers.getByRole('textbox', { name: 'Other (optional)' }).fill('Synthetic other text');
  await saveBtn(page).click();
  await expect(page.getByRole('heading', { name: /saved/ })).toBeVisible();
  const [row] = await dbEntries(page);
  expect(row).toMatchObject({ helpful: [], barriers: ['other'], barriersOther: 'Synthetic other text', energy: null, focus: null });
});

test('unsaved answers survive a reload as a draft, clearly marked', async ({ page }) => {
  await open(page);
  await rate(page, 'Energy', 2).click();
  await page.getByText('A little more detail').click();
  await page.getByLabel('Anything worth remembering?').fill('Synthetic draft note');
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByText(/Unsaved answers from .* restored/)).toBeVisible();
  await expect(rate(page, 'Energy', 2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Anything worth remembering?')).toHaveValue('Synthetic draft note');
  expect(await dbEntries(page)).toEqual([]); // still only a draft
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
  await expect(rate(page, 'Energy', 2)).toHaveAttribute('aria-pressed', 'false');
});

test('backfill an earlier day; future dates are refused', async ({ page }) => {
  await open(page);
  const input = page.getByLabel('Reflection date');
  await input.fill(londonDate(1));
  await expect(page.getByText('That date is in the future.')).toBeVisible();
  await input.fill(londonDate(-3));
  await expect(page.getByRole('heading', { level: 1, name: 'Earlier day' })).toBeVisible();
  await quickSave(page, 3);
  await expect(page.getByText(/Written later, on/)).toBeVisible();
  const rows = await dbEntries(page);
  expect(rows.map((r) => r.reflectionDate)).toEqual([londonDate(-3)]);
});

test('saving reports storage failure and keeps answers', async ({ page }) => {
  await open(page);
  await rate(page, 'Energy', 3).click();
  // Simulate the store failing to write.
  await page.evaluate(() => {
    const orig = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof orig>) {
      if (this.name === 'reflections') throw new DOMException('Simulated', 'QuotaExceededError');
      return orig.apply(this, args);
    };
  });
  await saveBtn(page).click();
  await expect(page.getByRole('alert')).toContainText('Not saved.');
  await expect(rate(page, 'Energy', 3)).toHaveAttribute('aria-pressed', 'true');
});
