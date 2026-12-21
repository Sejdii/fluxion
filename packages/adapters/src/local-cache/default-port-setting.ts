import { UsageError, isValidDefaultPort, type DefaultPortSetting } from '@fluxion/core';
import { changeSetting, readSettings, removeSetting, settingsFileIn } from './settings-file.js';

const KEY = 'port';

export function fileDefaultPortSetting(home: string): DefaultPortSetting {
  const file = settingsFileIn(home);
  return {
    get: async () => {
      const settings = await readSettings(file);
      if (!(KEY in settings)) return undefined;
      const stored = settings[KEY];
      if (isValidDefaultPort(stored)) return stored;
      throw new UsageError(
        `Invalid default port in ${file}: ${JSON.stringify(stored)}. Fix the file or run fluxion port default reset`,
      );
    },
    set: (port) => changeSetting(file, KEY, port),
    reset: () => removeSetting(file, KEY),
  };
}
