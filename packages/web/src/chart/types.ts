export interface ChartPeriod {
  period: string;
  n: number;
  commentTotal?: number;
  median: number | null;
  p90: number | null;
  lowSample: boolean;
  inProgress: boolean;
  partial?: boolean;
  noCountedDays?: boolean;
}

export type ChartKind = 'line' | 'bars';

export interface ChartProps {
  kind: ChartKind;
  periods: ChartPeriod[];
  label: string;
  format(value: number | null): string;
  unit?: string | undefined;
  commentTotals?: boolean;
}

export interface SparklineProps {
  kind: ChartKind;
  periods: ChartPeriod[];
}

export interface Layers {
  p90: boolean;
  counts: boolean;
  commentTotals: boolean;
}
