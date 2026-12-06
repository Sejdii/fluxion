import type { Command } from '@commander-js/extra-typings';
import {
  BUILT_IN_PORT,
  MAX_PORT,
  MIN_DEFAULT_PORT,
  UsageError,
  isValidDefaultPort,
  type DefaultPort,
} from '@fluxion/core';
import type { CliIo } from './cli-io.js';

export interface ShownDefaultPort {
  port: DefaultPort;
  builtIn: boolean;
}

export interface PortRunners {
  showDefaultPort: () => Promise<ShownDefaultPort>;
  setDefaultPort: (port: DefaultPort) => Promise<void>;
  resetDefaultPort: () => Promise<void>;
}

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

async function applyDefaultPort(value: string | undefined, runners: PortRunners, io: CliIo): Promise<void> {
  if (value === undefined) {
    io.stdout(formatShown(await runners.showDefaultPort()));
  } else if (value === 'reset') {
    await runners.resetDefaultPort();
    io.stdout(`Default port is back to the built-in ${BUILT_IN_PORT}. ${NEXT_START}\n`);
  } else {
    const port = parseDefaultPort(value);
    await runners.setDefaultPort(port);
    io.stdout(`Default port is now ${port}. ${NEXT_START}\n`);
  }
}

export function addPort(program: Command, runners: PortRunners, io: CliIo): void {
  program
    .command('port')
    .description('Choose the port of the dashboard')
    .command('default')
    .description(
      `Show or change the default port of the dashboard, built in as ${BUILT_IN_PORT}. The dashboard uses the --port flag when given, otherwise the default port. "random" picks any free port at each start; "reset" goes back to ${BUILT_IN_PORT}. It never starts or stops a dashboard`,
    )
    .argument('[value]', `a port from ${MIN_DEFAULT_PORT} to ${MAX_PORT}, "random" or "reset" (default: show it)`)
    .action((value) => applyDefaultPort(value, runners, io));
}
