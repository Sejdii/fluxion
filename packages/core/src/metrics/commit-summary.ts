import type { SampleSummary } from '../insight/sample-summary.js';

export interface CommitSummary extends SampleSummary {
  detail?: string;
}
