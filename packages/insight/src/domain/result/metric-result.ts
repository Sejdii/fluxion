import type { DateRange } from '../calendar/date-range.ts';
import type { WorkSchedule } from '../calendar/work-schedule.ts';
import type { Coverage } from '../statistics/coverage.ts';

export interface MetricRow extends Coverage {
  period: string;
  n: number;
  value: number | null;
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
