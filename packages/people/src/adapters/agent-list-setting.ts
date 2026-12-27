import { UsageError } from '@fluxion/insight';
import { settingsFile } from '@fluxion/workspace/adapters';
import type { AgentListChanges, AgentListSetting } from '#src/domain/index.ts';

const KEY = 'agents';

const isEntries = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isChanges(value: unknown): value is AgentListChanges {
  return isObject(value) && isEntries(value['added']) && isEntries(value['disabled']);
}

export function fileAgentListSetting(home: string): AgentListSetting {
  const file = settingsFile(home);
  return {
    get: async () => {
      const settings = await file.read();
      if (!(KEY in settings)) return { added: [], disabled: [] };
      const stored = settings[KEY];
      if (isChanges(stored)) return { added: stored.added, disabled: stored.disabled };
      throw new UsageError(
        `Invalid agent list in ${file.path}: ${JSON.stringify(stored)}. Fix the file or run fluxion agent reset`,
      );
    },
    set: (changes) => file.change(KEY, changes),
    reset: () => file.remove(KEY),
  };
}
