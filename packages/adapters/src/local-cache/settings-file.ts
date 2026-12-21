import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isObject } from '../activity-records.js';
import { writeAtomically } from '../write-atomically.js';

export function settingsFileIn(home: string): string {
  return join(home, 'settings.json');
}

export async function readSettings(file: string): Promise<Record<string, unknown>> {
  try {
    const settings: unknown = JSON.parse(await readFile(file, 'utf8'));
    return isObject(settings) ? settings : {};
  } catch {
    return {};
  }
}

export async function writeSettings(file: string, settings: Record<string, unknown>): Promise<void> {
  await writeAtomically(file, `${JSON.stringify(settings)}\n`);
}

export async function changeSetting(file: string, key: string, value: unknown): Promise<void> {
  await writeSettings(file, { ...(await readSettings(file)), [key]: value });
}

export async function removeSetting(file: string, key: string): Promise<void> {
  const { [key]: removed, ...others } = await readSettings(file);
  void removed;
  await writeSettings(file, others);
}
