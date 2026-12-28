import type { ProductCli } from '@fluxion/insight/cli';
import type { HistoryExportUseCases, PullRequestMetricUseCases } from '#src/domain/index.ts';
import { addCache, type CacheUseCases } from '#src/cli/cache-command.ts';
import { errorText } from '#src/cli/error-text.ts';
import { pullRequestFamilies } from '#src/cli/family.ts';
import { addMigration } from '#src/cli/migration-command.ts';
import { MIGRATION_FLAG } from '#src/cli/migration-flag.ts';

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
