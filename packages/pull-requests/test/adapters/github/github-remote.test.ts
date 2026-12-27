import { afterEach, beforeEach, expect, test } from 'vitest';
import { DataError } from '@fluxion/insight';
import { gitSandbox, type GitSandbox } from '@fluxion/test-git';
import { parseGitHubRemote, resolveCurrentRepository } from '../../../src/adapters/github/identify-repositories.ts';

const HOSTS = ['github.com', 'github.corp.example'];

let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

test('resolvesTheGitHubRemoteOfTheRepository', async () => {
  sandbox.repository().remote('origin', 'git@github.com:acme/app.git');

  const result = await resolveCurrentRepository(sandbox.root, HOSTS);

  expect(result).toEqual({ host: 'github.com', owner: 'acme', name: 'app' });
});

test('directoryOutsideAGitRepositoryIsADataError', async () => {
  const result = resolveCurrentRepository(sandbox.root, HOSTS);

  await expect(result).rejects.toThrow('is not inside a git repository');
});

test('repositoryWithoutAGitHubRemoteIsADataError', async () => {
  sandbox.repository().remote('origin', 'https://gitlab.com/acme/app.git');

  const result = resolveCurrentRepository(sandbox.root, HOSTS);

  await expect(result).rejects.toThrow(`${sandbox.root} has no GitHub remote`);
});

test('parsesHttpsRemoteWithoutGitSuffix', () => {
  const result = parseGitHubRemote('https://github.com/acme/app', HOSTS);

  expect(result).toEqual({ host: 'github.com', owner: 'acme', name: 'app' });
});

test.each([
  'git@github.corp.example:acme/app.git',
  'ssh://git@github.corp.example:2222/acme/app.git',
  'https://ann@GitHub.Corp.Example/acme/app/',
])('parsesARemoteOnAnyKnownHost %s', (url) => {
  const result = parseGitHubRemote(url, HOSTS);

  expect(result).toEqual({ host: 'github.corp.example', owner: 'acme', name: 'app' });
});

test.each(['https://notgithub.com/acme/app', '/mirrors/github.com/acme/app', 'https://github.com/acme'])(
  'ignoresARemoteThatIsNotARepositoryOnAKnownHost %s',
  (url) => {
    const result = parseGitHubRemote(url, HOSTS);

    expect(result).toBeUndefined();
  },
);

test('originWinsOverARemoteThatSortsBeforeIt', async () => {
  sandbox
    .repository()
    .remote('backup', 'git@github.com:acme/mirror.git')
    .remote('origin', 'git@github.corp.example:acme/app.git');

  const result = await resolveCurrentRepository(sandbox.root, HOSTS);

  expect(result).toEqual({ host: 'github.corp.example', owner: 'acme', name: 'app' });
});

test('anotherRemoteIsUsedWhenOriginIsNotOnAKnownHost', async () => {
  sandbox
    .repository()
    .remote('origin', 'https://gitlab.com/acme/app.git')
    .remote('upstream', 'git@github.com:acme/app.git');

  const result = await resolveCurrentRepository(sandbox.root, HOSTS);

  expect(result).toEqual({ host: 'github.com', owner: 'acme', name: 'app' });
});

test('unknownHostErrorSuggestsLoggingInToIt', async () => {
  sandbox.repository().remote('origin', 'git@ghe.other.example:acme/app.git');

  const result = resolveCurrentRepository(sandbox.root, HOSTS);

  await expect(result).rejects.toThrow(
    `${sandbox.root} has no GitHub remote. gh is not logged in to ghe.other.example; if it is a GitHub host, run \`gh auth login --hostname ghe.other.example\``,
  );
});

test('malformedRemoteOnAKnownHostDoesNotSuggestLoggingIn', async () => {
  sandbox.repository().remote('origin', 'https://github.com/acme');

  const result = resolveCurrentRepository(sandbox.root, HOSTS);

  await expect(result).rejects.toThrow(new DataError(`${sandbox.root} has no GitHub remote`));
});

test.each([
  'git@ssh.github.com:acme/app.git',
  'ssh://git@ssh.github.com:443/acme/app.git',
  'https://www.github.com/acme/app',
])('treatsAnAlternativeGitHubHostnameAsGitHubDotCom %s', (url) => {
  const result = parseGitHubRemote(url, HOSTS);

  expect(result).toEqual({ host: 'github.com', owner: 'acme', name: 'app' });
});
