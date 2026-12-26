import type { DateRange } from '../calendar/date-range.js';
import type { Coverage } from '../insight/coverage.js';
import type { ShallowNote } from './shallow-note.js';
import type { WorkSchedule } from '../calendar/work-schedule.js';

export interface MetricRow extends Coverage {
  period: string;
  n: number;
  value: number | null;
  added?: number;
  deleted?: number;
  changed?: number;
  lowSample?: true;
  detail?: string;
  inProgress?: true;
}

export interface MetricResult {
  range: DateRange;
  unit?: string;
  workSchedule?: WorkSchedule;
  shallowNotes?: ShallowNote[];
  rows: MetricRow[];
}
