import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { UsageError, isValidSprint, type SprintSetting } from '@fluxion/core';
import { isObject } from '../activity-records.js';
import { writeAtomically } from '../write-atomically.js';

const SETTINGS_FILE = 'settings.json';
const KEY = 'sprint';

async function settingsIn(file: string): Promise<Record<string, unknown>> {
  try {
    const settings: unknown = JSON.parse(await readFile(file, 'utf8'));
    return isObject(settings) ? settings : {};
  } catch {
    return {};
  }
}

async function write(file: string, settings: Record<string, unknown>): Promise<void> {
  await writeAtomically(file, `${JSON.stringify(settings)}\n`);
}

export function fileSprintSetting(home: string): SprintSetting {
  const file = join(home, SETTINGS_FILE);
  return {
    get: async () => {
      const settings = await settingsIn(file);
      if (!(KEY in settings)) return undefined;
      const stored = settings[KEY];
      if (isValidSprint(stored)) return { start: stored.start, end: stored.end };
      throw new UsageError(
        `Invalid sprint in ${file}: ${JSON.stringify(stored)}. Fix the file or run fluxion sprint reset`,
      );
    },
    set: async (sprint) => write(file, { ...(await settingsIn(file)), [KEY]: sprint }),
    reset: async () => {
      const { [KEY]: removed, ...others } = await settingsIn(file);
      void removed;
      await write(file, others);
    },
  };
}
