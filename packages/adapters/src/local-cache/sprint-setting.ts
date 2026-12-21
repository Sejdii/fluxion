import { UsageError, isValidSprint, type SprintSetting } from '@fluxion/core';
import { changeSetting, readSettings, removeSetting, settingsFileIn } from './settings-file.js';

const KEY = 'sprint';

export function fileSprintSetting(home: string): SprintSetting {
  const file = settingsFileIn(home);
  return {
    get: async () => {
      const settings = await readSettings(file);
      if (!(KEY in settings)) return undefined;
      const stored = settings[KEY];
      if (isValidSprint(stored)) return { start: stored.start, end: stored.end };
      throw new UsageError(
        `Invalid sprint in ${file}: ${JSON.stringify(stored)}. Fix the file or run fluxion sprint reset`,
      );
    },
    set: (sprint) => changeSetting(file, KEY, sprint),
    reset: () => removeSetting(file, KEY),
  };
}
