import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fileDefaultPortSetting, fileFlagSetting } from '@fluxion/workspace/adapters';
import { fileSprintSetting } from '../src/sprint-setting.js';

let home: string;
const sprint = { start: '2026-05-04', end: '2026-05-15' };

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

test('theSprintIsNotSetWhenNoSettingsFileExists', async () => {
  expect(await fileSprintSetting(home).get()).toBeUndefined();
});

test('aSetSprintIsReadBackByALaterRun', async () => {
  await fileSprintSetting(home).set(sprint);

  expect(await fileSprintSetting(home).get()).toEqual(sprint);
});

test('resetMakesTheSprintNotSetAgain', async () => {
  await fileSprintSetting(home).set(sprint);
  await fileSprintSetting(home).reset();

  expect(await fileSprintSetting(home).get()).toBeUndefined();
});

test('settingAndResettingTheSprintKeepTheOtherSettings', async () => {
  await fileFlagSetting(home, 'autoSave').turn(true);
  await fileDefaultPortSetting(home).set(5599);

  await fileSprintSetting(home).set(sprint);
  expect(await fileFlagSetting(home, 'autoSave').isOn()).toBe(true);
  expect(await fileDefaultPortSetting(home).get()).toBe(5599);

  await fileSprintSetting(home).reset();
  expect(JSON.parse(await readFile(join(home, 'settings.json'), 'utf8'))).toEqual({ autoSave: true, port: 5599 });
});

test('changingOtherSettingsKeepsTheSprint', async () => {
  await fileSprintSetting(home).set(sprint);

  await fileFlagSetting(home, 'autoSave').turn(true);
  await fileDefaultPortSetting(home).set(5599);

  expect(await fileSprintSetting(home).get()).toEqual(sprint);
});

test.each([
  ['text', 'abc'],
  ['null', null],
  ['a missing end', { start: '2026-05-04' }],
  ['an impossible date', { start: '2026-02-30', end: '2026-03-10' }],
  ['an end before the start', { start: '2026-05-15', end: '2026-05-04' }],
])('storedSprintWith%sIsAUsageErrorNamingTheFile', async (_name, stored) => {
  await writeFile(join(home, 'settings.json'), JSON.stringify({ sprint: stored }));

  await expect(fileSprintSetting(home).get()).rejects.toThrow(/settings\.json.*fluxion sprint reset/);
  await expect(fileSprintSetting(home).get()).rejects.toMatchObject({ name: 'UsageError' });
});
