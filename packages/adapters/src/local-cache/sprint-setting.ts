import type { SprintSetting } from '@fluxion/core';
import { sprintSettingIn } from '@fluxion/insight/adapters';
import { settingsFile } from './settings-file.js';

export function fileSprintSetting(home: string): SprintSetting {
  return sprintSettingIn(settingsFile(home));
}
