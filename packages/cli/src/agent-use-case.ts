import { agentEntries, withAgent, withoutAgent, type AgentListChanges, type AgentListSetting } from '@fluxion/core';
import type { AgentRunners } from './agent-command.js';
import type { AgentListUseCase } from './http/dashboard-app.js';

export function agentListUseCase(setting: AgentListSetting): AgentListUseCase {
  const list = async () => agentEntries(await setting.get());
  const change = async (edit: (changes: AgentListChanges) => AgentListChanges) => {
    await setting.set(edit(await setting.get()));
    return list();
  };
  return {
    list,
    add: (entry) => change((changes) => withAgent(changes, entry)),
    remove: (entry) => change((changes) => withoutAgent(changes, entry)),
    reset: async () => {
      await setting.reset();
      return list();
    },
  };
}

export function agentRunners(setting: AgentListSetting): AgentRunners {
  const { list, add, remove, reset } = agentListUseCase(setting);
  return { listAgents: list, addAgent: add, removeAgent: remove, resetAgents: reset };
}
