import type { Locator, Page } from '@playwright/test';
import { expect, test } from '#e2e/fixtures.ts';
import { enableWorkSchedule, openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

const handle = (dialog: Locator, edge: 'start' | 'end') => dialog.getByRole('slider', { name: `Monday work ${edge}` });

async function dragToHour(page: Page, slider: Locator, hour: number): Promise<void> {
  await slider.hover();
  const box = await slider.locator('..').boundingBox();
  if (!box) throw new Error('No day bar');
  await page.mouse.down();
  await page.mouse.move(box.x + (box.width * hour) / 24, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
}

async function expectHours(dialog: Locator, start: string, end: string): Promise<void> {
  await expect(dialog.getByLabel('Start', { exact: true })).toHaveValue(start);
  await expect(dialog.getByLabel('End', { exact: true })).toHaveValue(end);
}

test.beforeEach(async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10]));
  await openDashboard(page);
});

test('draggingTheWorkHoursHandlesSnapsTheTimesToHalfHours', async ({ page }) => {
  const dialog = await enableWorkSchedule(page);

  await dragToHour(page, handle(dialog, 'start'), 7.13);
  await dragToHour(page, handle(dialog, 'end'), 19.37);

  await expectHours(dialog, '07:00', '19:30');
});

test('draggingOneWorkHoursHandlePastTheOtherKeepsTheStartBeforeTheEnd', async ({ page }) => {
  const dialog = await enableWorkSchedule(page);

  await dragToHour(page, handle(dialog, 'start'), 21);

  await expectHours(dialog, '16:30', '17:00');
});
