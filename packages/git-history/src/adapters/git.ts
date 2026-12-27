import { execFile } from 'node:child_process';

const NO_LIMIT = Infinity;

export class GitMissing extends Error {}

export interface GitInput {
  input?: string;
  env?: NodeJS.ProcessEnv;
}

export function gitBytes(cwd: string, args: string[], { input, env }: GitInput = {}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options = { cwd, maxBuffer: NO_LIMIT, encoding: 'buffer', env: { ...process.env, ...env } } as const;
    const child = execFile('git', args, options, (error, stdout) => {
      if (!error) return resolve(stdout);
      return reject((error as NodeJS.ErrnoException).code === 'ENOENT' ? new GitMissing('git was not found') : error);
    });
    if (input !== undefined) child.stdin?.on('error', reject).end(input);
  });
}

export async function git(cwd: string, args: string[], options?: GitInput): Promise<string> {
  return (await gitBytes(cwd, args, options)).toString();
}
