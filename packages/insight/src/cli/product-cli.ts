import type { Command } from '@commander-js/extra-typings';
import type { CliIo } from './cli-io.ts';
import type { CommandFlag } from './command-flags.ts';
import type { MetricFamily } from './metric-family.ts';

export interface ProductCli {
  families: MetricFamily[];
  dashboardFlags: CommandFlag[];
  addCommands(program: Command, io: CliIo): void;
  errorText(error: Error): string | null;
}
