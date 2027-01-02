import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, expect } from '@playwright/test';
import { startDashboard } from './dashboard.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    period: { type: 'string' },
    data: { type: 'boolean' },
    steps: { type: 'string' },
    width: { type: 'string', default: '1440' },
  },
});
const givenUrl = /^https?:\/\//.test(positionals[0] ?? '') ? positionals.shift() : undefined;
const [group, metric, file] = positionals;
const width = Number(values.width);
if (positionals.length !== 3 || !Number.isInteger(width) || width <= 0) {
  console.error(
    'usage: screenshot.mjs [url] <group> <metric> <file.png> [--period Day|Week|Month|Year|Sprint] [--width <px>] [--steps <file.mjs>] [--data]',
  );
  process.exit(1);
}
async function importSteps(stepsFile) {
  const { default: steps } = await import(pathToFileURL(path.resolve(stepsFile)).href);
  if (typeof steps !== 'function') throw new Error(`${stepsFile} must export a function as its default export`);
  return steps;
}
const steps = values.steps && (await importSteps(values.steps));
const LOAD_TIMEOUT = 300_000;
const hiddenByScrolling = () =>
  Math.max(0, ...[...document.querySelectorAll('.stage')].map((stage) => stage.scrollHeight - stage.clientHeight));
await using dashboard = givenUrl ? undefined : await startDashboard();
const browser = await chromium.launch();
const HEIGHT = 900;
const page = await browser.newPage({ viewport: { width, height: HEIGHT }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
async function save() {
  await page.setViewportSize({ width, height: HEIGHT + (await page.evaluate(hiddenByScrolling)) });
  await page.screenshot({ path: file, fullPage: true });
  console.log(`Saved ${file}`);
}
const options = page.getByRole('option');
async function loaded() {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: LOAD_TIMEOUT });
  await expect(options.first()).toBeVisible({ timeout: LOAD_TIMEOUT });
}
async function pickPeriod(name) {
  const button = page.getByRole('group', { name: 'Period' }).getByRole('button', { name, exact: true });
  if ((await button.count()) === 0) throw new Error(`No period "${name}". Periods: Day, Week, Month, Year, Sprint`);
  if (await button.isDisabled()) throw new Error(`Period "${name}" is disabled for this range`);
  await button.click();
  await loaded();
}
async function printData() {
  await page.getByRole('button', { name: 'View data' }).click();
  const rows = await page.locator('table.data tr').allInnerTexts();
  console.log(rows.join('\n'));
}
try {
  await page.goto(givenUrl ?? dashboard.url);
  const choice = page.getByRole('button', { name: group }).or(page.getByRole('tab', { name: group }));
  await choice.first().click({ timeout: LOAD_TIMEOUT });
  await loaded();
  if (values.period) await pickPeriod(values.period);
  const row = options.filter({ has: page.locator('.card-name').getByText(metric, { exact: true }) });
  if ((await row.count()) === 0) {
    const names = await page.locator('.card-name').allTextContents();
    throw new Error(`No metric "${metric}" in ${group}. Metrics: ${names.join(', ')}`);
  }
  await row.click();
  await loaded();
  if (steps) await steps({ page, loaded, expect });
  if (values.data) await printData();
  await save();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
  await save();
} finally {
  errors.forEach((error) => console.error(`page error: ${error}`));
  if (errors.length > 0) process.exitCode = 1;
  await browser.close();
}
