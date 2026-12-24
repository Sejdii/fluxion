import type { Period } from '@fluxion/core';
import { settingsKey, settingsParams, type DashboardSettings } from './dashboard-settings.js';

export type { Period };

export interface Range {
  since: string;
  until: string;
}

export interface Query extends Range, DashboardSettings {
  repos: string[];
  period: Period;
  onlyAuthor?: boolean;
  gitOnlyAuthor?: boolean;
  includeAgents?: boolean;
}

const DEFAULT_MONTHS = 12;
const DATE_LENGTH = 10;

function isoDate(date: Date): string {
  return date.toISOString().slice(0, DATE_LENGTH);
}

export function defaultQuery(repos: string[], today: Date): Query {
  const since = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (DEFAULT_MONTHS - 1), 1));
  return { repos, since: isoDate(since), until: isoDate(today), period: 'monthly' };
}

export function countQueryString(query: Query): string {
  return new URLSearchParams({
    repos: query.repos.join(','),
    since: query.since,
    until: query.until,
    ...settingsParams({ workSchedule: query.workSchedule }),
  }).toString();
}

export function queryKey(query: Query): string {
  const repos = [...query.repos].sort().join(',');
  const key = [repos, query.since, query.until, query.period, settingsKey(query)];
  if (query.onlyAuthor) key.push('onlyAuthor');
  if (query.includeAgents) key.push('includeAgents');
  return key.join('|');
}

export function selectionKey(query: Query): string {
  return queryKey({ ...query, period: 'monthly', onlyAuthor: false, includeAgents: false });
}

export function queryString(query: Query, refresh: boolean): string {
  const params = new URLSearchParams({
    repos: query.repos.join(','),
    since: query.since,
    until: query.until,
    period: query.period,
    ...settingsParams(query),
  });
  if (query.onlyAuthor) params.set('onlyAuthor', 'true');
  if (query.includeAgents) params.set('includeAgents', 'true');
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
