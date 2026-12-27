import type { CheckoutFolder } from '#src/domain/repository-locator.ts';

const resolved = (path: string) => (path.startsWith('/') ? path : `/work/${path}`);

export const IN_MEMORY_WORK_FOLDER: CheckoutFolder = {
  directory: '/work',
  resolve: resolved,
  isInside: (path) => resolved(path).startsWith('/work/') && !path.startsWith('..'),
};
