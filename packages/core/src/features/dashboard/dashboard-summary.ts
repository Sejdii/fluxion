import type { Coverage } from '../../repositories/migration-coverage.js';

export interface DashboardSummary extends Coverage {
  n: number;
  values: Record<string, number | null>;
  lowSample?: true;
}
