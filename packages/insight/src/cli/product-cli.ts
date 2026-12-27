import type { Command } from '@commander-js/extra-typings';
import type { CliIo } from '#src/cli/cli-io.ts';
import type { CommandFlag } from '#src/cli/command-flags.ts';
import type { MetricFamily } from '#src/cli/metric-family.ts';

export interface ProductCli {
  families: MetricFamily[];
  dashboardFlags: CommandFlag[];
  addCommands(program: Command, io: CliIo): void;
  errorText(error: Error): string | null;
}
