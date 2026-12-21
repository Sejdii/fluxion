import type { Command } from '@commander-js/extra-typings';
import { parseWorkSchedule, type ShownSprint } from '@fluxion/core';
import type { CliIo } from './cli-io.js';

export interface SprintRunners {
  showSprint: (timeZone?: string) => Promise<ShownSprint | undefined>;
  setSprint: (start: string, end: string, timeZone?: string) => Promise<ShownSprint>;
  resetSprint: () => Promise<void>;
}

function spanOf({ sprint, current, days }: ShownSprint): string {
  return (
    `Sprint: ${sprint.start} to ${sprint.end}, repeating every ${days} days\n` +
    `Current sprint: ${current.since} to ${current.until}\n`
  );
}

const TIMEZONE_HELP = 'IANA time zone that decides which sprint is current (default: UTC)';

function zoneOf(timezone: string | undefined): string | undefined {
  return timezone === undefined ? undefined : parseWorkSchedule({ timeZone: timezone }).timeZone;
}

export function addSprint(program: Command, runners: SprintRunners, io: CliIo): void {
  const sprint = program
    .command('sprint')
    .description(
      'Show the sprint, or set it from the first and last day of any one sprint. Sprints repeat back to back before and after it, so any metric can be queried with the sprint period',
    )
    .option('--timezone <zone>', TIMEZONE_HELP)
    .action(async (options) => {
      const shown = await runners.showSprint(zoneOf(options.timezone));
      io.stdout(shown ? spanOf(shown) : 'No sprint is set. Run fluxion sprint set <start> <end>\n');
    });
  sprint
    .command('set')
    .description(
      'Set the sprint from the first and last day of any one sprint, past, current or future. The length is rounded up to whole weeks',
    )
    .argument('<start>', 'first day of the sprint, YYYY-MM-DD')
    .argument('<end>', 'last day of the sprint, YYYY-MM-DD')
    .option('--timezone <zone>', TIMEZONE_HELP)
    .action(async (start, end, options) =>
      io.stdout(`Sprint is now set.\n${spanOf(await runners.setSprint(start, end, zoneOf(options.timezone)))}`),
    );
  sprint
    .command('reset')
    .description('Remove the sprint')
    .action(async () => {
      await runners.resetSprint();
      io.stdout('Sprint is removed.\n');
    });
}
