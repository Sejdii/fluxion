import { exportFormerHistory, type ExportOutcome } from '../features/export-history/export-history.js';
import type { RepositoryLocator } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '../source/repository-identifier.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { locatedRepositories, migrationPorts, type MigrationSources } from './repository-selection.js';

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
