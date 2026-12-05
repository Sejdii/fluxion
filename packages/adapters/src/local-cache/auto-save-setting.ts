import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AutoSaveSetting } from '@fluxion/core';
import { isObject } from '../activity-records.js';
import { writeAtomically } from '../write-atomically.js';

const SETTINGS_FILE = 'settings.json';

async function settingsIn(file: string): Promise<Record<string, unknown>> {
  try {
    const settings: unknown = JSON.parse(await readFile(file, 'utf8'));
    return isObject(settings) ? settings : {};
  } catch {
    return {};
  }
}

export function fileAutoSaveSetting(home: string): AutoSaveSetting {
  const file = join(home, SETTINGS_FILE);
  return {
    isOn: async () => (await settingsIn(file))['autoSave'] === true,
    turn: async (on) => writeAtomically(file, `${JSON.stringify({ ...(await settingsIn(file)), autoSave: on })}\n`),
  };
}
