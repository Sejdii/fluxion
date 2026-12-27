import type { ProductWeb } from '@fluxion/insight/web';
import { createGitHistoryWeb } from '../../../git-history/src/web/index.js';
import {
  createPullRequestsSession,
  createPullRequestsWeb,
  type PullRequestsSession,
  type PullRequestsSource,
} from '../../../pull-requests/src/web/index.js';
import { KIT } from '../../src/kit.js';
import { aLocalCacheSummary } from './local-cache.js';

const unused = () => Promise.reject(new Error('not used'));

function fakePullRequestsSource(overrides: Partial<PullRequestsSource> = {}): PullRequestsSource {
  return {
    count: async () => 5,
    localCache: async () => aLocalCacheSummary(),
    turnAutoSave: unused,
    saveRange: unused,
    storage: unused,
    deleteRepository: unused,
    deleteAll: unused,
    ...overrides,
  };
}

export const PR = createPullRequestsWeb(KIT, fakePullRequestsSource());
export const GIT = createGitHistoryWeb(KIT);
export const ON_GIT = { product: GIT };

export function pullRequestsOver(overrides: Partial<PullRequestsSource> = {}) {
  let created: PullRequestsSession | undefined;
  const source = fakePullRequestsSource(overrides);
  const product: ProductWeb = {
    ...PR,
    session: (host) => (created = createPullRequestsSession(KIT, source, host)),
  };
  return { products: [product, GIT], cache: () => created! };
}
