import { parseWorkSchedule, type WorkSchedule } from '#src/domain/index.ts';
import type { FlaggedCommand } from '#src/cli/command-flags.ts';

const WORK_DAYS_HELP =
  'measure review times in working time on these days, e.g. mon-fri or mon,wed,fri (default with any work flag: mon-fri)';
const WORK_HOURS_HELP = 'working hours as HH:MM-HH:MM (default with any work flag: 09:00-17:00)';
const TIMEZONE_HELP = 'IANA time zone of the working hours (default with any work flag: this machine)';
const HOLIDAYS_HELP = 'own holidays as comma-separated YYYY-MM-DD dates, counted as non-working days';

export function addWorkScheduleFlags(command: FlaggedCommand): void {
  command.option('--work-days <days>', WORK_DAYS_HELP);
  command.option('--work-hours <hours>', WORK_HOURS_HELP);
  command.option('--timezone <zone>', TIMEZONE_HELP);
  command.option('--holidays <dates>', HOLIDAYS_HELP);
}

export function workScheduleOf(options: object): WorkSchedule | undefined {
  const { workDays, workHours, timezone, holidays } = options as Record<string, string | undefined>;
  if ([workDays, workHours, timezone, holidays].every((value) => value === undefined)) return undefined;
  return parseWorkSchedule({ days: workDays, hours: workHours, timeZone: timezone, holidays });
}

export function scheduleLine(schedule: WorkSchedule | undefined): string {
  if (!schedule) return '';
  const holidays = schedule.holidays ? ` holidays ${schedule.holidays.join(',')}` : '';
  return `working time: ${schedule.days.join(',')} ${schedule.start}-${schedule.end} ${schedule.timeZone}${holidays}\n`;
}
