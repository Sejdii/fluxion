import { exportFormerHistory, type ExportOutcome } from '#src/domain/export-history/export-history.ts';
import type { RepositoryLocator } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '#src/domain/source/repository-identifier.ts';
import type { PullRequestSource } from '#src/domain/source/pull-request-source.ts';
import { locatedRepositories, migrationPorts, type MigrationSources } from '#src/domain/repository-selection.ts';

export interface HistoryExportRequest {
  repos: string[];
  force: boolean;
  migration?: string;
}

export interface HistoryExportUseCases {
  exportFormer(request: HistoryExportRequest, report: (outcome: ExportOutcome) => void): Promise<ExportOutcome[]>;
}

export interface HistoryExportUseCasePorts extends MigrationSources {
  pullRequests: PullRequestSource;
  repositories: RepositoryLocator & RepositoryIdentifier;
  now(): Date;
}

export function createHistoryExportUseCases(ports: HistoryExportUseCasePorts): HistoryExportUseCases {
  return {
    exportFormer: async ({ repos, migration, force }, report) => {
      const exportPorts = {
        pullRequests: ports.pullRequests,
        repositories: locatedRepositories(ports.repositories, repos),
        ...(await migrationPorts(ports, migration)),
      };
      return exportFormerHistory(exportPorts, { force }, ports.now(), report);
    },
  };
}
