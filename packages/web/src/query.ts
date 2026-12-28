import type { Period } from '@fluxion/insight';
import { settingsKey, settingsParams, type DashboardSettings } from '#src/dashboard-settings.ts';

export type { Period };

export interface Range {
  since: string;
  until: string;
}

export interface AgentChoices {
  onlyAuthor?: Readonly<Record<string, boolean>>;
  includeAgents?: boolean;
}

export interface Query extends Range, DashboardSettings, AgentChoices {
  repos: string[];
  period: Period;
  fitPeriod?: boolean;
}

export interface GroupQuery extends Omit<Query, 'onlyAuthor'> {
  onlyAuthor?: boolean;
}

interface AskedGroup {
  id: string;
  includeAgents: boolean;
}

export function groupQueryOf(query: Query, { id, includeAgents }: AskedGroup): GroupQuery {
  return {
    ...query,
    onlyAuthor: query.onlyAuthor?.[id] === true,
    includeAgents: includeAgents && query.includeAgents === true,
  };
}

const SENT_AGENT_CHOICES = ['onlyAuthor', 'includeAgents'] as const;

export function agentChoicesOf({ onlyAuthor = {}, includeAgents = false }: AgentChoices): Required<AgentChoices> {
  return { onlyAuthor, includeAgents };
}

function sentChoicesOf(query: GroupQuery) {
  return SENT_AGENT_CHOICES.filter((name) => query[name]);
}

const DEFAULT_MONTHS = 12;
const DATE_LENGTH = 10;

function isoDate(date: Date): string {
  return date.toISOString().slice(0, DATE_LENGTH);
}

export function defaultQuery(repos: string[], today: Date): Omit<Query, 'onlyAuthor'> {
  const since = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (DEFAULT_MONTHS - 1), 1));
  return { repos, since: isoDate(since), until: isoDate(today), period: 'monthly' };
}

export function countQueryString(query: GroupQuery): string {
  return new URLSearchParams({
    repos: query.repos.join(','),
    since: query.since,
    until: query.until,
    ...settingsParams({ workSchedule: query.workSchedule }),
  }).toString();
}

export function queryKey(query: GroupQuery): string {
  const repos = [...query.repos].sort().join(',');
  const fit = query.fitPeriod ? ['fit'] : [];
  return [repos, query.since, query.until, query.period, settingsKey(query), ...sentChoicesOf(query), ...fit].join('|');
}

export function selectionKey(query: Query): string {
  return queryKey({ ...withoutFit(query), period: 'monthly', onlyAuthor: false, includeAgents: false });
}

export function queryString(query: GroupQuery, refresh: boolean): string {
  const params = new URLSearchParams({
    repos: query.repos.join(','),
    since: query.since,
    until: query.until,
    period: query.period,
    ...settingsParams(query),
  });
  sentChoicesOf(query).forEach((name) => params.set(name, 'true'));
  if (query.fitPeriod) params.set('fitPeriod', 'true');
  if (refresh) params.set('refresh', 'true');
  return params.toString();
}

export function isDayPeriodAllowed(range: Range, maxMonths: number): boolean {
  const start = new Date(`${range.since}T00:00:00Z`);
  const limit = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + maxMonths, start.getUTCDate()));
  return isoDate(limit) > range.until;
}

export function applyChoice(query: Query, maxMonths: number, today: Date): Query {
  if (query.period === 'yearly') return { ...query, ...snapToYears(query, today) };
  return query.period === 'daily' && !isDayPeriodAllowed(query, maxMonths) ? { ...query, period: 'weekly' } : query;
}

const EARLIEST_SUPPORTED_YEAR = 2008;
const YEAR_PREFIX_LENGTH = 4;

export function yearChoices(today: Date): number[] {
  return Array.from(
    { length: today.getUTCFullYear() - EARLIEST_SUPPORTED_YEAR + 1 },
    (_, index) => EARLIEST_SUPPORTED_YEAR + index,
  );
}

export function yearRange(fromYear: number, toYear: number, today: Date): Range {
  const until = toYear >= today.getUTCFullYear() ? isoDate(today) : `${toYear}-12-31`;
  return { since: `${fromYear}-01-01`, until };
}

function yearOf(date: string): number {
  return Number(date.slice(0, YEAR_PREFIX_LENGTH));
}

export function yearsOf(range: Range): { from: number; to: number } {
  return { from: yearOf(range.since), to: yearOf(range.until) };
}

export function snapToYears(range: Range, today: Date): Range {
  const { from, to } = yearsOf(range);
  return yearRange(from, to, today);
}

export function withoutFit(query: Query): Query {
  const asked = { ...query };
  delete asked.fitPeriod;
  return asked;
}
