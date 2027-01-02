import type { DateRange } from '#src/domain/calendar/date-range.ts';
import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import type { Coverage } from '#src/domain/statistics/coverage.ts';
import type { RepositoryBreakdown } from '#src/domain/result/repository-breakdown.ts';

export interface MetricRow extends Coverage {
  period: string;
  n: number;
  value?: number | undefined;
  lowSample?: true;
  detail?: string;
  parts?: number[];
  inProgress?: true;
}

export interface MetricResult {
  range: DateRange;
  unit?: string;
  workSchedule?: WorkSchedule;
  breakdown?: RepositoryBreakdown;
  rows: MetricRow[];
}
