import { UsageError } from '@fluxion/insight';

export const BUILT_IN_AGENTS: readonly string[] = [
  'claude',
  'noreply@anthropic.com',
  'copilot',
  'copilot-swe-agent',
  'copilot-pull-request-reviewer',
  'codex',
  'noreply@openai.com',
  'codex@openai.com',
  'cursor',
  'cursoragent',
  'cursoragent@cursor.com',
  'devin-ai-integration',
  'google-labs-jules',
  'gemini-cli',
  'gemini-code-assist',
  'amazon-q-developer',
  'openhands-agent',
  'openhands@all-hands.dev',
  'factory-droid',
  'noreply@factory.ai',
  'codegen-sh',
];

export interface AgentListChanges {
  added: string[];
  disabled: string[];
}

export interface AgentEntry {
  entry: string;
  builtIn: boolean;
  disabled: boolean;
}

export interface AgentIdentity {
  login?: string | undefined;
  email?: string;
}

export interface AgentListSetting {
  get(): Promise<AgentListChanges>;
  set(changes: AgentListChanges): Promise<void>;
  reset(): Promise<void>;
}

export const NO_AGENT_CHANGES: AgentListChanges = { added: [], disabled: [] };

export class InMemoryAgentListSetting implements AgentListSetting {
  constructor(private changes: AgentListChanges = NO_AGENT_CHANGES) {}

  get(): Promise<AgentListChanges> {
    return Promise.resolve(this.changes);
  }

  set(changes: AgentListChanges): Promise<void> {
    this.changes = changes;
    return Promise.resolve();
  }

  reset(): Promise<void> {
    this.changes = NO_AGENT_CHANGES;
    return Promise.resolve();
  }
}

const BOT_SUFFIX = /\[bot\]$/;

function keyOf(entry: string): string {
  return entry.toLowerCase().replace(BOT_SUFFIX, '');
}

function includes(entries: readonly string[], entry: string): boolean {
  return entries.some((one) => keyOf(one) === keyOf(entry));
}

function without(entries: readonly string[], entry: string): string[] {
  return entries.filter((one) => keyOf(one) !== keyOf(entry));
}

export function agentEntries({ added, disabled }: AgentListChanges): AgentEntry[] {
  const own = added.filter((entry) => !includes(BUILT_IN_AGENTS, entry));
  return [
    ...BUILT_IN_AGENTS.map((entry) => ({ entry, builtIn: true, disabled: includes(disabled, entry) })),
    ...own.map((entry) => ({ entry, builtIn: false, disabled: false })),
  ];
}

export function agentMatcher(changes: AgentListChanges): (identity: AgentIdentity) => boolean {
  const keys = new Set(
    agentEntries(changes)
      .filter((agent) => !agent.disabled)
      .map((agent) => keyOf(agent.entry)),
  );
  return ({ login, email }) => [login, email].some((value) => Boolean(value) && keys.has(keyOf(value as string)));
}

function validEntry(text: string): string {
  const entry = text.trim();
  if (entry === '' || /\s/.test(entry))
    throw new UsageError(`Invalid agent "${text}". Use a GitHub login or a commit email`);
  return entry;
}

export function withAgent({ added, disabled }: AgentListChanges, text: string): AgentListChanges {
  const entry = validEntry(text);
  const known = includes(BUILT_IN_AGENTS, entry) || includes(added, entry);
  return { added: known ? added : [...added, entry], disabled: without(disabled, entry) };
}

export function withoutAgent({ added, disabled }: AgentListChanges, text: string): AgentListChanges {
  const entry = validEntry(text);
  if (includes(BUILT_IN_AGENTS, entry))
    return { added, disabled: includes(disabled, entry) ? disabled : [...disabled, entry] };
  if (!includes(added, entry)) throw new UsageError(`"${entry}" is not on the agent list`);
  return { added: without(added, entry), disabled };
}
