import {
  createSprintUseCases,
  createAgentListUseCases,
  resetDefaultPort,
  setDefaultPort,
  showDefaultPort,
  type AgentListSetting,
  type DefaultPortSetting,
  type SprintSetting,
} from '@fluxion/core';
import type { PortRunners } from './program.js';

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
  return {
    ...portRunners(defaultPort),
    agents: createAgentListUseCases({ agentList }),
    sprint: createSprintUseCases({ sprint, now }),
  };
}
