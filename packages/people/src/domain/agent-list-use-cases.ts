import {
  agentEntries,
  withAgent,
  withoutAgent,
  type AgentEntry,
  type AgentListChanges,
  type AgentListSetting,
} from '#src/domain/agent-list.ts';

export interface AgentListUseCases {
  list(): Promise<AgentEntry[]>;
  add(entry: string): Promise<AgentEntry[]>;
  remove(entry: string): Promise<AgentEntry[]>;
  reset(): Promise<AgentEntry[]>;
}

export interface AgentListUseCasePorts {
  agentList: AgentListSetting;
}

async function listAgents(setting: AgentListSetting): Promise<AgentEntry[]> {
  return agentEntries(await setting.get());
}

async function change(
  setting: AgentListSetting,
  edit: (changes: AgentListChanges) => AgentListChanges,
): Promise<AgentEntry[]> {
  await setting.set(edit(await setting.get()));
  return listAgents(setting);
}

async function resetAgents(setting: AgentListSetting): Promise<AgentEntry[]> {
  await setting.reset();
  return listAgents(setting);
}

export function createAgentListUseCases({ agentList }: AgentListUseCasePorts): AgentListUseCases {
  return {
    list: () => listAgents(agentList),
    add: (entry) => change(agentList, (changes) => withAgent(changes, entry)),
    remove: (entry) => change(agentList, (changes) => withoutAgent(changes, entry)),
    reset: () => resetAgents(agentList),
  };
}
