import { expect, test } from 'vitest';
import { sprintSettingIn, type SettingsFile } from '../../src/adapters/index.ts';

const sprint = { start: '2026-05-04', end: '2026-05-15' };

function settingsWith(stored: Record<string, unknown>): SettingsFile {
  return {
    path: '/home/me/.fluxion/settings.json',
    read: () => Promise.resolve(stored),
    change: (key, value) => {
      stored[key] = value;
      return Promise.resolve();
    },
    remove: (key) => {
      delete stored[key];
      return Promise.resolve();
    },
  };
}

test('theSprintIsNotSetWhenTheSettingsHaveNone', async () => {
  expect(await sprintSettingIn(settingsWith({})).get()).toBeUndefined();
});

test('aSetSprintIsReadBack', async () => {
  const setting = sprintSettingIn(settingsWith({}));

  await setting.set(sprint);

  expect(await setting.get()).toEqual(sprint);
});

test('resetRemovesOnlyTheSprint', async () => {
  const stored = { autoSave: true, sprint };

  await sprintSettingIn(settingsWith(stored)).reset();

  expect(stored).toEqual({ autoSave: true });
});

test('anInvalidStoredSprintIsAUsageErrorNamingTheFile', async () => {
  const setting = sprintSettingIn(settingsWith({ sprint: 'abc' }));

  await expect(setting.get()).rejects.toThrow(/settings\.json.*fluxion sprint reset/);
  await expect(setting.get()).rejects.toMatchObject({ name: 'UsageError' });
});
