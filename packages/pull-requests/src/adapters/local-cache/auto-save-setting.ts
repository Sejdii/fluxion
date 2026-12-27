import { fileFlagSetting } from '@fluxion/workspace/adapters';
import type { AutoSaveSetting } from '../../domain/index.js';

export function fileAutoSaveSetting(home: string): AutoSaveSetting {
  return fileFlagSetting(home, 'autoSave');
}
