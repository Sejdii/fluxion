import type { DashboardMetric, MetricPresentation } from '@fluxion/core';

export function presented(
  id: string,
  facts: Partial<MetricPresentation> = {},
): Pick<DashboardMetric, 'id' | 'presentation'> {
  const presentation: MetricPresentation = {
    name: id,
    help: '',
    preference: 'neutral',
    words: ['more', 'fewer'],
    position: 0,
    ...facts,
  };
  return { id, presentation };
}
