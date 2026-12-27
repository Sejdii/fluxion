import type { Command } from '@commander-js/extra-typings';
import type { CliIo } from './cli-io.js';
import type { CommandFlag } from './command-flags.js';
import type { MetricFamily } from './metric-family.js';

export interface ProductCli {
  families: MetricFamily[];
  dashboardFlags: CommandFlag[];
  addCommands(program: Command, io: CliIo): void;
  errorText(error: Error): string | null;
}
