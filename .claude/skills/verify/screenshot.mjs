import process from 'node:process';
import { chromium, expect } from '@playwright/test';

const [url, group, metric, file] = process.argv.slice(2);
if (!file) {
  console.error('usage: screenshot.mjs <url> <group> <metric> <file.png>');
  process.exit(1);
}
const LOAD_TIMEOUT = 300_000;
const hiddenByScrolling = () =>
  Math.max(0, ...[...document.querySelectorAll('.stage')].map((stage) => stage.scrollHeight - stage.clientHeight));
const browser = await chromium.launch();
const WIDTH = 1440;
const HEIGHT = 900;
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
try {
  await page.goto(url);
  const choice = page.getByRole('button', { name: group }).or(page.getByRole('tab', { name: group }));
  await choice.first().click();
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible({ timeout: LOAD_TIMEOUT });
  const row = options.filter({ has: page.locator('.card-name').getByText(metric, { exact: true }) });
  if ((await row.count()) === 0) {
    const names = await page.locator('.card-name').allTextContents();
    throw new Error(`No metric "${metric}" in ${group}. Metrics: ${names.join(', ')}`);
  }
  await row.click();
  await page.waitForLoadState('networkidle');
  await page.setViewportSize({ width: WIDTH, height: HEIGHT + (await page.evaluate(hiddenByScrolling)) });
  await page.screenshot({ path: file, fullPage: true });
  console.log(`Saved ${file}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  errors.forEach((error) => console.error(`page error: ${error}`));
  await browser.close();
}
