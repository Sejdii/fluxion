#!/usr/bin/env -S pnpm exec tsx
import { createCli } from '#src/config.ts';
import { runCli } from '#src/program.ts';

const dependencies = createCli(process.cwd(), () => new Date());
process.exitCode = await runCli(process.argv.slice(2), dependencies, {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
});
