import type { RepositoryRef } from './pull-request-source.js';

export interface RepositoryIdentifier {
  identify(paths?: string[]): Promise<RepositoryRef[]>;
}
