import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { dbEntries, londonDate, open, quickSave, rate, saveBtn, tab } from './helpers';

test('history shows entries, edits and deletes with confirmation', async ({ page }) => {
  await open(page);
  await quickSave(page, 4);
  await tab(page, 'History').click();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await page.getByRole('button', { name: /reflection saved, today/ }).click();
  await expect(page.getByText('4 · ').or(page.getByText('4 of 5'))).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Today|Edit reflection/ })).toBeVisible();
  await rate(page, 'Focus', 5).click();
  await saveBtn(page).click();
  await expect(page.getByRole('heading', { name: /saved/ })).toBeVisible();

  await tab(page, 'History').click();
  await page.getByRole('button', { name: /reflection saved, today/ }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Delete this reflection?');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No reflection for this day.')).toBeVisible();
  expect(await dbEntries(page)).toEqual([]);
});

test('backup export, delete all, then restore round trip with no duplicates', async ({ page }) => {
  await open(page);
  await quickSave(page, 2);
  await page.getByLabel('Reflection date').fill(londonDate(-1));
  await quickSave(page, 5);
  await tab(page, 'Settings').click();
  await page.getByLabel('Preferred time').fill('18:10');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up (JSON)' }).click()]);
  const backupText = readFileSync((await dl.path())!, 'utf8');
  const backup = JSON.parse(backupText);
  expect(backup.format).toBe('reflect-backup');
  expect(backup.reflections).toHaveLength(2);
  expect(backup.drafts).toBeUndefined();
  await expect(page.getByText(/Download started/)).toBeVisible();

  const [csvDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spreadsheet (CSV)' }).click()]);
  const csv = readFileSync((await csvDl.path())!, 'utf8');
  expect(csv.startsWith('﻿reflectionDate,dayType,energy')).toBe(true);
  expect(csv.trim().split('\r\n')).toHaveLength(3);

  await page.getByRole('button', { name: 'Delete all data…' }).click();
  const dialog = page.getByRole('dialog');
  const confirmBtn = dialog.getByRole('button', { name: 'Delete everything' });
  await expect(confirmBtn).toBeDisabled();
  await dialog.getByRole('textbox').fill('delete');
  await confirmBtn.click();
  await expect.poll(() => dbEntries(page)).toEqual([]);

  // Restore.
  await page.getByLabel(/Restore from a Reflect backup/).setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
  await expect(page.getByText('New to this device: 2')).toBeVisible();
  await expect(page.getByLabel('Preferred time')).toHaveValue('17:25'); // reset by delete-all
  await page.getByLabel('Also restore settings from the backup').check();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Imported 2 reflections.', { exact: false }).first()).toBeVisible();
  expect(await dbEntries(page)).toHaveLength(2);
  await expect(page.getByLabel('Preferred time')).toHaveValue('18:10');

  // Importing again finds identical entries and writes nothing new.
  await page.getByLabel(/Restore from a Reflect backup/).setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
  await expect(page.getByText('Already here and identical: 2')).toBeVisible();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Imported 0 reflections.', { exact: false }).first()).toBeVisible();
  expect(await dbEntries(page)).toHaveLength(2);
});

test('malicious or invalid imports are rejected and change nothing', async ({ page }) => {
  await open(page);
  await quickSave(page, 3);
  await tab(page, 'Settings').click();
  const input = page.getByLabel(/Restore from a Reflect backup/);
  const bad = JSON.stringify({
    format: 'reflect-backup',
    formatVersion: 1,
    schemaVersion: 1,
    reflections: [{ reflectionDate: '2026-01-01', note: '<img src=x onerror=alert(1)>', energy: '=1+1' }],
  });
  await input.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(bad) });
  await expect(page.getByRole('alert')).toContainText('Nothing was imported');
  await input.setInputFiles({ name: 'junk.json', mimeType: 'application/json', buffer: Buffer.from('not json at all') });
  await expect(page.getByRole('alert')).toContainText('not valid JSON');
  expect(await dbEntries(page)).toHaveLength(1);
});

test('assessment export leaves typed text out until chosen', async ({ page }) => {
  await open(page);
  await rate(page, 'Energy', 3).click();
  await page.getByText('A little more detail').click();
  await page.getByLabel('Anything worth remembering?').fill('ZQX synthetic private note');
  await saveBtn(page).click();
  await tab(page, 'Settings').click();
  await page.getByRole('button', { name: 'Prepare assessment export' }).click();
  const preview = page.getByLabel('Export preview');
  await expect(preview).toContainText('Self-reported observations, not verified work activity or clinical evidence.');
  await expect(preview).not.toContainText('ZQX');
  await page.getByRole('button', { name: 'Data (JSON)' }).click();
  await expect(preview).toContainText('"freeTextIncluded": false');
  await expect(preview).not.toContainText('ZQX');
  await page.getByLabel(/Include typed text/).check();
  await expect(preview).toContainText('ZQX synthetic private note');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save or share file' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^reflect-assessment-.*\.json$/);
});

test('calendar file has weekday rule and London timezone', async ({ page }) => {
  await open(page);
  await tab(page, 'Settings').click();
  await expect(page.getByText('Changing it does not change any reminder on your phone.')).toBeVisible();
  await page.getByText('Prefer your calendar?').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download calendar event/ }).click()]);
  const ics = readFileSync((await dl.path())!, 'utf8');
  expect(ics).toContain('RRULE:FREQ=WEEKLY;WKST=MO;BYDAY=MO,TU,WE,TH,FR');
  expect(ics).toMatch(/DTSTART;TZID=Europe\/London:\d{8}T172500/);
  expect(ics).toContain('SUMMARY:Reflect – 30-second check-in');
});

test('insights show denominators and hold back thin data', async ({ page }) => {
  await open(page);
  await quickSave(page, 4);
  await tab(page, 'Insights').click();
  await expect(page.getByText('1 reflection', { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/Not enough reflections yet: 1 answered/).first()).toBeVisible();
  await expect(page.getByText(/Not enough reflections yet. Averages appear once both groups/)).toBeVisible();
});
