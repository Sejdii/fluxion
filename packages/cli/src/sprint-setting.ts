import type { SprintSetting } from '@fluxion/insight';
import { sprintSettingIn } from '@fluxion/insight/adapters';
import { settingsFile } from '@fluxion/workspace/adapters';

export function fileSprintSetting(home: string): SprintSetting {
  return sprintSettingIn(settingsFile(home));
}
