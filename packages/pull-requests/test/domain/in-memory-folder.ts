import { IN_MEMORY_WORK_FOLDER } from '@fluxion/workspace';
import { InMemoryCheckouts, type RepositoryRef } from '../../src/domain/index.ts';

export function checkoutsAt(checkouts: Record<string, RepositoryRef>): InMemoryCheckouts {
  return new InMemoryCheckouts(IN_MEMORY_WORK_FOLDER, (paths = Object.keys(checkouts)) =>
    paths.map((path) => ({ path, repository: checkouts[path]! })),
  );
}
