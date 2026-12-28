import type { GroupRow } from '@fluxion/insight';

export const RANGE_CUT_LABEL = 'partial period';

export function rowPartialLabel({ migrationGap }: GroupRow, gapLabel: string): string {
  return migrationGap ? gapLabel : RANGE_CUT_LABEL;
}
