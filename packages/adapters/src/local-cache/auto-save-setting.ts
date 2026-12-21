import type { AutoSaveSetting } from '@fluxion/core';
import { changeSetting, readSettings, settingsFileIn } from './settings-file.js';

const KEY = 'autoSave';

export function fileAutoSaveSetting(home: string): AutoSaveSetting {
  const file = settingsFileIn(home);
  return {
    isOn: async () => (await readSettings(file))[KEY] === true,
    turn: (on) => changeSetting(file, KEY, on),
  };
}
