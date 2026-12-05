import {
  InMemoryExportStore,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  exportFormerHistory,
  type ExportOutcome,
  type Migration,
  type RepositoryRef,
} from '../../../src/index.js';
import { hostWide, now, web } from '../../repositories/migration-fixtures.js';

export interface ExportRun {
  source: InMemoryPullRequestSource;
  store: InMemoryExportStore;
  migrations?: Migration[];
  repositories?: RepositoryRef[];
  force?: boolean;
}

export function exported({
  source,
  store,
  migrations = [hostWide],
  repositories = [web],
  force = false,
}: ExportRun): Promise<ExportOutcome[]> {
  const ports = {
    pullRequests: source,
    repositories: new InMemoryRepositoryFinder(...repositories),
    migrations: store.declared(migrations),
    exports: store,
  };
  return exportFormerHistory(ports, { force }, now);
}
