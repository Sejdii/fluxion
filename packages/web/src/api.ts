import type {
  AgentEntry,
  Dashboard,
  DashboardProgress,
  GitDashboard,
  GroupAvailability,
  LocalCacheCoverage,
  LocalCacheStorage,
  LocalCacheSummary,
  RepositoryOption,
  ShownSprint,
} from '@fluxion/core';
import { countQueryString, queryString, type Query } from './query.js';

const GATEWAY_TIMEOUTS = [502, 504];
const HTTP_ACCEPTED = 202;
const JOB_POLL_MS = 500;
const MAX_FAILED_POLLS_IN_A_ROW = 3;
const LARGE_REPOSITORY_HINT = 'The repository is probably large and the request timed out. Try a shorter time range.';

function failure(response: Response): Error {
  return new Error(
    GATEWAY_TIMEOUTS.includes(response.status)
      ? `${LARGE_REPOSITORY_HINT} (HTTP ${response.status})`
      : `Request failed with HTTP ${response.status}`,
  );
}

async function bodyOf<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => undefined)) as T | { error: string } | undefined;
  if (body === undefined) throw failure(response);
  if (typeof body === 'object' && body !== null && 'error' in body) throw new Error(String(body.error));
  if (!response.ok) throw failure(response);
  return body as T;
}

export interface LoadOptions {
  signal?: AbortSignal;
  onProgress?(progress: DashboardProgress): void;
  pollMs?: number;
}

interface RunningJob {
  jobId: string;
  progress: DashboardProgress | null;
}

function pause(milliseconds: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isTransient(response: Response): boolean {
  return (
    GATEWAY_TIMEOUTS.includes(response.status) && !response.headers.get('content-type')?.includes('application/json')
  );
}

async function poll(jobUrl: string, signal: AbortSignal | undefined, pollMs: number): Promise<Response> {
  for (let failures = 1; ; failures += 1) {
    await pause(pollMs, signal);
    const isLastAttempt = failures === MAX_FAILED_POLLS_IN_A_ROW;
    try {
      const response = await fetch(jobUrl, signal ? { signal } : {});
      if (isLastAttempt || !isTransient(response)) return response;
    } catch (error) {
      if (isLastAttempt || signal?.aborted) throw error;
    }
  }
}

async function runJob<T>(jobsPath: string, query: string, options: LoadOptions): Promise<T> {
  const { signal, onProgress, pollMs = JOB_POLL_MS } = options;
  let response = await fetch(`${jobsPath}?${query}`, { method: 'POST', ...(signal ? { signal } : {}) });
  while (response.status === HTTP_ACCEPTED) {
    const job = await bodyOf<RunningJob>(response);
    if (job.progress) onProgress?.(job.progress);
    response = await poll(`${jobsPath}/${job.jobId}`, signal, pollMs);
  }
  return bodyOf<T>(response);
}

export function fetchDashboard(query: Query, refresh: boolean, options: LoadOptions = {}): Promise<Dashboard> {
  return runJob<Dashboard>('/api/pr/jobs', queryString(query, refresh), options);
}

export function fetchGitDashboard(query: Query, options: LoadOptions = {}): Promise<GitDashboard> {
  return runJob<GitDashboard>('/api/git/jobs', queryString(query, false), options);
}

export function saveRange(query: Query, options: LoadOptions = {}): Promise<LocalCacheCoverage> {
  return runJob<LocalCacheCoverage>('/api/local-cache/jobs', queryString(query, false), options);
}

export async function fetchLocalCacheSummary(): Promise<LocalCacheSummary> {
  return bodyOf<LocalCacheSummary>(await fetch('/api/local-cache'));
}

export async function fetchLocalCacheStorage(): Promise<LocalCacheStorage> {
  return bodyOf<LocalCacheStorage>(await fetch('/api/local-cache/storage'));
}

export async function deleteLocalCacheRepository(name: string): Promise<LocalCacheStorage> {
  const response = await fetch(`/api/local-cache/repositories?name=${encodeURIComponent(name)}`, { method: 'DELETE' });
  return bodyOf<LocalCacheStorage>(response);
}

export async function deleteLocalCache(): Promise<LocalCacheStorage> {
  return bodyOf<LocalCacheStorage>(await fetch('/api/local-cache', { method: 'DELETE' }));
}

export async function turnAutoSave(on: boolean): Promise<LocalCacheSummary> {
  const response = await fetch('/api/local-cache/auto-save', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ on }),
  });
  return bodyOf<LocalCacheSummary>(response);
}

export async function fetchPullRequestCount(query: Query): Promise<number> {
  return (await bodyOf<{ count: number }>(await fetch(`/api/pr/count?${countQueryString(query)}`))).count;
}

export async function fetchServerTimeZone(): Promise<string | null> {
  return (await bodyOf<{ timeZone: string | null }>(await fetch('/api/calendar'))).timeZone;
}

export async function fetchRepositories(): Promise<RepositoryOption[]> {
  return (await bodyOf<{ repositories: RepositoryOption[] }>(await fetch('/api/repositories'))).repositories;
}

export async function fetchGroups(repos: string[], refresh: boolean): Promise<GroupAvailability[]> {
  const params = new URLSearchParams({ repos: repos.join(',') });
  if (refresh) params.set('refresh', 'true');
  return (await bodyOf<{ groups: GroupAvailability[] }>(await fetch(`/api/groups?${params}`))).groups;
}

function sprintPath(timeZone: string | undefined): string {
  return timeZone ? `/api/sprint?${new URLSearchParams({ timezone: timeZone })}` : '/api/sprint';
}

export async function fetchSprint(timeZone?: string): Promise<ShownSprint | null> {
  return (await bodyOf<{ sprint: ShownSprint | null }>(await fetch(sprintPath(timeZone)))).sprint;
}

export async function saveSprint(start: string, end: string, timeZone?: string): Promise<ShownSprint> {
  const response = await fetch(sprintPath(timeZone), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ start, end }),
  });
  return (await bodyOf<{ sprint: ShownSprint }>(response)).sprint;
}

async function agentsFrom(response: Response): Promise<AgentEntry[]> {
  return (await bodyOf<{ agents: AgentEntry[] }>(response)).agents;
}

export async function fetchAgents(): Promise<AgentEntry[]> {
  return agentsFrom(await fetch('/api/agents'));
}

export async function addAgent(entry: string): Promise<AgentEntry[]> {
  const response = await fetch('/api/agents/entries', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ entry }),
  });
  return agentsFrom(response);
}

export async function removeAgent(entry: string): Promise<AgentEntry[]> {
  return agentsFrom(await fetch(`/api/agents/entries?name=${encodeURIComponent(entry)}`, { method: 'DELETE' }));
}

export async function resetAgents(): Promise<AgentEntry[]> {
  return agentsFrom(await fetch('/api/agents', { method: 'DELETE' }));
}
