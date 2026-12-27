import { UsageError, isValidSprint, type SprintSetting } from '#src/domain/index.ts';
import type { SettingsFile } from '#src/adapters/settings-file.ts';

const KEY = 'sprint';

export function sprintSettingIn(file: SettingsFile): SprintSetting {
  return {
    get: async () => {
      const settings = await file.read();
      if (!(KEY in settings)) return undefined;
      const stored = settings[KEY];
      if (isValidSprint(stored)) return { start: stored.start, end: stored.end };
      throw new UsageError(
        `Invalid sprint in ${file.path}: ${JSON.stringify(stored)}. Fix the file or run fluxion sprint reset`,
      );
    },
    set: (sprint) => file.change(KEY, sprint),
    reset: () => file.remove(KEY),
  };
}
