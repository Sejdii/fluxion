import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const GOODHARTS_LAW_URL = 'https://lawsofsoftwareengineering.com/laws/goodharts-law/';

async function mounted() {
  const dashboard = aDashboard({ n: 5, metrics: [aDashboardMetric()] });
  return mountApp({ dashboard: { result: byGroup({ pr: async () => dashboard }) } });
}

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
