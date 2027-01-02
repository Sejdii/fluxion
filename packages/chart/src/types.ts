import type { ReactNode, Ref } from 'react';

export interface ChartSegment {
  name: string;
  value: number;
  color: string;
  dimmed?: boolean;
}

export interface ChartPeriod {
  segments?: ChartSegment[];
  period: string;
  n: number;
  commentTotal?: number;
  detail?: string;
  valueLabel?: string;
  median: number | null;
  p90: number | null;
  lowSample: boolean;
  inProgress: boolean;
  partial?: boolean;
  partialLabel?: string;
  noCountedDays?: boolean;
  standsWithoutItems?: boolean;
}

export type ChartKind = 'line' | 'bars';

export interface ChartSpan {
  from: number;
  to: number;
  value: number;
}

export interface ChartTrendEnd extends ChartSpan {
  label: string;
}

export interface ChartFitPoint {
  index: number;
  value: number;
}

export interface ChartTrend {
  smoothed: (number | null)[];
  steps: ChartSpan[];
  first?: ChartTrendEnd | undefined;
  last?: ChartTrendEnd | undefined;
  fit?: { from: ChartFitPoint; to: ChartFitPoint } | undefined;
}

export interface PeriodSelection {
  describe(first: number, last: number): string;
  speak(first: number, last: number): string;
  onSelect(first: number, last: number, byKeyboard: boolean): void;
}

export interface ChartProps {
  partialLabel: string;
  kind: ChartKind;
  periods: ChartPeriod[];
  label: string;
  format(value: number | null): string;
  unit?: string | undefined;
  dayHours?: number | undefined;
  commentTotals?: boolean;
  tooltip?: boolean;
  trend?: ChartTrend | undefined;
  initialLayers?: Partial<Layers> | undefined;
  selectedPeriod?: string | null | undefined;
  onSelectPeriod?: ((period: string) => void) | undefined;
  onReadPeriod?: ((period: string | null) => void) | undefined;
  selection?: PeriodSelection | undefined;
  cursorRef?: Ref<HTMLDivElement> | undefined;
}

export interface SparklineProps {
  kind: ChartKind;
  periods: ChartPeriod[];
}

export interface Layers {
  ends: boolean;
  arrow: boolean;
  smoothed: boolean;
  steps: boolean;
  p90: boolean;
  counts: boolean;
  commentTotals: boolean;
}

export interface ChartBin {
  label: string;
  count: number;
  share: number;
}

export interface ChartBinMarker {
  label: string;
  binIndex: number;
  offsetInBin: number;
}

export interface DistributionProps {
  label: string;
  title: string;
  description: string;
  bins: ChartBin[];
  markers: ChartBinMarker[];
  notes: string[];
}

export interface ChartGroupBar {
  series: string;
  value: number | null;
  text: string;
  title: string;
  detail: string;
}

export interface ChartGroup {
  label: string;
  note: string;
  faded: boolean;
  bars: ChartGroupBar[];
}

export interface GroupedBarsProps {
  groups: ChartGroup[];
  unit?: string | undefined;
  dayHours?: number | undefined;
}

export interface GroupedBarsFigureProps extends GroupedBarsProps {
  variant: string;
  title: string;
  notes: string[];
  aside?: ReactNode;
  legend?: ReactNode;
}
