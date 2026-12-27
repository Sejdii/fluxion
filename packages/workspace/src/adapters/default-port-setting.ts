import { UsageError } from '@fluxion/insight';
import { isValidDefaultPort, type DefaultPortSetting } from '#src/domain/index.ts';
import { settingsFile } from '#src/adapters/settings-file.ts';

const KEY = 'port';

export function fileDefaultPortSetting(home: string): DefaultPortSetting {
  const file = settingsFile(home);
  return {
    get: async () => {
      const settings = await file.read();
      if (!(KEY in settings)) return undefined;
      const stored = settings[KEY];
      if (isValidDefaultPort(stored)) return stored;
      throw new UsageError(
        `Invalid default port in ${file.path}: ${JSON.stringify(stored)}. Fix the file or run fluxion port default reset`,
      );
    },
    set: (port) => file.change(KEY, port),
    reset: () => file.remove(KEY),
  };
}
