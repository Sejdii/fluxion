import { runCli, type Runners } from '../src/program.js';

export async function outcomeOf(runners: Runners, args: string[]) {
  const outcome = { code: -1, stdout: '', stderr: '' };
  outcome.code = await runCli(args, runners, {
    stdout: (text) => (outcome.stdout += text),
    stderr: (text) => (outcome.stderr += text),
  });
  return outcome;
}
