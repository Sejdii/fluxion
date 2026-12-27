import type { GroupHooks } from './loader.ts';
import { showLocalCacheSummary } from './local-cache-session.ts';

export const GROUP_HOOKS: GroupHooks = {
  pr: {
    fetching: ({ source }, query, ticket) =>
      void source.count(query).then(
        (pullRequestCount) => ticket.apply({ pullRequestCount }),
        () => undefined,
      ),
    loaded: showLocalCacheSummary,
    keepsLocalCache: true,
  },
};
