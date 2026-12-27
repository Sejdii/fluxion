import type { Repository } from '@fluxion/insight';

export type RepositoryOption = Repository;

export interface RepositoryLocator {
  directory: string;
  resolve(path: string): string;
  isInside(path: string): boolean;
  locate(paths?: string[]): Promise<RepositoryOption[]>;
}

export type CheckoutFolder = Pick<RepositoryLocator, 'directory' | 'resolve' | 'isInside'>;
