import type { ProductCli } from '@fluxion/insight/cli';
import type { HistoryExportUseCases, PullRequestMetricUseCases } from '../domain/index.js';
import { addCache, type CacheUseCases } from './cache-command.js';
import { errorText } from './error-text.js';
import { pullRequestFamilies } from './family.js';
import { addMigration } from './migration-command.js';
import { MIGRATION_FLAG } from './migration-flag.js';

export interface PullRequestsCliUseCases {
  metrics: PullRequestMetricUseCases;
  localCache: CacheUseCases;
  history: HistoryExportUseCases;
}

export function pullRequestsCli({ metrics, localCache, history }: PullRequestsCliUseCases): ProductCli {
  return {
    families: pullRequestFamilies(metrics),
    dashboardFlags: [MIGRATION_FLAG],
    addCommands: (program, io) => {
      addMigration(program, history, io);
      addCache(program, localCache, io);
    },
    errorText,
  };
}
