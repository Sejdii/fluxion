import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fileAutoSaveSetting, fileDefaultPortSetting } from '../../src/index.js';

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

test('theDefaultPortIsNotSetWhenNoSettingsFileExists', async () => {
  expect(await fileDefaultPortSetting(home).get()).toBeUndefined();
});

test('aSetPortIsReadBackByALaterRun', async () => {
  await fileDefaultPortSetting(home).set(5599);

  expect(await fileDefaultPortSetting(home).get()).toBe(5599);
});

test('randomIsReadBackByALaterRun', async () => {
  await fileDefaultPortSetting(home).set('random');

  expect(await fileDefaultPortSetting(home).get()).toBe('random');
});

test('resetMakesThePortNotSetAgain', async () => {
  await fileDefaultPortSetting(home).set(5599);
  await fileDefaultPortSetting(home).reset();

  expect(await fileDefaultPortSetting(home).get()).toBeUndefined();
});

test('settingAndResettingThePortKeepTheOtherSettings', async () => {
  await fileAutoSaveSetting(home).turn(true);

  await fileDefaultPortSetting(home).set(5599);
  expect(await fileAutoSaveSetting(home).isOn()).toBe(true);

  await fileDefaultPortSetting(home).reset();
  expect(JSON.parse(await readFile(join(home, 'settings.json'), 'utf8'))).toEqual({ autoSave: true });
});

test('turningAutoSaveKeepsThePort', async () => {
  await fileDefaultPortSetting(home).set(5599);

  await fileAutoSaveSetting(home).turn(true);

  expect(await fileDefaultPortSetting(home).get()).toBe(5599);
});

test('aDamagedSettingsFileReadsAsNotSet', async () => {
  await writeFile(join(home, 'settings.json'), '{"port": 55');

  expect(await fileDefaultPortSetting(home).get()).toBeUndefined();
});

test.each([['abc'], [80], [70000], [0], [12.5], [null]])(
  'theStoredValue%sIsAUsageErrorNamingTheFile',
  async (stored) => {
    await writeFile(join(home, 'settings.json'), JSON.stringify({ port: stored }));

    await expect(fileDefaultPortSetting(home).get()).rejects.toThrow(
      new RegExp(`settings\\.json.*fluxion port default reset`),
    );
    await expect(fileDefaultPortSetting(home).get()).rejects.toMatchObject({ name: 'UsageError' });
  },
);
