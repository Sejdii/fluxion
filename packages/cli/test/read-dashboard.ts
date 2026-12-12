import type { Dashboard } from '@fluxion/core';
import type { DashboardQuery, DashboardUseCase } from '../src/http/dashboard-app.js';

export async function readDashboard(useCase: DashboardUseCase, query: DashboardQuery): Promise<Dashboard> {
  return (await useCase.read('pr', query)) as Dashboard;
}
