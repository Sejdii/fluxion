import type { Command } from '@commander-js/extra-typings';
import type { AgentEntry } from '@fluxion/core';
import type { CliIo } from './cli-io.js';
import { columns } from './format-lines.js';

export interface AgentRunners {
  listAgents: () => Promise<AgentEntry[]>;
  addAgent: (entry: string) => Promise<AgentEntry[]>;
  removeAgent: (entry: string) => Promise<AgentEntry[]>;
  resetAgents: () => Promise<AgentEntry[]>;
}

function originOf({ builtIn, disabled }: AgentEntry): string {
  if (disabled) return 'built in, disabled';
  return builtIn ? 'built in' : 'added';
}

function listText(entries: AgentEntry[]): string {
  return columns([['agent', 'entry'], ...entries.map((entry) => [entry.entry, originOf(entry)])]);
}

function addEdits(agent: Command, runners: AgentRunners, io: CliIo): void {
  agent
    .command('add')
    .description('Add a GitHub login or a commit email, or enable a disabled built-in entry')
    .argument('<entry>', 'GitHub login or commit email, matched ignoring case')
    .action(async (entry) => {
      await runners.addAgent(entry);
      io.stdout(`${entry} now counts as an agent.\n`);
    });
  agent
    .command('remove')
    .description('Remove an added entry, or disable a built-in one')
    .argument('<entry>', 'GitHub login or commit email, matched ignoring case')
    .action(async (entry) => {
      await runners.removeAgent(entry);
      io.stdout(`${entry} no longer counts as an agent.\n`);
    });
  agent
    .command('reset')
    .description('Drop every change, going back to the built-in entries')
    .action(async () => {
      await runners.resetAgents();
      io.stdout('The agent list is back to the built-in entries.\n');
    });
}

export function addAgentList(program: Command, runners: AgentRunners, io: CliIo): void {
  const agent = program
    .command('agent')
    .description('The logins and commit emails that identify coding agents, used by the agentPrs metric');
  agent
    .command('list')
    .description('Show every entry and whether it is built in, added or disabled')
    .action(async () => io.stdout(listText(await runners.listAgents())));
  addEdits(agent, runners, io);
}
