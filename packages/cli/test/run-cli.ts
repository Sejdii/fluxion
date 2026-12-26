import { runCli, type CliDependencies } from '../src/program.js';

export async function outcomeOf(dependencies: CliDependencies, args: string[]) {
  const outcome = { code: -1, stdout: '', stderr: '' };
  outcome.code = await runCli(args, dependencies, {
    stdout: (text) => (outcome.stdout += text),
    stderr: (text) => (outcome.stderr += text),
  });
  return outcome;
}

export const printed = (stdout: string) => ({ code: 0, stderr: '', stdout });
