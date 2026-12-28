import type { DateRange } from '@fluxion/insight';
import type { PullRequestActivity, RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import { NO_LOCAL_CACHE, type LocalCache, type LocalCacheReader } from '#src/domain/local-cache/local-cache.ts';

export interface AutoSaveSetting {
  isOn(): Promise<boolean>;
  turn(on: boolean): Promise<void>;
}

export class InMemoryAutoSaveSetting implements AutoSaveSetting {
  constructor(private on = false) {}

  isOn(): Promise<boolean> {
    return Promise.resolve(this.on);
  }

  turn(on: boolean): Promise<void> {
    this.on = on;
    return Promise.resolve();
  }
}

export interface LocalMonths extends LocalCacheReader {
  saveFetched(location: RepositoryRef, days: DateRange, pullRequests: PullRequestActivity[]): Promise<void>;
  replaceDamaged(location: RepositoryRef, days: DateRange, pullRequests: PullRequestActivity[]): Promise<void>;
}

const saveNothing = (): Promise<void> => Promise.resolve();

export function withoutSaving(localCache: LocalCache): LocalMonths {
  return {
    read: (location, days) => localCache.read(location, days),
    saveFetched: saveNothing,
    replaceDamaged: (location, days, pullRequests) => localCache.write(location, days, pullRequests),
  };
}

export const NO_LOCAL_MONTHS: LocalMonths = {
  read: (location, days) => NO_LOCAL_CACHE.read(location, days),
  saveFetched: saveNothing,
  replaceDamaged: saveNothing,
};

export function autoSaving(localCache: LocalCache, setting: Pick<AutoSaveSetting, 'isOn'>): LocalMonths {
  return {
    ...withoutSaving(localCache),
    saveFetched: async (location, days, pullRequests) => {
      if (await setting.isOn()) await localCache.write(location, days, pullRequests);
    },
  };
}
