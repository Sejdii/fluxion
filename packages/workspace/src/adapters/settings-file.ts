import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SettingsFile } from '@fluxion/insight/adapters';
import { writeAtomically } from '#src/adapters/write-atomically.ts';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readSettings(file: string): Promise<Record<string, unknown>> {
  try {
    const settings: unknown = JSON.parse(await readFile(file, 'utf8'));
    return isObject(settings) ? settings : {};
  } catch {
    return {};
  }
}

async function writeSettings(file: string, settings: Record<string, unknown>): Promise<void> {
  await writeAtomically(file, `${JSON.stringify(settings)}\n`);
}

async function changeSetting(file: string, key: string, value: unknown): Promise<void> {
  await writeSettings(file, { ...(await readSettings(file)), [key]: value });
}

async function removeSetting(file: string, key: string): Promise<void> {
  const { [key]: removed, ...others } = await readSettings(file);
  void removed;
  await writeSettings(file, others);
}

export function settingsFile(home: string): SettingsFile {
  const path = join(home, 'settings.json');
  return {
    path,
    read: () => readSettings(path),
    change: (key, value) => changeSetting(path, key, value),
    remove: (key) => removeSetting(path, key),
  };
}
