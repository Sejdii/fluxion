import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { settingsFile } from '@fluxion/workspace/adapters';
import { agentListSettingIn } from '#src/adapters/index.ts';

let home: string;
const changes = { added: ['our-agent'], disabled: ['claude'] };
const agentList = () => agentListSettingIn(settingsFile(home));

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

test('thereAreNoChangesWhenNoSettingsFileExists', async () => {
  expect(await agentList().get()).toEqual({ added: [], disabled: [] });
});

test('theChangesAreReadBackByALaterRun', async () => {
  await agentList().set(changes);

  expect(await agentList().get()).toEqual(changes);
});

test('resetDropsTheChangesAndKeepsTheOtherSettings', async () => {
  await settingsFile(home).change('sprint', { start: '2026-05-04', end: '2026-05-15' });
  await agentList().set(changes);

  await agentList().reset();

  expect(JSON.parse(await readFile(join(home, 'settings.json'), 'utf8'))).toEqual({
    sprint: { start: '2026-05-04', end: '2026-05-15' },
  });
});

test('anInvalidStoredListIsAUsageErrorNamingTheFile', async () => {
  await writeFile(join(home, 'settings.json'), JSON.stringify({ agents: { added: 'claude' } }));

  await expect(agentList().get()).rejects.toMatchObject({
    name: 'UsageError',
    message: expect.stringMatching(/settings\.json.*fluxion agent reset/),
  });
});
