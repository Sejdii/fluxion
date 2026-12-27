import { execFile } from 'node:child_process';

const NO_LIMIT = Infinity;

export class GitMissing extends Error {}

export function gitBytes(cwd: string, args: string[], input?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options = { cwd, maxBuffer: NO_LIMIT, encoding: 'buffer' } as const;
    const child = execFile('git', args, options, (error, stdout) => {
      if (!error) return resolve(stdout);
      return reject((error as NodeJS.ErrnoException).code === 'ENOENT' ? new GitMissing('git was not found') : error);
    });
    if (input !== undefined) child.stdin?.on('error', reject).end(input);
  });
}

export async function git(cwd: string, args: string[]): Promise<string> {
  return (await gitBytes(cwd, args)).toString();
}
