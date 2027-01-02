import type { Command } from '@commander-js/extra-typings';
import type { DeclaredMetricOption, MetricOptions, MetricSummary, WorkSchedule } from '#src/domain/index.ts';
import type { CliIo } from '#src/cli/cli-io.ts';
import { addFlags, givenFlags, type CommandFlag } from '#src/cli/command-flags.ts';
import { flagSyntaxOf, usageHint } from '#src/cli/metric-options.ts';
import type { Query } from '#src/cli/query.ts';
import { withRepos } from '#src/cli/repository-paths.ts';
import { addOutsideWorkHoursFlag, addWorkScheduleFlags, workScheduleOf } from '#src/cli/work-schedule-flags.ts';

export interface FamilyRequest {
  family: string;
  metric: string;
  statistic: string;
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule;
  options?: MetricOptions;
  byRepository?: boolean;
  repos?: string[];
}

export interface Asked {
  query: Query;
  json: boolean;
}

export interface Answer {
  notes: string[];
  output: string;
}

export interface MetricFamily {
  name: string;
  metrics: MetricSummary[];
  options: DeclaredMetricOption[];
  dateNoun: string;
  flags: CommandFlag[];
  answer(request: FamilyRequest, asked: Asked): Promise<Answer>;
  addSubcommands?(family: Command, io: CliIo): void;
}

function familyHelp({ metrics, options }: MetricFamily): string {
  const lines = metrics.map(({ id, description, statistics }) => {
    const accepted = options.filter((option) => option.acceptedBy.includes(id));
    const hints = accepted.map(usageHint).join('');
    return `  ${id.padEnd(14)} ${description}${hints} (statistics: ${statistics.join(', ')})`;
  });
  return `\nMetrics:\n${lines.join('\n')}\n`;
}

export function familiesHelp(families: readonly MetricFamily[]): string {
  return families.map((family) => `\nFamily "${family.name}":${familyHelp(family)}`).join('');
}

function queryCommand(command: Command, family: MetricFamily) {
  const query = command
    .command('query <metric> <statistic> <period>', { isDefault: true, hidden: true })
    .option('--since <date>', `first ${family.dateNoun} date, YYYY-MM-DD (default depends on the period)`)
    .option('--json', 'print JSON instead of a table')
    .option(
      '--by-repository',
      'split each value into the part of every repository (counts, totals, sizes and daily rates only)',
    )
    .option('--until <date>', `last ${family.dateNoun} date, YYYY-MM-DD (default: today)`)
    .option(
      '--repos <paths...>',
      'repositories to pool, as comma-separated relative paths (default: this repository, or all found below)',
    );
  addWorkScheduleFlags(query);
  addOutsideWorkHoursFlag(query);
  addFlags(query, family.flags);
  family.options.forEach((option) => query.option(flagSyntaxOf(option), option.help));
  return query;
}

function chosenOptions({ options }: MetricFamily, parsed: MetricOptions): MetricOptions {
  const given = options.map(({ name }) => [name, parsed[name]] as const);
  return Object.fromEntries(given.filter(([, value]) => value !== undefined));
}

export function addMetricFamily(program: Command, family: MetricFamily, io: CliIo): void {
  const command = program
    .command(family.name)
    .description(`Metrics of the "${family.name}" family`)
    .addHelpText('after', familyHelp(family));
  queryCommand(command, family).action(async (metric, statistic, period, parsed) => {
    const options = chosenOptions(family, parsed as MetricOptions);
    const workSchedule = workScheduleOf(parsed);
    const request = {
      ...{ family: family.name, metric, statistic, period, since: parsed.since, until: parsed.until },
      ...(workSchedule ? { workSchedule } : {}),
      ...givenFlags(family.flags, parsed),
      ...(Object.keys(options).length > 0 ? { options } : {}),
      ...(parsed.byRepository ? { byRepository: true } : {}),
    };
    const asked = { query: { metric, statistic, period, ...options }, json: parsed.json === true };
    const { notes, output } = await family.answer(withRepos(request, parsed.repos), asked);
    notes.forEach((note) => io.stderr(`${note}\n`));
    io.stdout(output);
  });
  family.addSubcommands?.(command, io);
}
