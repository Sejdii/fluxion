import type { RepositoryRef } from '#src/domain/source/pull-request-source.ts';

export interface RepositoryIdentifier {
  identify(paths?: string[]): Promise<RepositoryRef[]>;
}
