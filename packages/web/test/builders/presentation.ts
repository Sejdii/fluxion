import type { GroupMetric as DashboardMetric, MetricPresentation } from '@fluxion/insight';

export function aPresentation(facts: Partial<MetricPresentation> = {}): MetricPresentation {
  return { name: 'A metric', help: '', preference: 'neutral', words: ['more', 'fewer'], position: 0, ...facts };
}

export function presented(
  id: string,
  facts: Partial<MetricPresentation> = {},
): Pick<DashboardMetric, 'id' | 'presentation'> {
  return { id, presentation: aPresentation({ name: id, ...facts }) };
}
