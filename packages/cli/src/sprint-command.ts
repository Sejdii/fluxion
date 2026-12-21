import type { Command } from '@commander-js/extra-typings';
import type { ShownSprint } from '@fluxion/core';
import type { CliIo } from './cli-io.js';

export interface SprintRunners {
  showSprint: () => Promise<ShownSprint | undefined>;
  setSprint: (start: string, end: string) => Promise<ShownSprint>;
  resetSprint: () => Promise<void>;
}

function describe({ sprint, current, days }: ShownSprint): string {
  return (
    `Sprint: ${sprint.start} to ${sprint.end}, repeating every ${days} days\n` +
    `Current sprint: ${current.since} to ${current.until}\n`
  );
}

export function addSprint(program: Command, runners: SprintRunners, io: CliIo): void {
  const sprint = program
    .command('sprint')
    .description(
      'Show the sprint, or set it from the first and last day of any one sprint. Sprints repeat back to back before and after it, so any metric can be queried with the sprint period',
    )
    .action(async () => {
      const shown = await runners.showSprint();
      io.stdout(shown ? describe(shown) : 'No sprint is set. Run fluxion sprint set <start> <end>\n');
    });
  sprint
    .command('set')
    .description(
      'Set the sprint from the first and last day of any one sprint, past, current or future. The length is rounded up to whole weeks',
    )
    .argument('<start>', 'first day of the sprint, YYYY-MM-DD')
    .argument('<end>', 'last day of the sprint, YYYY-MM-DD')
    .action(async (start, end) => io.stdout(`Sprint is now set.\n${describe(await runners.setSprint(start, end))}`));
  sprint
    .command('reset')
    .description('Remove the sprint')
    .action(async () => {
      await runners.resetSprint();
      io.stdout('Sprint is removed.\n');
    });
}
