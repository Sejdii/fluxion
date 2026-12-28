import type { Sprint } from '#src/domain/calendar/sprint.ts';
import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import type { MetricInfo } from '#src/domain/metric-info.ts';
import { optionNamesOf, type MetricOptions } from '#src/domain/metric-option.ts';
import type { ProgressListener } from '#src/domain/progress.ts';
import type { GroupResult } from '#src/domain/result/group-result.ts';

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
  unavailableReason(repository: Repository): Promise<string | undefined>;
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
  options: string[];
  chartCount: number;
  available: boolean;
  reason?: string;
}

async function reasonsOf(group: MetricGroup, repositories: readonly Repository[]): Promise<string | undefined> {
  const reasons = await Promise.all(repositories.map((repository) => group.unavailableReason(repository)));
  const named = reasons.filter((reason): reason is string => reason !== undefined);
  return named.length > 0 ? named.join('; ') : undefined;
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
