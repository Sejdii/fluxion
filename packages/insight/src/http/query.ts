import type { Context } from 'hono';
import {
  checkOptionValue,
  parseWorkSchedule,
  UsageError,
  type DashboardQuery,
  type MetricOption,
  type MetricOptions,
  type RequestedWorkSchedule,
} from '#src/domain/index.ts';

type RangeQuery = Pick<DashboardQuery, 'since' | 'until' | 'repos' | 'workSchedule'>;

function splitRepos(value: string | undefined): string[] | undefined {
  const paths = (value ?? '')
    .split(',')
    .map((path) => path.trim())
    .filter((path) => path !== '');
  return paths.length === 0 ? undefined : paths;
}

function outsideHoursOf(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  if (value !== 'true' && value !== 'false')
    throw new UsageError(`Invalid outsideWorkHours "${value}". Use true or false`);
  return value === 'true';
}

function workScheduleOf(params: URLSearchParams): RequestedWorkSchedule | undefined {
  if (params.get('workSchedule') === 'off') return 'off';
  const given = (name: string) => params.get(name) || undefined;
  const input = {
    days: given('workDays'),
    hours: given('workHours'),
    timeZone: given('timezone'),
    holidays: given('holidays'),
    holidayCountry: given('holidayCountry'),
    outsideHours: outsideHoursOf(given('outsideWorkHours')),
  };
  if (Object.values(input).every((value) => value === undefined)) return undefined;
  return parseWorkSchedule(input);
}

function rangeQueryOf(params: URLSearchParams): RangeQuery {
  const query: RangeQuery = {};
  const workSchedule = workScheduleOf(params);
  const since = params.get('since');
  const until = params.get('until');
  const repos = splitRepos(params.get('repos') ?? undefined);
  if (workSchedule !== undefined) query.workSchedule = workSchedule;
  if (since) query.since = since;
  if (until) query.until = until;
  if (repos) query.repos = repos;
  return query;
}

function optionValue(params: URLSearchParams, { name, allowed }: MetricOption): string | true | undefined {
  const value = params.get(name) || undefined;
  if (allowed) return value;
  return value === 'true' ? true : undefined;
}

function optionsOf(params: URLSearchParams, declared: readonly MetricOption[]): MetricOptions {
  const given = declared.flatMap((option) => {
    const value = optionValue(params, option);
    if (value === undefined) return [];
    checkOptionValue(option, value);
    return [[option.name, value] as const];
  });
  return Object.fromEntries(given);
}

function dashboardQueryOf(params: URLSearchParams, declared: readonly MetricOption[]): DashboardQuery {
  const period = params.get('period');
  if (!period) throw new UsageError('Missing query parameter "period"');
  const query: DashboardQuery = { period, ...rangeQueryOf(params) };
  if (params.get('fitPeriod') === 'true') query.fitPeriod = true;
  const options = optionsOf(params, declared);
  if (Object.keys(options).length > 0) query.options = options;
  return query;
}

function paramsOf(context: Context): URLSearchParams {
  return new URL(context.req.url).searchParams;
}

export function rangeRequestOf(context: Context): RangeQuery {
  return rangeQueryOf(paramsOf(context));
}

export function groupsRequestOf(context: Context) {
  const params = paramsOf(context);
  const repos = splitRepos(params.get('repos') ?? undefined);
  return { refresh: params.get('refresh') === 'true', ...(repos ? { repos } : {}) };
}

export function dashboardRequestOf(context: Context, declared: readonly MetricOption[]) {
  const params = paramsOf(context);
  return { query: dashboardQueryOf(params, declared), refresh: params.get('refresh') === 'true' };
}
