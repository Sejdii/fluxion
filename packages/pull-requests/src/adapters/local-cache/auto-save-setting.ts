import { fileFlagSetting } from '@fluxion/workspace/adapters';
import type { AutoSaveSetting } from '#src/domain/index.ts';

export function fileAutoSaveSetting(home: string): AutoSaveSetting {
  return fileFlagSetting(home, 'autoSave');
}
