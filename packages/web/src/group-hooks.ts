import type { GroupHooks } from './loader.js';
import { showLocalCacheSummary } from './local-cache-session.js';

export const GROUP_HOOKS: GroupHooks = {
  pr: {
    fetching: ({ source }, query, ticket) =>
      void source.count(query).then(
        (pullRequestCount) => ticket.apply({ pullRequestCount }),
        () => undefined,
      ),
    loaded: showLocalCacheSummary,
    keepsLocalCache: true,
    refreshesSource: true,
  },
};
