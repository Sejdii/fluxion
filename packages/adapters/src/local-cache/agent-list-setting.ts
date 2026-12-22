import { UsageError, type AgentListChanges, type AgentListSetting } from '@fluxion/core';
import { isObject } from '../activity-records.js';
import { changeSetting, readSettings, removeSetting, settingsFileIn } from './settings-file.js';

const KEY = 'agents';

const isEntries = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

function isChanges(value: unknown): value is AgentListChanges {
  return isObject(value) && isEntries(value['added']) && isEntries(value['disabled']);
}

export function fileAgentListSetting(home: string): AgentListSetting {
  const file = settingsFileIn(home);
  return {
    get: async () => {
      const settings = await readSettings(file);
      if (!(KEY in settings)) return { added: [], disabled: [] };
      const stored = settings[KEY];
      if (isChanges(stored)) return { added: stored.added, disabled: stored.disabled };
      throw new UsageError(
        `Invalid agent list in ${file}: ${JSON.stringify(stored)}. Fix the file or run fluxion agent reset`,
      );
    },
    set: (changes) => changeSetting(file, KEY, changes),
    reset: () => removeSetting(file, KEY),
  };
}
