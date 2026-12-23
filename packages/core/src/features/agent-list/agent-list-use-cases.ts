import {
  agentEntries,
  withAgent,
  withoutAgent,
  type AgentEntry,
  type AgentListChanges,
  type AgentListSetting,
} from '../../agent-list.js';

export async function listAgents(setting: AgentListSetting): Promise<AgentEntry[]> {
  return agentEntries(await setting.get());
}

async function change(
  setting: AgentListSetting,
  edit: (changes: AgentListChanges) => AgentListChanges,
): Promise<AgentEntry[]> {
  await setting.set(edit(await setting.get()));
  return listAgents(setting);
}

export function addAgent(setting: AgentListSetting, entry: string): Promise<AgentEntry[]> {
  return change(setting, (changes) => withAgent(changes, entry));
}

export function removeAgent(setting: AgentListSetting, entry: string): Promise<AgentEntry[]> {
  return change(setting, (changes) => withoutAgent(changes, entry));
}

export async function resetAgents(setting: AgentListSetting): Promise<AgentEntry[]> {
  await setting.reset();
  return listAgents(setting);
}
