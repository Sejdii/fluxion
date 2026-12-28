import type { Dashboard } from '@fluxion/pull-requests';
import type { PullRequestsSource } from '@fluxion/pull-requests/web';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach } from 'vitest';
import { App } from '#src/App.tsx';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { aDashboard } from '#test/builders/dashboard.ts';
import { pullRequestsOver } from '#test/builders/products.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

interface Fakes {
  dashboard?: Partial<DashboardSource>;
  pullRequests?: Partial<PullRequestsSource>;
}

export function renderApp({ dashboard, pullRequests }: Fakes = {}) {
  const user = userEvent.setup();
  render(<App products={pullRequestsOver(pullRequests).products} source={fakeSource(dashboard)} />);
  return user;
}

export async function mountDashboard(overrides: Partial<Dashboard>) {
  return mountApp({ dashboard: { result: byGroup({ pr: async () => aDashboard(overrides) }) } });
}

export async function mountApp(fakes: Fakes = {}) {
  const user = renderApp(fakes);
  await screen.findAllByRole('option');
  return user;
}
