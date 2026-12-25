import type { AgentEntry, AgentListSetting } from '../agent-list.js';
import { addAgent, listAgents, removeAgent, resetAgents } from '../features/agent-list/agent-list-use-cases.js';

export interface AgentListUseCases {
  list(): Promise<AgentEntry[]>;
  add(entry: string): Promise<AgentEntry[]>;
  remove(entry: string): Promise<AgentEntry[]>;
  reset(): Promise<AgentEntry[]>;
}

export interface AgentListUseCasePorts {
  agentList: AgentListSetting;
}

export function createAgentListUseCases({ agentList }: AgentListUseCasePorts): AgentListUseCases {
  return {
    list: () => listAgents(agentList),
    add: (entry) => addAgent(agentList, entry),
    remove: (entry) => removeAgent(agentList, entry),
    reset: () => resetAgents(agentList),
  };
}
