import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UsageError } from '@fluxion/core';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readMigrations } from '../src/index.js';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'fluxion-migration-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function written(text: string, name = 'migration.yaml'): Promise<void> {
  await writeFile(join(directory, name), text);
}

async function rejectionOf(text: string): Promise<unknown> {
  await written(text);
  return readMigrations(directory).catch((error: unknown) => error);
}

const VALID = `
migrations:
  - host: mycompany.ghe.com
    from: 2026-03-10
    former:
      - host: github.mycompany.com
        until: 2026-03-07
  - repository: mycompany.ghe.com/team/web
    from: 2026-04-02
    former:
      - repository: github.mycompany.com/legacy/web
        from: 2026-02-01
        until: 2026-04-01
      - repository: github.com/legacy/web
        until: 2026-01-31
  - repository: mycompany.ghe.com/team/api
    from: 2026-05-01
`;

test('theFileInTheFolderIsReadByDefault', async () => {
  await written(VALID);

  const migrations = await readMigrations(directory);

  expect(migrations).toEqual([
    { host: 'mycompany.ghe.com', from: '2026-03-10', former: [{ host: 'github.mycompany.com', until: '2026-03-07' }] },
    {
      repository: { host: 'mycompany.ghe.com', owner: 'team', name: 'web' },
      from: '2026-04-02',
      former: [
        { repository: { host: 'github.mycompany.com', owner: 'legacy', name: 'web' }, from: '2026-02-01', until: '2026-04-01' },
        { repository: { host: 'github.com', owner: 'legacy', name: 'web' }, until: '2026-01-31' },
      ],
    },
    { repository: { host: 'mycompany.ghe.com', owner: 'team', name: 'api' }, from: '2026-05-01' },
  ]);
});

test('aFolderWithoutTheFileHasNoMigrations', async () => {
  expect(await readMigrations(directory)).toEqual([]);
});

test('aNamedFileIsReadRelativeToTheFolder', async () => {
  await written('migrations:\n  - host: a.example.com\n    from: 2026-01-01\n', 'elsewhere.yaml');

  expect(await readMigrations(directory, 'elsewhere.yaml')).toEqual([{ host: 'a.example.com', from: '2026-01-01' }]);
});

test('aMissingNamedFileIsAUsageError', async () => {
  const result = readMigrations(directory, 'nope.yaml');

  await expect(result).rejects.toThrow(new UsageError(`Migration file ${join(directory, 'nope.yaml')} was not found`));
});

test.each([
  ['text that is not YAML', 'migrations: [', 'is not valid YAML'],
  ['a missing migrations list', 'other: 1', 'unknown key "other"'],
  ['an empty file', '', 'must be a mapping'],
  ['migrations that are not a list', 'migrations: 3', '"migrations" must be a list'],
  ['an entry without host or repository', 'migrations:\n  - from: 2026-01-01', 'either "host" or "repository"'],
  ['an entry with both', 'migrations:\n  - host: a.com\n    repository: a.com/b/c\n    from: 2026-01-01', 'either "host" or "repository"'],
  ['an entry without from', 'migrations:\n  - host: a.com', '"from" must be a date'],
  ['an impossible date', 'migrations:\n  - host: a.com\n    from: 2026-02-30', '"from" must be a date'],
  ['a misspelled key', 'migrations:\n  - host: a.com\n    form: 2026-01-01', 'unknown key "form"'],
  ['a malformed repository', 'migrations:\n  - repository: team/web\n    from: 2026-01-01', '"repository" must be host/owner/name'],
  ['former that is not a list', 'migrations:\n  - host: a.com\n    from: 2026-01-01\n    former: b.com', '"former" must be a list'],
  ['a former item without until', 'migrations:\n  - host: a.com\n    from: 2026-01-01\n    former:\n      - host: b.com', '"until" must be a date'],
  ['an until that is not before the from', 'migrations:\n  - host: a.com\n    from: 2026-01-01\n    former:\n      - host: b.com\n        until: 2026-01-01', 'must be earlier than 2026-01-01'],
  ['overlapping ranges in a chain', 'migrations:\n  - host: a.com\n    from: 2026-05-01\n    former:\n      - host: b.com\n        from: 2026-02-01\n        until: 2026-03-01\n      - host: c.com\n        until: 2026-02-15', 'must be earlier than 2026-02-01'],
  ['a middle location without from', 'migrations:\n  - host: a.com\n    from: 2026-05-01\n    former:\n      - host: b.com\n        until: 2026-03-01\n      - host: c.com\n        until: 2026-02-15', 'needs its own "from"'],
  ['an oldest location with from', 'migrations:\n  - host: a.com\n    from: 2026-05-01\n    former:\n      - host: b.com\n        from: 2026-01-01\n        until: 2026-03-01', 'oldest former location cannot have "from"'],
  ['a from after the until of the same location', 'migrations:\n  - host: a.com\n    from: 2026-05-01\n    former:\n      - host: b.com\n        from: 2026-04-01\n        until: 2026-03-01\n      - host: c.com\n        until: 2026-02-01', '"from" 2026-04-01 is after "until" 2026-03-01'],
  ['two entries for the same host', 'migrations:\n  - host: a.com\n    from: 2026-01-01\n  - host: A.com\n    from: 2026-02-01', 'more than one entry for a.com'],
])('rejects %s', async (_name, text, message) => {
  const error = await rejectionOf(text);

  expect(error).toBeInstanceOf(UsageError);
  expect((error as Error).message).toContain(message);
});
