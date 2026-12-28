import { createHolidayPlaceUseCases, InMemoryHolidayPlaces, type DashboardUseCases } from '@fluxion/insight';
import { fakeAgents, fakeDashboard, fakeSprint } from '@fluxion/pull-requests/testing';
import type { ServerDependencies } from '#src/index.ts';

type Overrides = Partial<Omit<ServerDependencies, 'dashboard'>> & { dashboard?: Partial<DashboardUseCases> };

export function fakeDependencies({ dashboard = {}, ...others }: Overrides = {}): ServerDependencies {
  return {
    dashboard: fakeDashboard(dashboard),
    sprint: fakeSprint(),
    agents: fakeAgents(),
    holidayPlaces: createHolidayPlaceUseCases({ holidayPlaces: new InMemoryHolidayPlaces() }),
    routes: [],
    ...others,
  };
}
