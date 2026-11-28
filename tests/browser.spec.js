import fs from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('opens the real UI, replays a swept hit and exports the example JSON', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The space between clicks.');
  await expect(page.locator('#diagram')).toHaveClass(/webgl/);
  await page.evaluate(() => window.scrollTo({ top: 220, behavior: 'instant' }));
  await page.getByRole('button', { name: 'Explore example results' }).click();
  await expect(page.getByRole('heading', { name: 'Replay the run' })).toBeFocused();
  await expect(page.locator('.metric strong')).toHaveText(['6 / 12', '9 / 12', '3 / 12']);
  await expect(page.locator('#outcome')).toHaveText('Swept-only hit');
  await expect(page.locator('#time-value')).toHaveText('430 ms');
  await page.getByRole('slider').fill('120');
  await expect(page.locator('#time-value')).toHaveText('120 ms');
  await page.getByRole('button', { name: 'Jump to recorded moment' }).click();
  await expect(page.locator('#time-value')).toHaveText('430 ms');
  await page.getByLabel('Trial', { exact: true }).selectOption('11');
  await expect(page.locator('#outcome')).toHaveText('No input');
  await expect(page.locator('#click-mark')).toBeHidden();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('kinetic-trial-example-28029.json');
  const data = JSON.parse(await fs.readFile(await file.path(), 'utf8'));
  expect(data.source).toBe('example');
  expect(data.records).toHaveLength(12);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => innerWidth)
  );
});

test('records twelve primary inputs under reduced motion', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByLabel('Target motion')).toHaveValue('still');
  await expect(page.locator('.schematic')).toBeVisible();
  await expect(page.locator('#diagram canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start run' }).click();
  const target = page.locator('#target');
  for (let i = 1; i <= 12; i++) {
    await expect(page.locator('#counter')).toHaveText(`${i} / 12`);
    if (testInfo.project.name === 'mobile') {
      await target.tap();
    } else {
      await target.click();
    }
    await expect(target).toBeHidden();
  }
  await expect(page.locator('.metric strong')).toHaveText(['12 / 12', '12 / 12', '0 / 12']);
  await expect(page.locator('#run-label')).toContainText('RECORDED RUN');

  await page.getByLabel('Trial', { exact: true }).selectOption('4');
  await page.getByRole('button', { name: 'Start run' }).click();
  await page.getByRole('button', { name: 'Cancel run' }).click();
  await expect(page.getByLabel('Trial', { exact: true })).toHaveValue('4');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await downloaded;
  const data = JSON.parse(await fs.readFile(await file.path(), 'utf8'));
  expect(data.source).toBe('recorded');
  expect(data.records).toHaveLength(12);
});

test('operates with WebGL unavailable and cancels an active run', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  });
  await page.goto('/');
  await expect(page.locator('.schematic')).toBeVisible();
  const start = page.getByRole('button', { name: 'Start run' });
  await start.click();
  await expect(page.locator('#target')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel run' }).click();
  await expect(page.locator('#target')).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Run canceled');
  await expect(start).toBeFocused();
});

test('scroll changes the rendered WebGL diagram', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('#diagram canvas');
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const first = await canvas.screenshot();
  await page.locator('#diagram').evaluate(figure => {
    const top = scrollY + figure.getBoundingClientRect().top;
    scrollTo({ top: top - 1, behavior: 'instant' });
  });
  await expect.poll(async () => (await canvas.screenshot()).equals(first)).toBe(false);
});

test('starts a moving target, observes movement, and advances after a timeout', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.locator('#counter')).toHaveText('1 / 12');
  const target = page.locator('#target');
  await expect(target).toBeVisible();
  const startX = await target.evaluate(element => element.getBoundingClientRect().x);
  await expect.poll(async () => {
    return Math.abs(await target.evaluate(element => element.getBoundingClientRect().x) - startX);
  }).toBeGreaterThan(8);
  await expect(page.locator('#counter')).toHaveText('2 / 12');
  await expect(target).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(target).toBeHidden();
});
