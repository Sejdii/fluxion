import type { ProductWeb, ViewContext, ViewDrawer, WebKit } from '@fluxion/insight/web';
import type { CommitShareView, SizeView } from '#src/domain/index.ts';
import type { GroupMetric } from '@fluxion/insight';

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

function signed(day: ViewContext['day'], unit: string | undefined, change: number | null | undefined): string {
  return `${change && change > 0 ? '+' : ''}${day.format(unit, change)}`;
}

function changeLabelOf({ view }: GroupMetric): string {
  return (view as SizeView).changeLabel;
}

function SizeTable({ metric, day, periodOf }: ViewContext) {
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Commits</th>
          <th>{metric.presentation.name}</th>
          <th>{changeLabelOf(metric)}</th>
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row)}</td>
            <td>{row.n}</td>
            <td>{day.format(metric.unit, row.values['total'])}</td>
            <td>{signed(day, metric.unit, row.values['change'])}</td>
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
          value={signed(day, metric.unit, metric.singleValue.values['change'])}
          notes=""
        />
      </div>
    ),
    periodFacts: (metric, row) => {
      const change = row.values['change'];
      if (change === null || change === undefined) return {};
      const sign = change > 0 ? '+' : '';
      return { detail: `${changeLabelOf(metric)} ${sign}${change.toLocaleString('en-US')}` };
    },
  };
}

export function createGitHistoryWeb(kit: WebKit): ProductWeb {
  return {
    groupId: 'git',
    countHeader: 'Commits',
    countStat: 'Commits',
    partialLabel: 'partial period',
    unitsBesideCount: ['lines', 'lines/day', 'commits/day'],
    unitDecimals: { 'commits/day': 2 },
    views: { commitShare: commitShareView(kit), size: sizeView(kit) },
  };
}
