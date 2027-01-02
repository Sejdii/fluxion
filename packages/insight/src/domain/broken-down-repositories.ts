import { UsageError } from '#src/domain/errors.ts';
import type { Repository } from '#src/domain/metric-group.ts';
import { WEEKDAYS_STATISTIC } from '#src/domain/calendar/work-schedule.ts';

export interface BrokenDownRepository {
  path: string;
  label: string;
}

export function brokenDownRepositoriesOf(repositories: readonly Repository[]): BrokenDownRepository[] {
  const isShared = (name: string) => repositories.filter((other) => other.name === name).length > 1;
  return repositories
    .map(({ path, name, host }) => ({ path, label: isShared(name) ? `${name} (${host ?? path})` : name }))
    .sort((first, second) => first.label.localeCompare(second.label));
}

export function breakdownFieldOf(repositories: readonly BrokenDownRepository[] | undefined) {
  return repositories ? { breakdown: { repositories: repositories.map(({ label }) => label) } } : {};
}

interface Breakable {
  id: string;
  repositoryBreakdown?: true;
}

export function checkBreakdown(
  { id, repositoryBreakdown }: Breakable,
  { statistic, byRepository }: { statistic: string; byRepository?: boolean | undefined },
): void {
  if (!byRepository) return;
  if (!repositoryBreakdown) throw new UsageError(`Metric "${id}" has no repository breakdown`);
  if (statistic === WEEKDAYS_STATISTIC) {
    throw new UsageError(`Statistic "${WEEKDAYS_STATISTIC}" has no repository breakdown`);
  }
}
