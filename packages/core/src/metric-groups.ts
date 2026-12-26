import type { ProgressListener } from './features/dashboard/dashboard-progress.js';
import type { WorkSchedule } from './calendar/work-schedule.js';
import type { Sprint } from './calendar/sprint.js';
import type { GroupResult } from './group-result.js';
import { optionNamesOf, type MetricOptionName, type MetricOptions } from './metrics/metric-option.js';
import type { MetricInfo } from './metrics/metric-info.js';

export interface Repository {
  path: string;
  name: string;
  host?: string;
}

export interface GroupQuery {
  period: string;
  fitPeriod?: boolean | undefined;
  since?: string | undefined;
  until?: string | undefined;
  repos?: string[] | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  options?: MetricOptions | undefined;
}

export type LoadingMessage = string | { counted: string; uncounted: string };

export interface GroupListing {
  id: string;
  label: string;
  description: string;
  noun: string;
  loadingMessages(): LoadingMessage[];
  metrics(): MetricInfo[];
  chartCount(): number;
}

export interface MetricGroup {
  listing: GroupListing;
  unavailableReason(repository: Repository): Promise<string | null>;
  read(query: GroupQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  recheckAvailability(): void;
  refresh(): Promise<void>;
}

export interface GroupAvailability {
  id: string;
  label: string;
  description: string;
  noun: string;
  loadingMessages: LoadingMessage[];
  options: MetricOptionName[];
  chartCount: number;
  available: boolean;
  reason?: string;
}

async function reasonsOf(group: MetricGroup, repositories: readonly Repository[]): Promise<string | null> {
  const reasons = await Promise.all(repositories.map((repository) => group.unavailableReason(repository)));
  const named = reasons.filter((reason): reason is string => reason !== null);
  return named.length > 0 ? named.join('; ') : null;
}

function factsOf({ listing }: MetricGroup): Omit<GroupAvailability, 'available' | 'reason'> {
  const { id, label, description, noun } = listing;
  return {
    id,
    label,
    description,
    noun,
    loadingMessages: listing.loadingMessages(),
    options: optionNamesOf(listing.metrics()),
    chartCount: listing.chartCount(),
  };
}

export async function groupAvailability(
  groups: readonly MetricGroup[],
  repositories: readonly Repository[],
): Promise<GroupAvailability[]> {
  return Promise.all(
    groups.map(async (group) => {
      const listed = factsOf(group);
      const reason = await reasonsOf(group, repositories);
      return reason ? { ...listed, available: false, reason } : { ...listed, available: true };
    }),
  );
}
