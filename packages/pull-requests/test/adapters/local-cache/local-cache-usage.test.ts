import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { RepositoryRef } from '../../../src/domain/index.js';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fileLocalCache } from '../../../src/adapters/index.js';

const web: RepositoryRef = { host: 'GHE.example.com', owner: 'Team', name: 'web' };
const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const march = { since: '2026-03-01', until: '2026-03-31' };
const april = { since: '2026-04-01', until: '2026-04-30' };
const webFolder = join('cache', 'ghe.example.com', 'team', 'web');
const current = JSON.stringify({ version: 2, repository: 'ghe.example.com/team/web', days: april, pullRequests: [] });
const outdated = JSON.stringify({ version: 0, pullRequests: [] });

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(join(home, file)), { recursive: true });
  await writeFile(join(home, file), text);
}

test('anEmptyLocalCacheHasNoUsage', async () => {
  expect(await fileLocalCache(home).usage()).toEqual([]);
});

test('theUsageOfARepositoryIsItsMonthsAndTheirSizeOnDisk', async () => {
  await put(join(webFolder, '2026-03-01..2026-03-31.json'), current);
  await put(join(webFolder, '2026-04-01..2026-04-30.json'), 'damaged');

  expect(await fileLocalCache(home).usage()).toEqual([
    {
      repository: { host: 'ghe.example.com', owner: 'team', name: 'web' },
      months: 2,
      cachedMonths: [
        { month: '2026-03', bytes: current.length, outdated: false },
        { month: '2026-04', bytes: 'damaged'.length, outdated: false },
      ],
      bytes: current.length + 'damaged'.length,
      outdatedMonths: 0,
      former: false,
    },
  ]);
});

test('theUsageCountsTheMonthsSavedInAnOlderFormatVersion', async () => {
  await put(join(webFolder, '2026-03-01..2026-03-31.json'), current);
  await put(join(webFolder, '2026-04-01..2026-04-30.json'), outdated);

  expect(await fileLocalCache(home).usage()).toEqual([expect.objectContaining({ months: 2, outdatedMonths: 1 })]);
});

test('aMonthWrittenForAFormerRepositoryMarksItAsFormer', async () => {
  await fileLocalCache(home).write(web, april, [], { former: true });

  expect(await fileLocalCache(home).usage()).toEqual([expect.objectContaining({ former: true })]);
});

test('aPartlyWrittenFileIsNotAMonth', async () => {
  await put(join(webFolder, '2026-04-01..2026-04-30.json.1.abc.partial'), current);

  expect(await fileLocalCache(home).usage()).toEqual([]);
});

test('deletingARepositoryKeepsTheOthers', async () => {
  const localCache = fileLocalCache(home);
  await localCache.write(web, march, []);
  await localCache.write(api, april, []);

  await localCache.deleteRepository({ host: 'ghe.example.com', owner: 'team', name: 'web' });

  expect({ web: await localCache.read(web, march), api: await localCache.read(api, april) }).toEqual({
    web: { state: 'missing' },
    api: { state: 'saved', pullRequests: [] },
  });
});

test('deletingEverythingLeavesNoMonths', async () => {
  const localCache = fileLocalCache(home);
  await localCache.write(web, march, []);
  await localCache.write(api, april, []);

  await localCache.deleteAll();

  expect(await localCache.usage()).toEqual([]);
});

test('deletingEverythingKeepsTheOtherFilesOfFluxionHome', async () => {
  await fileLocalCache(home).write(web, march, []);
  await put(join('exports', 'web.json'), '{"export": true}');

  await fileLocalCache(home).deleteAll();

  expect(await readFile(join(home, 'exports', 'web.json'), 'utf8')).toBe('{"export": true}');
});

test('deletingARepositoryKeepsTheOtherFilesOfFluxionHome', async () => {
  await fileLocalCache(home).write(web, march, []);
  await put(join('exports', 'web.json'), '{"export": true}');

  await fileLocalCache(home).deleteRepository({ host: 'ghe.example.com', owner: 'team', name: 'web' });

  expect(await readFile(join(home, 'exports', 'web.json'), 'utf8')).toBe('{"export": true}');
});
