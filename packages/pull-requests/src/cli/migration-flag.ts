import type { CommandFlag } from '@fluxion/insight/cli';

export const MIGRATION_FLAG: CommandFlag = {
  name: 'migration',
  syntax: '--migration <path>',
  help: 'file declaring migrated repositories (default: migration.yaml in this folder, if present)',
};
