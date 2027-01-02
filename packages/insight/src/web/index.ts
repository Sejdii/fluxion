import type { ComponentType, ReactNode } from 'react';
import type { QueryPeriod } from '#src/domain/calendar/range.ts';
import type { Judgement } from '#src/domain/statistics/presentation.ts';
import type { GroupMetric, GroupResult, GroupRow } from '#src/domain/result/group-result.ts';
import type { Panel } from '#src/domain/result/panel.ts';

export interface WorkingDay {
  hours: number;
  scheduled: boolean;
  decimals?: Readonly<Record<string, number>> | undefined;
  format(unit: string | undefined, value: number | null | undefined): string;
}

export type TrendSubject = Pick<GroupMetric, 'unit' | 'trend'> & {
  rows: Omit<GroupRow, 'since' | 'until'>[];
  presentation: Judgement;
};

export type Tone = 'good' | 'bad' | 'neutral';

export interface RequestProgress {
  signal?: AbortSignal;
}

export interface StateStore<State extends object> {
  getState(): State;
  update(change: Partial<State>): void;
  subscribe(listener: () => void): () => void;
}

export interface WebKit {
  createStore<State extends object>(initial: State): StateStore<State>;
  trendView(subject: TrendSubject, period: QueryPeriod, day: WorkingDay): { tone: Tone | 'none'; text: string };
  json<T>(url: string, init?: RequestInit): Promise<T>;
  job<T>(path: string, query: string, options?: RequestProgress): Promise<T>;
  Drawer: ComponentType<{ label: string; onClose(): void; children: ReactNode }>;
  Stat: ComponentType<{ label: string; value: string; notes: string }>;
}

export interface PanelDrawer<P extends Panel = Panel> {
  chip?(panel: P): ReactNode;
  body?(panel: P): ReactNode;
}

export interface MetricBodyContext {
  metric: GroupMetric;
  period: GroupResult['period'];
  selectedPeriod: string | null;
  day: WorkingDay;
}

export interface FooterContext {
  choice: string | undefined;
  onChoose(choice: string): void;
}

export interface MetricPanelDrawer<P extends Panel = Panel> {
  selectsPeriod?: true;
  body?(panel: P, context: MetricBodyContext): ReactNode;
  footer?(panel: P, context: FooterContext): ReactNode;
}

export interface ViewContext {
  metric: GroupMetric;
  day: WorkingDay;
  periodOf(row: GroupRow): string;
  repositoryColumns?: readonly string[] | undefined;
}

export interface PeriodFacts {
  detail?: string;
  valueLabel?: string;
  standsWithoutItems?: true;
}

export interface ViewDrawer {
  table(context: ViewContext): ReactNode;
  strip(context: Pick<ViewContext, 'metric' | 'day'>): ReactNode;
  periodFacts(metric: GroupMetric, row: GroupRow): PeriodFacts;
  standsWithoutItems?(metric: GroupMetric): boolean;
  rangeLabel?: string;
}

export interface AskedQuery {
  queryString: string;
  fresh(): Promise<GroupResult>;
  update(change: (result: GroupResult) => GroupResult): void;
}

export interface SessionHost {
  asked(): AskedQuery | null;
  forget(): void;
}

export interface ProductSession {
  loadingCount?(countQuery: string): Promise<number>;
  loaded?(): void;
  mayChange?(result: GroupResult): boolean;
  Action?: ComponentType;
  Overlay?: ComponentType<{ results: readonly GroupResult[] }>;
  strips?: Readonly<Record<string, ComponentType<{ panel: Panel }>>>;
}

export interface UnitWording {
  countHeader: string;
}

export interface ProductWeb {
  groupId: string;
  countHeader: string;
  countStat: string;
  partialLabel: string;
  unitWording?: Readonly<Record<string, UnitWording>>;
  unitsBesideCount?: readonly string[];
  unitDecimals?: Readonly<Record<string, number>>;
  includeAgentsLabel?: string;
  panels?: Readonly<Record<string, PanelDrawer>>;
  metricPanels?: Readonly<Record<string, MetricPanelDrawer>>;
  views?: Readonly<Record<string, ViewDrawer>>;
  session?(host: SessionHost): ProductSession;
}
