import { expect, test } from 'vitest';
import { aRepositoryOption } from '#test/builders/repository-option.ts';
import { groupByHost, preselectedRepositories, toggledRepositories } from '#src/repositories.ts';

const app = aRepositoryOption({ path: 'app', name: 'acme/app', host: 'github.com' });
const api = aRepositoryOption({ path: 'api', name: 'acme/api', host: 'github.com' });
const internal = aRepositoryOption({ path: 'internal', name: 'corp/internal', host: 'github.corp.example' });
const tools = aRepositoryOption({ path: 'tools', name: 'corp/tools', host: 'github.corp.example' });
const lab = aRepositoryOption({ path: 'lab', name: 'lab/lab', host: 'alpha.ghe.com' });

test('preselectsTheHostWithTheMostRepositories', () => {
  expect(preselectedRepositories([app, internal, tools])).toEqual(['internal', 'tools']);
});

test('preselectsGitHubDotComWhenHostsTie', () => {
  expect(preselectedRepositories([lab, app])).toEqual(['app']);
});

test('preselectsTheFirstHostAlphabeticallyWhenOtherHostsTie', () => {
  expect(preselectedRepositories([internal, lab])).toEqual(['lab']);
});

test('choosingARepositoryOnAnotherHostSwitchesTheSelectionToIt', () => {
  expect(toggledRepositories([app, api, internal], ['app', 'api'], 'internal')).toEqual(['internal']);
});

test('choosingARepositoryOnTheSameHostAddsIt', () => {
  expect(toggledRepositories([app, api, internal], ['app'], 'api')).toEqual(['app', 'api']);
});

test('choosingASelectedRepositoryRemovesIt', () => {
  expect(toggledRepositories([app, api], ['app', 'api'], 'app')).toEqual(['api']);
});

const plain = aRepositoryOption({ path: 'plain', name: 'plain', host: undefined });
const lonely = aRepositoryOption({ path: 'lonely', name: 'lonely', host: undefined });

test('repositoriesWithoutARemoteAreGroupedTogetherAndRankLast', () => {
  expect(groupByHost([plain, app, lonely]).map(({ host, options }) => [host, options.length])).toEqual([
    ['github.com', 1],
    [undefined, 2],
  ]);
});

test('aRepositoryWithoutARemoteCanBePreselected', () => {
  expect(preselectedRepositories([plain, lonely, app])).toEqual(['plain', 'lonely']);
});

test('choosingARepositoryWithoutARemoteSwitchesAwayFromHostedOnes', () => {
  expect(toggledRepositories([app, plain], ['app'], 'plain')).toEqual(['plain']);
});
