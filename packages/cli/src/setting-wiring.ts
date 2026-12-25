import {
  addAgent,
  createSprintUseCases,
  listAgents,
  removeAgent,
  resetAgents,
  resetDefaultPort,
  setDefaultPort,
  showDefaultPort,
  type AgentListSetting,
  type DefaultPortSetting,
  type SprintSetting,
} from '@fluxion/core';
import type { AgentListUseCase } from '@fluxion/server';
import type { AgentRunners, PortRunners } from './program.js';

export function agentListUseCase(setting: AgentListSetting): AgentListUseCase {
  return {
    list: () => listAgents(setting),
    add: (entry) => addAgent(setting, entry),
    remove: (entry) => removeAgent(setting, entry),
    reset: () => resetAgents(setting),
  };
}

function agentRunners(setting: AgentListSetting): AgentRunners {
  const { list, add, remove, reset } = agentListUseCase(setting);
  return { listAgents: list, addAgent: add, removeAgent: remove, resetAgents: reset };
}

function portRunners(setting: DefaultPortSetting): PortRunners {
  return {
    showDefaultPort: () => showDefaultPort(setting),
    setDefaultPort: (port) => setDefaultPort(setting, port),
    resetDefaultPort: () => resetDefaultPort(setting),
  };
}

interface Settings {
  defaultPort: DefaultPortSetting;
  agentList: AgentListSetting;
  sprint: SprintSetting;
  now(): Date;
}

export function settingRunners({ defaultPort, agentList, sprint, now }: Settings) {
  return { ...portRunners(defaultPort), ...agentRunners(agentList), sprint: createSprintUseCases({ sprint, now }) };
}
