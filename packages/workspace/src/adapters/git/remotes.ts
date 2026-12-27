import { execFile } from 'node:child_process';
import { DataError } from '@fluxion/insight';

function git(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
  });
}

const SCHEME_URL = /^(?:https?|ssh|git):\/\/(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?\/(\S+)$/;
const SCP_URL = /^(?:[^@/\s]+@)?([^/:\s]+):(?!\/\/)(\S+)$/;
const REPOSITORY_PATH = /^\/?([^/]+)\/([^/]+?)(?:\.git)?\/?$/;
const PREFERRED_REMOTE = 'origin';
const HOSTNAME_ALIASES = new Map([
  ['ssh.github.com', 'github.com'],
  ['www.github.com', 'github.com'],
]);

export interface Remote {
  host: string;
  repository?: { owner: string; name: string };
}

export function parseRemote(url: string): Remote | undefined {
  const match = SCHEME_URL.exec(url.trim()) ?? SCP_URL.exec(url.trim());
  if (!match?.[1] || !match[2]) return undefined;
  const hostname = match[1].toLowerCase();
  const host = HOSTNAME_ALIASES.get(hostname) ?? hostname;
  const [, owner, name] = REPOSITORY_PATH.exec(match[2]) ?? [];
  return owner && name ? { host, repository: { owner, name } } : { host };
}

async function remoteUrls(directory: string): Promise<string[]> {
  const output = await git(directory, ['remote', '-v']);
  const remotes = output.split('\n').map((line) => line.split(/\s+/));
  const preferredFirst = [
    ...remotes.filter(([name]) => name === PREFERRED_REMOTE),
    ...remotes.filter(([name]) => name !== PREFERRED_REMOTE),
  ];
  return preferredFirst.map(([, url]) => url ?? '');
}

export async function remotesOf(directory: string): Promise<Remote[]> {
  const urls = await remoteUrls(directory).catch(() => {
    throw new DataError(`${directory} is not inside a git repository`);
  });
  return urls.map(parseRemote).filter((remote) => remote !== undefined);
}

export function isInsideRepository(directory: string): Promise<boolean> {
  return git(directory, ['rev-parse', '--is-inside-work-tree']).then(
    () => true,
    () => false,
  );
}
