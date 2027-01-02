import type { GroupResult } from '@fluxion/insight';
import { composeDashboard, startDashboard, type Adapters } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';

export async function dashboardGroupResult(
  overrides: Partial<Adapters>,
  group: 'pr' | 'git',
  query: string,
): Promise<GroupResult> {
  const dependencies = await composeDashboard(adaptersOver(overrides), {});
  const { url, close } = await startDashboard(dependencies);
  try {
    const response = await fetch(`${url}/api/${group}/jobs?${query}`, { method: 'POST' });
    if (response.status !== 200) throw new Error(`The dashboard answered ${response.status}: ${await response.text()}`);
    return (await response.json()) as GroupResult;
  } finally {
    await close();
  }
}
