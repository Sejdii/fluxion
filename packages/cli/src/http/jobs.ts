import { randomUUID } from 'node:crypto';

const MAX_FINISHED_JOBS = 20;

export type JobOutcome<Result> = { result: Result } | { error: unknown };

export interface Job<Result, Progress> {
  id: string;
  progress: Progress | null;
  outcome: JobOutcome<Result> | null;
  settled: Promise<void>;
}

export class Jobs<Result, Progress = never> {
  private readonly jobs = new Map<string, Job<Result, Progress>>();

  start(work: (onProgress: (progress: Progress) => void) => Promise<Result>): Job<Result, Progress> {
    const job: Job<Result, Progress> = { id: randomUUID(), progress: null, outcome: null, settled: Promise.resolve() };
    job.settled = work((progress) => (job.progress = progress)).then(
      (result) => this.finish(job, { result }),
      (error: unknown) => this.finish(job, { error }),
    );
    this.jobs.set(job.id, job);
    return job;
  }

  find(id: string): Job<Result, Progress> | undefined {
    return this.jobs.get(id);
  }

  private finish(job: Job<Result, Progress>, outcome: JobOutcome<Result>): void {
    job.outcome = outcome;
    this.jobs.delete(job.id);
    this.jobs.set(job.id, job);
    this.forgetEarliestFinished();
  }

  private forgetEarliestFinished(): void {
    const finished = [...this.jobs.values()].filter((job) => job.outcome !== null);
    finished.slice(0, -MAX_FINISHED_JOBS).forEach((job) => this.jobs.delete(job.id));
  }
}

export async function settledWithin(job: { settled: Promise<void> }, milliseconds: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<void>((resolve) => (timer = setTimeout(resolve, milliseconds)));
  await Promise.race([job.settled, timeout]);
  clearTimeout(timer);
}
