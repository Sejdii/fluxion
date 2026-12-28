import { DataError } from '@fluxion/insight';
import { repositoryKey, type RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import type { RepositoryIdentifier } from '#src/domain/source/repository-identifier.ts';
import { parseRemote, remotesOf, repositoryDirectories, type Remote } from '@fluxion/workspace/adapters';
import { rememberedHosts } from '#src/adapters/github/remembered-hosts.ts';

function knownHost(hostname: string, hosts: string[]): string | undefined {
  return hosts.find((known) => known.toLowerCase() === hostname);
}

function gitHubRepository({ host, repository }: Remote, hosts: string[]): RepositoryRef | undefined {
  const known = knownHost(host, hosts);
  return known && repository ? { host: known, ...repository } : undefined;
}

export function parseGitHubRemote(url: string, hosts: string[]): RepositoryRef | undefined {
  const remote = parseRemote(url);
  return remote ? gitHubRepository(remote, hosts) : undefined;
}

function noGitHubRemote(directory: string, remotes: Remote[], hosts: string[]): DataError {
  const host = remotes.map((remote) => remote.host).find((found) => !knownHost(found, hosts));
  const hint = host
    ? `. gh is not logged in to ${host}; if it is a GitHub host, run \`gh auth login --hostname ${host}\``
    : '';
  return new DataError(`${directory} has no GitHub remote${hint}`);
}

export async function resolveCurrentRepository(directory: string, hosts: string[]): Promise<RepositoryRef> {
  const remotes = await remotesOf(directory);
  const repository = remotes.map((remote) => gitHubRepository(remote, hosts)).find((ref) => ref !== undefined);
  if (!repository) throw noGitHubRemote(directory, remotes, hosts);
  return repository;
}

export async function findRepositories(
  directory: string,
  loadHosts: () => Promise<string[]>,
  paths?: string[],
): Promise<RepositoryRef[]> {
  const directories = await repositoryDirectories(directory, paths);
  const hosts = await loadHosts();
  const repositories = await Promise.all(directories.map((found) => resolveCurrentRepository(found, hosts)));
  return [...new Map(repositories.map((repository) => [repositoryKey(repository), repository])).values()];
}

export function githubRepositories(directory: string, loadHosts: () => Promise<string[]>): RepositoryIdentifier {
  const hosts = rememberedHosts(loadHosts);
  return { identify: (paths) => hosts.using((load) => findRepositories(directory, load, paths)) };
}
