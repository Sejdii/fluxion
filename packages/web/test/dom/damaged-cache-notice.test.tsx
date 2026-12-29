import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric } from '#test/builders/dashboard.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

test('theDamagedEntriesNoticeCanBeDismissed', async () => {
  const damaged = [{ repository: 'github.com/acme/api', months: ['2026-04'] }];
  const user = await mountDashboard({
    metrics: [aDashboardMetric()],
    panels: [{ kind: 'damaged-entries', damaged }],
  });
  const notice = () => screen.queryByRole('note', { name: 'Damaged cache files' });

  await user.click(within(notice()!).getByRole('button', { name: 'Dismiss' }));

  expect(notice()).toBeNull();
});
