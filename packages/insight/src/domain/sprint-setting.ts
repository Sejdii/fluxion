import type { Sprint } from '#src/domain/calendar/sprint.ts';

export interface SprintSetting {
  get(): Promise<Sprint | undefined>;
  set(sprint: Sprint): Promise<void>;
  reset(): Promise<void>;
}

export class InMemorySprintSetting implements SprintSetting {
  constructor(private sprint?: Sprint) {}

  get(): Promise<Sprint | undefined> {
    return Promise.resolve(this.sprint);
  }

  set(sprint: Sprint): Promise<void> {
    this.sprint = sprint;
    return Promise.resolve();
  }

  reset(): Promise<void> {
    delete this.sprint;
    return Promise.resolve();
  }
}
