import { UsageError } from '@fluxion/insight';
import { locationName } from '#src/domain/repositories/location.ts';
import { isFormerLocation, type Migration } from '#src/domain/repositories/migration.ts';
import { displayName, type RepositoryFinder, type RepositoryRef } from '#src/domain/source/pull-request-source.ts';

type ByHost = ReadonlyMap<string, readonly RepositoryRef[]>;

function groupedByHost(repositories: RepositoryRef[]): ByHost {
  const byHost = new Map<string, RepositoryRef[]>();
  repositories.forEach((repository) =>
    byHost.set(repository.host, [...(byHost.get(repository.host) ?? []), repository]),
  );
  return byHost;
}

function formerHint(former: readonly RepositoryRef[]): string {
  if (former.length === 0) return '';
  return `. The migration declaration names ${former.map(locationName).join(', ')} as a former repository; point the remote of its clone to the current repository`;
}

function mixedHostsText(byHost: ByHost, former: readonly RepositoryRef[], advice: string): string {
  const listed = [...byHost].map(([host, found]) => `${host}: ${found.map(displayName).join(', ')}`).join('; ');
  return `Repositories must all be on the same host. ${listed}. ${advice}${formerHint(former)}`;
}

export class MixedHostsError extends UsageError {
  constructor(
    readonly byHost: ByHost,
    readonly former: readonly RepositoryRef[],
  ) {
    super(mixedHostsText(byHost, former, 'Choose repositories from one host'));
  }

  messageWith(advice: string): string {
    return mixedHostsText(this.byHost, this.former, advice);
  }
}

export async function findOnOneHost(finder: RepositoryFinder, migrations: Migration[] = []): Promise<RepositoryRef[]> {
  const repositories = await finder.find();
  const byHost = groupedByHost(repositories);
  if (byHost.size > 1) {
    const former = repositories.filter((repository) => isFormerLocation(repository, migrations));
    throw new MixedHostsError(byHost, former);
  }
  return repositories;
}
