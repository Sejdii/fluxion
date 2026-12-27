import type { Command } from '@commander-js/extra-typings';
import {
  BUILT_IN_PORT,
  MAX_PORT,
  MIN_DEFAULT_PORT,
  isValidDefaultPort,
  type DashboardPortUseCases,
  type DefaultPort,
  type ShownDefaultPort,
} from '@fluxion/workspace';
import { UsageError } from '@fluxion/insight';
import type { CliIo } from '@fluxion/insight/cli';

export type DefaultPortUseCases = Pick<DashboardPortUseCases, 'show' | 'set' | 'reset'>;

const NEXT_START = 'It applies the next time the dashboard starts.';

function parseDefaultPort(text: string): DefaultPort {
  if (text === 'random') return text;
  if (text === '0') throw new UsageError('Port 0 is not a default port. Use "random" for any free port at each start');
  const port = Number(text);
  if (!/^\d+$/.test(text) || !isValidDefaultPort(port))
    throw new UsageError(
      `Invalid default port "${text}". Use a number from ${MIN_DEFAULT_PORT} to ${MAX_PORT}, "random" or "reset"`,
    );
  return port;
}

function formatShown({ port, builtIn }: ShownDefaultPort): string {
  return `Default port: ${port} (${builtIn ? 'built in' : 'set by you'})\n`;
}

async function applyDefaultPort(value: string | undefined, useCases: DefaultPortUseCases, io: CliIo): Promise<void> {
  if (value === undefined) {
    io.stdout(formatShown(await useCases.show()));
  } else if (value === 'reset') {
    await useCases.reset();
    io.stdout(`Default port is back to the built-in ${BUILT_IN_PORT}. ${NEXT_START}\n`);
  } else {
    const chosen = parseDefaultPort(value);
    await useCases.set(chosen);
    io.stdout(`Default port is now ${chosen}. ${NEXT_START}\n`);
  }
}

export function addPort(program: Command, useCases: DefaultPortUseCases, io: CliIo): void {
  program
    .command('port')
    .description('Choose the port of the dashboard')
    .command('default')
    .description(
      `Show or change the default port of the dashboard, built in as ${BUILT_IN_PORT}. The dashboard uses the --port flag when given, otherwise the default port. "random" picks any free port at each start; "reset" goes back to ${BUILT_IN_PORT}. It never starts or stops a dashboard`,
    )
    .argument('[value]', `a port from ${MIN_DEFAULT_PORT} to ${MAX_PORT}, "random" or "reset" (default: show it)`)
    .action((value) => applyDefaultPort(value, useCases, io));
}
