import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataError } from '@fluxion/insight';
import type { ExportSlot } from '../../../src/domain/index.js';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { exportStore, readMigrations } from '../../../src/adapters/index.js';

const slot = (name: string): ExportSlot => ({
  current: { host: 'new.ghe.com', owner: 'team', name },
  former: { host: 'old.example.com', owner: 'team', name },
  until: '2026-03-07',
  scope: 'host',
});
const head = 'migrations:\n  - host: new.ghe.com\n    from: 2026-03-10\n    former:\n';
const item = `${head}      - host: old.example.com\n        until: 2026-03-07\n`;

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'fluxion-yaml-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function recorded(text: string, record: 'file' | 'notFound', name = 'web'): Promise<string> {
  await writeFile(join(directory, 'migration.yaml'), text);
  const store = exportStore(directory);
  await (record === 'file' ? store.recordFile(slot(name), 'new.json') : store.recordNotFound(slot(name)));
  return readFile(join(directory, 'migration.yaml'), 'utf8');
}

test('commentsAboveTheOnlyNotFoundItemAreKept', async () => {
  const text = await recorded(`${item}        notFound:\n          # keep me\n          - team/web\n`, 'file');

  expect(text).toBe(`${item}        files:\n          team/web: new.json\n          # keep me\n`);
});

test('aFlowStyleItemLeavesTheRestOfTheFileUntouched', async () => {
  const before = `${head}      - { host: old.example.com, until: 2026-03-07 }   # aligned\n`;

  const text = await recorded(before, 'notFound');

  expect(text).toBe(
    `${head}      - { host: old.example.com, until: 2026-03-07, notFound: [ team/web ] }   # aligned\n`,
  );
});

test('flowCollectionsGrowInPlace', async () => {
  const text = await recorded(`${item}        files: {}\n        notFound: [ team/web, team/api ]\n`, 'file');

  expect(text).toBe(`${item}        files: {team/web: new.json}\n        notFound: [ team/api ]\n`);
});

test('aDashOnItsOwnLineCanBeAppendedTo', async () => {
  await recorded(`${item}        notFound:\n          -\n            team/api\n`, 'notFound');

  expect(await readMigrations(directory)).toMatchObject([{ former: [{ notFound: ['team/api', 'team/web'] }] }]);
});

test('aBlockScalarPathCanBeReplaced', async () => {
  await recorded(
    `${item}        files:\n          team/web: >-\n            old.json\n          team/api: api.json\n`,
    'file',
  );

  expect(await readMigrations(directory)).toMatchObject([
    { former: [{ files: { 'team/web': 'new.json', 'team/api': 'api.json' } }] },
  ]);
});

test('notFoundAsTheFirstKeyOfAnItemCanBeEmptied', async () => {
  await recorded(
    `${head}      - notFound:\n          - team/web\n        host: old.example.com\n        until: 2026-03-07\n`,
    'file',
  );

  expect(await readMigrations(directory)).toMatchObject([
    { former: [{ notFound: [], files: { 'team/web': 'new.json' } }] },
  ]);
});

test('aShapeThatCannotBeRewrittenFailsAsADataError', async () => {
  const aliased =
    'migrations:\n  - host: other.com\n    from: 2026-03-10\n    former: &list\n      - { host: old.example.com, until: 2026-03-07 }\n  - host: new.ghe.com\n    from: 2026-03-10\n    former: *list\n';

  await expect(recorded(aliased, 'notFound')).rejects.toThrow(DataError);
});
