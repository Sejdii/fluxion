import type { MetricResult, MetricRow } from '@fluxion/insight';
import type { ShallowNote } from './shallow-note.js';

export interface GitMetricRow extends MetricRow {
  added?: number;
  deleted?: number;
  changed?: number;
}

export interface GitMetricResult extends MetricResult {
  shallowNotes?: ShallowNote[];
  rows: GitMetricRow[];
}
