import { folderPaths } from '@fluxion/workspace/adapters';
import { InMemoryCheckouts, type Checkout } from '@fluxion/core';

export function locatorOf(directory: string, checkouts: (paths?: string[]) => Checkout[]): InMemoryCheckouts {
  return new InMemoryCheckouts(folderPaths(directory), checkouts);
}
