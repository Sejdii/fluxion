import { parseWorkSchedule, type WorkSchedule } from '#src/domain/index.ts';
import type { FlaggedCommand } from '#src/cli/command-flags.ts';

const WORK_DAYS_HELP =
  'measure review times in working time on these days, e.g. mon-fri or mon,wed,fri (default with any work flag: mon-fri)';
const WORK_HOURS_HELP = 'working hours as HH:MM-HH:MM (default with any work flag: 09:00-17:00)';
const TIMEZONE_HELP = 'IANA time zone of the working hours (default with any work flag: this machine)';
const HOLIDAYS_HELP = 'own holidays as comma-separated YYYY-MM-DD dates, counted as non-working days';
const HOLIDAY_COUNTRY_HELP = 'skip the public holidays of a country or region, such as PL or DE-BY';
const OUTSIDE_WORK_HOURS_HELP = 'count review time outside the work schedule: before and after work, and on days off';

export function addWorkScheduleFlags(command: FlaggedCommand): void {
  command.option('--work-days <days>', WORK_DAYS_HELP);
  command.option('--work-hours <hours>', WORK_HOURS_HELP);
  command.option('--timezone <zone>', TIMEZONE_HELP);
  command.option('--holiday-country <code>', HOLIDAY_COUNTRY_HELP);
  command.option('--holidays <dates>', HOLIDAYS_HELP);
}

export function addOutsideWorkHoursFlag(command: FlaggedCommand): void {
  command.option('--outside-work-hours', OUTSIDE_WORK_HOURS_HELP);
}

export function workScheduleOf(options: object): WorkSchedule | undefined {
  const { workDays, workHours, timezone, holidays, holidayCountry } = options as Record<string, string | undefined>;
  const { outsideWorkHours: outsideHours } = options as { outsideWorkHours?: boolean };
  const input = { days: workDays, hours: workHours, timeZone: timezone, holidays, holidayCountry, outsideHours };
  if (Object.values(input).every((value) => value === undefined)) return undefined;
  return parseWorkSchedule(input);
}

export function scheduleLine(schedule: WorkSchedule | undefined): string {
  if (!schedule) return '';
  const country = schedule.holidayCountry ? ` public holidays ${schedule.holidayCountry}` : '';
  const holidays = schedule.holidays ? ` holidays ${schedule.holidays.join(',')}` : '';
  const label = schedule.outsideHours ? 'counting outside' : 'working time:';
  return `${label} ${schedule.days.join(',')} ${schedule.start}-${schedule.end} ${schedule.timeZone}${country}${holidays}\n`;
}
