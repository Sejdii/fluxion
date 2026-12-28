import {
  InMemoryExportStore,
  InMemoryPullRequestSource,
  type ExportOutcome,
  type Migration,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { exportFormerHistory } from '#src/domain/export-history/export-history.ts';
import { hostWide, now, web } from '#test/domain/repositories/migration-fixtures.ts';
import { finding, portsOver } from '#test/domain/repository-ports.ts';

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
  const ports = portsOver({
    pullRequests: source,
    repositories: finding(...repositories),
    migrations: store.declared(migrations),
    exports: store,
  });
  return exportFormerHistory(ports, { force }, now);
}
