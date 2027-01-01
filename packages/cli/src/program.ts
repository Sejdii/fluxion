import { Command, CommanderError } from '@commander-js/extra-typings';
import { DataError, UsageError, type SprintUseCases } from '@fluxion/insight';
import {
  addFlags,
  addMetricFamily,
  addOutsideWorkHoursFlag,
  addWorkScheduleFlags,
  familiesHelp,
  givenFlags,
  withRepos,
  workScheduleOf,
  type CliIo,
  type ProductCli,
} from '@fluxion/insight/cli';
import type { HistoryExportUseCases, PullRequestMetricUseCases, StartingChoices } from '@fluxion/pull-requests';
import { pullRequestsCli, type CacheUseCases } from '@fluxion/pull-requests/cli';
import type { GitHistoryMetricUseCases } from '@fluxion/git-history';
import { gitHistoryCli } from '@fluxion/git-history/cli';
import type { AgentListUseCases } from '@fluxion/people';
import { addPort, type DefaultPortUseCases } from '#src/port-command.ts';
import { addSprint } from '#src/sprint-command.ts';
import { addAgentList } from '#src/agent-command.ts';
import { errorText } from '#src/error-text.ts';

export type { CliIo } from '@fluxion/insight/cli';

export interface ServeRequest extends StartingChoices {
  port?: number;
  open: boolean;
}

export type RunServe = (request: ServeRequest) => Promise<string>;

export interface CliDependencies {
  metrics: { pr: PullRequestMetricUseCases; git: GitHistoryMetricUseCases };
  localCache: CacheUseCases;
  history: HistoryExportUseCases;
  dashboardPort: DefaultPortUseCases;
  sprint: SprintUseCases;
  agents: AgentListUseCases;
  serve: RunServe;
}

const MAX_PORT = 65535;
export const EXIT_OK = 0;
export const EXIT_USAGE = 1;
export const EXIT_DATA = 2;

function parsePort(text: string): number {
  const port = Number(text);
  if (!/^\d+$/.test(text) || port > MAX_PORT)
    throw new UsageError(`Invalid port "${text}". Use a number from 0 to ${MAX_PORT}`);
  return port;
}

function addDashboard(program: Command, run: RunServe, io: CliIo, products: readonly ProductCli[]): void {
  const flags = products.flatMap((product) => product.dashboardFlags);
  const dashboard = program
    .option(
      '--port <n>',
      'port for the dashboard, 0 for any free port this time (default: the default port, see fluxion port default)',
    )
    .option('--no-open', 'do not open the browser')
    .option(
      '--repos <paths...>',
      'repositories to show, as comma-separated relative paths (default: this repository, or all found below)',
    );
  addWorkScheduleFlags(dashboard);
  addOutsideWorkHoursFlag(dashboard);
  addFlags(dashboard, flags);
  dashboard.action(async (options) => {
    const workSchedule = workScheduleOf(options);
    const request = {
      open: options.open,
      ...(options.port === undefined ? {} : { port: parsePort(options.port) }),
      ...(workSchedule ? { workSchedule } : {}),
      ...givenFlags(flags, options),
    };
    const url = await run(withRepos(request, options.repos));
    io.stdout(`Fluxion dashboard: ${url}\n`);
  });
}

function productsOf({ metrics, localCache, history }: CliDependencies): ProductCli[] {
  return [pullRequestsCli({ metrics: metrics.pr, localCache, history }), gitHistoryCli(metrics.git)];
}

function buildProgram(dependencies: CliDependencies, products: readonly ProductCli[], io: CliIo): Command {
  const families = products.flatMap((product) => product.families);
  const program = new Command('fluxion')
    .description('Trends in how pull requests move through review')
    .configureOutput({ writeOut: io.stdout, writeErr: io.stderr })
    .exitOverride()
    .enablePositionalOptions()
    .addHelpText('after', familiesHelp(families));
  addDashboard(program, dependencies.serve, io, products);
  families.forEach((family) => addMetricFamily(program, family, io));
  products.forEach((product) => product.addCommands(program, io));
  addPort(program, dependencies.dashboardPort, io);
  addSprint(program, dependencies.sprint, io);
  addAgentList(program, dependencies.agents, io);
  return program;
}

function exitCodeOf(error: unknown, products: readonly ProductCli[], io: CliIo): number {
  if (error instanceof CommanderError) return error.exitCode === 0 ? EXIT_OK : EXIT_USAGE;
  if (!(error instanceof UsageError || error instanceof DataError)) throw error;
  io.stderr(`error: ${errorText(error, products)}\n`);
  return error instanceof UsageError ? EXIT_USAGE : EXIT_DATA;
}

export async function runCli(args: string[], dependencies: CliDependencies, io: CliIo): Promise<number> {
  const products = productsOf(dependencies);
  try {
    await buildProgram(dependencies, products, io).parseAsync(args, { from: 'user' });
    return EXIT_OK;
  } catch (error) {
    return exitCodeOf(error, products, io);
  }
}
