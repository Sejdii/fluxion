import type { GroupResult, RequestedWorkSchedule, Weekday, WorkSchedule } from '@fluxion/insight';

export type ScheduleChoice = RequestedWorkSchedule | undefined;

export interface DashboardSettings {
  workSchedule?: ScheduleChoice;
}

export const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function defaultSchedule(): WorkSchedule {
  return {
    days: WEEKDAYS.slice(0, 5),
    start: '09:00',
    end: '17:00',
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isTime(value: unknown): value is string {
  return typeof value === 'string' && TIME.test(value);
}

export function areHours(start: unknown, end: unknown): boolean {
  return isTime(start) && isTime(end) && start < end;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isDate(value: unknown): boolean {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function withHoliday(schedule: WorkSchedule, date: string): WorkSchedule {
  if (!isDate(date)) return schedule;
  return { ...schedule, holidays: [...new Set([...(schedule.holidays ?? []), date])].sort() };
}

export function withoutHoliday(schedule: WorkSchedule, date: string): WorkSchedule {
  const { holidays = [], ...rest } = schedule;
  const kept = holidays.filter((each) => each !== date);
  return kept.length === 0 ? rest : { ...rest, holidays: kept };
}

export function withOutsideHours(schedule: WorkSchedule, outside: boolean): WorkSchedule {
  const changed: WorkSchedule = { ...schedule, outsideHours: true };
  if (!outside) delete changed.outsideHours;
  return changed;
}

export function countryOf(holidayCountry: string): string {
  return holidayCountry.split('-')[0] as string;
}

export function withHolidayCountry(schedule: WorkSchedule, code: string): WorkSchedule {
  const changed: WorkSchedule = { ...schedule, holidayCountry: code };
  if (code === '') delete changed.holidayCountry;
  return changed;
}

function areHolidays(value: unknown): value is string[] | undefined {
  return value === undefined || (Array.isArray(value) && value.every(isDate));
}

function isHolidayCountry(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === 'string' && value !== '');
}

function isOutsideHoursFlag(value: unknown): value is true | undefined {
  return value === undefined || value === true;
}

function areWorkDays(value: unknown): value is Weekday[] {
  return Array.isArray(value) && value.length > 0 && value.every((day) => WEEKDAYS.includes(day as Weekday));
}

function isSchedule(value: unknown): value is WorkSchedule {
  if (typeof value !== 'object' || value === null) return false;
  const { days, start, end, timeZone, holidays, holidayCountry, outsideHours } = value as Record<string, unknown>;
  const validZone = typeof timeZone === 'string' && timeZone !== '';
  const validHolidays = areHolidays(holidays) && isHolidayCountry(holidayCountry);
  return areWorkDays(days) && areHours(start, end) && validZone && validHolidays && isOutsideHoursFlag(outsideHours);
}

const STORAGE_KEY = 'fluxion.workSchedule';

export function shownSettings(settings: DashboardSettings): { workSchedule: RequestedWorkSchedule } {
  return { workSchedule: settings.workSchedule ?? 'off' };
}

export function scheduleProblem({ days, start, end }: WorkSchedule): string | null {
  if (days.length === 0) return 'Choose at least one work day.';
  return areHours(start, end) ? null : 'The start must be before the end.';
}

export function settingsKey({ workSchedule }: DashboardSettings): string {
  if (workSchedule === undefined) return 'server';
  if (workSchedule === 'off') return 'off';
  const { days, start, end, timeZone, holidays = [], holidayCountry = '' } = workSchedule;
  const countedTime = workSchedule.outsideHours ? 'outside' : 'during';
  return [countedTime, days.join(','), start, end, timeZone, holidayCountry, ...holidays].join(' ');
}

export function settingsParams({ workSchedule }: DashboardSettings): Record<string, string> {
  if (workSchedule === undefined) return {};
  return workSchedule === 'off'
    ? { workSchedule: 'off' }
    : {
        workDays: workSchedule.days.join(','),
        workHours: `${workSchedule.start}-${workSchedule.end}`,
        timezone: workSchedule.timeZone,
        ...(workSchedule.outsideHours ? { outsideWorkHours: 'true' } : {}),
        ...(workSchedule.holidays ? { holidays: workSchedule.holidays.join(',') } : {}),
        ...(workSchedule.holidayCountry ? { holidayCountry: workSchedule.holidayCountry } : {}),
      };
}

export function withServerSettings<Settings extends DashboardSettings>(
  settings: Settings,
  dashboard: Pick<GroupResult, 'workSchedule'>,
): Settings {
  return settings.workSchedule === undefined
    ? { ...settings, workSchedule: dashboard.workSchedule ?? 'off' }
    : settings;
}

export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

function fromStored(value: unknown): ScheduleChoice {
  if (value === null) return 'off';
  return isSchedule(value) ? value : undefined;
}

function toStored(choice: RequestedWorkSchedule): WorkSchedule | null {
  return choice === 'off' ? null : choice;
}

function readStored(storage: SettingsStorage | undefined): ScheduleChoice {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    if (text === null || text === undefined) return undefined;
    return fromStored(JSON.parse(text));
  } catch {
    return undefined;
  }
}

export function loadSettings(storage: SettingsStorage | undefined): DashboardSettings {
  const workSchedule = readStored(storage);
  return workSchedule === undefined ? {} : { workSchedule };
}

export function rememberSettings(storage: SettingsStorage | undefined, { workSchedule }: DashboardSettings): void {
  if (workSchedule === undefined) return;
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(toStored(workSchedule)));
  } catch {
    return;
  }
}
