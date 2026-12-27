import type { SampleSummary } from '@fluxion/insight';

export interface CommitSummary extends SampleSummary {
  detail?: string;
}
