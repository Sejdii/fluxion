import type { RepositoryRef } from '../source/pull-request-source.js';

export interface RepositoryOption {
  path: string;
  name: string;
  host?: string;
}

export interface RepositoryLocator {
  directory: string;
  resolve(path: string): string;
  isInside(path: string): boolean;
  locate(paths?: string[]): Promise<RepositoryOption[]>;
  identify(paths?: string[]): Promise<RepositoryRef[]>;
}
