import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataError } from '@fluxion/insight';
import type { ExportSlot } from '../../../src/domain/index.ts';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { exportStore, readMigrations } from '../../../src/adapters/index.ts';

const hostSlot = (name: string): ExportSlot => ({
  current: { host: 'new.ghe.com', owner: 'team', name },
  former: { host: 'old.example.com', owner: 'team', name },
  until: '2026-03-07',
  scope: 'host',
});
const repositorySlot: ExportSlot = {
  current: { host: 'new.ghe.com', owner: 'team', name: 'site' },
  former: { host: 'old.example.com', owner: 'legacy', name: 'site' },
  until: '2026-04-01',
  scope: 'repository',
};

const DECLARED = `# our moves
migrations:
  - host: new.ghe.com            # host-wide
    from: 2026-03-10
    former:
      - host: old.example.com
        until: 2026-03-07        # bulk import followed

  - repository: new.ghe.com/team/site
    from: 2026-04-02
    former:
      - repository: old.example.com/legacy/site
        until: 2026-04-01
`;

const RECORDED = `# our moves
migrations:
  - host: new.ghe.com            # host-wide
    from: 2026-03-10
    former:
      - host: old.example.com
        until: 2026-03-07        # bulk import followed
        files:
          team/api: exports/api.json
          team/web: exports/web.json
        notFound:
          - team/new-service
          - team/other

  - repository: new.ghe.com/team/site
    from: 2026-04-02
    former:
      - repository: old.example.com/legacy/site
        until: 2026-04-01
        file: exports/site.json
`;

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'fluxion-record-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function declared(text = DECLARED): Promise<void> {
  await writeFile(join(directory, 'migration.yaml'), text);
}

const written = () => readFile(join(directory, 'migration.yaml'), 'utf8');

test('recordsAreAddedKeepingCommentsAndLayout', async () => {
  await declared();
  const store = exportStore(directory);

  await store.recordFile(hostSlot('api'), 'exports/api.json');
  await store.recordNotFound(hostSlot('new-service'));
  await store.recordFile(hostSlot('web'), 'exports/web.json');
  await store.recordNotFound(hostSlot('other'));
  await store.recordFile(repositorySlot, 'exports/site.json');

  expect(await written()).toBe(RECORDED);
});

test('theRecordsAreReadBack', async () => {
  await declared();
  const store = exportStore(directory);

  await store.recordFile(hostSlot('api'), 'exports/api.json');
  await store.recordNotFound(hostSlot('web'));
  await store.recordFile(repositorySlot, 'exports/site.json');

  expect(await readMigrations(directory)).toMatchObject([
    { former: [{ files: { 'team/api': 'exports/api.json' }, notFound: ['team/web'] }] },
    { former: [{ file: 'exports/site.json' }] },
  ]);
});

test('aFoundRepositoryIsRemovedFromNotFound', async () => {
  await declared();
  const store = exportStore(directory);
  await store.recordNotFound(hostSlot('api'));
  await store.recordNotFound(hostSlot('web'));

  await store.recordFile(hostSlot('api'), 'exports/api.json');
  await store.recordFile(hostSlot('web'), 'exports/web.json');

  expect(await written()).toContain(`        until: 2026-03-07        # bulk import followed
        files:
          team/api: exports/api.json
          team/web: exports/web.json

`);
});

test('recordingAgainReplacesThePathAndRepeatsNothing', async () => {
  await declared();
  const store = exportStore(directory);
  await store.recordFile(repositorySlot, 'old.json');
  await store.recordFile(hostSlot('api'), 'old.json');
  await store.recordNotFound(hostSlot('web'));

  await store.recordFile(repositorySlot, 'new.json');
  await store.recordFile(hostSlot('api'), 'new.json');
  await store.recordNotFound(hostSlot('web'));

  expect(await readMigrations(directory)).toMatchObject([
    { former: [{ files: { 'team/api': 'new.json' }, notFound: ['team/web'] }] },
    { former: [{ file: 'new.json' }] },
  ]);
});

test('anEntryWrittenInFlowStyleIsStillRecorded', async () => {
  await declared(
    'migrations:\n  - host: new.ghe.com\n    from: 2026-03-10\n    former: [{ host: old.example.com, until: 2026-03-07 }]\n',
  );
  const store = exportStore(directory);

  await store.recordNotFound(hostSlot('api'));
  await store.recordFile(hostSlot('web'), 'exports/web.json');
  await store.recordFile(hostSlot('api'), 'exports/api.json');

  expect(await readMigrations(directory)).toMatchObject([
    { former: [{ files: { 'team/web': 'exports/web.json', 'team/api': 'exports/api.json' } }] },
  ]);
});

test('windowsLineEndingsAndAMissingFinalNewlineAreKept', async () => {
  await declared(
    'migrations:\r\n  - repository: new.ghe.com/team/site\r\n    from: 2026-04-02\r\n    former:\r\n      - repository: old.example.com/legacy/site\r\n        until: 2026-04-01',
  );

  await exportStore(directory).recordFile(repositorySlot, 'exports/site.json');

  expect(await written()).toMatch(/until: 2026-04-01\r\n {8}file: exports\/site\.json$/);
});

test('aDeclarationThatNoLongerNamesTheFormerRepositoryFails', async () => {
  await declared('migrations: []\n');

  const result = exportStore(directory).recordNotFound(hostSlot('api'));

  await expect(result).rejects.toThrow(DataError);
});
