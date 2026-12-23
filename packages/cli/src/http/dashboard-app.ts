import { isAbsolute } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import {
  DataError,
  UsageError,
  parseWorkSchedule,
  type AgentEntry,
  listGroups,
  listMetricOptions,
  type MetricOptions,
  type GroupResult,
  type DashboardProgress,
  type GroupAvailability,
  type LocalCacheCoverage,
  type LocalCacheStorage,
  type LocalCacheSummary,
  parseLocationName,
  type RepositoryRef,
  type ProgressListener,
  type PullRequestCount,
  type RepositoryOption,
  type ShownSprint,
  type WorkSchedule,
} from '@fluxion/core';
import { Hono, type Context } from 'hono';
import { givenOptions } from '../metric-options.js';
import { Jobs, settledWithin, type Job } from './jobs.js';

export interface DashboardQuery {
  period: string;
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
  options?: MetricOptions;
}

export interface CountQuery {
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
}

export interface LocalCacheUseCase {
  status(): Promise<LocalCacheSummary>;
  storage(): Promise<LocalCacheStorage>;
  deleteRepository(repository: RepositoryRef): Promise<LocalCacheStorage>;
  deleteAll(): Promise<LocalCacheStorage>;
  turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
  saveRange(query: DashboardQuery): Promise<LocalCacheCoverage>;
}

export interface GroupsQuery {
  repos?: string[];
  refresh: boolean;
}

export interface SprintUseCase {
  show(timeZone?: string): Promise<ShownSprint | undefined>;
  set(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
}

export interface AgentListUseCase {
  list(): Promise<AgentEntry[]>;
  add(entry: string): Promise<AgentEntry[]>;
  remove(entry: string): Promise<AgentEntry[]>;
  reset(): Promise<AgentEntry[]>;
}

export interface DashboardUseCase {
  agents: AgentListUseCase;
  timeZone: string | null;
  sprint: SprintUseCase;
  localCache: LocalCacheUseCase;
  count(query: CountQuery): Promise<PullRequestCount>;
  read(groupId: string, query: DashboardQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  refresh(): Promise<void>;
  repositories(): Promise<RepositoryOption[]>;
  groups(query: GroupsQuery): Promise<GroupAvailability[]>;
}

const QUICK_ANSWER_MS = 1000;
const HTTP_ACCEPTED = 202;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_BAD_GATEWAY = 502;
const HTTP_INTERNAL_ERROR = 500;

function splitRepos(value: string | undefined): string[] | undefined {
  const paths = (value ?? '')
    .split(',')
    .map((path) => path.trim())
    .filter((path) => path !== '');
  return paths.length === 0 ? undefined : paths;
}

function workScheduleOf(params: URLSearchParams): WorkSchedule | null | undefined {
  if (params.get('workSchedule') === 'off') return null;
  const [days, hours, timeZone] = ['workDays', 'workHours', 'timezone'].map((name) => params.get(name) || undefined);
  if (days === undefined && hours === undefined && timeZone === undefined) return undefined;
  return parseWorkSchedule({ days, hours, timeZone });
}

function optionsOf(params: URLSearchParams): MetricOptions {
  return givenOptions(listMetricOptions(), ({ name, allowed }) => {
    if (allowed) return params.get(name) ?? undefined;
    return params.get(name) === 'true' ? true : undefined;
  });
}

function queryOf(params: URLSearchParams): DashboardQuery {
  const period = params.get('period');
  if (!period) throw new UsageError('Missing query parameter "period"');
  const query: DashboardQuery = { period };
  const since = params.get('since');
  const until = params.get('until');
  const repos = splitRepos(params.get('repos') ?? undefined);
  const workSchedule = workScheduleOf(params);
  if (workSchedule !== undefined) query.workSchedule = workSchedule;
  if (since) query.since = since;
  if (until) query.until = until;
  if (repos) query.repos = repos;
  const options = optionsOf(params);
  if (Object.keys(options).length > 0) query.options = options;
  return query;
}

function countQueryOf(params: URLSearchParams): CountQuery {
  const query: CountQuery = {};
  const workSchedule = workScheduleOf(params);
  if (workSchedule !== undefined) query.workSchedule = workSchedule;
  const since = params.get('since');
  const until = params.get('until');
  const repos = splitRepos(params.get('repos') ?? undefined);
  if (since) query.since = since;
  if (until) query.until = until;
  if (repos) query.repos = repos;
  return query;
}

function answerJob<Result, Progress>(context: Context, job: Job<Result, Progress>): Response {
  const { outcome } = job;
  if (!outcome) return context.json({ jobId: job.id, progress: job.progress }, HTTP_ACCEPTED);
  if ('error' in outcome) throw outcome.error;
  return context.json(outcome.result);
}

function addJobRoutes(app: Hono, useCase: DashboardUseCase, quickAnswerMs: number): void {
  listGroups().forEach(({ id }) => {
    const jobs = new Jobs<GroupResult, DashboardProgress>();
    app.post(`/api/${id}/jobs`, async (context) => {
      const { query, refresh } = dashboardRequestOf(context);
      if (refresh) await useCase.refresh();
      const job = jobs.start((onProgress) => useCase.read(id, query, onProgress));
      await settledWithin(job, quickAnswerMs);
      return answerJob(context, job);
    });
    app.get(`/api/${id}/jobs/:id`, (context) => {
      const job = jobs.find(context.req.param('id'));
      return job ? answerJob(context, job) : context.json({ error: 'Unknown dashboard job' }, HTTP_NOT_FOUND);
    });
  });
}

function autoSaveOf(body: unknown): boolean {
  const on = typeof body === 'object' && body !== null && 'on' in body ? body.on : undefined;
  if (typeof on !== 'boolean') throw new UsageError('The body must be {"on": true} or {"on": false}');
  return on;
}

function addLocalCacheRoutes(app: Hono, { localCache }: DashboardUseCase, quickAnswerMs: number): void {
  const jobs = new Jobs<LocalCacheCoverage>();
  app.get('/api/local-cache', async (context) => context.json(await localCache.status()));
  app.get('/api/local-cache/storage', async (context) => context.json(await localCache.storage()));
  app.delete('/api/local-cache/repositories', async (context) => {
    const name = context.req.query('name') ?? '';
    const repository = parseLocationName(name);
    if (!repository) throw new UsageError(`Invalid repository "${name}". Use host/owner/name`);
    return context.json(await localCache.deleteRepository(repository));
  });
  app.delete('/api/local-cache', async (context) => context.json(await localCache.deleteAll()));
  app.put('/api/local-cache/auto-save', async (context) => {
    const on = autoSaveOf(await context.req.json().catch(() => undefined));
    return context.json(await localCache.turnAutoSave(on));
  });
  app.post('/api/local-cache/jobs', async (context) => {
    const { query } = dashboardRequestOf(context);
    const job = jobs.start(() => localCache.saveRange(query));
    await settledWithin(job, quickAnswerMs);
    return answerJob(context, job);
  });
  app.get('/api/local-cache/jobs/:id', (context) => {
    const job = jobs.find(context.req.param('id'));
    return job ? answerJob(context, job) : context.json({ error: 'Unknown save job' }, HTTP_NOT_FOUND);
  });
}

function addSprintRoutes(app: Hono, { sprint, timeZone }: DashboardUseCase): void {
  const zoneOf = (context: Context) => context.req.query('timezone') || timeZone || undefined;
  app.get('/api/sprint', async (context) => context.json({ sprint: (await sprint.show(zoneOf(context))) ?? null }));
  app.put('/api/sprint', async (context) => {
    const body: unknown = await context.req.json().catch(() => undefined);
    const { start, end } = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    if (typeof start !== 'string' || typeof end !== 'string')
      throw new UsageError('The body must be {"start": "YYYY-MM-DD", "end": "YYYY-MM-DD"}');
    return context.json({ sprint: await sprint.set(start, end, zoneOf(context)) });
  });
}

function addAgentRoutes(app: Hono, { agents }: DashboardUseCase): void {
  const answer = async (context: Context, entries: Promise<AgentEntry[]>) => context.json({ agents: await entries });
  app.get('/api/agents', (context) => answer(context, agents.list()));
  app.delete('/api/agents', (context) => answer(context, agents.reset()));
  app.post('/api/agents/entries', async (context) => {
    const body: unknown = await context.req.json().catch(() => undefined);
    const { entry } = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    if (typeof entry !== 'string') throw new UsageError('The body must be {"entry": "login or email"}');
    return answer(context, agents.add(entry));
  });
  app.delete('/api/agents/entries', (context) => answer(context, agents.remove(context.req.query('name') ?? '')));
}

function addGroupsRoute(app: Hono, useCase: DashboardUseCase): void {
  app.get('/api/groups', async (context) => {
    const params = new URL(context.req.url).searchParams;
    const repos = splitRepos(params.get('repos') ?? undefined);
    return context.json({
      groups: await useCase.groups({ refresh: params.get('refresh') === 'true', ...(repos ? { repos } : {}) }),
    });
  });
}

function dashboardRequestOf(context: Context): { query: DashboardQuery; refresh: boolean } {
  const params = new URL(context.req.url).searchParams;
  return { query: queryOf(params), refresh: params.get('refresh') === 'true' };
}

export function createDashboardApp(
  useCase: DashboardUseCase,
  staticRoot: string,
  quickAnswerMs = QUICK_ANSWER_MS,
): Hono {
  if (!isAbsolute(staticRoot)) throw new Error(`Static root must be an absolute path, got "${staticRoot}"`);
  const app = new Hono();
  addJobRoutes(app, useCase, quickAnswerMs);
  addLocalCacheRoutes(app, useCase, quickAnswerMs);
  app.get('/api/pr/count', async (context) =>
    context.json(await useCase.count(countQueryOf(new URL(context.req.url).searchParams))),
  );
  app.get('/api/calendar', (context) => context.json({ timeZone: useCase.timeZone }));
  addGroupsRoute(app, useCase);
  addSprintRoutes(app, useCase);
  addAgentRoutes(app, useCase);
  app.get('/api/repositories', async (context) => context.json({ repositories: await useCase.repositories() }));
  app.onError((error, context) => {
    if (error instanceof UsageError) return context.json({ error: error.message }, HTTP_BAD_REQUEST);
    if (error instanceof DataError) return context.json({ error: error.message }, HTTP_BAD_GATEWAY);
    console.error(error);
    return context.json({ error: 'Internal error' }, HTTP_INTERNAL_ERROR);
  });
  app.use('*', serveStatic({ root: staticRoot }));
  return app;
}
