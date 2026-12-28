import type { DateRange } from '#src/domain/calendar/date-range.ts';
import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import type { Coverage } from '#src/domain/statistics/coverage.ts';

export interface MetricRow extends Coverage {
  period: string;
  n: number;
  value?: number | undefined;
  lowSample?: true;
  detail?: string;
  inProgress?: true;
}

export interface MetricResult {
  range: DateRange;
  unit?: string;
  workSchedule?: WorkSchedule;
  rows: MetricRow[];
}
