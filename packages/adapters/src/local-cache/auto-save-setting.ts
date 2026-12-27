import type { AutoSaveSetting } from '@fluxion/core';
import { settingsFile } from '@fluxion/workspace/adapters';

const KEY = 'autoSave';

export function fileAutoSaveSetting(home: string): AutoSaveSetting {
  const file = settingsFile(home);
  return {
    isOn: async () => (await file.read())[KEY] === true,
    turn: (on) => file.change(KEY, on),
  };
}
