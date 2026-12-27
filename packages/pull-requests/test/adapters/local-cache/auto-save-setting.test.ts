import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fileDefaultPortSetting } from '@fluxion/workspace/adapters';
import { fileAutoSaveSetting } from '../../../src/adapters/index.js';

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

test('autoSaveIsOffWhenNoSettingsFileExists', async () => {
  expect(await fileAutoSaveSetting(home).isOn()).toBe(false);
});

test('turningAutoSaveOnIsReadBackByALaterRun', async () => {
  await fileAutoSaveSetting(home).turn(true);

  expect(await fileAutoSaveSetting(home).isOn()).toBe(true);
});

test('turningAutoSaveOffIsReadBackByALaterRun', async () => {
  await fileAutoSaveSetting(home).turn(true);
  await fileAutoSaveSetting(home).turn(false);

  expect(await fileAutoSaveSetting(home).isOn()).toBe(false);
});

test('theSettingIsStoredInASettingsFileInTheLocalCacheRoot', async () => {
  await fileAutoSaveSetting(home).turn(true);

  expect(JSON.parse(await readFile(join(home, 'settings.json'), 'utf8'))).toEqual({ autoSave: true });
});

test('turningAutoSaveKeepsTheOtherSettings', async () => {
  await writeFile(join(home, 'settings.json'), JSON.stringify({ other: 'kept' }));

  await fileAutoSaveSetting(home).turn(true);

  expect(JSON.parse(await readFile(join(home, 'settings.json'), 'utf8'))).toEqual({ other: 'kept', autoSave: true });
});

test('aDamagedSettingsFileLeavesAutoSaveOff', async () => {
  await writeFile(join(home, 'settings.json'), '{"autoSave": tr');

  expect(await fileAutoSaveSetting(home).isOn()).toBe(false);
});

test('autoSaveAndTheDefaultPortKeepEachOther', async () => {
  await fileDefaultPortSetting(home).set(5599);
  await fileAutoSaveSetting(home).turn(true);

  expect(await fileDefaultPortSetting(home).get()).toBe(5599);

  await fileDefaultPortSetting(home).reset();

  expect(await fileAutoSaveSetting(home).isOn()).toBe(true);
});
