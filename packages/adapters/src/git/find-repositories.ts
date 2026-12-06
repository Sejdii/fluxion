import { readdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { DataError, displayName, repositoryKey, type RepositoryRef } from '@fluxion/core';
import { isInsideRepository, nameCurrentRepository, resolveCurrentRepository } from './resolve-repository.js';

const SKIPPED_FOLDERS = new Set(['node_modules']);

function isScanned(name: string): boolean {
  return !name.startsWith('.') && !SKIPPED_FOLDERS.has(name);
}

async function scanDownward(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  if (entries.some((entry) => entry.name === '.git')) return [directory];
  const subfolders = entries.filter((entry) => entry.isDirectory() && isScanned(entry.name));
  const found = await Promise.all(subfolders.map((entry) => scanDownward(join(directory, entry.name))));
  return found.flat().sort();
}

async function repositoryDirectories(directory: string, paths: string[] | undefined): Promise<string[]> {
  if (paths && paths.length > 0) return paths.map((path) => resolve(directory, path));
  if (await isInsideRepository(directory)) return [directory];
  const found = await scanDownward(directory);
  if (found.length === 0) throw new DataError(`No git repositories found in ${directory}`);
  return found;
}

export interface LocatedRepository {
  path: string;
  name: string;
  host?: string;
}

async function located(directory: string, found: string): Promise<LocatedRepository & { key: string }> {
  const { name, host, remote } = await nameCurrentRepository(found);
  return {
    path: relative(directory, found) || '.',
    name: remote ? displayName(remote) : name,
    ...(host ? { host } : {}),
    key: remote ? repositoryKey(remote) : found,
  };
}

export async function locateRepositories(directory: string, paths?: string[]): Promise<LocatedRepository[]> {
  const directories = await repositoryDirectories(directory, paths);
  const all = await Promise.all(directories.map((found) => located(directory, found)));
  const firstOfEach = all.filter((entry, index) => all.findIndex((other) => other.key === entry.key) === index);
  return firstOfEach.map(({ path, name, host }) => ({ path, name, ...(host ? { host } : {}) }));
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
