import type { Page } from '@playwright/test';

export const shownRange = (page: Page) => page.locator('.topbar').getByText(/^\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}$/);

export const band = (page: Page, index: number) => page.locator('.chart .hover').nth(index);

export async function centreOf(page: Page, index: number): Promise<{ x: number; y: number }> {
  const box = await band(page, index).boundingBox();
  if (!box) throw new Error(`No period ${index}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function pressOn(page: Page, index: number): Promise<void> {
  const { x, y } = await centreOf(page, index);
  await page.mouse.move(x, y);
  await page.mouse.down();
}

export async function moveTo(page: Page, index: number): Promise<void> {
  const { x, y } = await centreOf(page, index);
  await page.mouse.move(x, y, { steps: 5 });
}

export async function drag(page: Page, from: number, to: number): Promise<void> {
  await pressOn(page, from);
  await moveTo(page, to);
  await page.mouse.up();
}
