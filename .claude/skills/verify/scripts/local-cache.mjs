import { cp } from 'node:fs/promises';
import { homedir } from 'node:os';
import process from 'node:process';
import { tsImport } from 'tsx/esm/api';

const WORKSPACE_ADAPTERS = '../../../../packages/workspace/src/adapters/index.ts';
const PULL_REQUESTS_ADAPTERS = '../../../../packages/pull-requests/src/adapters/index.ts';

export async function copyLocalCache(repository, home) {
  const { fluxionHome, remotesOf } = await tsImport(WORKSPACE_ADAPTERS, import.meta.url);
  const remote = (await remotesOf(repository)).find((found) => found.repository);
  if (!remote) return;
  const location = { host: remote.host, ...remote.repository };
  const { localCacheFolder } = await tsImport(PULL_REQUESTS_ADAPTERS, import.meta.url);
  try {
    const source = localCacheFolder(fluxionHome(process.env, homedir()), location);
    await cp(source, localCacheFolder(home, location), { recursive: true, dereference: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
