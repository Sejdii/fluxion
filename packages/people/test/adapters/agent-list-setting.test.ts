import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { settingsFile } from '@fluxion/workspace/adapters';
import { fileAgentListSetting } from '../../src/adapters/index.js';

let home: string;
const changes = { added: ['our-agent'], disabled: ['claude'] };

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

test('thereAreNoChangesWhenNoSettingsFileExists', async () => {
  expect(await fileAgentListSetting(home).get()).toEqual({ added: [], disabled: [] });
});

test('theChangesAreReadBackByALaterRun', async () => {
  await fileAgentListSetting(home).set(changes);

  expect(await fileAgentListSetting(home).get()).toEqual(changes);
});

test('resetDropsTheChangesAndKeepsTheOtherSettings', async () => {
  await settingsFile(home).change('sprint', { start: '2026-05-04', end: '2026-05-15' });
  await fileAgentListSetting(home).set(changes);

  await fileAgentListSetting(home).reset();

  expect(JSON.parse(await readFile(join(home, 'settings.json'), 'utf8'))).toEqual({
    sprint: { start: '2026-05-04', end: '2026-05-15' },
  });
});

test('anInvalidStoredListIsAUsageErrorNamingTheFile', async () => {
  await writeFile(join(home, 'settings.json'), JSON.stringify({ agents: { added: 'claude' } }));

  await expect(fileAgentListSetting(home).get()).rejects.toMatchObject({
    name: 'UsageError',
    message: expect.stringMatching(/settings\.json.*fluxion agent reset/),
  });
});
