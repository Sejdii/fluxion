import { Command, CommanderError } from '@commander-js/extra-typings';
import {
  type HistoryExportUseCases,
  damagedEntriesWarning,
  type PullRequestMetricUseCases,
  type PullRequestMetricResult,
} from '@fluxion/pull-requests';
import type { AgentListUseCases } from '@fluxion/people';
import {
  DataError,
  UsageError,
  parseWorkSchedule,
  type SprintUseCases,
  type WorkSchedule,
  type MetricOption,
  type MetricOptions,
} from '@fluxion/insight';
import {
  listFamilies,
  listMetricOptions,
  listMetricsOf,
  optionsFrom,
  type CommandMetricResult,
  type FamilyQueries,
} from './metric-families.js';
import type { GitHistoryMetricUseCases } from '@fluxion/git-history';
import { formatExplanation, formatExplanationJson } from './format-explanation.js';
import { addCache, type CacheUseCases } from './cache-command.js';
import { addPort, type DefaultPortUseCases } from './port-command.js';
import { addSprint } from './sprint-command.js';
import { addAgentList } from './agent-command.js';
import { addMigration } from './migration-command.js';
import { repositoryPaths } from './repository-paths.js';
import type { CliIo } from './cli-io.js';
import { formatDistributionJson, formatDistributionTable, hasDistribution } from './format-distribution.js';
import { formatJson } from './format-json.js';
import {
  formatReviewTimeBySizeJson,
  formatReviewTimeBySizeTable,
  hasReviewTimeBySize,
} from './format-review-time-by-size.js';
import { chosenVariant, flagSyntaxOf, usageHint } from './metric-options.js';
import { errorText } from './error-text.js';
import type { Query } from './format-lines.js';
import { formatLinesTable, formatTable, hasLines, noRateNote } from './format-table.js';

export type { CliIo } from './cli-io.js';

export interface ServeRequest {
  port?: number;
  open: boolean;
  repos?: string[];
  workSchedule?: WorkSchedule;
  migration?: string;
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

const WORK_DAYS_HELP =
  'measure review times in working time on these days, e.g. mon-fri or mon,wed,fri (default with any work flag: mon-fri)';
const WORK_HOURS_HELP = 'working hours as HH:MM-HH:MM (default with any work flag: 09:00-17:00)';
const TIMEZONE_HELP = 'IANA time zone of the working hours (default with any work flag: this machine)';
const MIGRATION_HELP = 'file declaring migrated repositories (default: migration.yaml in this folder, if present)';
const MAX_PORT = 65535;
export const EXIT_OK = 0;
export const EXIT_USAGE = 1;
export const EXIT_DATA = 2;

function familyHelp(family: string): string {
  const declared = listMetricOptions(family);
  const lines = listMetricsOf(family).map(({ id, description, statistics }) => {
    const accepted = declared.filter((option) => option.acceptedBy.includes(id));
    const hints = accepted.map(usageHint).join('');
    return `  ${id.padEnd(14)} ${description}${hints} (statistics: ${statistics.join(', ')})`;
  });
  return `\nMetrics:\n${lines.join('\n')}\n`;
}

function allMetricsHelp(): string {
  return listFamilies()
    .map((family) => `\nFamily "${family}":${familyHelp(family)}`)
    .join('');
}

function parsePullRequestNumber(text: string): number {
  if (!/^[1-9]\d*$/.test(text)) throw new UsageError(`Invalid pull request number "${text}"`);
  return Number(text);
}

function withRepos<T extends object>(request: T, repos: string[] | undefined): T & { repos?: string[] } {
  const paths = repositoryPaths(repos);
  return paths.length === 0 ? request : { ...request, repos: paths };
}

function singleRepository(repos: string[] | undefined): string[] | undefined {
  const paths = repositoryPaths(repos);
  if (paths.length > 1)
    throw new UsageError(`explain works on exactly one repository, got ${paths.length}: ${paths.join(', ')}`);
  return paths;
}

function parsePort(text: string): number {
  const port = Number(text);
  if (!/^\d+$/.test(text) || port > MAX_PORT)
    throw new UsageError(`Invalid port "${text}". Use a number from 0 to ${MAX_PORT}`);
  return port;
}

function workScheduleOf(options: {
  workDays?: string | undefined;
  workHours?: string | undefined;
  timezone?: string | undefined;
}): WorkSchedule | undefined {
  const { workDays, workHours, timezone } = options;
  if (workDays === undefined && workHours === undefined && timezone === undefined) return undefined;
  return parseWorkSchedule({ days: workDays, hours: workHours, timeZone: timezone });
}

function migrationOf({ migration }: { migration?: string | undefined }): { migration?: string } {
  return migration === undefined ? {} : { migration };
}

function addDashboard(program: Command, run: RunServe, io: CliIo): void {
  program
    .option(
      '--port <n>',
      'port for the dashboard, 0 for any free port this time (default: the default port, see fluxion port default)',
    )
    .option('--no-open', 'do not open the browser')
    .option(
      '--repos <paths...>',
      'repositories to show, as comma-separated relative paths (default: this repository, or all found below)',
    )
    .option('--work-days <days>', WORK_DAYS_HELP)
    .option('--work-hours <hours>', WORK_HOURS_HELP)
    .option('--timezone <zone>', TIMEZONE_HELP)
    .option('--migration <path>', MIGRATION_HELP)
    .action(async (options) => {
      const workSchedule = workScheduleOf(options);
      const request = {
        open: options.open,
        ...(options.port === undefined ? {} : { port: parsePort(options.port) }),
        ...(workSchedule ? { workSchedule } : {}),
        ...migrationOf(options),
      };
      const url = await run(withRepos(request, options.repos));
      io.stdout(`Fluxion dashboard: ${url}\n`);
    });
}

function addExplain(family: Command, metrics: Pick<PullRequestMetricUseCases, 'explain'>, io: CliIo): void {
  family
    .command('explain')
    .description('Print every metric value of one pull request with the facts behind it')
    .argument('<number>', 'pull request number')
    .option('--json', 'print JSON instead of text')
    .option('--repos <paths...>', 'the one repository to use, as a relative path')
    .option('--work-days <days>', WORK_DAYS_HELP)
    .option('--work-hours <hours>', WORK_HOURS_HELP)
    .option('--timezone <zone>', TIMEZONE_HELP)
    .action(async (number, options) => {
      const paths = singleRepository(options.repos);
      const workSchedule = workScheduleOf(options);
      const request = { number: parsePullRequestNumber(number), ...(workSchedule ? { workSchedule } : {}) };
      const explanation = await metrics.explain(withRepos(request, paths));
      io.stdout(options.json ? formatExplanationJson(explanation) : formatExplanation(explanation));
    });
}

interface Printed {
  result: CommandMetricResult;
  declared: readonly MetricOption[];
  json: boolean;
}

function formatResult(query: Query, { result, declared, json }: Printed): string {
  const variant = chosenVariant(declared, query);
  if (variant || hasLines(result)) {
    const shown = variant && !variant.isDefault ? variant.value : undefined;
    return json ? formatJson(query, result) : formatLinesTable(query, result, shown);
  }
  return json ? jsonOf(query, result) : tableOf(query, result);
}

function jsonOf(query: Query, result: PullRequestMetricResult): string {
  if (hasDistribution(result)) return formatDistributionJson(query, result);
  return hasReviewTimeBySize(result) ? formatReviewTimeBySizeJson(query, result) : formatJson(query, result);
}

function tableOf(query: Query, result: PullRequestMetricResult): string {
  if (hasDistribution(result)) return formatDistributionTable(result);
  return hasReviewTimeBySize(result) ? formatReviewTimeBySizeTable(result) : formatTable(query, result);
}

function familyQuery(family: string, command: Command) {
  const dated = family === 'git' ? 'commit' : 'merge';
  const query = command
    .command('query <metric> <statistic> <period>', { isDefault: true, hidden: true })
    .option('--since <date>', `first ${dated} date, YYYY-MM-DD (default depends on the period)`)
    .option('--json', 'print JSON instead of a table')
    .option('--until <date>', `last ${dated} date, YYYY-MM-DD (default: today)`)
    .option(
      '--repos <paths...>',
      'repositories to pool, as comma-separated relative paths (default: this repository, or all found below)',
    )
    .option('--work-days <days>', WORK_DAYS_HELP)
    .option('--work-hours <hours>', WORK_HOURS_HELP)
    .option('--timezone <zone>', TIMEZONE_HELP);
  if (family !== 'git') query.option('--migration <path>', MIGRATION_HELP);
  listMetricOptions(family).forEach((option) => query.option(flagSyntaxOf(option), option.help));
  return query;
}

type ParsedFlags = MetricOptions & { migration?: string };

function extrasOf(parsed: ParsedFlags, declared: readonly MetricOption[]) {
  const options = optionsFrom(declared, parsed);
  const chosen = Object.keys(options).length > 0 ? { options } : {};
  return { request: { ...migrationOf(parsed), ...chosen }, options };
}

function printNotes(family: string, result: CommandMetricResult, io: CliIo): void {
  result.shallowNotes?.forEach((note) => io.stderr(`note: ${note.text}\n`));
  const rateNote = family === 'git' ? noRateNote(result) : null;
  if (rateNote) io.stderr(`note: ${rateNote}\n`);
  result.damaged?.forEach((damaged) => io.stderr(`warning: ${damagedEntriesWarning(damaged)}\n`));
}

function addFamily(program: Command, family: string, metrics: CliDependencies['metrics'], io: CliIo): void {
  const queries: Record<string, FamilyQueries> = metrics;
  const command = program
    .command(family)
    .description(`Metrics of the "${family}" family`)
    .addHelpText('after', familyHelp(family));
  const declared = listMetricOptions(family);
  familyQuery(family, command).action(async (metric, statistic, period, options) => {
    const extras = extrasOf(options as ParsedFlags, declared);
    const workSchedule = workScheduleOf(options);
    const asked = { family, metric, statistic, period, since: options.since, until: options.until };
    const request = { ...asked, ...(workSchedule ? { workSchedule } : {}), ...extras.request };
    const result = await queries[family]!.query(withRepos(request, options.repos));
    printNotes(family, result, io);
    const query = { metric, statistic, period, ...extras.options };
    io.stdout(formatResult(query, { result, declared, json: options.json === true }));
  });
  if (family === 'pr') addExplain(command, metrics.pr, io);
}

function buildProgram(dependencies: CliDependencies, io: CliIo): Command {
  const program = new Command('fluxion')
    .description('Trends in how pull requests move through review')
    .configureOutput({ writeOut: io.stdout, writeErr: io.stderr })
    .exitOverride()
    .enablePositionalOptions()
    .addHelpText('after', allMetricsHelp());
  addDashboard(program, dependencies.serve, io);
  listFamilies().forEach((family) => addFamily(program, family, dependencies.metrics, io));
  addMigration(program, dependencies.history, io);
  addCache(program, dependencies.localCache, io);
  addPort(program, dependencies.dashboardPort, io);
  addSprint(program, dependencies.sprint, io);
  addAgentList(program, dependencies.agents, io);
  return program;
}

function exitCodeOf(error: unknown, io: CliIo): number {
  if (error instanceof CommanderError) return error.exitCode === 0 ? EXIT_OK : EXIT_USAGE;
  if (!(error instanceof UsageError || error instanceof DataError)) throw error;
  io.stderr(`error: ${errorText(error)}\n`);
  return error instanceof UsageError ? EXIT_USAGE : EXIT_DATA;
}

export async function runCli(args: string[], dependencies: CliDependencies, io: CliIo): Promise<number> {
  try {
    await buildProgram(dependencies, io).parseAsync(args, { from: 'user' });
    return EXIT_OK;
  } catch (error) {
    return exitCodeOf(error, io);
  }
}
