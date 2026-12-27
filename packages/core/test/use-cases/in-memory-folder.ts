import { IN_MEMORY_WORK_FOLDER, InMemoryCheckouts, type RepositoryRef } from '../../src/index.js';

export function checkoutsAt(checkouts: Record<string, RepositoryRef>): InMemoryCheckouts {
  return new InMemoryCheckouts(IN_MEMORY_WORK_FOLDER, (paths = Object.keys(checkouts)) =>
    paths.map((path) => ({ path, repository: checkouts[path]! })),
  );
}
