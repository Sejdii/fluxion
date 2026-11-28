import type { Migration } from './repositories/migration.js';
import type { PullRequestSource, RepositoryFinder } from './source/pull-request-source.js';

export interface MetricPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  migrations?: Migration[];
}
