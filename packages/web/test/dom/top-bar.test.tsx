import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric } from '#test/builders/dashboard.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

const GOODHARTS_LAW_URL = 'https://lawsofsoftwareengineering.com/laws/goodharts-law/';

const mounted = () => mountDashboard({ n: 5, metrics: [aDashboardMetric()] });

test('theTopBarShowsFluxionTheRepositoryAndTheCount', async () => {
  await mounted();

  const banner = screen.getByRole('banner').textContent;

  expect(banner).toContain('fluxion');
  expect(banner).toContain('acme/app');
  expect(banner).toContain('5 merged PRs');
});

test('theOnlyLinkGoesToGoodhartsLaw', async () => {
  await mounted();

  const links = screen.getAllByRole('link');

  expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['Goodhart’s law', GOODHARTS_LAW_URL],
  ]);
});
