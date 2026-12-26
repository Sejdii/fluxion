import type { DateRange, WorkSchedule } from '@fluxion/insight';
import type { Coverage } from '../insight/coverage.js';
import type { ShallowNote } from './shallow-note.js';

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
