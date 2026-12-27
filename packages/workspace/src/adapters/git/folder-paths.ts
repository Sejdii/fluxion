import { isAbsolute, relative, resolve, sep } from 'node:path';
import type { CheckoutFolder } from '../../domain/index.ts';

export function folderPaths(directory: string): CheckoutFolder {
  return {
    directory,
    resolve: (path) => resolve(directory, path),
    isInside: (path) => {
      const fromDirectory = relative(directory, resolve(directory, path));
      const leaves = fromDirectory === '..' || fromDirectory.startsWith(`..${sep}`);
      return !leaves && !isAbsolute(fromDirectory);
    },
  };
}
