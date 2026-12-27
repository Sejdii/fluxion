import { parseWorkSchedule, type WorkSchedule } from '#src/domain/index.ts';
import type { FlaggedCommand } from '#src/cli/command-flags.ts';

const WORK_DAYS_HELP =
  'measure review times in working time on these days, e.g. mon-fri or mon,wed,fri (default with any work flag: mon-fri)';
const WORK_HOURS_HELP = 'working hours as HH:MM-HH:MM (default with any work flag: 09:00-17:00)';
const TIMEZONE_HELP = 'IANA time zone of the working hours (default with any work flag: this machine)';

export function addWorkScheduleFlags(command: FlaggedCommand): void {
  command.option('--work-days <days>', WORK_DAYS_HELP);
  command.option('--work-hours <hours>', WORK_HOURS_HELP);
  command.option('--timezone <zone>', TIMEZONE_HELP);
}

export function workScheduleOf(options: object): WorkSchedule | undefined {
  const { workDays, workHours, timezone } = options as Record<string, string | undefined>;
  if (workDays === undefined && workHours === undefined && timezone === undefined) return undefined;
  return parseWorkSchedule({ days: workDays, hours: workHours, timeZone: timezone });
}

export function scheduleLine(schedule: WorkSchedule | undefined): string {
  if (!schedule) return '';
  return `working time: ${schedule.days.join(',')} ${schedule.start}-${schedule.end} ${schedule.timeZone}\n`;
}
