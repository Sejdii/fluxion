import type { ProductCli } from '@fluxion/insight/cli';
import type { HistoryExportUseCases, PullRequestMetricUseCases } from '../domain/index.ts';
import { addCache, type CacheUseCases } from './cache-command.ts';
import { errorText } from './error-text.ts';
import { pullRequestFamilies } from './family.ts';
import { addMigration } from './migration-command.ts';
import { MIGRATION_FLAG } from './migration-flag.ts';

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
