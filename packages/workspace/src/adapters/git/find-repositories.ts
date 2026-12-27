import { readdir } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import { DataError } from '@fluxion/insight';
import type { RepositoryOption } from '#src/domain/index.ts';
import { isInsideRepository, remotesOf } from '#src/adapters/git/remotes.ts';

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

export async function repositoryDirectories(directory: string, paths: string[] | undefined): Promise<string[]> {
  if (paths && paths.length > 0) return paths.map((path) => resolve(directory, path));
  if (await isInsideRepository(directory)) return [directory];
  const found = await scanDownward(directory);
  if (found.length === 0) throw new DataError(`No git repositories found in ${directory}`);
  return found;
}

async function nameOf(directory: string): Promise<{ name: string; host?: string; key: string }> {
  const [remote] = (await remotesOf(directory)).filter((found) => found.repository !== undefined);
  if (!remote?.repository) return { name: basename(directory), key: `path:${directory}` };
  const { host, repository } = remote;
  const name = `${repository.owner}/${repository.name}`;
  return { name, host, key: `${host}:${name}` };
}

async function located(directory: string, found: string): Promise<RepositoryOption & { key: string }> {
  return { path: relative(directory, found) || '.', ...(await nameOf(found)) };
}

export async function locateRepositories(directory: string, paths?: string[]): Promise<RepositoryOption[]> {
  const directories = await repositoryDirectories(directory, paths);
  const all = await Promise.all(directories.map((found) => located(directory, found)));
  const firstOfEach = all.filter((entry, index) => all.findIndex((other) => other.key === entry.key) === index);
  return firstOfEach.map(({ path, name, host }) => ({ path, name, ...(host ? { host } : {}) }));
}
