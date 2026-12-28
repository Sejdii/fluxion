import { expect, test } from 'vitest';
import { NOW, ports, queryGitDashboard } from '#test/domain/git-read.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-02-28' };

test('aRangeWithTooFewPeriodsIsReadByAFinerPeriodWhenAsked', async () => {
  const dashboard = await queryGitDashboard(ports({}), { ...request, fitPeriod: true }, NOW);

  expect(dashboard.period).toBe('weekly');
});

test('thePeriodIsKeptWhenNotAskedToFit', async () => {
  const dashboard = await queryGitDashboard(ports({}), request, NOW);

  expect(dashboard.period).toBe('monthly');
});
