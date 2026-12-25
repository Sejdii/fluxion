import { registeredGroups, type MetricGroup } from './metric-groups.js';

export type GroupListing = Pick<MetricGroup, 'id' | 'label' | 'description' | 'metrics' | 'chartCount'>;

export function listGroups(): readonly GroupListing[] {
  return registeredGroups().map(({ id, label, description, metrics, chartCount }) => ({
    id,
    label,
    description,
    metrics,
    chartCount,
  }));
}
