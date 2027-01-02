import { UsageError } from '#src/domain/errors.ts';
import type { Repository } from '#src/domain/metric-group.ts';
import type { RepositoryBreakdown } from '#src/domain/result/repository-breakdown.ts';
import { WEEKDAYS_STATISTIC } from '#src/domain/calendar/work-schedule.ts';

const MOST_NAMED_REPOSITORIES = 7;
const GROUP_NAME = 'Other';

export interface BrokenDownRepository {
  path: string;
  label: string;
  inOther?: true;
}

export function brokenDownRepositoriesOf(repositories: readonly Repository[]): BrokenDownRepository[] {
  const isTaken = (name: string) =>
    name === GROUP_NAME || repositories.filter((other) => other.name === name).length > 1;
  return repositories
    .map(({ path, name, host }) => ({ path, label: isTaken(name) ? `${name} (${host ?? path})` : name }))
    .sort((first, second) => first.label.localeCompare(second.label));
}

export function groupedIntoOther(
  repositories: readonly BrokenDownRepository[],
  pathOfEachItem: readonly string[],
): BrokenDownRepository[] {
  const counts = new Map<string, number>();
  for (const path of pathOfEachItem) counts.set(path, (counts.get(path) ?? 0) + 1);
  const countOf = ({ path }: BrokenDownRepository) => counts.get(path) ?? 0;
  const ranked = [...repositories].sort((first, second) => countOf(second) - countOf(first));
  const named = new Set(ranked.slice(0, MOST_NAMED_REPOSITORIES));
  return repositories.map((repository) => (named.has(repository) ? repository : { ...repository, inOther: true }));
}

function repositoryBreakdownOf(repositories: readonly BrokenDownRepository[]): RepositoryBreakdown {
  const other = repositories.filter(({ inOther }) => inOther).map(({ label }) => label);
  return {
    repositories: repositories.map(({ label }) => label),
    ...(other.length > 0 ? { other } : {}),
  };
}

export function breakdownFieldOf(repositories: readonly BrokenDownRepository[] | undefined) {
  return repositories ? { breakdown: repositoryBreakdownOf(repositories) } : {};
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
