import type { ComparisonMode, Dashboard, Weekday, WorkSchedule } from '@fluxion/core';

export type ScheduleChoice = WorkSchedule | null | undefined;

export interface DashboardSettings {
  workSchedule?: ScheduleChoice;
  compare?: ComparisonMode | undefined;
  largeLoadThreshold?: number | undefined;
}

export const COMPARISON_LABELS: Record<ComparisonMode, string> = { auto: 'Auto', always: 'Always', never: 'Never' };
export const COMPARISON_MODES = Object.keys(COMPARISON_LABELS) as ComparisonMode[];
export const DEFAULT_COMPARISON: ComparisonMode = 'auto';

export const DEFAULT_LARGE_LOAD_THRESHOLD = 500;

export const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function defaultSchedule(): WorkSchedule {
  return { days: WEEKDAYS.slice(0, 5), start: '09:00', end: '17:00', timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isTime(value: unknown): value is string {
  return typeof value === 'string' && TIME.test(value);
}

function isSchedule(value: unknown): value is WorkSchedule {
  if (typeof value !== 'object' || value === null) return false;
  const { days, start, end, timeZone } = value as Record<string, unknown>;
  const validDays = Array.isArray(days) && days.length > 0 && days.every((day) => WEEKDAYS.includes(day as Weekday));
  return validDays && isTime(start) && isTime(end) && start < end && typeof timeZone === 'string' && timeZone !== '';
}

interface Setting<Value> {
  shownWhenUnchosen: Value;
  isValid(value: unknown): boolean;
  key(chosen: Value | undefined): string;
  params(chosen: Value): Record<string, string>;
  storageKey: string;
  serialize(chosen: Value): string;
  deserialize(text: string): unknown;
  fromServer?(dashboard: Dashboard): Value;
}

type Chosen<Name extends keyof DashboardSettings> = Exclude<DashboardSettings[Name], undefined>;

const workSchedule: Setting<WorkSchedule | null> = {
  shownWhenUnchosen: null,
  isValid: (value) => value === null || isSchedule(value),
  key: (chosen) => (chosen === undefined ? 'server' : chosen === null ? 'off' : [chosen.days.join(','), chosen.start, chosen.end, chosen.timeZone].join(' ')),
  params: (chosen): Record<string, string> => (chosen === null ? { workSchedule: 'off' } : { workDays: chosen.days.join(','), workHours: `${chosen.start}-${chosen.end}`, timezone: chosen.timeZone }),
  storageKey: 'fluxion.workSchedule',
  serialize: (chosen) => JSON.stringify(chosen),
  deserialize: (text) => JSON.parse(text),
  fromServer: (dashboard) => dashboard.workSchedule ?? null,
};

const compare: Setting<ComparisonMode> = {
  shownWhenUnchosen: DEFAULT_COMPARISON,
  isValid: (value) => COMPARISON_MODES.includes(value as ComparisonMode),
  key: (chosen = DEFAULT_COMPARISON) => chosen,
  params: (chosen) => ({ compare: chosen }),
  storageKey: 'fluxion.compare',
  serialize: (chosen) => chosen,
  deserialize: (text) => text,
};

const largeLoadThreshold: Setting<number> = {
  shownWhenUnchosen: DEFAULT_LARGE_LOAD_THRESHOLD,
  isValid: (value) => Number.isSafeInteger(value) && (value as number) >= 1,
  key: (chosen = DEFAULT_LARGE_LOAD_THRESHOLD) => String(chosen),
  params: (chosen) => ({ largeLoadThreshold: String(chosen) }),
  storageKey: 'fluxion.largeLoadThreshold',
  serialize: (chosen) => String(chosen),
  deserialize: (text) => Number(text),
};

const SETTINGS: { [Name in keyof Required<DashboardSettings>]: Setting<Chosen<Name>> } = { workSchedule, compare, largeLoadThreshold };

function eachSetting<Result>(visit: (setting: Setting<unknown>, name: keyof DashboardSettings) => Result): Result[] {
  return (Object.keys(SETTINGS) as (keyof DashboardSettings)[]).map((name) => visit(SETTINGS[name] as Setting<unknown>, name));
}

export function shownSettings(settings: DashboardSettings): { [Name in keyof Required<DashboardSettings>]: Chosen<Name> } {
  return Object.fromEntries(eachSetting((setting, name) => [name, settings[name] === undefined ? setting.shownWhenUnchosen : settings[name]])) as ReturnType<typeof shownSettings>;
}

export function areSettingsValid(settings: DashboardSettings): boolean {
  return eachSetting((setting, name) => settings[name] === undefined || setting.isValid(settings[name])).every(Boolean);
}

export function settingsKey(settings: DashboardSettings): string {
  return eachSetting((setting, name) => setting.key(settings[name])).join('|');
}

export function settingsParams(settings: DashboardSettings): Record<string, string> {
  return Object.assign({}, ...eachSetting((setting, name) => (settings[name] === undefined ? {} : setting.params(settings[name]))));
}

export function withServerSettings<Settings extends DashboardSettings>(settings: Settings, dashboard: Dashboard): Settings {
  const resolved = eachSetting((setting, name) => (settings[name] === undefined && setting.fromServer ? { [name]: setting.fromServer(dashboard) } : {}));
  return Object.assign({}, settings, ...resolved);
}

export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

function readStored(setting: Setting<unknown>, storage: SettingsStorage | undefined): unknown {
  try {
    const text = storage?.getItem(setting.storageKey);
    if (text === null || text === undefined) return undefined;
    const value = setting.deserialize(text);
    return setting.isValid(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function loadSettings(storage: SettingsStorage | undefined): DashboardSettings {
  const found = eachSetting((setting, name) => {
    const value = readStored(setting, storage);
    return value === undefined ? {} : { [name]: value };
  });
  return Object.assign({}, ...found);
}

export function rememberSettings(storage: SettingsStorage | undefined, settings: DashboardSettings): void {
  eachSetting((setting, name) => {
    if (settings[name] === undefined) return;
    try {
      storage?.setItem(setting.storageKey, setting.serialize(settings[name]));
    } catch {
      return;
    }
  });
}
