import type { AgentTally } from './agent-prs.js';
import type { DateRange } from '../calendar/date-range.js';
import type { Coverage } from '../repositories/migration-coverage.js';
import type { MigrationFacts } from '../repositories/migration.js';
import type { DamagedEntries } from '../caching/damaged-entries.js';
import type { ShallowNote } from './shallow-note.js';
import type { Distribution } from './distribution.js';
import type { ReviewTimeBySize } from './review-time-by-size.js';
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
  agents?: AgentTally;
  inProgress?: true;
}

export interface MetricResult {
  range: DateRange;
  unit?: string;
  workSchedule?: WorkSchedule;
  migration?: MigrationFacts;
  shallowNotes?: ShallowNote[];
  damaged?: DamagedEntries[];
  rows: MetricRow[];
  distribution?: Distribution;
  reviewTimeBySize?: ReviewTimeBySize;
}
