import { UsageError } from '../errors.js';
import { locationName } from './location.js';
import { isFormerLocation, type Migration } from './migration.js';
import { displayName, type RepositoryFinder, type RepositoryRef } from '../source/pull-request-source.js';

function namesByHost(repositories: RepositoryRef[]): Map<string, string[]> {
  const byHost = new Map<string, string[]>();
  repositories.forEach((repository) =>
    byHost.set(repository.host, [...(byHost.get(repository.host) ?? []), displayName(repository)]),
  );
  return byHost;
}

function formerHint(repositories: RepositoryRef[], migrations: Migration[]): string {
  const former = repositories.filter((repository) => isFormerLocation(repository, migrations)).map(locationName);
  if (former.length === 0) return '';
  return `. The migration declaration names ${former.join(', ')} as a former repository; point the remote of its clone to the current repository`;
}

function mixedHosts(byHost: Map<string, string[]>, hint: string): UsageError {
  const listed = [...byHost].map(([host, names]) => `${host}: ${names.join(', ')}`).join('; ');
  return new UsageError(`Repositories must all be on the same host. ${listed}. Choose one host with --repos${hint}`);
}

export async function findOnOneHost(finder: RepositoryFinder, migrations: Migration[] = []): Promise<RepositoryRef[]> {
  const repositories = await finder.find();
  const byHost = namesByHost(repositories);
  if (byHost.size > 1) throw mixedHosts(byHost, formerHint(repositories, migrations));
  return repositories;
}
