import {
  addAgent,
  BUILT_IN_PORT,
  listAgents,
  removeAgent,
  resetAgents,
  resetSprint,
  setSprint,
  showSprint,
  type AgentListSetting,
  type DefaultPortSetting,
  type SprintSetting,
} from '@fluxion/core';
import type { AgentListUseCase, SprintUseCase } from './http/dashboard-app.js';
import type { AgentRunners, PortRunners, SprintRunners } from './program.js';

export function sprintUseCase(setting: SprintSetting, now: () => Date): SprintUseCase {
  return {
    show: (timeZone) => showSprint(setting, now(), timeZone),
    set: (start, end, timeZone) => setSprint(setting, { start, end }, now(), timeZone),
  };
}

export function agentListUseCase(setting: AgentListSetting): AgentListUseCase {
  return {
    list: () => listAgents(setting),
    add: (entry) => addAgent(setting, entry),
    remove: (entry) => removeAgent(setting, entry),
    reset: () => resetAgents(setting),
  };
}

function sprintRunners(setting: SprintSetting, now: () => Date): SprintRunners {
  const { show, set } = sprintUseCase(setting, now);
  return { showSprint: show, setSprint: set, resetSprint: () => resetSprint(setting) };
}

function agentRunners(setting: AgentListSetting): AgentRunners {
  const { list, add, remove, reset } = agentListUseCase(setting);
  return { listAgents: list, addAgent: add, removeAgent: remove, resetAgents: reset };
}

function portRunners(setting: DefaultPortSetting): PortRunners {
  return {
    showDefaultPort: async () => {
      const port = await setting.get();
      return { port: port ?? BUILT_IN_PORT, builtIn: port === undefined };
    },
    setDefaultPort: (port) => setting.set(port),
    resetDefaultPort: () => setting.reset(),
  };
}

interface Settings {
  defaultPort: DefaultPortSetting;
  sprint: SprintSetting;
  agentList: AgentListSetting;
  now(): Date;
}

export function settingRunners({ defaultPort, sprint, agentList, now }: Settings) {
  return { ...portRunners(defaultPort), ...sprintRunners(sprint, now), ...agentRunners(agentList) };
}
