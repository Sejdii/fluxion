import type { RepositoryRef } from './pull-request-source.ts';

export interface RepositoryIdentifier {
  identify(paths?: string[]): Promise<RepositoryRef[]>;
}
