import type { MetricPanelDrawer, ProductWeb, ViewContext, ViewDrawer, WebKit } from '@fluxion/insight/web';
import type { CommitShareView, GitMetricPanel, SizeView } from '#src/domain/index.ts';
import type { GroupMetric } from '@fluxion/insight';
import { WeekdayRatesFigure } from '#src/web/WeekdayRates.tsx';
import '#src/web/styles.css';

const NO_VALUE = '—';

function viewOf({ view }: GroupMetric): CommitShareView {
  return view as CommitShareView;
}

function Table({ metric, day, periodOf }: ViewContext) {
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Commits</th>
          <th>{metric.presentation.name}</th>
          <th>{viewOf(metric).countLabel}</th>
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row)}</td>
            <td>{row.n}</td>
            <td>{day.format(metric.unit, row.values['share'])}</td>
            <td>{row.detail ?? NO_VALUE}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function commitShareView({ Stat }: WebKit): ViewDrawer {
  return {
    table: (context) => <Table {...context} />,
    strip: ({ metric }) => (
      <div className="strip">
        <Stat label={viewOf(metric).countLabel} value={metric.singleValue.detail ?? NO_VALUE} notes="" />
      </div>
    ),
    periodFacts: (metric, row) => (row.detail ? { detail: row.detail, valueLabel: viewOf(metric).valueLabel } : {}),
  };
}

function signed(change: number | undefined, text: string): string {
  return change && change > 0 ? `+${text}` : text;
}

function changeLabelOf({ view }: GroupMetric): string {
  return (view as SizeView).changeLabel;
}

function SizeTable({ metric, day, periodOf, repositoryColumns = [] }: ViewContext) {
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Commits</th>
          <th>{metric.presentation.name}</th>
          <th>{changeLabelOf(metric)}</th>
          {repositoryColumns.map((name) => (
            <th key={name}>{name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row)}</td>
            <td>{row.n}</td>
            <td>{day.format(metric.unit, row.values['total'])}</td>
            <td>{signed(row.values['change'], day.format(metric.unit, row.values['change']))}</td>
            {repositoryColumns.map((name, at) => (
              <td key={name}>{day.format(metric.unit, row.parts?.[at])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function sizeView({ Stat }: WebKit): ViewDrawer {
  return {
    table: (context) => <SizeTable {...context} />,
    strip: ({ metric, day }) => (
      <div className="strip">
        <Stat
          label={changeLabelOf(metric)}
          value={signed(
            metric.singleValue.values['change'],
            day.format(metric.unit, metric.singleValue.values['change']),
          )}
          notes=""
        />
      </div>
    ),
    periodFacts: (metric, row) => {
      const change = row.values['change'];
      if (change === undefined) return {};
      const text = signed(change, change.toLocaleString('en-US'));
      return { detail: `${changeLabelOf(metric)} ${text}`, standsWithoutItems: true };
    },
    standsWithoutItems: (metric) => metric.singleValue.values['total'] !== undefined,
    rangeLabel: 'at the end of the range',
  };
}

const WEEKDAY_RATES: MetricPanelDrawer<GitMetricPanel> = {
  body: ({ title, rates, unit, countUnit }, { day }) => (
    <WeekdayRatesFigure title={title} rates={rates} unit={unit} countUnit={countUnit} day={day} />
  ),
};

export function createGitHistoryWeb(kit: WebKit): ProductWeb {
  return {
    groupId: 'git',
    countHeader: 'Commits',
    countStat: 'Commits',
    partialLabel: 'partial period',
    unitsBesideCount: ['lines', 'lines/day', 'commits/day'],
    unitDecimals: { 'commits/day': 2 },
    metricPanels: { 'weekday-rates': WEEKDAY_RATES as MetricPanelDrawer },
    views: { commitShare: commitShareView(kit), size: sizeView(kit) },
  };
}
