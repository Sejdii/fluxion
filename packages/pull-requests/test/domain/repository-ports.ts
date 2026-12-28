import {
  InMemoryPublicHolidays,
  InMemorySprintSetting,
  type PublicHolidays,
  type SprintSetting,
} from '@fluxion/insight';
import { InMemoryAgentListSetting, type AgentListChanges, type AgentListSetting } from '@fluxion/people';
import {
  createFetchedActivity,
  InMemoryAutoSaveSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type AutoSaveSetting,
  type FetchedPullRequest,
  type InMemoryCheckouts,
  type LocalCache,
  type Migration,
  type PullRequestGroupPorts,
  type PullRequestSource,
  type RepositoryFinder,
  type RepositoryRef,
  type StartingValues,
} from '#src/domain/index.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';

export interface PortOverrides {
  pullRequests?: PullRequestSource;
  repositories?: RepositoryFinder | InMemoryCheckouts;
  publicHolidays?: PublicHolidays;
  agentList?: Pick<AgentListSetting, 'get'>;
  sprint?: SprintSetting;
  localCache?: LocalCache;
  autoSave?: AutoSaveSetting;
  migrations?: Migration[];
  exports?: InMemoryExportStore;
  readMigrations?: (path?: string) => Promise<Migration[]>;
  githubAccess?: PullRequestGroupPorts['githubAccess'];
  start?: StartingValues;
  now?: () => Date;
}

export function finding(...repositories: RepositoryRef[]) {
  return new InMemoryRepositoryFinder(...repositories);
}

export function sourceOf(...repositories: [RepositoryRef, FetchedPullRequest[]][]): InMemoryPullRequestSource {
  const source = new InMemoryPullRequestSource();
  repositories.forEach(([repository, pullRequests]) => source.set(repository, pullRequests));
  return source;
}

export function holidaysOf(holidays: ConstructorParameters<typeof InMemoryPublicHolidays>[0]) {
  return new InMemoryPublicHolidays(holidays);
}

export function agentListOf(changes?: AgentListChanges) {
  return new InMemoryAgentListSetting(changes);
}

export function sprintOf(sprint: ConstructorParameters<typeof InMemorySprintSetting>[0]) {
  return new InMemorySprintSetting(sprint);
}

export function autoSaveOf(on: boolean) {
  return new InMemoryAutoSaveSetting(on);
}

export function exportsOf() {
  return new InMemoryExportStore();
}

export function localCacheOf() {
  return new InMemoryLocalCache();
}

function defaultStores() {
  return {
    pullRequests: new InMemoryPullRequestSource(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    exports: new InMemoryExportStore(),
    migrations: [] as Migration[],
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
}

type Stores = Required<Pick<PortOverrides, keyof ReturnType<typeof defaultStores>>>;

function defaultsOver(stores: Stores) {
  return {
    repositories: Object.assign(checkoutsAt({}), { find: () => finding().find() }),
    publicHolidays: new InMemoryPublicHolidays(),
    agentList: new InMemoryAgentListSetting(),
    sprint: new InMemorySprintSetting(),
    githubAccess: () => Promise.resolve({ state: 'ready' as const, hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve(stores.migrations),
    exportStore: () => stores.exports,
    fetchedActivity: createFetchedActivity(stores),
  };
}

type Defaults = ReturnType<typeof defaultStores> & ReturnType<typeof defaultsOver>;

export function portsOver<O extends PortOverrides = Record<never, never>>(
  overrides?: O & Record<Exclude<keyof O, keyof PortOverrides>, never>,
): Omit<Defaults, keyof O> & O {
  const stores = { ...defaultStores(), ...overrides };
  return { ...defaultsOver(stores), ...stores } as unknown as Omit<Defaults, keyof O> & O;
}
