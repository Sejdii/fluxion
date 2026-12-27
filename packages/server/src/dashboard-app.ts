import { isAbsolute } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { UsageError, type DashboardProgress, type GroupResult } from '@fluxion/insight';
import {
  addJobPolling,
  answerError,
  answerJob,
  dashboardRequestOf,
  Jobs,
  settledWithin,
  splitRepos,
} from '@fluxion/insight/http';
import type { AgentEntry } from '@fluxion/people';
import { Hono, type Context } from 'hono';
import type { ServerDependencies } from './server-dependencies.js';

const QUICK_ANSWER_MS = 1000;

function addJobRoutes(app: Hono, { dashboard }: ServerDependencies, quickAnswerMs: number): void {
  dashboard.groupIds.forEach((id) => {
    const jobs = new Jobs<GroupResult, DashboardProgress>();
    app.post(`/api/${id}/jobs`, async (context) => {
      const { query, refresh } = dashboardRequestOf(context, dashboard.options);
      if (refresh) await dashboard.refresh();
      const job = jobs.start((onProgress) => dashboard.read(id, query, onProgress));
      await settledWithin(job, quickAnswerMs);
      return answerJob(context, job);
    });
    addJobPolling(app, `/api/${id}/jobs`, jobs, 'Unknown dashboard job');
  });
}

function addSprintRoutes(app: Hono, { sprint, dashboard }: ServerDependencies): void {
  const { timeZone } = dashboard;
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

function addAgentRoutes(app: Hono, { agents }: ServerDependencies): void {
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

function addGroupsRoute(app: Hono, { dashboard }: ServerDependencies): void {
  app.get('/api/groups', async (context) => {
    const params = new URL(context.req.url).searchParams;
    const repos = splitRepos(params.get('repos') ?? undefined);
    return context.json({
      groups: await dashboard.groups({ refresh: params.get('refresh') === 'true', ...(repos ? { repos } : {}) }),
    });
  });
}

export interface DashboardAppOptions {
  staticRoot: string;
  quickAnswerMs?: number;
}

export function createDashboardApp(dependencies: ServerDependencies, options: DashboardAppOptions): Hono {
  const { staticRoot, quickAnswerMs = QUICK_ANSWER_MS } = options;
  if (!isAbsolute(staticRoot)) throw new Error(`Static root must be an absolute path, got "${staticRoot}"`);
  const app = new Hono();
  const { dashboard, routes } = dependencies;
  addJobRoutes(app, dependencies, quickAnswerMs);
  routes.forEach((addRoutes) => addRoutes(app, { quickAnswerMs }));
  app.get('/api/calendar', (context) => context.json({ timeZone: dashboard.timeZone }));
  addGroupsRoute(app, dependencies);
  addSprintRoutes(app, dependencies);
  addAgentRoutes(app, dependencies);
  app.get('/api/repositories', async (context) => context.json({ repositories: await dashboard.repositories() }));
  app.onError(answerError);
  app.use('*', serveStatic({ root: staticRoot }));
  return app;
}
