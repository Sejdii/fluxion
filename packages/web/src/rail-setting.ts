import type { SettingsStorage } from '#src/dashboard-settings.ts';

const STORAGE_KEY = 'fluxion.rail';
const HIDDEN = 'hidden';

export function isRailHidden(storage: SettingsStorage | undefined): boolean {
  try {
    return storage?.getItem(STORAGE_KEY) === HIDDEN;
  } catch {
    return false;
  }
}

export function rememberRail(storage: SettingsStorage | undefined, hidden: boolean): void {
  try {
    storage?.setItem(STORAGE_KEY, hidden ? HIDDEN : 'shown');
  } catch {
    return;
  }
}
