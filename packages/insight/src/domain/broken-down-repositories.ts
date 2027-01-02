import type { Repository } from '#src/domain/metric-group.ts';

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
