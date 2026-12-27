import { InMemoryCheckouts, type CheckoutFolder, type RepositoryRef } from '../../src/index.js';

const resolved = (path: string) => (path.startsWith('/') ? path : `/work/${path}`);

export const workFolder: CheckoutFolder = {
  directory: '/work',
  resolve: resolved,
  isInside: (path) => resolved(path).startsWith('/work/') && !path.startsWith('..'),
};

export function checkoutsAt(checkouts: Record<string, RepositoryRef>): InMemoryCheckouts {
  return new InMemoryCheckouts(workFolder, (paths = Object.keys(checkouts)) =>
    paths.map((path) => ({ path, repository: checkouts[path]! })),
  );
}
