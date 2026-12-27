import type { Context, Hono } from 'hono';
import { DataError, UsageError } from '../domain/index.js';
import type { Job, Jobs } from './jobs.js';

const HTTP_ACCEPTED = 202;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_BAD_GATEWAY = 502;
const HTTP_INTERNAL_ERROR = 500;

export function answerJob<Result, Progress>(context: Context, job: Job<Result, Progress>): Response {
  const { outcome } = job;
  if (!outcome) return context.json({ jobId: job.id, progress: job.progress }, HTTP_ACCEPTED);
  if ('error' in outcome) throw outcome.error;
  return context.json(outcome.result);
}

export function addJobPolling<Result, Progress>(
  app: Hono,
  path: string,
  jobs: Jobs<Result, Progress>,
  unknownJob: string,
): void {
  app.get(`${path}/:id`, (context) => {
    const job = jobs.find(context.req.param('id') ?? '');
    return job ? answerJob(context, job) : context.json({ error: unknownJob }, HTTP_NOT_FOUND);
  });
}

export function answerError(error: Error, context: Context): Response {
  if (error instanceof UsageError) return context.json({ error: error.message }, HTTP_BAD_REQUEST);
  if (error instanceof DataError) return context.json({ error: error.message }, HTTP_BAD_GATEWAY);
  console.error(error);
  return context.json({ error: 'Internal error' }, HTTP_INTERNAL_ERROR);
}
